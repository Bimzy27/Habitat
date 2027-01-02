import type { Dig, Game, Grove, Item, Water } from './types'
import type { Gift } from './tree'
import { type ChaseId, CHASED, HUNTED } from './items'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * Items that are chased, asked for by the owner: no chest holds them, and every set is found by playing one part of the game in its own way. They can be worn (kits.ts) and are looks for the wardrobe, and a whole set helps for good (GIFTS).
 * Mining: now and then a floor hides a piece of the next one, which the numbers lead to, and a piece that was left behind waits on the floor below. Woodcutting: he picks one, lets trees grow
 * ancient and carves it. Fishing: perfect pulls, or any pull at dawn and dusk, until a chest comes up. How the sets of the other parts of the game are found stands in quests.ts. All of it comes from effort, nothing can be missed for good, and nothing is saved but what was done.
 */
const C = T.chase
export const SETS: Record<ChaseId, { name: string; about: string }> = {
  mine: { name: tr('Deepvein'), about: tr('The mountain grew it. You only dug it out.') }, wood: { name: tr('Amberheart'), about: tr('A hundred quiet years, and then you came by.') }, fish: { name: tr('Wreckbone'), about: tr('The sea gives back what it is tired of.') },
  hunt: { name: tr('Hunting trophies'), about: tr('It was theirs until you knew them better than they did.') }, delve: { name: tr('Dungeon loot'), about: tr('Someone down there was saving it for later.') }, pets: { name: tr('Gifts'), about: tr('You fed them. This is what they think it was worth.') },
  streak: { name: tr('Neverbreak'), about: tr('Forged one day at a time.') }, march: { name: tr('Wallbreaker'), about: tr('It used to be somebody’s wall.') }, rivals: { name: tr('Won in a duel'), about: tr('They still ask for it back.') },
  feathers: { name: tr('Skyrisen'), about: tr('You let go of the top and kept this.') }, weekly: { name: tr('Cloaks'), about: tr('Sewn from weeks that went well.') }, secret: { name: tr('Secrets'), about: tr('Nobody told you. You found out.') }
}
/** What a finished set gives for good besides the attributes, worn or not, asked for by the owner: every set something from its own part of the game. */
export const GIFTS = T.quests.gifts as unknown as Record<ChaseId, [gift: Gift, n: number]>
type Found = Partial<Pick<Game, 'dig' | 'grove' | 'water' | 'finds'>>
const whole = (g: Found, set: ChaseId) => set === 'mine' ? (g.dig?.pieces ?? 0) >= PIECES : set === 'wood' ? (g.grove?.cut?.length ?? 0) >= CHASED.wood.length : set === 'fish' ? (g.water?.deep ?? 0) >= DEEPEST : !!g.finds && CHASED[set].every(i => g.finds![i.id])
const GIVEN = new Map<string, ChaseId[]>(); for (const set of Object.keys(GIFTS) as ChaseId[]) GIVEN.set(GIFTS[set][0], [...GIVEN.get(GIFTS[set][0]) ?? [], set])
/** The sets he has found every item of. */
export const wholeSets = (g: Found) => (Object.keys(GIFTS) as ChaseId[]).filter(set => whole(g, set))
/** What they give of one kind, for gift() in tree.ts. */
export const finished = (g: Found, k: string) => (GIVEN.get(k) ?? []).reduce((n, set) => whole(g, set) ? n + GIFTS[set][1] : n, 0)
/** What they add to all attributes. */
export const wholeBoost = (g: Found) => wholeSets(g).length * T.quests.all
/** Which chase an item belongs to, and its place in it. */
export const chaseOf = (id: string): { set: ChaseId; n: number } | null => { for (const set in CHASED) { const n = CHASED[set as ChaseId].findIndex(i => i.id === id); if (n >= 0) return { set: set as ChaseId, n } } return null }

// ---- mining
export const PIECES = CHASED.mine.length * C.mine.pieces
/** Whether the floor he is on hides a piece, or did until he found it. */
export const pieceHere = (d: Dig) => d.hit === d.floor || (d.pieces ?? 0) < PIECES && d.due !== undefined && d.floor >= d.due
/** The item the next piece belongs to. last: the one that was found just now. */
export const pieceOf = (pieces: number, last = false): Item | undefined => CHASED.mine[Math.floor((pieces - (last ? 1 : 0)) / C.mine.pieces)]
export const tookPiece = (d: Dig): Partial<Dig> => { const n = (d.pieces ?? 0) + 1; return { pieces: n, hit: d.floor, due: d.floor + C.mine.gap + Math.floor(Math.floor(n / C.mine.pieces) / C.mine.slower) } }

