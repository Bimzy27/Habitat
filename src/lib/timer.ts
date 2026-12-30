import type { DateKey, Habit, State, Timer } from './types'
import { today } from './dates'
import { isDone, on, valueOn } from './streaks'

/**
 * Habits that are timed. Only the start of a running timer is saved, so it goes on while the app is closed: whoever opens it again after the time
 * is up finds the habit done. A pause writes the minutes into the log like any other amount, and the next start goes on from there.
 * A timer belongs to the day it was started on, also past midnight, and to the device it was started on (timers are not synced).
 */
export const timed = (h: Habit) => !!h.timer && h.source.kind === 'manual'
const MIN = 60_000, HOLD = 3 * 60 * MIN // so long after midnight a paused timer can still go on for the day before
/** Its timer, running or paused after midnight. */
export const timerOf = (s: State, id: string, now = Date.now()): Timer | undefined => { const t = s.timers[id]; return t && (t.since !== undefined || now - (t.held ?? 0) < HOLD) ? t : undefined }
export const isRunning = (s: State, id: string) => s.timers[id]?.since !== undefined
/** Milliseconds left until the habit is done. */
export function leftOf(s: State, h: Habit, now = Date.now()): number {
  const t = timerOf(s, h.id, now), d = t?.d ?? today()
  return Math.max(0, (on(h, d).target - valueOn(s, h, d)) * MIN - (t?.since === undefined ? 0 : Math.max(0, now - t.since)))
}
const without = (s: State, id: string): State => { const { [id]: _, ...timers } = s.timers; return { ...s, timers } }
const write = (s: State, d: DateKey, id: string, v: number): State => ({ ...s, logs: { ...s.logs, [d]: { ...s.logs[d], [id]: v } } })

export function start(s: State, id: string, now = Date.now()): State {
  const h = s.habits.find(x => x.id === id); if (!h || !timed(h) || isRunning(s, id)) return s
  const d = timerOf(s, id, now)?.d ?? today()
  return isDone(s, h, d) ? s : { ...s, timers: { ...s.timers, [id]: { d, since: now } } }
}
export function pause(s: State, id: string, now = Date.now()): State {
  const h = s.habits.find(x => x.id === id), t = s.timers[id]; if (!h || t?.since === undefined) return s
  const goal = on(h, t.d).target, left = leftOf(s, h, now), n = write(without(s, id), t.d, id, left ? Math.max(valueOn(s, h, t.d), Math.floor((goal - left / MIN) * 100) / 100) : goal)
  return left && t.d !== today() ? { ...n, timers: { ...n.timers, [id]: { d: t.d, held: now } } } : n
}
/** Finishes every habit whose time is up, and lets go of timers nobody can see any more. done: the habits that were finished by this. */
export function settle(s: State, now = Date.now()): { s: State; done: Habit[] } {
  const done: Habit[] = []; let n = s
  for (const id in s.timers) {
    const h = s.habits.find(x => x.id === id), t = s.timers[id]
    if (!h) n = without(n, id)
    else if (t.since === undefined) { if (!timerOf(s, id, now)) n = without(n, id) }
    else if (isDone(s, h, t.d)) n = without(n, id) // finished by hand or on another device
    else if (!leftOf(s, h, now)) { n = pause(n, id, now); done.push(h) }
    else if (h.archived || !timed(h)) n = pause(n, id, now)
  }
  return { s: n, done }
}
/** When the running timers are up. */
export const ends = (s: State, now = Date.now()) => s.habits.filter(h => !h.archived && timed(h) && isRunning(s, h.id)).map(h => ({ h, at: now + leftOf(s, h, now) }))
/** Time left as on a clock: 24:59, or 1:05:00. */
export const clock = (ms: number) => { const x = Math.ceil(ms / 1000), h = Math.floor(x / 3600), m = Math.floor(x / 60) % 60, two = (n: number) => String(n).padStart(2, '0'); return (h ? `${h}:${two(m)}` : m) + ':' + two(x % 60) }
