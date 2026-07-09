import type {
  CreateRunRequest,
  CreateRunResponse,
  JoinRunRequest,
  JoinRunResponse,
  PlayerView,
  SubmitActionRequest,
  SubmitActionResponse,
  ActionRejectedResponse,
  PassRequest,
  PassResponse,
  ClaimLootRequest,
  ClaimLootResponse,
  ClaimLootRejectedResponse,
  ServerEvent,
} from '../contract/types'

export class RestError extends Error {
  constructor(
    public status: number,
    public body: ActionRejectedResponse | ClaimLootRejectedResponse | { message: string },
  ) {
    super('reason' in body ? body.reason : (body.message ?? 'request failed'))
  }
}

// Thin REST + WS surface mirroring contract.md exactly. No game logic here.
export interface GameClient {
  createRun(req: CreateRunRequest): Promise<CreateRunResponse>
  joinRun(runId: string, req: JoinRunRequest): Promise<JoinRunResponse>
  getState(runId: string): Promise<PlayerView>
  submitAction(runId: string, clauseIndex: number, req: SubmitActionRequest): Promise<SubmitActionResponse>
  pass(runId: string, clauseIndex: number, req: PassRequest): Promise<PassResponse>
  claimLoot(runId: string, itemId: string, req: ClaimLootRequest): Promise<ClaimLootResponse>

  // WS: subscribe to a run's real-time events. Returns an unsubscribe function.
  connect(runId: string, wsUrl: string, onEvent: (e: ServerEvent) => void, onStatusChange?: (connected: boolean) => void): () => void
  sendDiscussion(text: string): void
}
