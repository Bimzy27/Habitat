import type { StreakInfo } from '../../lib/streaks'

/** The days of a streak that are worth a moment of their own. */
export const MILES = [3, 7, 14, 30, 60, 100, 200, 365]
/** A streak in days, so weekly habits count as well: a week is seven. */
const inDays = (s: Pick<StreakInfo, 'current' | 'unit'>) => s.current * (s.unit === 'week' ? 7 : 1)
export interface Mile { id: string; /** Which of the days above was reached. */ at: number; n: number; unit: 'day' | 'week' }
/**
 * Which streaks just reached one, the longest first. It has to come from one more day or week: a streak that jumps was filled in, mended or brought by another device, and that is no moment.
 */
export function reachedNow(was: Record<string, StreakInfo>, now: Record<string, StreakInfo>): Mile[] {
  return Object.entries(now).flatMap(([id, s]) => {
    const old = was[id]; if (!old || old.unit !== s.unit || s.current !== old.current + 1) return []
    const at = MILES.filter(m => m > inDays(old) && m <= inDays(s)).pop(); return at ? [{ id, at, n: s.current, unit: s.unit }] : []
  }).sort((a, b) => b.at - a.at || b.n - a.n)
}
