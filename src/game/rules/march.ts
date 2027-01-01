import type { Game, March, Mats, TradeId } from './types'
import { REALMS } from './items'
import { blowsOf, BOONS, type BoonId, type Haul } from './dungeon'
import { isOpen } from './chapters'
import { seed } from './luck'
import { gift } from './tree'
import { type Crew, goods, store, TRADES } from './trades'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * The Long March, picked by the owner as the first goal for the weeks after everything else has opened. A full day of habits takes his army one stop further on a map with forks,
 * and at its end stands a fortress of the other side, held by the lord of its realm.
 *   the map      follows from a seed and lies open from the first day, so the road can be planned and nothing can be tried again
 *   shrines      each gives a gift for the fight at the end, the same ones as in the dungeons
 *   captains     take two days, leave twice the loot, and he strikes once more at the gate for each
 *   the fortress falls once his blows are enough for its walls. Whoever comes with less lays siege: every day of it is one more blow, so everyone gets in
 * Steps come from effort alone and are worked out, none runs out, and nothing here gives Power. What stays is the trophy in the Book of Deeds and his side's banner on the wall.
 */
const M = T.march
export type StopKind = 'ambush' | TradeId | 'shrine' | 'captain'
/** One place on the map. x: from 0 on the left to 2 on the right. */
export interface Stop { row: number; at: number; x: number; kind: StopKind; boon?: BoonId }
export interface Fortress { id: string; name: string; realm: number; trophy: string }
export const FORTRESSES: Fortress[] = [
  { id: 'thorn', name: tr('Thorngate'), realm: 0, trophy: tr('Crown of Thorns') }, { id: 'tide', name: tr('The Drowned Bastion'), realm: 1, trophy: tr('Chainbreaker Anchor') },
  { id: 'dust', name: tr('Bonewall'), realm: 2, trophy: tr('Horned Standard') }, { id: 'gloam', name: tr('Sporehold'), realm: 3, trophy: tr('Lantern of Blight') },
  { id: 'frost', name: tr('Hoarfrost Keep'), realm: 4, trophy: tr('Frozen Warhorn') }, { id: 'forge', name: tr('The Black Foundry'), realm: 5, trophy: tr("Warlord's Gauntlet") },
  { id: 'night', name: tr('Citadel of Dusk'), realm: 6, trophy: tr('Shattered Crown') }
]
export const ROWS = M.rows
/** Odd rows lie between the lanes of the even ones, so roads never cross and the first choice is among three. */
export const lanes = (row: number) => row % 2 ? [.5, 1.5] : [0, 1, 2]
export const joins = (a: Pick<Stop, 'row' | 'x'>, b: Pick<Stop, 'row' | 'x'>) => b.row === a.row + 1 && Math.abs(a.x - b.x) < 1
export const costOf = (s: Pick<Stop, 'kind'>) => s.kind === 'captain' ? M.captain : 1
export const fortNow = (m: Pick<March, 'fort'>) => FORTRESSES[m.fort % FORTRESSES.length]
/** Everything on the way to a fortress. The same on every device. */
export function mapOf(g: Game, fort = g.march?.fort ?? 0): Stop[][] {
  const rnd = seed(`${g.start}/march/${fort}`), any = <X,>(l: X[]) => l.splice(Math.floor(rnd() * l.length), 1)[0], rows: Stop[][] = Array.from({ length: ROWS }, (_, row) => lanes(row).map((x, at) => ({ row, at, x, kind: 'ambush' as StopKind })))
  // At most one captain and one shrine in a row, so there is always a way around either, and never one at the very start.
  const free = Array.from({ length: ROWS - 1 }, (_, i) => i + 1), boons = BOONS.map(b => b.id), some = Array.from({ length: ROWS - 1 }, (_, i) => i + 1), plain = () => rows.flat().filter(s => s.kind === 'ambush')
  for (let i = 0; i < M.captains; i++) any(rows[any(free)]!.slice()).kind = 'captain'
  while (boons.length) { const l = rows[any(some)].filter(s => s.kind === 'ambush'), s = any(l); s.kind = 'shrine'; s.boon = any(boons) }
  const left = plain(); for (let i = 0; left.length; i++) any(left).kind = (['ambush', ...TRADES.map(t => t.id)] as StopKind[])[i % 4]
  return rows
}
/** Where he can go next: the first row, or what the road from his last stop leads to. */
export function exits(g: Game, map = mapOf(g)): Stop[] { const m = g.march; if (!m || m.way.length >= ROWS) return []; const row = m.way.length; return row ? map[row].filter(s => joins(map[row - 1][m.way[row - 1]], s)) : map[0] }
export const pathOf = (g: Game, map = mapOf(g)): Stop[] => (g.march?.way ?? []).map((at, row) => map[row][at])
/** What he has gathered on this march for the fight at its end. */
export const armsOf = (path: Stop[], siege = 0) => { const boons = path.flatMap(s => s.boon ?? []), captains = path.filter(s => s.kind === 'captain').length; return { boons, captains, blows: blowsOf(M.blows + captains + siege, boons) } }
/** How much the walls of a fortress take. Later ones are stronger, but a good road still gets through them without a siege or nearly so. */
export const wallsOf = (fort: number) => Math.round(M.walls * (1 + M.stronger * Math.min(fort, M.strongest)))
export const strength = (blows: number[]) => blows.reduce((a, b) => a + b, 0)
/** Blows he has anyway, from a talent of the artifact axe. */
export const extra = (g: Game) => gift(g, 'gate')
/** Days of siege still needed with what he has. */
export function siegeLeft(g: Game): number { const m = g.march; if (!m) return 0; const path = pathOf(g); for (let n = 0; n < 99; n++) if (strength(armsOf(path, m.siege + extra(g) + n).blows) >= wallsOf(m.fort)) return n; return 99 }

