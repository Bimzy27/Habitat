import type { Dig, Game } from './types'
import { ATTRS, type Attr } from './stats'
import { seed } from './luck'
import { type Crew, earn } from './trades'
import { jewelsOf, line } from './jewels'
import { gift } from './tree'
import { pieceHere, tookPiece } from './chase'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * Mining is a dig, and a matter of reading the rock. Habits give strikes, and each breaks one block of the floor he stands on. A broken block tells how much
 * lies hidden around it, and whether the way down is near. Going down costs nothing and leaves behind what was not found, and deeper floors hold more.
 * What only the mine has: stones, each of which raises one attribute, and now and then a piece of an item that no chest holds (chase.ts).
 */
export type Block = 'rock' | 'vein' | 'geode' | 'down' | 'piece'
const FINDS: Block[] = ['vein', 'geode', 'piece']
export const SIDE = 5, BLOCKS = SIDE * SIDE
export const STONES: { attr: Attr; name: string }[] = [{ attr: 'str', name: tr('War Garnet') }, { attr: 'agi', name: tr('Viper Jade') }, { attr: 'sta', name: tr('Bulwark Amber') }, { attr: 'int', name: tr('Seer Sapphire') }, { attr: 'spi', name: tr('Moon Opal') }]
/** A floor that holds more geodes than others. */
export const isVault = (floor: number) => floor % T.dig.vault === 0
export function faceOf(g: Game, floor: number): Block[] {
  const rnd = seed(`${g.start}/dig/${floor}`), out: Block[] = Array(BLOCKS).fill('rock'), left = out.map((_, i) => i), put = (b: Block, n: number) => { for (; n > 0; n--) out[left.splice(Math.floor(rnd() * left.length), 1)[0]] = b }
  put('down', 1); put('geode', isVault(floor) ? T.dig.vaultGeodes : 1); put('vein', T.dig.veins)
  // A piece takes the place of bare rock, so the rest of the floor is the same with and without it.
  if (g.dig?.floor === floor && pieceHere(g.dig)) { const bare = out.flatMap((b, i) => b === 'rock' ? [i] : []); out[bare[Math.floor(seed(`${g.start}/piece/${floor}`)() * bare.length)]] = 'piece' }
  return out
}
/** The blocks around one, corners too. */
export const around = (i: number) => { const x = i % SIDE, y = Math.floor(i / SIDE), out: number[] = []; for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if (a >= 0 && b >= 0 && a < SIDE && b < SIDE && (a !== x || b !== y)) out.push(b * SIDE + a); return out }
export const isBroken = (d: Dig, i: number) => !!(d.open & 1 << i)
/** The stone a geode holds. */
export const stoneIn = (g: Game, floor: number, i: number) => STONES[Math.floor(seed(`${g.start}/stone/${floor}/${i}`)() * STONES.length)].attr
/** The finds the lamp shows on a floor, one for each gem. A gem set in the middle of a floor picks one that was still hidden, so it never goes to waste. */
export function litOn(g: Game, floor: number): number[] {
  const n = jewelsOf(g, 'mine'), rnd = seed(`${g.start}/lamp/${floor}`), finds = n ? faceOf(g, floor).flatMap((b, i) => b === 'vein' || b === 'geode' ? [{ i, at: rnd() }] : []).sort((a, b) => a.at - b.at).map(x => x.i) : [], out: number[] = []
  for (let k = 1; k <= n; k++) { const { dug } = g.ledger[line('mine', k)], i = finds.find(i => !out.includes(i) && !(dug?.floor === floor && dug.open & 1 << i)); if (i !== undefined) out.push(i) }
  return out
}
/** near: finds still hidden around a broken block. draft: the way down is one of its neighbours and not found yet. lit: the lamp shows that there is something behind it. */
export interface Spot { broken: boolean; lit?: boolean; block?: Block; stone?: Attr; near: number; draft: boolean }
export interface DigView { strikes: number; floor: number; vault: boolean; spots: Spot[]; way: boolean; left: number; more: number }
export const strikesOf = ({ g, effort }: Crew) => g.dig ? Math.max(0, Math.floor((effort - g.dig.from) / T.dig.effort) - g.dig.spent) : 0
/** What a vein is worth on a floor, against the first one. */
export const depthOf = (floor: number) => 1 + Math.min(T.dig.deepest, floor - 1) * T.dig.deeper
export function digView(f: Crew): DigView | null {
  const d = f.g.dig; if (!d) return null
  const face = faceOf(f.g, d.floor), lit = litOn(f.g, d.floor), hidden = (i: number) => !isBroken(d, i) && FINDS.includes(face[i])
  return { strikes: strikesOf(f), floor: d.floor, vault: isVault(d.floor), way: face.some((b, i) => b === 'down' && isBroken(d, i)), left: face.filter((_, i) => hidden(i)).length, more: depthOf(d.floor),
    spots: face.map((b, i) => isBroken(d, i) ? { broken: true, block: b, stone: b === 'geode' ? stoneIn(f.g, d.floor, i) : undefined, near: around(i).filter(hidden).length, draft: around(i).some(n => face[n] === 'down' && !isBroken(d, n)) } : { broken: false, lit: lit.includes(i), near: 0, draft: false }) }
}
/** Whether a strike there costs nothing, which the whole Deepvein set does now and then. Which ones follows from the block. */
const freeAt = (g: Game, floor: number, i: number) => { const n = gift(g, 'lode'); return n > 0 && seed(`${g.start}/free/${floor}/${i}`)() < 1 / n }
export function strike(f: Crew, i: number): Game {
  const { g } = f, d = g.dig; if (!d || i < 0 || i >= BLOCKS || isBroken(d, i) || strikesOf(f) < 1) return g
  const b = faceOf(g, d.floor)[i], stone = b === 'geode' ? stoneIn(g, d.floor, i) : null, goods = b === 'vein' ? T.dig.vein * depthOf(d.floor) : T.dig.rubble
  return { ...g, trades: earn(f, 'mine', T.trades.play * T.dig.effort / T.fullDay, goods), dig: { ...d, spent: d.spent + +!freeAt(g, d.floor, i), open: d.open | 1 << i, stones: stone ? { ...d.stones, [stone]: (d.stones[stone] ?? 0) + 1 } : d.stones, ...(b === 'piece' && tookPiece(d)) } }
}
export function descend(g: Game): Game { const d = g.dig; return d && faceOf(g, d.floor).some((b, i) => b === 'down' && isBroken(d, i)) ? { ...g, dig: { ...d, floor: d.floor + 1, open: 0, due: d.due ?? d.floor + 1 } } : g }
/** Uses every strike without much thought: block after block, and down as soon as he can. Someone who reads the rock finds more. */
export function digAll(f: Crew): Game {
  let g = f.g
  for (let n = strikesOf(f) * 2; n > 0 && strikesOf({ ...f, g }) > 0; n--) { g = descend(g); const d = g.dig!, rnd = seed(`${g.start}/blind/${d.floor}/${d.open}`), l = Array.from({ length: BLOCKS }, (_, i) => i).filter(i => !isBroken(d, i)); g = strike({ ...f, g }, litOn(g, d.floor).find(i => !isBroken(d, i)) ?? l[Math.floor(rnd() * l.length)]) }
  return g
}
/** A stone grows with each one like it: the first level takes one, the second two more, the third three more. */
export const stoneLevel = (n: number) => Math.floor((Math.sqrt(8 * n + 1) - 1) / 2)
export const stonesFor = (level: number) => level * (level + 1) / 2
export const stoneBoost = (g: Game, a: Attr) => 1 + stoneLevel(g.dig?.stones[a] ?? 0) * T.dig.stone * (1 + gift(g, 'stones'))
/** Two devices: the deeper dig counts, and no stone is lost. */
export function joinDig(a: Dig | null, b: Dig | null): Dig | null {
  if (!a || !b) return a ?? b
  const deep = b.floor > a.floor || b.floor === a.floor && b.spent > a.spent ? b : a, more = (b.pieces ?? 0) === (a.pieces ?? 0) ? deep : (b.pieces ?? 0) > (a.pieces ?? 0) ? b : a
  return { from: Math.min(a.from, b.from), spent: Math.max(a.spent, b.spent), floor: deep.floor, open: a.floor === b.floor ? a.open | b.open : deep.open, stones: Object.fromEntries(ATTRS.flatMap(k => { const n = Math.max(a.stones[k] ?? 0, b.stones[k] ?? 0); return n ? [[k, n]] : [] })), ...(more.pieces && { pieces: more.pieces }), ...(more.due !== undefined && { due: more.due }), ...(more.hit !== undefined && { hit: more.hit }) }
}
