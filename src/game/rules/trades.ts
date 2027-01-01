import type { Game, Mats, TradeId } from './types'
import { REALMS } from './items'
import { isOpen, sworn, workBy } from './chapters'
import { workFor } from './pets'
import { gift } from './tree'
import { TUNING as T } from './tuning'
import { pct, tr } from '../../lib/words'

/**
 * Professions: mining, woodcutting and fishing go on beside the fight, all at once, day and night, without anyone looking after them.
 * What sets them apart is what he does there: mine.ts, grove.ts and water.ts. This file holds what they share.
 * A finished habit is worth many hours of work, and no profession or upgrade gets far past his level, so habits stay in charge.
 * Everything that comes in has one use: ore hardens gear, timber builds the stronghold, fish make the feast.
 * Only two facts are saved for each: the work done so far, which never goes down, and what is in the store. The rest follows from them.
 */
export interface Trade { id: TradeId; name: string; stuff: string; icon: string; tool: string; bonus: string; opens: number; spots: string[]; finds: string[] }
/** One spot and one keepsake for each realm. A keepsake is found on the way to the next spot, stays for good and never needs looking after. */
export const TRADES: Trade[] = [
  { id: 'mine', name: tr('Mining'), stuff: tr('ore'), icon: 'mat-ore', tool: tr('Pickaxe'), bonus: tr('damage'), opens: T.opens.mine, spots: [tr('Rootbound Seam'), tr('Brine Shaft'), tr('Red Mesa Quarry'), tr('Glowcap Hollow'), tr('Bluefrost Vein'), tr('Ember Pit'), tr('Eclipse Fault')], finds: [tr('Moss Agate'), tr('Drowned Pearl'), tr('Sunstone'), tr('Violet Geode'), tr('Frozen Tear'), tr('Living Coal'), tr('Splinter of Night')] },
  { id: 'wood', name: tr('Woodcutting'), stuff: tr('timber'), icon: 'mat-wood', tool: tr('Felling axe'), bonus: tr('toughness'), opens: T.opens.wood, spots: [tr('Elder Grove'), tr('Driftwood Bay'), tr('Thornscrub Flats'), tr('Towering Caps'), tr('Whitepine Ridge'), tr('Charred Stand'), tr('Starless Copse')], finds: [tr('First Acorn'), tr('Carved Figurehead'), tr('Petrified Thorn'), tr('Singing Spore'), tr('Icebound Cone'), tr('Smouldering Root'), tr('Black Sapling')] },
  { id: 'fish', name: tr('Fishing'), stuff: tr('fish'), icon: 'mat-fish', tool: tr('Fishing rod'), bonus: tr('recovery'), opens: T.opens.fish, spots: [tr('Willow Brook'), tr('Sunken Arches'), tr('Oasis Pool'), tr('Lantern Lake'), tr('The Ice Hole'), tr('Lava Shallows'), tr('Mirror of Stars')], finds: [tr('Old Whiskers'), tr('Anchorjaw'), tr('Sand Eel King'), tr('Lantern Lurker'), tr('Glassfin'), tr('Magma Pike'), tr('The One That Got Away')] }
]
export const TRADE = Object.fromEntries(TRADES.map(t => [t.id, t])) as Record<TradeId, Trade>
/** What timber builds. */
export const HALLS = [
  { id: 'hall', name: tr('Great Hall'), icon: 'hall-hall', effect: (n: number) => tr('+{p} all attributes', { p: pct(n * T.halls.all) }) }, { id: 'war', name: tr('War Table'), icon: 'hall-war', effect: (n: number) => tr('+{p} power against bosses', { p: pct(n * T.halls.boss) }) },
  { id: 'shed', name: tr('Toolshed'), icon: 'hall-shed', effect: (n: number) => tr('Professions work {p} faster', { p: pct(n * T.halls.work) }) }, { id: 'bank', name: tr('Counting House'), icon: 'hall-bank', effect: (n: number) => tr('+{p} gold', { p: pct(n * T.halls.gold) }) }
]
/** What fish are cooked into. The one he picked is on the table every day that has a habit in it. */
export const DISHES = [
  { id: 'stew', name: tr("Hunter's Stew"), icon: 'dish-stew', effect: (n: number) => tr('+{p} all attributes', { p: pct(dish('all', n)) }) }, { id: 'roast', name: tr('Giant Roast'), icon: 'dish-roast', effect: (n: number) => tr('+{p} power against bosses', { p: pct(dish('boss', n)) }) },
  { id: 'pie', name: tr("Digger's Pie"), icon: 'dish-pie', effect: (n: number) => tr('Professions work {p} faster', { p: pct(dish('work', n)) }) }, { id: 'plate', name: tr("Merchant's Platter"), icon: 'dish-plate', effect: (n: number) => tr('+{p} gold', { p: pct(dish('gold', n)) }) }
]
/** A dish does something from the start, and more with every improvement. */
export const dish = (what: keyof typeof T.dishes, n: number) => T.dishes[what][0] + T.dishes[what][1] * n

