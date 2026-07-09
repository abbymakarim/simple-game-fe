import { useCallback, useEffect, useRef, useState } from 'react'
import { gameClient, RestError } from '../api'
import type {
  DiscussionMessageEvent,
  DroppedItem,
  InputStatusEvent,
  Phase,
  PlayerView,
  RunEndedEvent,
  StoryLogEntry,
} from '../contract/types'

export interface Identity {
  runId: string
  wsUrl: string
  characterId: string
}

interface GameState {
  view: PlayerView | null
  phase: Phase | null
  storyLog: StoryLogEntry[]
  windowDeadline: string | null
  droppedItems: DroppedItem[]
  inputStatus: InputStatusEvent | null
  discussionMessages: DiscussionMessageEvent[]
  connected: boolean
  runEnded: RunEndedEvent | null
  actionError: string | null
}

// Defensive normalization at the network boundary: contract.md types these as
// arrays, but a real server may send null for "none" (observed for `party`
// against the local backend). Coerce here so components can rely on the
// contract's declared shape.
function normalizeView(view: PlayerView): PlayerView {
  return {
    ...view,
    party: view.party ?? [],
    storyLog: view.storyLog ?? [],
    self: { ...view.self, inventory: view.self.inventory ?? [] },
    droppedItems: view.droppedItems ?? undefined,
  }
}

const initialState: GameState = {
  view: null,
  phase: null,
  storyLog: [],
  windowDeadline: null,
  droppedItems: [],
  inputStatus: null,
  discussionMessages: [],
  connected: false,
  runEnded: null,
  actionError: null,
}

// Owns the client-side half of contract.md: pull the initial snapshot, apply
// live WS events on top, and re-sync from the server on reconnect. This hook
// holds no authoritative game state of its own — everything here is either a
// direct copy of a server payload or UI-only (connection status, transient
// error text).
export function useGame(identity: Identity | null) {
  const [state, setState] = useState<GameState>(initialState)
  const mountedRef = useRef(true)

  const applySnapshot = useCallback((rawView: PlayerView) => {
    const view = normalizeView(rawView)
    setState((prev) => ({
      ...prev,
      view,
      phase: view.phase,
      storyLog: view.storyLog,
      windowDeadline: view.window?.deadline ?? null,
      droppedItems: view.droppedItems ?? [],
    }))
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!identity) return
    let unsubscribe: (() => void) | null = null
    let cancelled = false

    async function syncAndSubscribe() {
      try {
        const view = await gameClient.getState(identity!.runId)
        if (cancelled) return
        applySnapshot(view)
      } catch {
        // initial snapshot failed; the WS connection attempt below will still
        // fire onStatusChange(false) and trigger the reconnect path.
      }

      unsubscribe = gameClient.connect(
        identity!.runId,
        identity!.wsUrl,
        (event) => {
          if (!mountedRef.current) return
          setState((prev) => {
            switch (event.type) {
              case 'clause_presented':
                return {
                  ...prev,
                  phase: 'PRESENT',
                  storyLog: [
                    ...prev.storyLog,
                    { clauseIndex: event.clauseIndex, kind: 'scene', textPlain: event.scenePlain },
                  ],
                }
              case 'window_opened':
                return { ...prev, phase: 'WINDOW', windowDeadline: event.deadline }
              case 'input_status':
                return { ...prev, inputStatus: event }
              case 'resolving':
                return { ...prev, phase: 'RESOLVING', windowDeadline: null, actionError: null }
              case 'clause_narrated':
                return {
                  ...prev,
                  phase: 'NARRATE',
                  storyLog: [
                    ...prev.storyLog,
                    { clauseIndex: event.clauseIndex, kind: 'narration', textPlain: event.narrationPlain },
                  ],
                }
              case 'state_updated': {
                const view = normalizeView(event.view)
                return {
                  ...prev,
                  view,
                  phase: view.phase,
                  storyLog: view.storyLog,
                  windowDeadline: view.window?.deadline ?? null,
                  droppedItems: view.droppedItems ?? [],
                }
              }
              case 'loot_window':
                return { ...prev, phase: 'LOOT', droppedItems: event.items, windowDeadline: event.deadline }
              case 'loot_resolved':
                return prev
              case 'discussion_message':
                return { ...prev, discussionMessages: [...prev.discussionMessages, event] }
              case 'run_ended':
                return { ...prev, phase: 'ENDED', runEnded: event }
              case 'error':
                return { ...prev, actionError: event.message }
              default:
                return prev
            }
          })
        },
        (connected) => {
          if (!mountedRef.current) return
          setState((prev) => ({ ...prev, connected }))
          if (!connected && !cancelled) {
            // Reconnect: re-pull the authoritative snapshot before resubscribing.
            setTimeout(() => {
              if (!cancelled) syncAndSubscribe()
            }, 1000)
          }
        },
      )
    }

    syncAndSubscribe()
    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [identity, applySnapshot])

  const submitAction = useCallback(
    async (rawText: string) => {
      if (!identity || !state.view) return
      setState((prev) => ({ ...prev, actionError: null }))
      try {
        await gameClient.submitAction(identity.runId, state.view.clauseIndex, {
          characterId: identity.characterId,
          rawText,
        })
      } catch (err) {
        setState((prev) => ({ ...prev, actionError: describeError(err) }))
      }
    },
    [identity, state.view],
  )

  const passTurn = useCallback(async () => {
    if (!identity || !state.view) return
    setState((prev) => ({ ...prev, actionError: null }))
    try {
      await gameClient.pass(identity.runId, state.view.clauseIndex, { characterId: identity.characterId })
    } catch (err) {
      setState((prev) => ({ ...prev, actionError: describeError(err) }))
    }
  }, [identity, state.view])

  const claimLoot = useCallback(
    async (itemId: string) => {
      if (!identity) return
      setState((prev) => ({ ...prev, actionError: null }))
      try {
        await gameClient.claimLoot(identity.runId, itemId, { characterId: identity.characterId })
      } catch (err) {
        setState((prev) => ({ ...prev, actionError: describeError(err) }))
      }
    },
    [identity],
  )

  const sendDiscussion = useCallback(
    (text: string) => {
      if (!identity) return
      gameClient.sendDiscussion(text)
    },
    [identity],
  )

  return { ...state, submitAction, passTurn, claimLoot, sendDiscussion }
}

function describeError(err: unknown): string {
  if (err instanceof RestError) return err.message
  if (err instanceof Error) return err.message
  return 'request failed'
}