// ---- steps
export const firstMarch = (effort: number): March => ({ from: effort - M.start * T.fullDay, spent: 0, fort: 0, way: [], siege: 0 })
export const stepsOf = ({ g, effort }: Pick<Crew, 'g' | 'effort'>) => g.march ? Math.max(0, Math.floor((effort - g.march.from) / T.fullDay) - g.march.spent) : 0
/** How far the next step has come, from 0 to 1. */
export const towards = ({ g, effort }: Pick<Crew, 'g' | 'effort'>) => g.march ? Math.max(0, (effort - g.march.from) % T.fullDay) / T.fullDay : 0
/** Whether there is anything he could do with his steps. */
export const canMarch = (f: Pick<Crew, 'g' | 'effort'>) => { const n = stepsOf(f), l = exits(f.g); return n > 0 && (!l.length || l.some(s => costOf(s) <= n)) }

/** What a stop brings: gold, or a lot of one kind of goods. A profession that is not open yet has no use for goods, so that camp holds gold. */
export function haulAt(f: Crew, rate: number, s: Pick<Stop, 'kind'>): Haul {
  const id = s.kind as TradeId, more = 1 + gift(f.g, 'camps'), good = TRADES.some(t => t.id === id) && isOpen(f.g, id) ? goods(f, M.goods * more)?.[id] : 0
  if (good) return { gold: 0, mats: { [id]: good } }
  return s.kind === 'captain' ? { gold: Math.round(rate * M.gold * M.captainLoot * more), mats: goods(f, M.gold * M.captainLoot * more) } : s.kind === 'shrine' ? { gold: 0 } : { gold: Math.round(rate * M.gold * more) }
}
const paid = (g: Game, h: Haul): Game => ({ ...g, gold: g.gold + h.gold, trades: store(g, h.mats as Mats | undefined) })
/** Marches on to a stop. Null when the road does not lead there or the steps are not enough. */
export function marchTo(f: Crew, rate: number, at: number): { g: Game; stop: Stop; haul: Haul } | null {
  const { g } = f, m = g.march, stop = exits(g).find(s => s.at === at); if (!m || !stop || stepsOf(f) < costOf(stop)) return null
  const haul = haulAt(f, rate, stop); return { stop, haul, g: { ...paid(g, haul), march: { ...m, spent: m.spent + costOf(stop), way: [...m.way, at] } } }
}
const atGate = (g: Game) => !!g.march && g.march.way.length >= ROWS
/** One more day outside the walls. Only when it is needed. */
export const besiege = (f: Pick<Crew, 'g' | 'effort'>): Game => { const { g } = f; return atGate(g) && stepsOf(f) > 0 && siegeLeft(g) > 0 ? { ...g, march: { ...g.march!, spent: g.march!.spent + 1, siege: g.march!.siege + 1 } } : g }
/** Marches on which he beat a captain on the road, this one too. */
export const captainsOf = (g: Game) => (g.march?.caps ?? 0) + +(!!g.march && pathOf(g).some(s => s.kind === 'captain'))
/** Takes the fortress and sets out for the next one. */
export function storm(f: Crew, rate: number, now: number): { g: Game; fort: number; blows: number[]; haul: Haul } | null {
  const { g } = f, m = g.march; if (!m || !atGate(g) || stepsOf(f) < 1 || siegeLeft(g) > 0) return null
  const haul = { gold: Math.round(rate * M.fortress), mats: goods(f, M.fortress) }
  return { fort: m.fort, haul, blows: armsOf(pathOf(g), m.siege + extra(g)).blows, g: { ...paid(g, haul), march: { ...m, spent: m.spent + 1, fort: m.fort + 1, way: [], siege: 0, won: [...m.won ?? [], now], caps: captainsOf(g) } } }
}
/** Uses every step on the road that looks best from where he stands: what makes him strong at the end first, then a captain. */
export function marchAll(f: Crew, rate: number, now: number): Game {
  let g = f.g
  for (let i = 0; i < 400; i++) {
    const x = { ...f, g }; if (!canMarch(x)) return g
    const map = mapOf(g), good = (s: Stop): number => (s.kind === 'shrine' ? 2 : s.kind === 'captain' ? 1.5 : 1) + Math.max(0, ...(map[s.row + 1] ?? []).filter(n => joins(s, n)).map(good)), go = exits(g, map).sort((a, b) => good(b) - good(a))[0]
    const n = go ? marchTo(x, rate, go.at)?.g : siegeLeft(g) ? besiege(x) : storm(x, rate, now)?.g; if (!n || n === g) return g; g = n
  }
  return g
}
/** Who holds it: the lord of the realm it stands in. */
export const holderOf = (f: Fortress) => REALMS[f.realm].bosses[2]

/** Two devices: whichever got further, and no step is used twice. */
export function joinMarch(a: March | null | undefined, b: March | null | undefined): March | null {
  if (!a || !b) return a ?? b ?? null
  const far = b.fort - a.fort || b.way.length - a.way.length || b.siege - a.siege || a.way.join().localeCompare(b.way.join()), top = far > 0 ? b : a
  const caps = Math.max(a.caps ?? 0, b.caps ?? 0); return { ...top, from: Math.min(a.from, b.from), spent: Math.max(a.spent, b.spent), ...(caps && { caps }) }
}