// ---- levels
/** Work it takes to reach a level. */
const START = [0, 0]; const start = (level: number) => { while (START.length <= level) START.push(START[START.length - 1] + T.trades.next(START.length - 1)); return START[level] }
export const yieldAt = (level: number) => T.trades.yield * T.trades.richer ** spotAt(level)
export const spotAt = (level: number) => { let n = 0; while (n + 1 < T.trades.spots.length && level >= T.trades.spots[n + 1]) n++; return n }
export const findsAt = (level: number) => T.trades.spots.filter(l => level >= l + T.trades.findAfter).length
/** The highest level a profession can have. Work beyond it still fills the store, but teaches nothing more. */
export const skillCap = (hero: number) => hero + T.trades.ahead
export function levelOf(work: number, hero: number) { const cap = skillCap(hero); let n = 1; while (n < cap && work >= start(n + 1)) n++; return n }

export interface TradeView { id: TradeId; open: boolean; level: number; into: number; need: number; capped: boolean; spot: number; found: number; stock: number; rate: number; tool: number }
type Knows = { g: Game; level: number; best: number; feast: boolean }
/** What the rules of a single profession need to know. effort: all of it, from the first day on. */
export type Crew = Knows & { effort: number }
const FASTER = { mine: 'mining', wood: 'felling', fish: 'fishing' } as const
/** Hours of work done in an hour. */
export const speedOf = ({ g, level, feast }: Knows, id: TradeId) => (1 + (g.tools[id] ?? 0) * T.trades.tool) * (1 + (g.halls.shed ?? 0) * T.halls.work * (1 + gift(g, 'keep'))) * workBy(g) * workFor({ g, level }) * (feast && isOpen(g, 'fish') && served(g, 'pie') ? 1 + dish('work', g.dishes.pie ?? 0) * (1 + gift(g, 'cook')) : 1) * (focusOf(g) === id ? T.trades.focus : 1) * (1 + gift(g, FASTER[id]))
export const focusOf = (g: Game): TradeId => TRADE[g.focus as TradeId]?.id ?? 'mine'
export const dishOf = (g: Game) => DISHES.some(d => d.id === g.feast) ? g.feast : 'stew'
/** Whether a dish is on the table. One is, unless a vow brings them all. */
export const served = (g: Game, id: string) => sworn(g, 'table') || dishOf(g) === id || id === 'stew' && gift(g, 'stew') > 0
export const tradeView = (f: Knows): TradeView[] => TRADES.map(t => {
  const x = f.g.trades[t.id] ?? { w: 0, s: 0 }, level = levelOf(x.w, f.level), from = start(level), need = start(level + 1) - from, capped = level >= skillCap(f.level)
  return { id: t.id, open: isOpen(f.g, t.id), level, into: Math.min(need, x.w - from), need, capped: capped && x.w - from >= need, spot: spotAt(level), found: findsAt(level), stock: Math.floor(x.s), rate: speedOf(f, t.id) * yieldAt(level), tool: f.g.tools[t.id] ?? 0 }
})
/** Lets every open profession work for a while. One long stretch gives exactly what many short ones do. */
export function work(f: Knows, hours: number): Game['trades'] {
  if (hours <= 0 || !isOpen(f.g, 'mine')) return f.g.trades
  const out = { ...f.g.trades }, cap = skillCap(f.level), full = start(cap + 1)
  for (const t of TRADES) if (isOpen(f.g, t.id)) {
    let { w, s } = out[t.id] ?? { w: 0, s: 0 }, left = hours * speedOf(f, t.id), n = levelOf(w, f.level)
    while (left > 0) { const room = (n < cap ? start(n + 1) : full) - w, step = room > 0 ? Math.min(left, room) : left; s += step * yieldAt(n); if (room > 0) w += step; left -= step; if (n < cap && step === room) { n++; w = start(n) } }
    out[t.id] = { w, s }
  }
  return out
}
/** Hours of work done by hand. rich: the hours of goods it brings, when that is another number. The better tool counts, and no focus: that is for when nobody is there. */
export function earn(f: Knows, id: TradeId, hours: number, rich = hours): Game['trades'] {
  const x = f.g.trades[id] ?? { w: 0, s: 0 }, by = speedOf(f, id) / (focusOf(f.g) === id ? T.trades.focus : 1), full = start(skillCap(f.level) + 1)
  return { ...f.g.trades, [id]: { w: Math.max(x.w, Math.min(full, x.w + hours * by)), s: x.s + rich * by * yieldAt(levelOf(x.w, f.level)) } }
}
/** What some hours of plain work are worth in goods, for chests. */
export function goods(f: Pick<Knows, 'g' | 'level'>, hours: number): Mats | undefined {
  const l = TRADES.filter(t => isOpen(f.g, t.id)).map(t => [t.id, Math.round(hours * yieldAt(levelOf(f.g.trades[t.id]?.w ?? 0, f.level)))]); return l.length ? Object.fromEntries(l) : undefined
}
export const store = (g: Game, m: Mats | undefined, by = 1): Game['trades'] => { const out = { ...g.trades }; for (const k in m) { const x = out[k as TradeId] ?? { w: 0, s: 0 }; out[k as TradeId] = { ...x, s: Math.max(0, x.s + m[k as TradeId]! * by) } } return out }
export const stock = (g: Game, id: TradeId) => Math.floor(g.trades[id]?.s ?? 0)

