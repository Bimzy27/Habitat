import type { DateKey, Habit, State } from '../../lib/types'
import { addDays, keyOf } from '../../lib/dates'
import { isDone, isDue, isSkipped, on, streak } from '../../lib/streaks'
import { bank, settle, view } from './game'
import { deedsOn, streaksOf } from './signals'
import type { Glimpse } from './since'

/** Whether somebody comes back after two days or more without the app and without a habit. Then the report begins with a welcome. */
export function cameBack(s: State, was: Glimpse, day: DateKey): boolean {
  const gone = [1, 2].map(n => addDays(day, -n)); return !!s.game.start && was.start === s.game.start && was.day < gone[0] && s.game.start <= gone[1] && gone.every(d => !s.game.days[d]?.e)
}
/** The longest streaks there ever were, the best first. What is still held, by rest or a pause, says so. */
export const proud = (s: State, day: DateKey) => s.habits.filter(h => !h.archived).map(h => ({ h, k: streak(s, h, day) })).filter(x => x.k.best > 1).sort((a, b) => b.k.best * (b.k.unit === 'week' ? 7 : 1) - a.k.best * (a.k.unit === 'week' ? 7 : 1)).slice(0, 3)
/** What the next open habit of today would do, played through with the real rules: how many times the Power he has now, and how many waves. */
export function oneHabit(s: State, now: number): { h: Habit; times: number; waves: number } | null {
  const day = keyOf(new Date(now)), h = s.habits.find(h => !h.archived && isDue(h, day) && !isDone(s, h, day) && !isSkipped(s, h, day)); if (!h || !s.game.start) return null
  const at = (x: State) => { const g = settle(x.game, d => deedsOn(x, d), day, now), v = view(bank(g, now).game, streaksOf(x, day), day); return { power: v.power, wave: v.wave } }
  const a = at(s), b = at({ ...s, logs: { ...s.logs, [day]: { ...s.logs[day], [h.id]: on(h, day).target } } }); return { h, times: b.power / a.power, waves: b.wave - a.wave }
}
