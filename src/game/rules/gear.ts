import { ITEM, ITEMS, POSITIONS, RARITIES, REALMS, slotsFor, STARTER, WEIGHT } from './items'
import { BUILDS, spread, type School, type Stats } from './stats'
import { ARMS, isArm, STANCE, type StanceId } from './stances'
import { gift } from './tree'
import { chasedOf, isChased } from './chase'
import { type Fight, fightGifts, type KitWorn, kitOf, kitsIn } from './kits'
import { fallsBefore } from './waves'
import { TUNING as T } from './tuning'
import type { Game, Item, ItemSlot, Loot, Slot } from './types'

/** Chased items spread much of what they give evenly, so none of them is the wrong one for somebody's habits. What makes them differ is what their sets do. */
const EVEN = Object.fromEntries(Object.entries(BUILDS).map(([k, b]) => [k, Object.fromEntries([...new Set([...Object.keys(b), ...Object.keys(BUILDS.balanced)])].map(s => [s, (b[s as 'str'] ?? 0) * (1 - T.kits.even) + (BUILDS.balanced[s as 'str'] ?? 0) * T.kits.even]))])) as Record<keyof typeof BUILDS, Stats>
/** How much armor each material gives, for a full-weight slot, per item level. */
const ARMOR: Record<string, number> = { Cloth: 1, Leather: 2.1, Mail: 4.2, Plate: 7.6, Shield: 22, Cloak: 1.1 }
const DPS = .35 // the part of a weapon's points that is plain damage
/** Gear grows with him, as it does in the big games: only habits raise his level, so only habits bring out the best in a sword. */
const grown = (level: number) => T.power.gear * (1 + T.power.gearGrows * (level - 1)) + T.power.young * Math.max(0, 1 - (level - 1) / T.power.youngTo)
export const itemLevel = (i: Item, forge = 0, level = 1) => level + (i.grown?.level ?? T.itemLevel[i.rarity] + (i.realm ?? 0)) + forge * 2
/** How far through the realms he has come, from 0 to 6: every boss that falls for good is a third of a step. An ascension takes none of it back. */
const depth = (g: Pick<Game, 'run' | 'tops'>) => Math.max(0, Math.min(REALMS.length - 1, (fallsBefore(Math.max(g.run.wave, ...g.tops)) - 1) / T.wave.fallsPerRealm))
const along = (l: number[], x: number) => { const n = Math.min(l.length - 2, Math.floor(x)); return l[n] + (l[n + 1] - l[n]) * (x - n) }
/** A chased item as strong as it is for him now: they grow with every boss that falls for good. Everything else stays what it is. */
export function ripe(g: Pick<Game, 'run' | 'tops'>, i: Item): Item { if (!isChased(i.id)) return i; const d = depth(g), fine = i.rarity === 'legendary'; return { ...i, grown: { points: along(T.kits.points, d) * (fine ? T.kits.fine : 1) * T.kits.build[i.build] * (T.kits.slot[i.slot] ?? 1) * (T.kits.fit[kitOf(i.id)?.id ?? ''] ?? 1), level: Math.round(along(T.kits.level, d)) + (fine ? T.kits.fineLevel : 0) } } }
/** All the points an item brings. A two-handed weapon also carries those of the empty other hand. */
export const itemPoints = (i: Item, forge = 0, level = 1) => grown(level) * (i.grown?.points ?? T.itemPoints[i.rarity]) * (WEIGHT[i.slot] + (i.two ? WEIGHT.off : 0)) * (1 + (i.realm ?? 0) * T.power.perRealm) * (1 + T.power.perForge * forge)
export function itemStats(i: Item, forge = 0, level = 1): Stats {
  const p = itemPoints(i, forge, level), weapon = isArm(i.slot) || i.type === 'Dagger', s = spread(p * (weapon ? 1 - DPS : 1), i.grown ? EVEN[i.build] : BUILDS[i.build]), out: Stats = weapon ? { ...s, dps: p * DPS } : s
  const a = ARMOR[i.type]; if (a) out.armor = Math.round(a * itemLevel(i, forge, level) * WEIGHT[i.slot])
  if (i.realm !== undefined) out[REALMS[i.realm].school] = Math.round(itemLevel(i, forge, level) * .22 * WEIGHT[i.slot])
  return out
}
/** What stands on the tooltip of a weapon. */
export const weaponLine = (i: Item, forge = 0, level = 1) => { const dps = itemLevel(i, forge, level) * .72 * (i.two ? 1.25 : 1) + 4, speed = i.type === 'Dagger' ? 1.7 : i.type === 'Wand' ? 1.9 : i.type === 'Bow' ? 2.8 : i.type === 'Staff' ? 3.1 : i.two ? 3.4 : 2.4, mid = dps * speed; return { dps, speed, low: Math.round(mid * .8), high: Math.round(mid * 1.2) } }

