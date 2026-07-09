import { useState } from 'react'
import { Lobby } from './components/Lobby'
import { Game } from './components/Game'
import type { Identity } from './hooks/useGame'

export default function App() {
  const [identity, setIdentity] = useState<Identity | null>(null)

  return identity ? <Game identity={identity} /> : <Lobby onReady={setIdentity} />
}
