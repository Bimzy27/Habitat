import type { Chapter, Game } from './types'
import { seed } from './luck'
import { TUNING as T } from './tuning'
import { num, pct, tr } from '../../lib/words'

/**
 * Setting out again begins a new chapter, and feathers are what it pays in. Three things make it worth it:
 *   heirlooms  what feathers buy: things that go from chapter to chapter. A feather that was spent still counts for his attributes.
 *   the chest  every full chapter leaves one behind (chapterChests in game.ts)
 *   vows       each chapter is climbed under one, with a gain and a price. None may be a must (tested), and none touches chests or what a habit is worth.
 * They only turn numbers that were there before: no new stats, agreed with the owner.
 */

// ---- what is open. Old players keep what they had when the waves that open things moved.
export type Opens = keyof typeof T.opens
const EARLIER: Partial<Record<Opens, number>> = { relics: 51, mine: 101, study: 151, wood: 251, fish: 401, feathers: 501 }
const bestOf = (g: Game) => Math.max(g.run.wave, ...g.tops)
/** What a hero from before had opened by the waves of that time. */
export const keptOf = (g: Game): Opens[] => (g.rules ?? 1) >= 3 ? (g.kept ?? []) as Opens[] : (Object.keys(EARLIER) as Opens[]).filter(k => bestOf(g) >= EARLIER[k]!)
export const isOpen = (g: Game, id: string): boolean => !(id in T.opens) || bestOf(g) >= T.opens[id as Opens] || keptOf(g).includes(id as Opens)

// ---- vows
export interface Vow { id: string; name: string; icon: string; gain: string; price: string }
const V = T.vows
export const VOWS: Vow[] = [
  { id: 'giants', name: tr('Vow of Giants'), icon: 'relic-tooth', gain: tr('Relics count double'), price: tr('{p} power against bosses', { p: '−' + pct(1 - V.giants.boss) }) },
  { id: 'dawn', name: tr('Vow of Dawn'), icon: 'relic-horn', gain: tr('Habits push you {p} further', { p: pct(V.dawn.surge - 1) }), price: tr('Fights {p} slower alone', { p: pct(1 - V.dawn.alone) }) },
  { id: 'craft', name: tr('Vow of Craft'), icon: 'layer-trades', gain: tr('Professions work {p} faster', { p: pct(V.craft.work - 1) }), price: tr('Half the gold') },
  { id: 'hand', name: tr('Vow of the Empty Hand'), icon: 'layer-feathers', gain: tr('+{p} feathers at the end', { p: pct(V.hand.feathers - 1) }), price: tr('No trainer') },
  { id: 'table', name: tr('Vow of the Long Table'), icon: 'dish-roast', gain: tr('All four dishes at once'), price: tr('Training counts half') },
  { id: 'old', name: tr('Vow of the Unforgotten'), icon: 'of-tome', gain: tr('+{p} attributes for each vow you have kept', { p: pct(V.old.each) }), price: tr('{p} power against bosses', { p: '−' + pct(1 - V.old.boss) }) }
]
export const VOW = Object.fromEntries(VOWS.map(v => [v.id, v])) as Record<string, Vow>
export const sworn = (g: Game, id: string) => !!g.vow?.includes(id)
/** The different vows he has climbed a full chapter under. */
export const isFull = (c: Pick<Chapter, 'd'>) => c.d >= T.feathers.full
export const vowsKept = (g: Game) => new Set((g.chapters ?? []).filter(c => isFull(c)).flatMap(c => c.v))
/** What comes after the last wave that opens something, by full days of habits. */
export const LATER = [{ id: 'hand', at: T.later.hand, name: VOW.hand.name }, { id: 'table', at: T.later.table, name: VOW.table.name }, { id: 'old', at: T.later.old, name: VOW.old.name }, { id: 'twin', at: T.later.twin, name: tr('Two vows at once') }]
const came = (id: string, effort: number) => effort / T.fullDay >= (LATER.find(l => l.id === id)?.at ?? 0)
/** How many vows a chapter can carry. */
export const vowsAtOnce = (effort: number) => came('twin', effort) ? 2 : 1
/** The three vows to choose from for a chapter. The same on every device, however often it is looked at. */
export function offers(g: Game, effort: number, climb: number): Vow[] {
  const open = VOWS.filter(v => came(v.id, effort) && (v.id !== 'table' || isOpen(g, 'fish'))), rnd = seed(`vow/${g.start}/${climb}`), order = new Map(open.map(v => [v.id, rnd()])), three = [...open].sort((a, b) => order.get(a.id)! - order.get(b.id)!).slice(0, 3)
  return open.filter(v => three.includes(v))
}
/** Only what is offered can be sworn, and never more than he may carry. */
export const allowed = (g: Game, ids: string[], effort: number, climb: number) => { const o = offers(g, effort, climb); return [...new Set(ids)].filter(id => o.some(v => v.id === id)).slice(0, vowsAtOnce(effort)) }
/** For whoever was already on a later climb when vows came, or set out without one. It holds until the next chapter. */
export const swear = (g: Game, ids: string[], effort: number): Game => { const v = g.climb && !g.vow?.length ? allowed(g, ids, effort, g.climb) : []; return v.length ? { ...g, vow: v } : g }

