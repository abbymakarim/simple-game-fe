import type { CharacterSheet, CharacterSheetPublic, InputStatusEvent } from '../contract/types'

interface PlayersPanelProps {
  self: CharacterSheet
  party: CharacterSheetPublic[]
  inputStatus: InputStatusEvent | null
}

function statusFor(inputStatus: InputStatusEvent | null, characterId: string): string {
  const entry = inputStatus?.per.find((p) => p.characterId === characterId)
  return entry?.state ?? 'waiting'
}

export function PlayersPanel({ self, party, inputStatus }: PlayersPanelProps) {
  const all = [self, ...party]
  return (
    <section className="panel players-panel">
      <h2>Players</h2>
      <ul>
        {all.map((c) => (
          <li key={c.characterId} className={`player-row status-${statusFor(inputStatus, c.characterId)}`}>
            <span className="player-name">{c.name}</span>
            <span className="player-class">{c.class}</span>
            <span className="player-status">{statusFor(inputStatus, c.characterId)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
