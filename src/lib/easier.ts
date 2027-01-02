import type { Habit, State } from './types'
import { addDays, range, today as now, weekStart } from './dates'
import { change, firstDay, isDone, isDue, isFree, stepOf, weekCount } from './streaks'

/** A habit that hardly ever gets done is mostly too big. After two weeks of that the person is asked once whether to make it smaller, and never again for the same habit. */
const DAYS = 14, LEAST = 1 / 3
/** Kept less than a third of what it asked for in the last two weeks, under the rules it has now. */
export function failing(s: State, h: Habit, t = now()): boolean {
  if (h.archived || h.eased || firstDay(s, h) > addDays(t, -DAYS) || (h.past?.at(-1)?.to ?? '') > addDays(t, -DAYS)) return false
  if (h.schedule.type === 'weekly') { const weeks = [2, 1].map(n => addDays(weekStart(t), -7 * n)); return firstDay(s, h) <= weeks[0] && !weeks.some(w => range(w, addDays(w, 6)).some(d => isFree(s, h, d))) && weeks.reduce((a, w) => a + weekCount(s, h, w), 0) < weeks.length * h.schedule.times * LEAST }
  const due = range(addDays(t, -DAYS), addDays(t, -1)).filter(d => isDue(h, d) && !isFree(s, h, d))
  return due.length >= 4 && due.filter(d => isDone(s, h, d)).length < due.length * LEAST
}
export const toEase = (s: State, t = now()) => s.habits.find(h => failing(s, h, t)) ?? null

export type Ease = { how: 'half' | 'fewer'; habit: Habit }
/** Half the amount, and fewer days, where there is something to halve. */
export function easier(h: Habit): Ease[] {
  const list: Ease[] = [], src = h.source, x = h.schedule
  if (src.kind === 'app' && !src.watch && src.minMinutes > 1) list.push({ how: 'half', habit: { ...h, source: { ...src, minMinutes: Math.ceil(src.minMinutes / 2) } } })
  else if (h.target > 1) { const step = h.timer || h.target < 100 ? 1 : stepOf(h); list.push({ how: 'half', habit: { ...h, target: Math.max(1, Math.ceil(h.target / 2 / step) * step) } }) }
  const times = x.type === 'daily' ? 3 : Math.ceil((x.type === 'days' ? x.days.length : x.times) / 2)
  if (x.type === 'daily' || (x.type === 'days' ? x.days.length : x.times) > 1) list.push({ how: 'fewer', habit: { ...h, schedule: { type: 'weekly', times } } })
  return list
}
/** The answer, whichever it was. null leaves the habit as it is. */
export const ease = (s: State, h: Habit, to: Habit | 'rest' | null, t = now()): State => change(s, { ...(to && to !== 'rest' ? to : h), ...(to === 'rest' && { archived: true }), eased: t }, t)
