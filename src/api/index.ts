import type { GameClient } from './client'
import { createRealGameClient } from './realClient'
import { createMockGameClient } from './mockClient'

export type { GameClient } from './client'
export { RestError } from './client'

const useMock = import.meta.env.VITE_USE_MOCK === 'true'
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'

export const gameClient: GameClient = useMock ? createMockGameClient() : createRealGameClient(apiBaseUrl)
export const usingMock = useMock
