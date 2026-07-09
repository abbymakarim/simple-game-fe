import type {
  CreateRunRequest,
  CreateRunResponse,
  JoinRunRequest,
  JoinRunResponse,
  PlayerView,
  SubmitActionRequest,
  SubmitActionResponse,
  PassRequest,
  PassResponse,
  ClaimLootRequest,
  ClaimLootResponse,
  ServerEvent,
  CharacterSheet,
  CharacterSheetPublic,
  StoryLogEntry,
  DroppedItem,
} from '../contract/types'
import type { GameClient } from './client'
import { RestError } from './client'

// In-memory mock backend implementing contract.md's observable behavior, so the
// UI can be built and exercised without a real server. This module contains no
// authoritative "game logic" beyond what's needed to script a believable demo
// timeline (fixed clauses, fixed loot, fixed narration) — nothing the client
// itself relies on as canonical beyond what it's "sent" via events.

const WINDOW_MS = 20_000
const LOOT_MS = 15_000
const RESOLVE_MS = 1_800
const PRESENT_MS = 900

interface ClauseScript {
  scenePlain: string
  narrationPlain: string
  loot?: DroppedItem[]
}

const SCRIPT: ClauseScript[] = [
  {
    scenePlain:
      'The party steps through the ruined gate into the Hollow Market. Stalls lie collapsed under ash; something metallic glints beneath a cart.',
    narrationPlain:
      'You pick through the wreckage. The cart groans as it shifts, spilling a small cache into the open.',
    loot: [
      { itemId: 'itm-1', name: 'Rusted Signet Ring' },
      { itemId: 'itm-2', name: 'Vial of Clouded Oil' },
    ],
  },
  {
    scenePlain:
      'Beyond the market, a stairwell spirals down into darkness. A cold draft carries the smell of wet stone.',
    narrationPlain:
      'The stairs hold. At the bottom, a sealed door bears a sigil none of you recognize.',
  },
  {
    scenePlain:
      'The sigil door grinds open on its own. Beyond it, a chamber of still water reflects no light.',
    narrationPlain:
      'The chamber falls silent. Whatever watched you here has, for now, let you pass.',
  },
]

function makeCharacterSheet(characterId: string, name: string, characterClass: string): CharacterSheet {
  return {
    characterId,
    name,
    class: characterClass,
    stats: { hp: 20, maxHp: 20, str: 12, dex: 10, int: 8 },
    personality: { traits: [] },
    status: { conditions: [] },
    inventory: [],
  }
}

function toPublic(sheet: CharacterSheet): CharacterSheetPublic {
  return {
    characterId: sheet.characterId,
    name: sheet.name,
    class: sheet.class,
    stats: sheet.stats,
    status: sheet.status,
    // inventory hidden by default per contract.md
  }
}

type InputState = 'waiting' | 'submitted' | 'passed'

interface RunState {
  runId: string
  clauseIndex: number
  phase: PlayerView['phase']
  characters: Map<string, CharacterSheet>
  storyLog: StoryLogEntry[]
  deadline: string | null
  droppedItems: DroppedItem[]
  inputStates: Map<string, InputState>
  claims: Map<string, string[]> // itemId -> claimant characterIds, in order
  listeners: Set<(e: ServerEvent) => void>
  timer: ReturnType<typeof setTimeout> | null
}

const runs = new Map<string, RunState>()
let runCounter = 0
let characterCounter = 0

function broadcast(run: RunState, event: ServerEvent) {
  for (const listener of run.listeners) listener(event)
}

function clearTimer(run: RunState) {
  if (run.timer) {
    clearTimeout(run.timer)
    run.timer = null
  }
}

function buildView(run: RunState, characterId: string): PlayerView {
  const self = run.characters.get(characterId)
  if (!self) throw new Error('unknown character')
  const party = [...run.characters.values()].filter((c) => c.characterId !== characterId).map(toPublic)
  const view: PlayerView = {
    runId: run.runId,
    clauseIndex: run.clauseIndex,
    phase: run.phase,
    self,
    party,
    storyLog: run.storyLog,
  }
  if ((run.phase === 'WINDOW' || run.phase === 'LOOT') && run.deadline) {
    view.window = { deadline: run.deadline }
  }
  if (run.phase === 'LOOT') {
    view.droppedItems = run.droppedItems
  }
  return view
}

