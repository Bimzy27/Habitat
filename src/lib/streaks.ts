import type { DateKey, Habit, State } from './types'
import { addDays, range, today as now, weekday, weekStart } from './dates'

/** What the synced data says about a habit on a day, before any hand-entered value. */
export function autoValue(s: State, h: Habit, d: DateKey): number {
  const src = h.source
  switch (src.kind) {
    case 'app': {
      const min = s.appUsage[src.packageName]?.[d] ?? 0
      return min >= src.minMinutes ? h.target : 0
    }
    case 'workout':
      return s.workouts.some(w => w.date === d && (src.group === 'any' || w.group === src.group)) ? h.target : 0
    case 'steps': return s.daily[d]?.steps ?? 0
    case 'food': return s.foods.some(f => f.date === d) ? h.target : 0
    default: return 0
  }
}
export const valueOn = (s: State, h: Habit, d: DateKey) => s.logs[d]?.[h.id] ?? autoValue(s, h, d)
export const isDone = (s: State, h: Habit, d: DateKey) => valueOn(s, h, d) >= h.target
export const isAuto = (s: State, h: Habit, d: DateKey) => s.logs[d]?.[h.id] === undefined && autoValue(s, h, d) >= h.target

/** How much one press of a counter adds. */
export const stepOf = (h: Habit) => h.target >= 1000 ? 500 : h.target >= 100 ? 10 : 1

export const isDue = (h: Habit, d: DateKey) => h.schedule.type !== 'days' || h.schedule.days.includes(weekday(d))

export function firstDay(s: State, h: Habit): DateKey {
  let first = h.created
  const see = (d: DateKey) => { if (d < first) first = d }
  for (const d in s.logs) if (s.logs[d][h.id] !== undefined) see(d)
  if (h.source.kind === 'app') Object.keys(s.appUsage[h.source.packageName] ?? {}).forEach(see)
  if (h.source.kind === 'workout') s.workouts.forEach(w => see(w.date))
  if (h.source.kind === 'steps') Object.keys(s.daily).forEach(see)
  if (h.source.kind === 'food') s.foods.forEach(f => see(f.date))
  return first
}

export interface StreakInfo { current: number; best: number; unit: 'day' | 'week'; runs: DateKey[][] }

/** A shield or a pause was spent on this day, so no streak breaks on it. */
export const isGuarded = (s: State, d: DateKey) => !!s.game.guards[d]

/**
 * Walks every day once. A run is a list of completed days joined by an unbroken streak.
 * Today never breaks a streak until it is over, and neither does the week in progress.
 * kept: days that break nothing although they were missed. They hold a streak together, but never make it longer.
 */
export function streakOf(h: Habit, done: (d: DateKey) => boolean, first: DateKey, today: DateKey, kept: (d: DateKey) => boolean = () => false): StreakInfo {
  const runs: DateKey[][] = []
  let run: DateKey[] = []
  const close = () => { if (run.length) runs.push(run); run = [] }
  let current = 0, best = 0

  if (h.schedule.type === 'weekly') {
    for (let w = weekStart(first); w <= today; w = addDays(w, 7)) {
      const week = range(w, addDays(w, 6)), days = week.filter(d => d <= today && done(d))
      const inProgress = addDays(w, 6) >= today
      if (days.length >= h.schedule.times) { run.push(...days); current++ }
      else if (inProgress || days.length + week.filter(d => !done(d) && kept(d)).length >= h.schedule.times) run.push(...days)
      else { close(); if (days.length) runs.push(days); current = 0 }
      best = Math.max(best, current)
    }
    close()
    return { current, best, unit: 'week', runs }
  }

  for (const d of range(first, today)) {
    if (done(d)) { run.push(d); current++ }
    else if (isDue(h, d) && d !== today && !kept(d)) { close(); current = 0 }
    best = Math.max(best, current)
  }
  close()
  return { current, best, unit: 'day', runs }
}

/** The streak as the person sees it, with missed days that a shield or a pause covers. */
export const streak = (s: State, h: Habit, t = now()) => streakOf(h, d => isDone(s, h, d), firstDay(s, h), t, d => isGuarded(s, d))
/** The streak from habits alone. Everything that gives Power, chests or a place on the leaderboard reads this one, so none of it can be bought. */
export const earnedStreak = (s: State, h: Habit, t = now()) => streakOf(h, d => isDone(s, h, d), firstDay(s, h), t)

export type DayMark = { state: 'done' | 'bridge'; left: boolean; right: boolean }
/** Per-day drawing instructions for the streak calendar. */
export function ribbon(runs: DateKey[][]): Map<DateKey, DayMark> {
  const m = new Map<DateKey, DayMark>()
  for (const r of runs) {
    const done = new Set(r), from = r[0], to = r[r.length - 1]
    for (const d of range(from, to)) m.set(d, { state: done.has(d) ? 'done' : 'bridge', left: d !== from, right: d !== to })
  }
  return m
}
export const weekCount = (s: State, h: Habit, w: DateKey) => range(w, addDays(w, 6)).filter(d => isDone(s, h, d)).length