// ---- upgrades
/** Upgrades belong to a slot, not to an item: whatever goes there next has them too, so a better find never throws work away. Old saves noted them by item, the best one counts. */
export function forges(g: Pick<Game, 'forge'>): Partial<Record<ItemSlot, number>> { const m: Partial<Record<ItemSlot, number>> = {}; for (const id in g.forge) { const k = ITEM[id]?.slot; if (k) m[k] = Math.max(m[k] ?? 0, g.forge[id]) } return m }
export const forgeOf = (g: Pick<Game, 'forge'>, id: string) => forges(g)[ITEM[id]?.slot] ?? 0

// ---- what has been found
const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ h >>> 13) >>> 0 }
const LATER: ItemSlot[] = ['shoulder', 'hands', 'wrist', 'waist', 'legs', 'feet', 'neck', 'ring', 'trinket', 'off']
const EXTRA = ITEMS.filter(i => i.realm === undefined && LATER.includes(i.slot) && i.rarity !== 'legendary' && i.rarity !== 'poor')
/** What each of a realm's three bosses carries. Between them they hold the whole set. */
export const PIECES: ItemSlot[][] = [['head', 'shoulder', 'hands'], ['body', 'legs', 'wrist'], ['weapon', 'back', 'waist', 'feet']]
export const piecesOf = (n: number, realm: number) => ITEMS.filter(i => i.realm === realm && PIECES[(n - 1) % PIECES.length].includes(i.slot)).map(i => i.id)
/** Chests opened before there were seventeen slots turn out to hold more: the rest of a boss's set, or one more piece. The same on every device. */
function more(id: string, l: Loot, start: string | null): string[] {
  if (l.v) return []
  if (id[0] === 'b') { const n = +id.split('-')[1]; return n <= REALMS.length * T.wave.fallsPerRealm ? piecesOf(n, Math.floor((n - 1) / T.wave.fallsPerRealm) % REALMS.length) : [] }
  return [EXTRA[hash(`${id}+${start}`) % EXTRA.length].id]
}
/** What chests gave him, and what he began with. */
export const ownedItems = (g: Game) => { const o = new Set<string>(Object.values(STARTER)); for (const [id, l] of Object.entries(g.loot)) for (const i of [...l.items, ...more(id, l, g.start)]) if (i in ITEM) o.add(i); return o }
/** Everything he can wear: that, and what he chased. */
export const allItems = (g: Game) => { const o = ownedItems(g); for (const id of chasedOf(g)) o.add(id); return o }

// ---- what he wears
/** Puts an item on. What is in the other hand stays: it only comes out beside a weapon that leaves that hand free (held in stances.ts). */
export function wear(g: Game, id: string, at?: Slot): Game {
  const i = ITEM[id]; if (!i) return g
  const places = slotsFor(i), pos = at && places.includes(at) ? at : places.find(p => g.worn[p] === id) ?? places.find(p => !g.worn[p]) ?? places[0], worn = { ...g.worn }
  for (const p of places) if (worn[p] === id) { if (places.length > 1 && worn[pos] && p !== pos) worn[p] = worn[pos]; else delete worn[p] }
  worn[pos] = id
  return { ...g, worn }
}
/** Takes something off. Where a new hero has a rag, that is what is under it. */
export const takeOff = (g: Game, at: Slot): Game => { const worn = { ...g.worn }; if (STARTER[at]) worn[at] = STARTER[at]; else delete worn[at]; return { ...g, worn } }
export const wornItems = (worn: Game['worn']) => POSITIONS.flatMap(p => ITEM[worn[p] ?? ''] ? [ITEM[worn[p]!]] : [])

