import { useEffect, useRef } from 'react'
import type { Phase, StoryLogEntry } from '../contract/types'

interface StoryBoardProps {
  storyLog: StoryLogEntry[]
  phase: Phase | null
}

export function StoryBoard({ storyLog, phase }: StoryBoardProps) {
  const logRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' })
  }, [storyLog.length])

  return (
    <section className="panel story-board">
      <h2>Story Board</h2>
      <div className="story-log" ref={logRef}>
        {storyLog.map((entry, i) => (
          <p key={i} className={`story-entry story-${entry.kind}`}>
            {entry.textPlain}
          </p>
        ))}
        {phase === 'RESOLVING' && <p className="story-resolving">resolving…</p>}
      </div>
    </section>
  )
}
