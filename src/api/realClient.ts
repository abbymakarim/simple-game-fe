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
} from '../contract/types'
import type { GameClient } from './client'
import { RestError } from './client'

// Stopgap until the backend's WS frames match contract.md's flat, `type`-tagged
// shape: today it sends {event, data} envelopes with upper-cased per-player
// input states. Unwrap and normalize here; delete this once the backend aligns.
function unwrapServerEvent(raw: unknown): ServerEvent | null {
  if (typeof raw !== 'object' || raw === null) return null
  if ('type' in raw) return raw as ServerEvent // already contract-shaped

  const envelope = raw as { event?: string; data?: Record<string, unknown> }
  if (!envelope.event) return null
  const data = envelope.data ?? {}

  if (envelope.event === 'input_status' && Array.isArray(data.per)) {
    data.per = (data.per as { characterId: string; state: string }[]).map((p) => ({
      ...p,
      state: p.state.toLowerCase(),
    }))
  }

  return { type: envelope.event, ...data } as ServerEvent
}

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new RestError(res.status, json)
  return json as T
}

export function createRealGameClient(baseUrl: string): GameClient {
  let socket: WebSocket | null = null
  // Stopgap until the backend ships its token-based auth from contract.md:
  // the running dev server identifies "self" in GET /state via this query
  // param instead. Remove once real auth lands.
  let currentCharacterId: string | null = null

  return {
    createRun(body: CreateRunRequest) {
      return req<CreateRunResponse>('POST', `${baseUrl}/runs`, body)
    },
    async joinRun(runId, body: JoinRunRequest) {
      const res = await req<JoinRunResponse>('POST', `${baseUrl}/runs/${runId}/join`, body)
      currentCharacterId = res.characterId
      return res
    },
    getState(runId) {
      const query = currentCharacterId ? `?characterId=${encodeURIComponent(currentCharacterId)}` : ''
      return req<PlayerView>('GET', `${baseUrl}/runs/${runId}/state${query}`)
    },
    submitAction(runId, clauseIndex, body: SubmitActionRequest) {
      return req<SubmitActionResponse>('POST', `${baseUrl}/runs/${runId}/clauses/${clauseIndex}/action`, body)
    },
    pass(runId, clauseIndex, body: PassRequest) {
      return req<PassResponse>('POST', `${baseUrl}/runs/${runId}/clauses/${clauseIndex}/pass`, body)
    },
    claimLoot(runId, itemId, body: ClaimLootRequest) {
      return req<ClaimLootResponse>('POST', `${baseUrl}/runs/${runId}/loot/${itemId}/claim`, body)
    },

    connect(_runId, wsUrl, onEvent, onStatusChange) {
      const ws = new WebSocket(wsUrl)
      socket = ws
      ws.onopen = () => onStatusChange?.(true)
      ws.onclose = () => onStatusChange?.(false)
      ws.onerror = () => onStatusChange?.(false)
      ws.onmessage = (msg) => {
        try {
          const event = unwrapServerEvent(JSON.parse(msg.data))
          if (event) onEvent(event)
        } catch {
          // ignore malformed frames
        }
      }
      return () => {
        ws.close()
        if (socket === ws) socket = null
      }
    },

    sendDiscussion(text) {
      socket?.send(JSON.stringify({ type: 'discussion_send', text }))
    },
  }
}
