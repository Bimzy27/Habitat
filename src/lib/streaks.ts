import type { DateKey, Habit, Rules, State } from './types'
import { addDays, range, today as now, weekday, weekStart } from './dates'

/** The habit as it was on a day. Whoever changes a habit keeps the days before under the rules they were lived by. */
export const on = (h: Habit, d: DateKey): Habit => { const p = h.past?.find(p => d <= p.to); return p ? { ...h, schedule: p.schedule, target: p.target, source: p.source, past: undefined } : h }
const rules = (h: Rules) => JSON.stringify([h.schedule, h.target, h.source])

/** What the synced data says about a habit on a day, before any hand-entered value. */
export function autoValue(s: State, habit: Habit, d: DateKey): number {
  const h = on(habit, d), src = h.source
  switch (src.kind) {
    case 'app': {
      if (src.watch) return 0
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
export const isDone = (s: State, h: Habit, d: DateKey) => valueOn(s, h, d) >= on(h, d).target
export const isAuto = (s: State, h: Habit, d: DateKey) => s.logs[d]?.[h.id] === undefined && autoValue(s, h, d) >= on(h, d).target

/** How much one press of a counter adds. */
export const stepOf = (h: Habit) => h.target >= 1000 ? 500 : h.target >= 100 ? 10 : 1

export const isDue = (habit: Habit, d: DateKey) => { const { schedule: x } = on(habit, d); return x.type !== 'days' || x.days.includes(weekday(d)) }

/** Whether a day still asks for a habit: it is planned, and if it is so many times a week, this week's goal is not reached yet or this day is part of it. Everything that counts the habits of a day or calls for one goes by this. */
export const wanted = (s: State, habit: Habit, d: DateKey) => { const { schedule: x } = on(habit, d); return isDue(habit, d) && (x.type !== 'weekly' || isDone(s, habit, d) || weekCount(s, habit, weekStart(d)) < x.times) }

export function firstDay(s: State, h: Habit): DateKey {
  let first = h.created
  const see = (d: DateKey) => { if (d < first) first = d }
  for (const d in s.logs) if (s.logs[d][h.id] !== undefined) see(d)
  for (const { source } of [h, ...h.past ?? []]) {
    if (source.kind === 'app' && !source.watch) Object.keys(s.appUsage[source.packageName] ?? {}).forEach(see)
    if (source.kind === 'workout') s.workouts.forEach(w => see(w.date))
    if (source.kind === 'steps') Object.keys(s.daily).forEach(see)
    if (source.kind === 'food') s.foods.forEach(f => see(f.date))
  }
  return first
}

/**
 * Saves a changed habit. The new rules start today: earlier days keep the old ones, so linking an app, taking the link off or raising a goal
 * costs no streak, and lowering a goal wins none. What was already done today stays done.
 */
export function change(s: State, next: Habit, today = now()): State {
  const old = s.habits.find(h => h.id === next.id)
  if (!old) return { ...s, habits: [...s.habits, next] }
  let past = old.past ?? [], logs = s.logs
  if (rules(old) !== rules(next)) {
    const yesterday = addDays(today, -1), last = past.at(-1)
    if (last?.to === yesterday) { if (rules(last) === rules(next)) past = past.slice(0, -1) } // changed twice in a day, or changed back
    else if (firstDay(s, old) < today) past = [...past, { to: yesterday, schedule: old.schedule, target: old.target, source: old.source }]
  }
  const h: Habit = { ...next, past: past.length ? past : undefined }, after = { ...s, habits: s.habits.map(x => x.id === h.id ? h : x) }
  if (JSON.stringify(old.source) !== JSON.stringify(h.source)) {
    const { [h.id]: hand, ...rest } = logs[today] ?? {}
    // A half-finished count by hand would otherwise keep the new source from being read today.
    if (isDone(s, old, today)) { if (!isDone(after, h, today)) logs = { ...logs, [today]: { ...logs[today], [h.id]: h.target } } } else if (hand !== undefined && h.source.kind !== 'manual') logs = { ...logs, [today]: rest }
  }
  return { ...after, logs }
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
      // A week from before the goal was changed is held to the goal it had.
      const was = on(h, w).schedule, times = was === h.schedule ? h.schedule.times : was.type === 'weekly' ? was.times : Math.min(h.schedule.times, was.type === 'days' ? was.days.length : 7)
      if (days.length >= times) { run.push(...days); current++ }
      else if (inProgress || days.length + week.filter(d => !done(d) && kept(d)).length >= times) run.push(...days)
      else { close(); if (days.length) runs.push(days); current = 0 }
      best = Math.max(best, current)
    }
    close()
    return { current, best, unit: 'week', runs }
  }

  // Days from when it was still a number of times a week only break the streak once a whole week went by without it.
  const due = (d: DateKey) => on(h, d).schedule.type === 'weekly' ? !range(addDays(d, -6), d).some(done) : isDue(h, d)
  for (const d of range(first, today)) {
    if (done(d)) { run.push(d); current++ }
    else if (due(d) && d !== today && !kept(d)) { close(); current = 0 }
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
