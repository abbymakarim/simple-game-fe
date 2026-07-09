// Mirrors contract.md exactly. Do not add fields not present in the contract.

export type Phase = 'PRESENT' | 'WINDOW' | 'RESOLVING' | 'LOOT' | 'NARRATE' | 'ENDED'

export type ISO8601 = string

// ---- Sheets ----

export interface InventoryItem {
  itemId: string
  name: string
  type: string
}

export interface CharacterSheet {
  characterId: string
  name: string
  class: string
  stats: Record<string, unknown>
  personality: Record<string, unknown>
  status: Record<string, unknown>
  inventory: InventoryItem[]
}

export interface CharacterSheetPublic {
  characterId: string
  name: string
  class: string
  stats: Record<string, unknown>
  status: Record<string, unknown>
  // inventory visibility is a design choice; default: hidden. Omitted unless revealed.
  inventory?: InventoryItem[]
}

export interface StoryLogEntry {
  clauseIndex: number
  kind: 'scene' | 'narration'
  textPlain: string
}

export interface DroppedItem {
  itemId: string
  name: string
}

export interface PlayerView {
  runId: string
  clauseIndex: number
  phase: Phase
  self: CharacterSheet
  party: CharacterSheetPublic[]
  storyLog: StoryLogEntry[]
  window?: { deadline: ISO8601 }
  droppedItems?: DroppedItem[]
}

// ---- REST request/response bodies ----

export interface CreateRunRequest {
  mode: 'single' | 'multi'
  scenario: string
}

export interface CreateRunResponse {
  runId: string
  wsUrl: string
}

export interface JoinRunRequest {
  characterClass: string
  name: string
}

export interface JoinRunResponse {
  characterId: string
}

export interface SubmitActionRequest {
  characterId: string
  rawText: string
}

export interface SubmitActionResponse {
  accepted: true
  terminalState: 'SUBMITTED'
}

export interface ActionRejectedResponse {
  accepted: false
  reason: string
}

export interface PassRequest {
  characterId: string
}

export interface PassResponse {
  terminalState: 'PASSED'
}

export interface ClaimLootRequest {
  characterId: string
}

export interface ClaimLootResponse {
  claimed: true
}

export interface ClaimLootRejectedResponse {
  claimed: false
  reason: 'already_resolved'
}

// ---- WebSocket: server -> client events ----

export interface ClausePresentedEvent {
  type: 'clause_presented'
  clauseIndex: number
  beatContextLabel?: string
  scenePlain: string
}

export interface WindowOpenedEvent {
  type: 'window_opened'
  clauseIndex: number
  deadline: ISO8601
}

export interface InputStatusEvent {
  type: 'input_status'
  submitted: number
  total: number
  per: { characterId: string; state: 'waiting' | 'submitted' | 'passed' }[]
}

export interface ResolvingEvent {
  type: 'resolving'
  clauseIndex: number
}

export interface ClauseNarratedEvent {
  type: 'clause_narrated'
  clauseIndex: number
  narrationPlain: string
  stateSummary: unknown
}

export interface StateUpdatedEvent {
  type: 'state_updated'
  view: PlayerView
}

export interface LootWindowEvent {
  type: 'loot_window'
  items: DroppedItem[]
  deadline: ISO8601
}

export interface LootResolvedEvent {
  type: 'loot_resolved'
  itemId: string
  winnerCharacterId: string
}

export interface DiscussionMessageEvent {
  type: 'discussion_message'
  fromCharacterId: string
  name: string
  text: string
  at: ISO8601
}

export interface RunEndedEvent {
  type: 'run_ended'
  outcome: string
  summaryPlain: string
}

export interface ErrorEvent {
  type: 'error'
  code: string
  message: string
}

export type ServerEvent =
  | ClausePresentedEvent
  | WindowOpenedEvent
  | InputStatusEvent
  | ResolvingEvent
  | ClauseNarratedEvent
  | StateUpdatedEvent
  | LootWindowEvent
  | LootResolvedEvent
  | DiscussionMessageEvent
  | RunEndedEvent
  | ErrorEvent

// ---- WebSocket: client -> server events ----

export interface DiscussionSendEvent {
  type: 'discussion_send'
  text: string
}

export type ClientEvent = DiscussionSendEvent
