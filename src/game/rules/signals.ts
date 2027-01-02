import type { DateKey, Habit, State } from '../../lib/types'
import { addDays, range, today as now, weekStart } from '../../lib/dates'
import { earnedStreak, isDone, isDue, isSkipped, on, slipped, type StreakInfo, valueOn } from '../../lib/streaks'
import { daysIn, isGoal, isLate, spanOf } from '../../lib/rhythm'
import { smallOn } from './small'
import { TUNING } from './tuning'
import type { Deed, Kind, Streak } from './types'

/** What a habit feels like in the fight. Only affects which power is cast, never how much it is worth. */
export function kindOf(h: Habit): Kind {
  const s = h.source
  if (s.kind === 'food') return 'food'
  if (s.kind === 'steps') return 'move'
  if (s.kind === 'workout') return s.group === 'stretch' ? 'stretch' : s.group === 'cardio' ? 'move' : 'gym'
  return ({ stretch: 'stretch', gym: 'gym', food: 'food', water: 'water', steps: 'move', bike: 'move', moon: 'rest' } as Record<string, Kind>)[h.icon] ?? 'focus'
}
/**
 * Turns the person's day into deeds. Food counts when it is logged. How much was eaten is never looked at,
 * and nothing past a goal is reported, so the game cannot reward eating less or training too much.
 */
export const deedsOn = (s: State, d: DateKey): Deed[] => [...habitsOn(s, d), ...smallOn(s.game, d)]
function habitsOn(s: State, d: DateKey): Deed[] {
  const deeds = s.habits.filter(h => !h.archived && (h.created <= d || s.logs[d]?.[h.id] !== undefined)).flatMap(now => {
    const h = on(now, d)
    const deed = (part: number, extra: boolean): Deed => ({ id: h.id, name: h.name, kind: kindOf(h), part, extra, ...(isGoal(h.schedule) && { times: h.schedule.times }), ...(h.schedule.type === 'monthly' && { month: true }), ...(part < 1 && slipped(s, h, d) && { slip: true }), ...(part < 1 && isSkipped(s, now, d) && { skip: true }) })
    const x = h.schedule
    if (isGoal(x)) { const before = range(spanOf(x, d)[0], d).filter(y => isDone(s, now, y)).length; return isDone(s, h, d) ? before <= x.times ? [deed(1, true)] : [] : before < x.times ? [{ ...deed(0, true), ...(!isLate(x, before, d) && { free: true }) }] : [] }
    if (!isDue(h, d)) return []
    return [deed(Math.min(1, Math.max(0, valueOn(s, h, d) / (h.target || 1))), false)]
  })
  if (!deeds.some(x => x.extra)) return deeds
  const week = asked(s, d); return deeds.map(x => ({ ...x, week }))
}
/** How much the week of this day asks for: the days with something planned, and each session of the weekly goals. So many times a month is spread over its weeks. */
function asked(s: State, d: DateKey) {
  const first = weekStart(d), l = s.habits.filter(h => !h.archived), sessions = l.reduce((a, h) => { const x = on(h, d).schedule; return a + (x.type === 'weekly' ? x.times : x.type === 'monthly' ? Math.ceil(x.times / 4) : 0) }, 0)
  return sessions + range(first, addDays(first, 6)).filter(day => l.some(h => !isGoal(on(h, day).schedule) && isDue(h, day))).length
}
/** From habits alone: a shield keeps the number a person sees, but fills no streak chest. */
export const streaksOf = (s: State, t?: DateKey): Streak[] => s.habits.filter(h => !h.archived).map(h => { const k = earnedStreak(s, h, t), back = rebuilt(h, k); return { id: h.id, name: h.name, best: k.best, unit: k.unit, per: k.per, ...(back.length && { back }) } })
/** Runs that came after a break. A week or month that reached its goal counts as the days it stands for. */
function rebuilt(h: Habit, { runs }: StreakInfo) {
  const back: NonNullable<Streak['back']> = [], goal = h.schedule
  const long = (r: DateKey[]) => { if (!isGoal(goal)) return r.length; const spans = new Map<DateKey, number>(); for (const d of r) { const k = spanOf(goal, d)[0]; spans.set(k, (spans.get(k) ?? 0) + 1) } return daysIn(goal) * [...spans].filter(([d, n]) => { const x = on(h, d).schedule; return n >= (x.type === goal.type ? x.times : 1) }).length }
  let was = 0; for (const r of runs) { const n = long(r); if (was && n) back.push({ from: r[0], n, was }); was = Math.max(was, n) }
  return back
}
/** What was done on the days before today that can still be ticked. What was done yesterday while today had not begun is in it too: the stage remembers what it has shown. */
export const lateDone = (s: State, t = now()) => range(addDays(t, -TUNING.backfillDays), addDays(t, -1)).flatMap(day => deedsOn(s, day).filter(d => d.part >= 1).map(d => ({ day, key: `${day}/${d.id}`, name: d.name, kind: d.kind })))
