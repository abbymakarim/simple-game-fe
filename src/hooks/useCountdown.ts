import { useEffect, useState } from 'react'

// Display-only: renders time remaining toward a server-issued deadline.
// Never used as a source of authority — purely presentational.
export function useCountdown(deadline: string | null): number | null {
  const [remainingMs, setRemainingMs] = useState<number | null>(
    deadline ? Math.max(0, new Date(deadline).getTime() - Date.now()) : null,
  )

  useEffect(() => {
    if (!deadline) {
      setRemainingMs(null)
      return
    }
    const tick = () => setRemainingMs(Math.max(0, new Date(deadline).getTime() - Date.now()))
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [deadline])

  return remainingMs
}
