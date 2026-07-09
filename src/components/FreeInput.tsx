import { useState } from 'react'
import { useCountdown } from '../hooks/useCountdown'
import type { Phase } from '../contract/types'

interface FreeInputProps {
  phase: Phase | null
  deadline: string | null
  onSubmit: (rawText: string) => void
  onPass: () => void
  error: string | null
}

function formatRemaining(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function FreeInput({ phase, deadline, onSubmit, onPass, error }: FreeInputProps) {
  const [text, setText] = useState('')
  const remainingMs = useCountdown(phase === 'WINDOW' ? deadline : null)
  const enabled = phase === 'WINDOW'
  const locked = phase === 'RESOLVING'

  function submit() {
    if (!text.trim()) return
    onSubmit(text.trim())
    setText('')
  }

  return (
    <section className="panel free-input">
      <div className="free-input-header">
        <h2>Action</h2>
        {enabled && remainingMs !== null && <span className="countdown">{formatRemaining(remainingMs)}</span>}
        {locked && <span className="countdown resolving">resolving…</span>}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={!enabled}
        placeholder={enabled ? 'What do you do?' : locked ? 'Locked while resolving…' : 'Waiting for the window to open…'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
          }
        }}
      />
      <div className="free-input-actions">
        <button disabled={!enabled || !text.trim()} onClick={submit}>
          Submit
        </button>
        <button disabled={!enabled} onClick={onPass}>
          Pass
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
    </section>
  )
}