function resetInputStates(run: RunState) {
  run.inputStates = new Map([...run.characters.keys()].map((id) => [id, 'waiting' as InputState]))
}

function emitInputStatus(run: RunState) {
  const per = [...run.inputStates.entries()].map(([characterId, state]) => ({ characterId, state }))
  const submitted = per.filter((p) => p.state !== 'waiting').length
  broadcast(run, { type: 'input_status', submitted, total: per.length, per })
}

function presentClause(run: RunState) {
  clearTimer(run)
  run.phase = 'PRESENT'
  const script = SCRIPT[run.clauseIndex]
  broadcast(run, { type: 'clause_presented', clauseIndex: run.clauseIndex, scenePlain: script.scenePlain })
  run.storyLog = [...run.storyLog, { clauseIndex: run.clauseIndex, kind: 'scene', textPlain: script.scenePlain }]
  run.timer = setTimeout(() => openWindow(run), PRESENT_MS)
}

function openWindow(run: RunState) {
  clearTimer(run)
  run.phase = 'WINDOW'
  resetInputStates(run)
  run.deadline = new Date(Date.now() + WINDOW_MS).toISOString()
  broadcast(run, { type: 'window_opened', clauseIndex: run.clauseIndex, deadline: run.deadline })
  emitInputStatus(run)
  run.timer = setTimeout(() => resolveClause(run), WINDOW_MS)
}

function maybeAdvanceFromWindow(run: RunState) {
  const allDone = [...run.inputStates.values()].every((s) => s !== 'waiting')
  if (allDone) resolveClause(run)
}

function resolveClause(run: RunState) {
  clearTimer(run)
  run.phase = 'RESOLVING'
  run.deadline = null
  broadcast(run, { type: 'resolving', clauseIndex: run.clauseIndex })
  run.timer = setTimeout(() => narrateClause(run), RESOLVE_MS)
}

function narrateClause(run: RunState) {
  clearTimer(run)
  const script = SCRIPT[run.clauseIndex]
  run.phase = 'NARRATE'
  broadcast(run, {
    type: 'clause_narrated',
    clauseIndex: run.clauseIndex,
    narrationPlain: script.narrationPlain,
    stateSummary: {},
  })
  run.storyLog = [
    ...run.storyLog,
    { clauseIndex: run.clauseIndex, kind: 'narration', textPlain: script.narrationPlain },
  ]
  for (const characterId of run.characters.keys()) {
    broadcast(run, { type: 'state_updated', view: buildView(run, characterId) })
  }

  if (script.loot && script.loot.length > 0) {
    run.timer = setTimeout(() => openLoot(run, script.loot!), 600)
  } else {
    run.timer = setTimeout(() => advanceClauseOrEnd(run), 1200)
  }
}

function openLoot(run: RunState, items: DroppedItem[]) {
  clearTimer(run)
  run.phase = 'LOOT'
  run.droppedItems = items
  run.claims = new Map(items.map((i) => [i.itemId, []]))
  run.deadline = new Date(Date.now() + LOOT_MS).toISOString()
  broadcast(run, { type: 'loot_window', items, deadline: run.deadline })
  run.timer = setTimeout(() => resolveLoot(run), LOOT_MS)
}

function resolveLoot(run: RunState) {
  clearTimer(run)
  for (const item of run.droppedItems) {
    const claimants = run.claims.get(item.itemId) ?? []
    if (claimants.length === 0) continue
    const winner = claimants[0] // first claimant wins; backend-internal, arbitrary for the mock
    broadcast(run, { type: 'loot_resolved', itemId: item.itemId, winnerCharacterId: winner })
    const sheet = run.characters.get(winner)
    if (sheet) sheet.inventory = [...sheet.inventory, { itemId: item.itemId, name: item.name, type: 'misc' }]
  }
  run.droppedItems = []
  run.deadline = null
  for (const characterId of run.characters.keys()) {
    broadcast(run, { type: 'state_updated', view: buildView(run, characterId) })
  }
  run.timer = setTimeout(() => advanceClauseOrEnd(run), 800)
}

function advanceClauseOrEnd(run: RunState) {
  clearTimer(run)
  if (run.clauseIndex + 1 >= SCRIPT.length) {
    run.phase = 'ENDED'
    broadcast(run, {
      type: 'run_ended',
      outcome: 'complete',
      summaryPlain: 'The party presses on beyond the still water, scenario complete.',
    })
    return
  }
  run.clauseIndex += 1
  presentClause(run)
}

