import type { State } from './types'
import { streak } from './streaks'
import { addDays } from './dates'

/** A time it was asked: the day, and what it was about. */
export interface Asked { d: string; by: string }
/** At least this many days lie between the two times. */
const REST = 7
/**
 * Why somebody without an account should be asked to make one today, or '' when not. First after the chest of a first strong day or with a streak of three days, and once more with seven.
 * Two times and never again.
 */
export function secureNow(s: State, d: string, asked: Asked[]): string {
  if (asked.length > 1) return ''
  const best = Math.max(0, ...s.habits.filter(h => !h.archived).map(h => { const k = streak(s, h, d); return k.current * (k.unit === 'week' ? 7 : 1) }))
  if (!asked.length) return Object.values(s.game.loot).length > 0 && Object.values(s.game.days).some(x => x.e >= 100) ? 'chest' : best >= 3 ? 'streak' : ''
  return best >= 7 && addDays(asked[0].d, REST) <= d ? 'week' : ''
}