// ---- what goods and gold buy
export const toolCost = (n: number, g: Pick<Game, 'tree'> = {}) => Math.round(T.trades.toolGold * T.trades.toolGrows ** n * (1 - gift(g, 'tools')) / 5) * 5
export const hallCost = (n: number) => Math.round(T.halls.cost * T.halls.grows ** n)
export const dishCost = (n: number) => Math.round(T.dishes.cost[0] * T.dishes.cost[1] ** n)
/** cap: the highest level his own level allows. */
export function sharpen(g: Game, id: TradeId, cap: number): Game { const n = g.tools[id] ?? 0, cost = toolCost(n, g); return n >= cap || g.gold < cost ? g : { ...g, gold: g.gold - cost, tools: { ...g.tools, [id]: n + 1 } } }
export function raise(g: Game, id: string, cap: number): Game { const n = g.halls[id] ?? 0, cost = hallCost(n); return n >= cap || stock(g, 'wood') < cost || !HALLS.some(h => h.id === id) ? g : { ...g, trades: store(g, { wood: cost }, -1), halls: { ...g.halls, [id]: n + 1 } } }
export function season(g: Game, id: string, cap: number): Game { const n = g.dishes[id] ?? 0, cost = dishCost(n); return n >= cap || stock(g, 'fish') < cost || !DISHES.some(d => d.id === id) ? g : { ...g, trades: store(g, { fish: cost }, -1), dishes: { ...g.dishes, [id]: n + 1 } } }
export const spotName = (t: Trade, spot: number) => `${t.spots[spot]}, ${REALMS[spot].name}`