export function createMockGameClient(): GameClient {
  let currentRunId: string | null = null
  let currentCharacterId: string | null = null
  let currentListener: ((e: ServerEvent) => void) | null = null

  return {
    async createRun(body: CreateRunRequest): Promise<CreateRunResponse> {
      runCounter += 1
      const runId = `run-${runCounter}`
      const run: RunState = {
        runId,
        clauseIndex: 0,
        phase: 'PRESENT',
        characters: new Map(),
        storyLog: [],
        deadline: null,
        droppedItems: [],
        inputStates: new Map(),
        claims: new Map(),
        listeners: new Set(),
        timer: null,
      }
      runs.set(runId, run)
      void body
      return { runId, wsUrl: `mock://${runId}` }
    },

    async joinRun(runId: string, body: JoinRunRequest): Promise<JoinRunResponse> {
      const run = runs.get(runId)
      if (!run) throw new RestError(404, { message: 'unknown run' })
      characterCounter += 1
      const characterId = `char-${characterCounter}`
      run.characters.set(characterId, makeCharacterSheet(characterId, body.name, body.characterClass))
      run.inputStates.set(characterId, 'waiting')
      currentRunId = runId
      currentCharacterId = characterId
      return { characterId }
    },

    async getState(runId: string): Promise<PlayerView> {
      const run = runs.get(runId)
      if (!run) throw new RestError(404, { message: 'unknown run' })
      if (!currentCharacterId) throw new RestError(400, { message: 'not joined' })
      return buildView(run, currentCharacterId)
    },

    async submitAction(runId: string, clauseIndex: number, body: SubmitActionRequest): Promise<SubmitActionResponse> {
      const run = runs.get(runId)
      if (!run) throw new RestError(404, { message: 'unknown run' })
      if (run.phase !== 'WINDOW' || clauseIndex !== run.clauseIndex) {
        throw new RestError(409, { accepted: false, reason: 'window closed' })
      }
      run.inputStates.set(body.characterId, 'submitted')
      emitInputStatus(run)
      maybeAdvanceFromWindow(run)
      return { accepted: true, terminalState: 'SUBMITTED' }
    },

    async pass(runId: string, clauseIndex: number, body: PassRequest): Promise<PassResponse> {
      const run = runs.get(runId)
      if (!run) throw new RestError(404, { message: 'unknown run' })
      if (run.phase !== 'WINDOW' || clauseIndex !== run.clauseIndex) {
        throw new RestError(409, { accepted: false, reason: 'window closed' })
      }
      run.inputStates.set(body.characterId, 'passed')
      emitInputStatus(run)
      maybeAdvanceFromWindow(run)
      return { terminalState: 'PASSED' }
    },

    async claimLoot(runId: string, itemId: string, body: ClaimLootRequest): Promise<ClaimLootResponse> {
      const run = runs.get(runId)
      if (!run) throw new RestError(404, { message: 'unknown run' })
      if (run.phase !== 'LOOT' || !run.claims.has(itemId)) {
        throw new RestError(409, { claimed: false, reason: 'already_resolved' })
      }
      const claimants = run.claims.get(itemId)!
      if (!claimants.includes(body.characterId)) claimants.push(body.characterId)
      return { claimed: true }
    },

    connect(runId, _wsUrl, onEvent, onStatusChange) {
      const run = runs.get(runId)
      if (!run) throw new Error('unknown run')
      currentListener = onEvent
      run.listeners.add(onEvent)
      onStatusChange?.(true)
      if (run.phase === 'PRESENT' && run.storyLog.length === 0 && !run.timer) {
        presentClause(run)
      }
      return () => {
        run.listeners.delete(onEvent)
        onStatusChange?.(false)
      }
    },

    sendDiscussion(text) {
      if (!currentRunId || !currentCharacterId || !currentListener) return
      const run = runs.get(currentRunId)
      if (!run) return
      const self = run.characters.get(currentCharacterId)
      broadcast(run, {
        type: 'discussion_message',
        fromCharacterId: currentCharacterId,
        name: self?.name ?? 'unknown',
        text,
        at: new Date().toISOString(),
      })
    },
  }
}
