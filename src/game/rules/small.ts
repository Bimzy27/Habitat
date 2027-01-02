import type { DateKey } from '../../lib/types'
import type { Deed, Game, Kind } from './types'
import { tr } from '../../lib/words'

/**
 * One small thing a new player can do right now, when the habit they made is for later or its first day has not come. It is offered, never added to their habits, and counts once for each
 * hero: a quarter of a full day, which is enough to meet the first boss. Saved is one line in the ledger, `small-<what>-<day>`, so two devices can never pay it twice.
 */
export const SMALL: { id: string; name: string; icon: string; kind: Kind }[] = [
  { id: 'water', name: tr('Drink a glass of water'), icon: 'water', kind: 'water' },
  { id: 'breath', name: tr('Take ten slow breaths'), icon: 'calm', kind: 'rest' },
  { id: 'stretch', name: tr('Stretch for a minute'), icon: 'stretch', kind: 'stretch' }
]
const line = (g: Pick<Game, 'ledger'>) => Object.entries(g.ledger).filter(([id]) => id.startsWith('small-')).sort(([a, x], [b, y]) => x.at - y.at || a.localeCompare(b))[0]
/** The one he did, as the deed of its day. */
export function smallOn(g: Pick<Game, 'ledger'>, d: DateKey): Deed[] {
  const id = line(g)?.[0], what = id && SMALL.find(x => id === `small-${x.id}-${d}`)
  return what ? [{ id: 'small', name: what.name, kind: what.kind, part: 1, extra: false, small: true }] : []
}
/** Only for a hero who has done nothing yet. Later it would be one more chore. */
export const canSmall = (g: Game) => !!g.start && !line(g) && !Object.values(g.days).some(d => d.e > 0)
export const doSmall = (g: Game, id: string, day: DateKey, now: number): Game => canSmall(g) && SMALL.some(x => x.id === id) ? { ...g, ledger: { ...g.ledger, [`small-${id}-${day}`]: { at: now } } } : g
