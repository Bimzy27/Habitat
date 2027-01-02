import type { DateKey, Habit, State } from '../../lib/types'
import { addDays, range, weekday, weekStart } from '../../lib/dates'
import { earnedStreak, isDone, isDue, on, valueOn } from '../../lib/streaks'
import { smallOn } from './small'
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
    const deed = (part: number, extra: boolean): Deed => ({ id: h.id, name: h.name, kind: kindOf(h), part, extra, ...(h.schedule.type === 'weekly' && { times: h.schedule.times }) })
    if (h.schedule.type === 'weekly') {
      const times = h.schedule.times, did = isDone(s, h, d), before = range(weekStart(d), d).filter(x => isDone(s, now, x)).length
      return did ? before <= times ? [deed(1, true)] : [] : before < times ? [{ ...deed(0, true), ...(times - before <= 6 - weekday(d) ? { free: true } : {}) }] : []
    }
    if (!isDue(h, d)) return []
    return [deed(Math.min(1, Math.max(0, valueOn(s, h, d) / (h.target || 1))), false)]
  })
  if (!deeds.some(x => x.extra)) return deeds
  const week = asked(s, d); return deeds.map(x => ({ ...x, week }))
}
/** How much the week of this day asks for: the days with something planned, and each session of the weekly goals. */
function asked(s: State, d: DateKey) {
  const first = weekStart(d), l = s.habits.filter(h => !h.archived), sessions = l.reduce((a, h) => { const x = on(h, d).schedule; return a + (x.type === 'weekly' ? x.times : 0) }, 0)
  return sessions + range(first, addDays(first, 6)).filter(day => l.some(h => on(h, day).schedule.type !== 'weekly' && isDue(h, day))).length
}
/** From habits alone: a shield keeps the number a person sees, but fills no streak chest. */
export const streaksOf = (s: State, t?: DateKey): Streak[] => s.habits.filter(h => !h.archived).map(h => { const k = earnedStreak(s, h, t); return { id: h.id, name: h.name, best: k.best, unit: k.unit } })
