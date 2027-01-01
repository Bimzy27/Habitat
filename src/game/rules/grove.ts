import type { Game, Grove, Tree } from './types'
import { keepsTrees } from './oath'
import { type Crew, earn, levelOf } from './trades'
import { mixedBy } from './jewels'
import { heartKept, wanting } from './chase'
import { gift } from './tree'
import { TUNING as T } from './tuning'
import { pct, tr } from '../../lib/words'

/**
 * Woodcutting is a grove, and a matter of patience. He plants, and every full day of habits adds a ring to each tree that stands. A ripe tree can be felled,
 * or left until it is ancient and worth more. Two different kinds side by side give more than two alike. Waiting never costs a tree anything.
 * What only the grove has: heartwood, carved into the totem of his choice, and ancient trees, carved into items that no chest holds (chase.ts).
 */
export type WoodId = 'birch' | 'oak' | 'iron'
export interface Wood { id: WoodId; name: string; rings: number; rich: number; heart: number; opens: number }
export const WOODS: Wood[] = [{ id: 'birch', name: tr('Birch'), rings: 2, rich: 1, heart: 1, opens: 1 }, { id: 'oak', name: tr('Oak'), rings: 4, rich: 1.2, heart: 3, opens: 4 }, { id: 'iron', name: tr('Ironwood'), rings: 8, rich: 1.45, heart: 8, opens: 10 }]
export const WOOD = Object.fromEntries(WOODS.map(w => [w.id, w])) as Record<WoodId, Wood>
export const TOTEMS = [
  { id: 'bear', name: tr('Bear totem'), effect: (n: number) => tr('+{p} toughness', { p: pct(n * T.grove.totem) }) }, { id: 'wolf', name: tr('Wolf totem'), effect: (n: number) => tr('+{p} damage', { p: pct(n * T.grove.totem) }) },
  { id: 'raven', name: tr('Raven totem'), effect: (n: number) => tr('Habits push you {p} further', { p: pct(n * T.grove.totem) }) }
]
const skillOf = (f: Crew) => levelOf(f.g.trades.wood?.w ?? 0, f.level)
export const plotsOf = (f: Crew) => T.grove.plots.filter(l => skillOf(f) >= l).length
/** The level that brings the next plot, if there is one. */
export const nextPlot = (f: Crew) => T.grove.plots.find(l => l > skillOf(f)) ?? null
export const canPlant = (f: Crew, k: WoodId) => skillOf(f) >= WOOD[k].opens
export type Age = 'sapling' | 'young' | 'ripe' | 'ancient'
/** rings: grown so far, with the part of today's. days: full days until it is ripe, or ancient once it is. */
export interface TreeView { kind: Wood; rings: number; age: Age; days: number; mixed: boolean; hours: number; heart: number }
export const ringsOf = (f: Crew, t: Tree) => Math.min(WOOD[t.k].rings * 2, Math.max(0, (f.effort - t.at) / T.fullDay))
export function treeView(f: Crew, i: number): TreeView | null {
  const all = f.g.grove?.trees ?? [], t = all[i]; if (!t) return null
  const kind = WOOD[t.k], rings = ringsOf(f, t), age = rings >= kind.rings * 2 ? 'ancient' : rings >= kind.rings ? 'ripe' : rings >= kind.rings / 2 ? 'young' : 'sapling', old = age === 'ancient', mixed = [all[i - 1], all[i + 1]].some(n => n && n.k !== t.k)
  return { kind, rings, age, days: old ? 0 : Math.max(1, Math.ceil((age === 'ripe' ? 2 : 1) * kind.rings - rings)), mixed, hours: Math.floor(rings) * T.grove.ring * kind.rich * (old ? T.grove.ancient : 1) * (mixed ? mixedBy(f.g) : 1), heart: age === 'ripe' ? kind.heart : old ? Math.round(kind.heart * T.grove.ancientHeart) : 0 }
}
export const isRipe = (t: TreeView | null) => t?.age === 'ripe' || t?.age === 'ancient'
/** The first look at the grove: a birch that is ripe already, so there is something to fell. */
export const firstGrove = (effort: number): Grove => ({ trees: [{ k: 'birch', at: effort - WOOD.birch.rings * T.fullDay }], heart: 0, totems: {}, felled: 0 })
const put = (g: Game, i: number, t: Tree | null, more: Partial<Grove> = {}): Game => { const trees = [...g.grove!.trees]; while (trees.length <= i) trees.push(null); trees[i] = t; return { ...g, grove: { ...g.grove!, trees, ...more } } }
export const plant = (f: Crew, i: number, k: WoodId): Game => !f.g.grove || i < 0 || i >= plotsOf(f) || f.g.grove.trees[i] || !canPlant(f, k) ? f.g : put(f.g, i, { k, at: f.effort - Math.min(1, gift(f.g, 'sprout')) * T.fullDay })
export function fell(f: Crew, i: number): Game {
  const { g } = f, t = treeView(f, i); if (!t || !isRipe(t)) return g
  return put({ ...g, trades: earn(f, 'wood', Math.floor(t.rings) * T.grove.ring, t.hours) }, i, null, { heart: g.grove!.heart + t.heart, felled: g.grove!.felled + 1, ...(t.age === 'ancient' && { old: (g.grove!.old ?? 0) + 1, aged: { ...g.grove!.aged, [t.kind.id]: (g.grove!.aged?.[t.kind.id] ?? 0) + 1 } }) })
}
/** Fells what is ripe, and plants what takes longest wherever there is room, never two of a kind side by side if it can be helped. What the item he saves up for needs comes first, and stands until it is ancient. */
export function tend(f: Crew): Game {
  if (!f.g.grove) return f.g
  let g = f.g; const standing = (k: WoodId, n = g.grove!.trees.length) => g.grove!.trees.slice(0, n).filter(t => t?.k === k).length
  for (let i = 0; i < g.grove!.trees.length; i++) { const k = g.grove!.trees[i]?.k; if (treeView({ ...f, g }, i)?.age === 'ancient' || !keepsTrees(g) && !(k && standing(k, i) < wanting(g.grove!, k))) g = fell({ ...f, g }, i) }
  const now = { ...f, g }, able = WOODS.filter(w => canPlant(now, w.id)).reverse()
  for (let i = 0; i < plotsOf(now); i++) if (!g.grove!.trees[i]) g = plant({ ...f, g }, i, (able.find(w => wanting(g.grove!, w.id) > standing(w.id)) ?? able.find(w => w.id !== g.grove!.trees[i - 1]?.k && w.id !== g.grove!.trees[i + 1]?.k) ?? able[0]).id)
  return g
}
/** How many plots wait for him: a ripe tree, or nothing planted. */
export const waiting = (f: Crew) => f.g.grove ? Array.from({ length: plotsOf(f) }, (_, i) => treeView(f, i)).filter(t => !t || isRipe(t)).length : 0
export const totemCost = (n: number) => T.grove.carve[0] + T.grove.carve[1] * n
export function carve(g: Game, id: string, cap: number): Game { const o = g.grove, n = o?.totems[id] ?? 0, cost = totemCost(n); return !o || n >= cap || o.heart < cost || !TOTEMS.some(t => t.id === id) ? g : { ...g, grove: { ...o, heart: o.heart - cost, totems: { ...o.totems, [id]: n + 1 } } } }
export const totemBoost = (g: Game, id: string) => 1 + (g.grove?.totems[id] ?? 0) * T.grove.totem * (1 + gift(g, 'carve'))
/** Heartwood there is for totems, once what he saves up for is put aside. */
export const heartFree = (o: Grove) => o.heart - heartKept(o)
/** Two devices: what stands follows the one used last (a), like the timber it was turned into. Totems stay. */
export function joinGrove(a: Grove | null, b: Grove | null): Grove | null {
  if (!a || !b) return a ?? b
  const totems = { ...a.totems }; for (const k in b.totems) totems[k] = Math.max(totems[k] ?? 0, b.totems[k])
  const aged = { ...a.aged }; for (const k in b.aged) { const w = k as WoodId; aged[w] = Math.max(aged[w] ?? 0, b.aged![w]!) }
  const cut = [...new Set([...a.cut ?? [], ...b.cut ?? []])], old = Math.max(a.old ?? 0, b.old ?? 0), { aim, ...rest } = a
  return { ...rest, totems, felled: Math.max(a.felled, b.felled), ...(old && { old }), ...(Object.keys(aged).length && { aged }), ...(cut.length && { cut }), ...(aim && !cut.includes(aim) && { aim }) }
}