// ---- heirlooms
/** tier: they come three at a time, the later ones after more chapters. max: how often one can be raised. */
export interface Heir { id: string; tier: number; name: string; icon: string; max: number; effect: (n: number) => string }
const H = T.heirs
export const HEIRS: Heir[] = [
  { id: 'way', tier: 0, name: tr('Old Waystone'), icon: 'way', max: H.way.max, effect: n => tr('Start at {p} of your best wave', { p: pct(n * H.way.each) }) },
  { id: 'drill', tier: 0, name: tr("Drillmaster's Book"), icon: 'layer-train', max: H.drill.max, effect: n => tr('Keep {p} of your training', { p: pct(n * H.drill.each) }) },
  { id: 'purse', tier: 0, name: tr('Bottomless Purse'), icon: 'relic-coin', max: H.purse.max, effect: n => tr('+{p} gold', { p: pct(n * H.purse.each) }) },
  { id: 'drum', tier: 1, name: tr('Marching Drum'), icon: 'relic-horn', max: H.drum.max, effect: n => tr('Habits push you {p} further', { p: pct(n * H.drum.each) }) },
  { id: 'whistle', tier: 1, name: tr("Foreman's Whistle"), icon: 'hall-shed', max: H.whistle.max, effect: n => tr('Professions work {p} faster', { p: pct(n * H.whistle.each) }) },
  { id: 'fang', tier: 1, name: tr("Slayer's Fang"), icon: 'relic-tooth', max: H.fang.max, effect: n => tr('+{p} power against bosses', { p: pct(n * H.fang.each) }) },
  { id: 'boots', tier: 2, name: tr("Veteran's Boots"), icon: 'fe-road', max: H.boots.max, effect: n => tr('Waves you know fall {p} faster', { p: pct(n * H.boots.each) }) },
  { id: 'plume', tier: 2, name: tr('Golden Plume'), icon: 'layer-feathers', max: H.plume.max, effect: n => tr('+{p} feathers', { p: pct(n * H.plume.each) }) },
  { id: 'trunk', tier: 2, name: tr('War Trunk'), icon: 'hall-bank', max: H.trunk.max, effect: n => tr('+{p} goods and gold in chapter chests', { p: pct(n * H.trunk.each) }) }
]
export const HEIR = Object.fromEntries(HEIRS.map(h => [h.id, h])) as Record<string, Heir>
type HeirId = keyof typeof H
/** What an heirloom adds, as a fraction. */
export const heir = (g: Game, id: HeirId) => (g.heirs?.[id] ?? 0) * H[id].each
/** Chapters that count. Climbs from before they were written down all do, a chapter cut short does not. */
export const told = (g: Game) => Math.max(0, g.climb - (g.chapters ?? []).filter(c => !isFull(c)).length)
export const heirOpen = (g: Game, id: string) => told(g) >= T.heirTiers[HEIR[id].tier].after
export const heirCost = (id: string, n: number) => Math.round(T.heirTiers[HEIR[id].tier].cost * T.heirGrows ** n)
/** Feathers not spent yet. Added up from what was bought, so two devices can never spend one into nothing. */
export const loose = (g: Game) => Math.max(0, g.feathers - HEIRS.reduce((a, h) => { for (let n = 0; n < (g.heirs?.[h.id] ?? 0); n++) a += heirCost(h.id, n); return a }, 0))
export function pass(g: Game, id: string): Game {
  const h = HEIR[id], n = g.heirs?.[id] ?? 0; return !h || n >= h.max || !heirOpen(g, id) || loose(g) < heirCost(id, n) ? g : { ...g, heirs: { ...g.heirs, [id]: n + 1 } }
}
/** Buys whatever is cheapest for as long as feathers last. */
export function passAll(g: Game): Game {
  for (let i = 0; i < 200; i++) { const h = HEIRS.filter(x => pass(g, x.id) !== g).sort((a, b) => heirCost(a.id, g.heirs?.[a.id] ?? 0) - heirCost(b.id, g.heirs?.[b.id] ?? 0))[0]; if (!h) break; g = pass(g, h.id) }
  return g
}

// ---- what they change elsewhere
/** How fast he fights when no habit pushes him. */
export const alone = (g: Game) => sworn(g, 'dawn') ? V.dawn.alone : 1
export const workBy = (g: Game) => (sworn(g, 'craft') ? V.craft.work : 1) * (1 + heir(g, 'whistle'))
/** What a lesson with the trainer is worth. */
export const lesson = (g: Game) => sworn(g, 'hand') ? 0 : T.train.each * (sworn(g, 'table') ? V.table.train : 1)
export const feathersBy = (g: Game) => (sworn(g, 'hand') ? V.hand.feathers : 1) * (1 + heir(g, 'plume'))
/** Where the next chapter begins. Never past what he has beaten, so no boss is skipped. */
export const startWave = (g: Game) => Math.max(1, Math.floor(bestOf(g) * heir(g, 'way')))
/** Up to which wave he knows the way, and how much faster he is there. */
export const known = (g: Game): [number, number] => [Math.max(0, ...g.tops), 1 + heir(g, 'boots')]
export const chapterName = (climb: number) => tr('Chapter {n}', { n: num(climb + 1) })
