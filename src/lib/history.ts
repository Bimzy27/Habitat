import type { DateKey, Habit, State } from './types'
import { addDays, range, today as now, weekday, weekStart } from './dates'
import { countIn, isDone, isDue, isFree, isSkipped, on, slipped, valueOn } from './streaks'
import { isGoal, monthEnd, monthStart, spanOf } from './rhythm'
import { num } from './words'

/** How a habit went, for its own page, Trends and the table to take along. Only for a person to read: nothing of the game comes from here. */

/** The day it began: when it was made, or earlier if a day before that was filled in. What an app or the phone knew from before does not count against it. */
export function began(s: State, h: Habit): DateKey { let d = h.created; for (const x in s.logs) if (x < d && s.logs[x][h.id] !== undefined && isDone(s, h, x)) d = x; return d }

/**
 * What a day looks like on the calendar of a habit. `off`: nothing was planned. `open`: today, still to come. Of a goal of so many times no single day is ever missed.
 * shield: missed, and a shield holds the streak.
 */
export type Mark = 'kept' | 'skip' | 'rest' | 'shield' | 'slip' | 'missed' | 'open' | 'off'
export function markOf(s: State, h: Habit, d: DateKey, first = began(s, h), t = now()): Mark {
  if (isDone(s, h, d)) return 'kept'
  if (d < first || d > t) return 'off'
  if (isSkipped(s, h, d)) return 'skip'
  if (isFree(s, h, d)) return 'rest'
  if (isGoal(on(h, d).schedule) || !isDue(h, d)) return 'off'
  if (slipped(s, h, d)) return 'slip'
  return d === t ? 'open' : s.game.guards[d] ? 'shield' : 'missed'
}

/** k of n planned days were kept. */
export interface Rate { k: number; n: number }
export const shareOf = ({ k, n }: Rate) => n ? k / n : null
/** In whole percent. Only a clean record is 100, and only an empty one 0. */
export const percent = (r: Rate) => { const x = shareOf(r) ?? 0; return x === 0 || x === 1 ? x * 100 : Math.min(99, Math.max(1, Math.round(x * 100))) }
export const pctOf = (r: Rate) => `${num(percent(r))}%`
const plus = (a: Rate, b: Rate): Rate => ({ k: a.k + b.k, n: a.n + b.n })

/**
 * How much of what was planned between two days was kept. Days nothing was planned for, skipped days and rest are left out, and so is today while it is open.
 * A goal of so many times counts its times instead: more than it asks for adds nothing, and a week or month that is still running counts only for what was done in it.
 * A week belongs to the month its Thursday is in. What is asked about a single week leaves goals for a month out (`weeks`).
 */
export function rateOf(s: State, h: Habit, from: DateKey, to: DateKey, { t = now(), first = began(s, h), weeks = false } = {}): Rate {
  let r: Rate = { k: 0, n: 0 }; const a = from > first ? from : first, b = to < t ? to : t
  for (let d = a; d <= b;) {
    const x = on(h, d).schedule
    if (!isGoal(x)) { const m = markOf(s, h, d, first, t); if (isDue(h, d) && m !== 'off' && m !== 'skip' && m !== 'rest' && m !== 'open') r = plus(r, { k: m === 'kept' ? 1 : 0, n: 1 }); d = addDays(d, 1); continue }
    const [w, e] = spanOf(x, d), mid = x.type === 'weekly' ? addDays(w, 3) : e, at = mid < t ? mid : t
    if ((at >= from || from <= first) && at <= to && !(weeks && x.type === 'monthly')) {
      const all = range(w, e), had = Math.min(x.times, countIn(s, h, d, x)), able = all.filter(y => y >= first && (isDone(s, h, y) || !isFree(s, h, y))).length
      r = plus(r, { k: had, n: e >= t ? had : Math.max(had, Math.min(x.times, able)) })
    }
    d = addDays(e, 1)
  }
  return r
}
export const rateAll = (s: State, hs: Habit[], from: DateKey, to: DateKey, o: { t?: DateKey; weeks?: boolean } = {}) => hs.reduce((a, h) => plus(a, rateOf(s, h, from, to, o)), { k: 0, n: 0 })
export const lately = (s: State, h: Habit, t = now()) => rateOf(s, h, addDays(t, -29), t, { t })
export const ever = (s: State, h: Habit, t = now()) => rateOf(s, h, began(s, h), t, { t })

