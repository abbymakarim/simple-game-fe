import { useState } from 'react'
import { useCountdown } from '../hooks/useCountdown'
import type { DroppedItem } from '../contract/types'

interface LootPanelProps {
  items: DroppedItem[]
  deadline: string | null
  onClaim: (itemId: string) => void
}

export function LootPanel({ items, deadline, onClaim }: LootPanelProps) {
  const remainingMs = useCountdown(deadline)
  const [claiming, setClaiming] = useState<Set<string>>(new Set())

  function claim(itemId: string) {
    setClaiming((prev) => new Set(prev).add(itemId))
    onClaim(itemId)
  }

  if (items.length === 0) return null

  return (
    <section className="panel loot-panel">
      <h2>
        Loot {remainingMs !== null && <span className="countdown">{Math.ceil(remainingMs / 1000)}s</span>}
      </h2>
      <ul className="loot-list">
        {items.map((item) => (
          <li key={item.itemId}>
            <span>{item.name}</span>
            <button disabled={claiming.has(item.itemId)} onClick={() => claim(item.itemId)}>
              {claiming.has(item.itemId) ? 'Claimed' : 'Claim'}
            </button>
          </li>
        ))}
      </ul>
      <p className="muted">The backend decides the owner; this only registers your claim.</p>
    </section>
  )
}
