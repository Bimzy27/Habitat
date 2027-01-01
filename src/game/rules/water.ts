import type { Game, Water } from './types'
import { seed } from './luck'
import { type Crew, earn, levelOf, spotAt } from './trades'
import { rareBy } from './jewels'
import { deeper, pullWorth } from './chase'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * Fishing is a matter of the right moment. Habits give bait, and he picks the water. Every fish shows itself for an instant, and the closer the pull is to it,
 * the bigger the fish. No bait is ever lost on a bad pull. Each water has three kinds of its own, some of which only bite by day or by night.
 * What only fishing has: the book, where every kind and every record stays and adds to his attributes.
 */
export type When = 'day' | 'night'
/** kind: 0 to 2, from everyday to rare. cm: the smallest and the biggest. */
export interface Fish { id: string; name: string; water: number; kind: 0 | 1 | 2; cm: [number, number]; when?: When }
const WATERS: [string, number, number][][] = [
  [[tr('Brook Dart'), 8, 24], [tr('Mossback Carp'), 30, 85], [tr('Thorn Pike'), 60, 140]], [[tr('Rustfin'), 15, 40], [tr('Bell Perch'), 25, 70], [tr('Drowned Herald'), 90, 210]], [[tr('Sandskipper'), 6, 20], [tr('Saltjaw'), 40, 95], [tr('Bonecrest'), 80, 190]],
  [[tr('Capgill'), 12, 34], [tr('Blind Eel'), 50, 130], [tr('Palelight'), 70, 180]], [[tr('Rimefish'), 14, 38], [tr('Frost Lance'), 60, 150], [tr('Glacier Maw'), 120, 290]], [[tr('Ashfin'), 12, 36], [tr('Slagback'), 45, 120], [tr('Cinder Ray'), 110, 260]], [[tr('Duskscale'), 18, 44], [tr('Comet Eel'), 70, 170], [tr('Eclipse Leviathan'), 200, 520]]
]
export const FISH: Fish[] = WATERS.flatMap((l, water) => l.map(([name, a, b], kind) => ({ id: `${water}-${kind}`, name, water, kind: kind as Fish['kind'], cm: [a, b] as [number, number], when: kind === 1 ? water % 2 ? 'night' as const : 'day' as const : undefined })))
export const FISHES = Object.fromEntries(FISH.map(x => [x.id, x])) as Record<string, Fish>
export const timeOf = (hour: number): When => hour >= T.water.dawn && hour < T.water.dusk ? 'day' : 'night'
export const baitOf = ({ g, effort }: Crew) => g.water ? Math.max(0, Math.floor((effort - g.water.from) / T.water.effort) - g.water.spent) : 0
/** The waters he knows: one more with every richer spot. */
export const watersOf = (f: Crew) => spotAt(levelOf(f.g.trades.fish?.w ?? 0, f.level)) + 1
/** Stars for a record: one for the kind, a second and a third for its size. */
export const starsOf = (size: number | undefined) => size === undefined ? 0 : 1 + T.water.stars.filter(s => size >= s).length
export const cmOf = (x: Fish, size: number) => Math.round((x.cm[0] + (x.cm[1] - x.cm[0]) * size) * 10) / 10
export interface Catch { fish: Fish; size: number; cm: number; stars: number; fresh: boolean; record: boolean }
/** What bites next. Which fish it is follows from the bait and the water alone. grade: 0 to 1, how good the moment was. */
export function bite(f: Crew, water: number, grade: number, hour: number): Catch | null {
  const o = f.g.water; if (!o || baitOf(f) < 1 || water < 0 || water >= watersOf(f)) return null
  const rnd = seed(`${f.g.start}/cast/${o.spent}/${water}`), here = FISH.filter(x => x.water === water && (!x.when || x.when === timeOf(hour))), odds = here.map(x => T.water.odds[x.kind] * (x.kind === 2 ? rareBy(f.g) : 1) * (o.log[x.id] ? 1 : T.water.unseen)); let x = rnd() * odds.reduce((a, b) => a + b, 0)
  const fish = here[Math.max(0, odds.findIndex(n => (x -= n) < 0))], size = Math.round((rnd() * (1 - T.water.skill) + Math.min(1, Math.max(0, grade)) * T.water.skill) * 1000) / 1000, was = o.log[fish.id]
  return { fish, size, cm: cmOf(fish, size), stars: starsOf(size), fresh: !was, record: !!was && size > was.best }
}
export function land(f: Crew, water: number, grade: number, hour: number): Game {
  const { g } = f, c = bite(f, water, grade, hour); if (!c) return g
  const o = g.water!, hours = T.trades.play * T.water.effort / T.fullDay, was = o.log[c.fish.id]
  return { ...g, trades: earn(f, 'fish', hours, hours * T.water.rich[c.fish.kind] * (.6 + .8 * c.size)), water: { ...o, ...deeper(o, pullWorth(grade, hour)), spent: o.spent + 1, log: { ...o.log, [c.fish.id]: { n: (was?.n ?? 0) + 1, best: Math.max(was?.best ?? 0, c.size) } } } }
}
/** Leaves the rod to itself for all the bait there is: ordinary fish, from the water with most left to find. */
export function castAll(f: Crew, hour: number, water?: number): Game {
  let g = f.g; const left = (r: number) => FISH.filter(x => x.water === r && !g.water!.log[x.id] && (!x.when || x.when === timeOf(hour))).length
  for (let n = baitOf(f); n > 0; n--) { const x = { ...f, g }, r = water ?? Array.from({ length: watersOf(x) }, (_, i) => i).reduce((a, b) => left(b) >= left(a) ? b : a, 0); g = land(x, r, T.water.plain, hour) }
  return g
}
export const bookStars = (g: Game) => FISH.reduce((a, x) => a + starsOf(g.water?.log[x.id]?.best), 0)
export const bookBoost = (g: Game) => 1 + bookStars(g) * T.water.star
/** Two devices: every catch and every record from both. */
export function joinWater(a: Water | null, b: Water | null): Water | null {
  if (!a || !b) return a ?? b
  const log = { ...a.log }; for (const k in b.log) log[k] = { n: Math.max(log[k]?.n ?? 0, b.log[k].n), best: Math.max(log[k]?.best ?? 0, b.log[k].best) }
  return { from: Math.min(a.from, b.from), spent: Math.max(a.spent, b.spent), log, ...((a.deep || b.deep) && { deep: Math.max(a.deep ?? 0, b.deep ?? 0) }) }
}
