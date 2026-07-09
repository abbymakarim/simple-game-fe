import { useState } from 'react'
import type { DiscussionMessageEvent } from '../contract/types'

interface DiscussionBoxProps {
  messages: DiscussionMessageEvent[]
  onSend: (text: string) => void
}

export function DiscussionBox({ messages, onSend }: DiscussionBoxProps) {
  const [text, setText] = useState('')

  function submit() {
    if (!text.trim()) return
    onSend(text.trim())
    setText('')
  }

  return (
    <section className="panel discussion-box">
      <h2>Discussion <span className="muted">(out of character)</span></h2>
      <div className="discussion-log">
        {messages.map((m, i) => (
          <p key={i} className="discussion-entry">
            <strong>{m.name}:</strong> {m.text}
          </p>
        ))}
      </div>
      <div className="discussion-actions">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Table talk (never affects the story)"
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit()
          }}
        />
        <button onClick={submit} disabled={!text.trim()}>
          Send
        </button>
      </div>
    </section>
  )
}