// ---- woodcutting
const KINDS = ['birch', 'oak', 'iron'] as const
export interface Recipe { trees: { k: typeof KINDS[number]; n: number }[]; heart: number }
export const RECIPES: Record<string, Recipe> = Object.fromEntries(CHASED.wood.map((x, i) => [x.id, { trees: KINDS.flatMap((k, j) => C.wood[i][j] ? [{ k, n: C.wood[i][j] }] : []), heart: C.wood[i][3] }]))
/** Ancient trees of a kind that were felled and not carved into anything yet. */
export const agedLeft = (o: Pick<Grove, 'aged' | 'cut'>, k: typeof KINDS[number]) => Math.max(0, (o.aged?.[k] ?? 0) - (o.cut ?? []).reduce((a, id) => a + (RECIPES[id]?.trees.find(t => t.k === k)?.n ?? 0), 0))
export const canCut = (g: Pick<Game, 'grove'>, id: string) => { const o = g.grove, r = RECIPES[id]; return !!o && !!r && !o.cut?.includes(id) && o.heart >= r.heart && r.trees.every(t => agedLeft(o, t.k) >= t.n) }
/** Carves an item out of ancient trees and heartwood. */
export function cut(g: Game, id: string): Game { const o = g.grove; if (!o || !canCut(g, id)) return g; const { aim, ...rest } = o; return { ...g, grove: { ...rest, heart: o.heart - RECIPES[id].heart, cut: [...o.cut ?? [], id], ...(aim && aim !== id && { aim }) } } }
/** Says which item he saves up for: the button that tends the grove then lets the right trees grow ancient, and keeps the heartwood. The same one again: none. */
export function aim(g: Game, id: string): Game { const o = g.grove; if (!o || !RECIPES[id] || o.cut?.includes(id)) return g; const { aim: was, ...rest } = o; return { ...g, grove: was === id ? rest : { ...o, aim: id } } }
/** How many more ancient trees of a kind the one he saves up for takes. */
export const wanting = (o: Grove, k: typeof KINDS[number]) => { const r = o.aim && RECIPES[o.aim]; return r ? Math.max(0, (r.trees.find(t => t.k === k)?.n ?? 0) - agedLeft(o, k)) : 0 }
/** Heartwood that stays for it. */
export const heartKept = (o: Grove) => o.aim ? RECIPES[o.aim]?.heart ?? 0 : 0

// ---- fishing
export const pullsFor = (n: number) => C.fish.first + C.fish.more * n
const DEEPEST = CHASED.fish.reduce((a, _, n) => a + pullsFor(n), 0)
export const isTurn = (hour: number) => C.fish.hours.some(([a, b]) => hour >= a && hour < b)
/** What a pull is worth: one for a perfect moment, one for dawn or dusk. */
export const pullWorth = (grade: number, hour: number) => +(grade >= C.fish.perfect) + +isTurn(hour)
export const deeper = (o: Water, by: number): Partial<Water> => by ? { deep: Math.min(DEEPEST, (o.deep ?? 0) + by) } : {}
/** Chests that came up, and how far the next one is. */
export function chestsUp(o: Pick<Water, 'deep'> | null): { n: number; into: number; need: number } { let left = o?.deep ?? 0, n = 0; while (n < CHASED.fish.length && left >= pullsFor(n)) left -= pullsFor(n++); return { n, into: left, need: pullsFor(n) } }

// ---- what he has of them
export const chasedOf = (g: Pick<Game, 'dig' | 'grove' | 'water'> & Partial<Pick<Game, 'finds'>>): Set<string> => new Set([...CHASED.mine.slice(0, Math.floor((g.dig?.pieces ?? 0) / C.mine.pieces)), ...CHASED.fish.slice(0, chestsUp(g.water).n)].map(i => i.id).concat((g.grove?.cut ?? []).filter(id => RECIPES[id]), Object.keys(g.finds ?? {}).filter(isChased)))
/** How far he is with one of them, from 0 to 1. */
export function nearTo(g: Pick<Game, 'dig' | 'grove' | 'water'>, id: string): number {
  const c = chaseOf(id); if (!c) return 0; if (chasedOf(g).has(id)) return 1
  if (c.set !== 'mine' && c.set !== 'fish' && c.set !== 'wood') return 0; if (c.set === 'mine') return Math.max(0, Math.min(1, (g.dig?.pieces ?? 0) / C.mine.pieces - c.n)); if (c.set === 'fish') { const u = chestsUp(g.water); return u.n === c.n ? u.into / u.need : 0 }
  const r = RECIPES[id], o = g.grove; return o ? (r.trees.reduce((a, t) => a + Math.min(t.n, agedLeft(o, t.k)), 0) + Math.min(1, o.heart / r.heart)) / (r.trees.reduce((a, t) => a + t.n, 0) + 1) : 0
}
/** For whoever lets the game do it all: carves what can be carved and saves up for the next one. */
export function carveNext(g: Game): Game { const next = () => CHASED.wood.find(i => !g.grove!.cut?.includes(i.id))?.id; if (!g.grove) return g; for (let id = next(); id && canCut(g, id); id = next()) g = cut(g, id); const id = next(); return id && g.grove!.aim !== id ? aim(g, id) : g }
/** For the test lab: every one of them, or none. */
export const chaseAll = (g: Game, all: boolean): Game => ({ ...g, finds: all ? Object.fromEntries(HUNTED.filter(i => !['mine', 'wood', 'fish'].includes(chaseOf(i.id)!.set)).map(i => [i.id, g.at])) : {}, hints: undefined, dig: g.dig && { ...g.dig, pieces: all ? PIECES : 0, open: 0, due: g.dig.floor, hit: undefined }, grove: g.grove && { ...g.grove, aim: undefined, aged: all ? Object.fromEntries(KINDS.map((k, j) => [k, C.wood.reduce((a, r) => a + r[j], 0)])) : {}, cut: all ? CHASED.wood.map(i => i.id) : [] }, water: g.water && { ...g.water, deep: all ? DEEPEST : 0 } })
/** One step further in all three, for the test lab: the next piece lies here, ten ancient trees of each kind, and the next chest comes with the next good pull. */
export const chaseOn = (g: Game): Game => { const u = chestsUp(g.water); return { ...g, dig: g.dig && { ...g.dig, open: 0, hit: undefined, due: g.dig.floor }, grove: g.grove && { ...g.grove, heart: g.grove.heart + 50, aged: Object.fromEntries(KINDS.map(k => [k, (g.grove!.aged?.[k] ?? 0) + 10])) }, water: g.water && { ...g.water, deep: Math.min(DEEPEST, (g.water.deep ?? 0) + u.need - u.into - 1) } } }
const IDS = new Set(HUNTED.map(i => i.id))
export const isChased = (id: string) => IDS.has(id)
