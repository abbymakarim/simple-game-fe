import { useState } from 'react'
import type { CharacterSheet, CharacterSheetPublic } from '../contract/types'

interface CharacterPanelProps {
  self: CharacterSheet
  party: CharacterSheetPublic[]
}

function renderRecord(record: Record<string, unknown>) {
  const entries = Object.entries(record)
  if (entries.length === 0) return <span className="muted">—</span>
  return (
    <dl className="stat-grid">
      {entries.map(([key, value]) => (
        <div key={key} className="stat-row">
          <dt>{key}</dt>
          <dd>{Array.isArray(value) ? value.join(', ') || '—' : String(value)}</dd>
        </div>
      ))}
    </dl>
  )
}

export function CharacterPanel({ self, party }: CharacterPanelProps) {
  const [peeking, setPeeking] = useState<string | null>(null)
  const peekTarget = party.find((p) => p.characterId === peeking) ?? null

  return (
    <section className="panel character-panel">
      <h2>Character</h2>
      <div className="sheet">
        <h3>{self.name}</h3>
        <p className="muted">{self.class}</p>
        {renderRecord(self.stats)}
        <h4>Inventory</h4>
        {self.inventory.length === 0 ? (
          <span className="muted">empty</span>
        ) : (
          <ul className="inventory-list">
            {self.inventory.map((item) => (
              <li key={item.itemId}>
                {item.name} <span className="muted">({item.type})</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {party.length > 0 && (
        <div className="party-peek">
          <h4>Party</h4>
          <ul className="party-list">
            {party.map((p) => (
              <li key={p.characterId}>
                <button
                  className="peek-button"
                  onClick={() => setPeeking(peeking === p.characterId ? null : p.characterId)}
                >
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
          {peekTarget && (
            <div className="sheet peek-sheet">
              <p className="muted">{peekTarget.class}</p>
              {renderRecord(peekTarget.stats)}
              <p className="muted">inventory hidden</p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
