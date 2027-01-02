import type { DateKey, Schedule } from './types'
import { addDays, DAY_NAMES, range, toDate, weekday, weekStart } from './dates'
import { list, tr } from './words'

/** How often a habit comes round, and what follows from that alone. What was done is in streaks.ts. */

/** Older versions read a rhythm they do not know as set days, so it carries all of them. There it is simply every day, and nothing breaks. */
const ALL = [0, 1, 2, 3, 4, 5, 6]
export const every = (n: number, from: DateKey): Schedule => ({ type: 'every', n: Math.min(90, Math.max(2, Math.round(n))), from, days: ALL })
export const monthly = (times: number): Schedule => ({ type: 'monthly', times: Math.min(27, Math.max(1, Math.round(times))), days: ALL })
export const dates = (l: number[]): Schedule => ({ type: 'dates', dates: [...new Set(l)].sort((a, b) => a - b), days: ALL })

export const monthStart = (d: DateKey): DateKey => d.slice(0, 8) + '01'
export const monthEnd = (d: DateKey): DateKey => addDays(monthStart(addDays(monthStart(d), 31)), -1)
/** A goal of so many times: in which days it has to be reached. Null for a rhythm that names its days. */
export type Goal = Extract<Schedule, { times: number }>
export const isGoal = (x: Schedule): x is Goal => x.type === 'weekly' || x.type === 'monthly'
export const spanOf = (x: Goal, d: DateKey): [from: DateKey, to: DateKey] => x.type === 'weekly' ? [weekStart(d), addDays(weekStart(d), 6)] : [monthStart(d), monthEnd(d)]
/** What one kept week or month is worth as days of a streak. A month counts as a week for each time it asks for, never more than four, or one tick would be a streak of thirty days. */
export const daysIn = (x: Schedule) => x.type === 'weekly' ? 7 : x.type === 'monthly' ? Math.min(28, 7 * x.times) : 1

/** About how often a rhythm comes round in a week or a month. */
export function timesIn(x: Schedule, type: Goal['type']) {
  const day = x.type === 'daily' ? 1 : x.type === 'days' ? x.days.length / 7 : x.type === 'weekly' ? x.times / 7 : x.type === 'every' ? 1 / x.n : (x.type === 'dates' ? x.dates.length : x.times) / 30
  return Math.max(1, Math.floor(day * (type === 'weekly' ? 7 : 30) + .01))
}

const between = (a: DateKey, b: DateKey) => Math.round((+toDate(b) - +toDate(a)) / 86_400_000)
/** Whether a day belongs to the rhythm. Any day can serve a goal of so many times. In a month without the 31st its last day stands in. */
export function falls(x: Schedule, d: DateKey): boolean {
  if (x.type === 'days') return x.days.includes(weekday(d))
  if (x.type === 'every') return between(x.from, d) % x.n === 0
  if (x.type === 'dates') { const n = +d.slice(8); return x.dates.includes(n) || x.dates.some(y => y > n) && d === monthEnd(d) }
  return true
}
/** The next days it falls on, from a day on. */
export const nextDays = (x: Schedule, from: DateKey, n: number) => { const l: DateKey[] = []; for (let d = from, i = 0; l.length < n && i < 400; d = addDays(d, 1), i++) if (falls(x, d)) l.push(d); return l }
/** The last day of a goal by which it can still be reached: from then on every day is needed. */
export const isLate = (x: Goal, had: number, d: DateKey) => range(d, spanOf(x, d)[1]).length <= x.times - had
/** Spread evenly over the month, this day is where the next time would come. So a reminder comes as often as the goal asks, not every day. */
export const isTurn = (x: Goal, had: number, d: DateKey) => { const [from, to] = spanOf(x, d), len = range(from, to).length, n = range(from, d).length, by = (k: number) => Math.floor(k * x.times / len); return by(n) > by(n - 1) && had < by(n) }

export function often(x: Schedule): string {
  switch (x.type) {
    case 'weekly': return tr('{n} time a week|{n} times a week', { n: x.times })
    case 'monthly': return tr('{n} time a month|{n} times a month', { n: x.times })
    case 'every': return tr('Every {n} day|Every {n} days', { n: x.n })
    case 'dates': return x.dates.length ? tr('Each month on day {days}|Each month on days {days}', { n: x.dates.length, days: list(x.dates.map(String)) }) : ''
    case 'days': if (x.days.length < 7) return x.days.map(d => DAY_NAMES[d]).join(', ')
  }
  return tr('Every day')
}