/** What the whole outfit makes of him, from its average quality. Chased items count as legendary: whoever wears a whole set of them is no less of a legend. next runs from 0 to 1 on the way to the title after it. had: the highest title so far, which he keeps whatever he wears. */
export function rankOf(worn: Game['worn'], had = 0): { n: number; name: string; next: number; to?: string } {
  const two = ITEM[worn.weapon ?? '']?.two, q = POSITIONS.reduce((a, p) => a + Math.max(0, isChased(worn[p] ?? '') ? RARITIES.length - 1 : RARITIES.indexOf(ITEM[worn[p] ?? (p === 'off' && two ? worn.weapon! : '')]?.rarity)), 0) / POSITIONS.length, l = T.ranks
  let n = 0; while (l[n + 1] && q >= l[n + 1][1]) n++
  n = Math.min(l.length - 1, Math.max(n, had))
  return { n, name: l[n][0], next: l[n + 1] ? Math.max(0, q - l[n][1]) / (l[n + 1][1] - l[n][1]) : 1, to: l[n + 1]?.[0] }
}

/** Whether anything in the other hand would never be seen, because every weapon he wears takes both. */
export const bothBusy = (worn: Game['worn']) => ARMS.every(a => ITEM[worn[a] ?? '']?.two)
export interface Worn { stats: Stats; all: number; proc: number; shield: boolean; sets: { name: string; worn: number; bonus: number }[]; kits: KitWorn[]; gives: Partial<Record<Fight, number>>; points: number }
/** Reads outfits quickly, in one stance: only its own weapon is in his hands, the other two count for the set they belong to. What each item gives, and the whole bag, are worked out once. The bag counts a little too, so nothing a chest holds is ever useless. Chased items only count while they are worn: there are as many of them again, and they have the wardrobe. */
const JEWELRY = new Set<string>(['neck', 'ring', 'trinket'])
export function reader(g: Game, owned: Set<string>, level: number, boost: number): (worn: Game['worn'], stance?: StanceId) => Worn {
  const extra = gift(g, 'sets'), each = new Map<string, { i: Item; s: [string, number][]; p: number }>(); let all = 0; const up = forges(g)
  for (const id of owned) { const i = ripe(g, ITEM[id]), n = up[i.slot] ?? 0, by = boost * (1 + (isArm(i.slot) ? gift(g, 'weapon') : JEWELRY.has(i.slot) ? gift(g, 'jewelry') : i.slot !== 'off' ? gift(g, 'plate') : 0)), p = itemPoints(i, n, level) * by; if (!i.grown) all += p; each.set(id, { i, p, s: Object.entries(itemStats(i, n, level)).map(([k, v]) => [k, v * by]) }) }
  return (worn, stance = 'melee') => {
    const stats: Record<string, number> = {}, count: Record<number, number> = {}; let points = 0, loose = all, proc = 0, shield = false; const arm = STANCE[stance].arm, both = ITEM[worn[arm] ?? '']?.two
    for (const pos of POSITIONS) { const x = each.get(worn[pos] ?? ''); if (!x) continue; points += x.p; if (!x.i.grown) loose -= x.p; if (x.i.realm !== undefined) count[x.i.realm] = (count[x.i.realm] ?? 0) + 1; if (isArm(x.i.slot) && pos !== arm || pos === 'off' && both) continue; proc += x.i.proc?.[1] ?? 0; if (x.i.type === 'Shield') shield = true; for (const [k, v] of x.s) stats[k] = (stats[k] ?? 0) + v }
    const bag = loose * T.power.unworn, kits = kitsIn(worn, extra), gives = fightGifts(worn, extra), sets = Object.entries(count).filter(([, n]) => n > 1).map(([r, n]) => ({ name: REALMS[+r].set, worn: n, bonus: T.sets.reduce((a, [k, v]) => n + extra >= k ? v : a, 0) }))
    for (const k in BUILDS.balanced) stats[k] = (stats[k] ?? 0) + bag * BUILDS.balanced[k as 'str']!
    return { stats, all: 1 + sets.reduce((a, s) => a + s.bonus, 0), proc, shield, sets, kits, gives, points: points + bag }
  }
}
export const gearOf = (g: Game, owned: Set<string>, level: number, boost: number): Worn => reader(g, owned, level, boost)(g.worn)
export type { School }
