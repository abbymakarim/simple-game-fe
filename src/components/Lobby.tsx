import { useState } from 'react'
import { gameClient } from '../api'
import type { Identity } from '../hooks/useGame'

interface LobbyProps {
  onReady: (identity: Identity) => void
}

export function Lobby({ onReady }: LobbyProps) {
  const [mode, setMode] = useState<'single' | 'multi'>('single')
  const [scenario, setScenario] = useState('The Hollow Market')
  const [name, setName] = useState('Wren')
  const [characterClass, setCharacterClass] = useState('Scout')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleStart() {
    setBusy(true)
    setError(null)
    try {
      const { runId, wsUrl } = await gameClient.createRun({ mode, scenario })
      const { characterId } = await gameClient.joinRun(runId, { characterClass, name })
      onReady({ runId, wsUrl, characterId })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to start run')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="lobby">
      <h1>New Run</h1>
      <label>
        Mode
        <select value={mode} onChange={(e) => setMode(e.target.value as 'single' | 'multi')}>
          <option value="single">Single player</option>
          <option value="multi">Multiplayer</option>
        </select>
      </label>
      <label>
        Scenario
        <input value={scenario} onChange={(e) => setScenario(e.target.value)} />
      </label>
      <label>
        Character name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Class
        <input value={characterClass} onChange={(e) => setCharacterClass(e.target.value)} />
      </label>
      <button disabled={busy} onClick={handleStart}>
        {busy ? 'Starting…' : 'Start'}
      </button>
      {error && <p className="error-text">{error}</p>}
    </div>
  )
}