export const thisMonth = (s: State, hs: Habit[], t = now()) => rateAll(s, hs, monthStart(t), monthEnd(t), { t })
export const lastMonth = (s: State, hs: Habit[], t = now()) => { const e = addDays(monthStart(t), -1); return rateAll(s, hs, monthStart(e), e, { t }) }
/** The last weeks, oldest first, each by its Monday. */
export const byWeek = (s: State, hs: Habit[], n: number, t = now()) => Array.from({ length: n }, (_, i) => addDays(weekStart(t), (i + 1 - n) * 7)).map(w => ({ w, r: rateAll(s, hs, w, addDays(w, 6), { t, weeks: true }) }))

/** Kept and planned for each day of the week, Monday first. Goals of so many times name no days, so they stay out. */
export function byWeekday(s: State, hs: Habit[], from: DateKey, t = now()): Rate[] {
  const l: Rate[] = Array.from({ length: 7 }, () => ({ k: 0, n: 0 }))
  for (const h of hs) { const first = began(s, h); for (const d of range(from > first ? from : first, t)) { if (isGoal(on(h, d).schedule) || !isDue(h, d)) continue; const m = markOf(s, h, d, first, t); if (m === 'open' || m === 'skip' || m === 'rest') continue; const x = l[weekday(d)]; x.n++; if (m === 'kept') x.k++ } }
  return l
}
/** The one day of the week that goes best: by the share that was kept, or by how often a goal of so many times was worked on. Null while there is too little to say, or when several are as good. */
export function bestWeekday(s: State, h: Habit, t = now()): number | null {
  const goal = isGoal(h.schedule), l = goal ? Array.from({ length: 7 }, () => ({ k: 0, n: 1 })) : byWeekday(s, [h], began(s, h), t)
  if (goal) for (const d of range(began(s, h), t)) if (isDone(s, h, d)) l[weekday(d)].k++
  const score = l.map(r => goal ? r.k : r.n >= 3 ? r.k / r.n : -1), top = Math.max(...score), at = score.flatMap((x, i) => x === top ? [i] : [])
  return top > 0 && at.length === 1 && (!goal || top >= 3) && score.filter(x => x >= 0).length > 1 ? at[0] : null
}

// ---- the table to take along
const cell = (x: string | number) => { const t = String(x); /* a spreadsheet would run what begins like a formula */ const s = /^[=+\-@\t]/.test(t) && typeof x === 'string' ? `'${t}` : t; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
/** One line for each habit and day since it began, in plain words every spreadsheet reads. In English, so that other programs know the columns whatever the language. */
export function table(s: State, t = now()): string {
  const SAYS: Record<Mark, string> = { kept: 'kept', skip: 'skipped', rest: 'rest', shield: 'missed (shield)', slip: 'slipped', missed: 'missed', open: 'open', off: 'not planned' }, rows: (string | number)[][] = [['date', 'habit', 'status', 'amount', 'goal', 'unit', 'note']]
  for (const h of s.habits) {
    const first = began(s, h)
    for (const d of range(first, t)) { const m = markOf(s, h, d, first, t), x = on(h, d), v = valueOn(s, h, d), note = s.notes[d]?.[h.id] ?? ''; if (m !== 'off' || v || note) rows.push([d, h.name, SAYS[m], Math.round(v * 100) / 100, x.target, h.unit ?? '', note]) }
  }
  return '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
