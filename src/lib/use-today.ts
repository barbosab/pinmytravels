import { useEffect, useState } from 'react'
import { localToday } from './dates'

/** Today in the viewer's time zone, after hydration; the server's date before, so the first render matches. */
export function useToday(serverToday: string): string {
  const [today, setToday] = useState(serverToday)
  useEffect(() => setToday(localToday()), [])
  return today
}
