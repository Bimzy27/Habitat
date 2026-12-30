import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import type { Habit, State } from '../lib/types'
import { get, set } from '../lib/store'
import { clock, ends, isRunning, leftOf, pause, settle, start } from '../lib/timer'
import { allowReminders, scheduleReminders } from '../lib/reminders'
import { LAB } from '../lib/lab'
import { sfx } from '../lib/sound'
import { toast } from './ui'
import { tr } from '../lib/words'

/** Starts or pauses the timer of a habit. The phone is told at once, because it is often put away right after. */
export async function press(h: Habit) {
  const go = !isRunning(get(), h.id); sfx('logged'); set(s => go ? start(s, h.id) : pause(s, h.id))
  if (LAB) return
  if (go) await allowReminders().catch(() => false)
  scheduleReminders(get()).catch(() => {})
}
/** Shows the page again every second, only while something is running and somebody looks. */
export function useSeconds(on: boolean) {
  const [, beat] = useState(0)
  useEffect(() => { if (!on) return; const h = setInterval(() => { if (!document.hidden) beat(n => n + 1) }, 1000); return () => clearInterval(h) }, [on])
}
/** The time left, with a sign for what a tap does. */
export function TimerButton({ s, h }: { s: State; h: Habit }) {
  const runs = isRunning(s, h.id), Sign = runs ? Pause : Play
  return <button className={'clock' + (runs ? ' on' : '')} aria-label={runs ? tr('Pause the timer, {name}', { name: h.name }) : tr('Start the timer, {name}', { name: h.name })} onClick={() => press(h)}><Sign size={16} fill="currentColor" strokeWidth={runs ? 0 : 2} aria-hidden /><span role="timer" aria-live="off">{clock(leftOf(s, h))}</span></button>
}
/** Finishes habits whose time is up, on any page and also when that was while the app was closed. */
export function TimeKeeper({ s }: { s: State }) {
  useEffect(() => {
    if (!Object.keys(s.timers).length) return
    let h: ReturnType<typeof setTimeout>
    const look = () => {
      clearTimeout(h); const n = settle(get()); if (n.s !== get()) set(() => n.s)
      if (n.done.length) { sfx('done'); toast(n.done.map(x => tr('Time is up: {name}', { name: x.name })).join(' · ')) }
      const next = ends(get()); if (next.length) h = setTimeout(look, Math.min(60_000, Math.max(50, Math.min(...next.map(x => x.at)) - Date.now())))
    }
    look(); document.addEventListener('visibilitychange', look)
    return () => { clearTimeout(h); document.removeEventListener('visibilitychange', look) }
  }, [s.timers, s.habits, s.logs])
  return null
}
