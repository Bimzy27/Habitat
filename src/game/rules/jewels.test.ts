import { describe, expect, it } from 'vitest'
import { bank, blankGame, view } from './game'
import { gather } from './layers'
import { canSet, jewelsOf, nextGem, roomFor, setGem, type Setting } from './jewels'
import { BLOCKS, digAll, digView, faceOf, litOn } from './mine'
import { petOf, PETS } from './pets'
import { gemsOf } from './purse'
import { TRADES } from './trades'
import { firstGrove, treeView } from './grove'
import { bite, FISHES } from './water'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2026-12-28', NOW = 1.8e12, rich = (g = 1e5) => ({ test: { g, at: 1 } }), all: Setting[] = [...TRADES.map(t => t.id), ...PETS.map(p => `pet-${p.id}` as Setting)]
const game = (more: Partial<Game> = {}): Game => ({ ...blankGame(), start: '2026-11-01', at: NOW, days: { '2026-12-01': { e: 5000, p: 100 } }, tops: [900], ledger: rich(), dig: { from: 0, spent: 0, floor: 1, open: 0, stones: {} }, grove: firstGrove(5000), water: { from: 0, spent: 0, log: {} }, pets: { from: 0, pal: 'raven', own: Object.fromEntries(PETS.map((p, i) => [p.id, { at: i + 1, n: 0, fed: 3 }])) }, ...more })
const fill = (g: Game, l = all) => l.reduce((x, w) => { for (let i = 0; i < 9; i++) x = setGem(x, w, NOW); return x }, g)

describe('gems at work', () => {
  it('sets one gem after the other, each for its price, until there is no room', () => {
    let g = game(); for (const cost of T.jewels.collar) { const had = gemsOf(g); expect(nextGem(g, 'pet-boar')).toBe(cost); g = setGem(g, 'pet-boar', NOW); expect(gemsOf(g)).toBe(had - cost) }
    expect(nextGem(g, 'pet-boar')).toBeNull(); expect(setGem(g, 'pet-boar', NOW)).toBe(g); expect(jewelsOf(g, 'pet-boar')).toBe(roomFor('pet-boar')); expect(jewelsOf(g, 'pet-raven')).toBe(0)
  })
  it('needs the gems, and the pet or profession it belongs to', () => {
    for (const w of all) { expect(canSet(game(), w)).toBe(true); expect(canSet(game({ ledger: rich(nextGem(game(), w)! - 1) }), w)).toBe(false); expect(canSet(game({ dig: null, grove: null, water: null, pets: null }), w)).toBe(false) }
  })
  it('adds no Power, and slows nothing down', () => {
    const v = (g: Game) => view(g, [], D), a = v(game()), b = v(fill(game())); expect(b.power).toBe(a.power); expect(b.sheet).toEqual(a.sheet); expect(b.bossPower).toBeGreaterThanOrEqual(a.bossPower)
    expect(bank(fill(game()), NOW + 4e7).game.run.wave).toBeGreaterThanOrEqual(bank(game(), NOW + 4e7).game.run.wave)
  })
  it('makes a pet help more, beside him or not', () => { for (const id of ['raven', 'boar'] as const) { const n = (g: Game) => petOf(gather(g, D), id).counts; expect(n(fill(game())) / n(game())).toBeCloseTo(1 + T.jewels.collar.length * T.jewels.help) } })
  it('pays once when two devices set the same gem', () => {
    const a = setGem(game(), 'mine', NOW), b = setGem(game(), 'mine', NOW + 5), g: Game = { ...a, ledger: { ...a.ledger, ...b.ledger } }; expect(jewelsOf(g, 'mine')).toBe(1); expect(gemsOf(g)).toBe(1e5 - T.jewels.tool[0])
  })
})
describe('a jewel for each profession', () => {
  it('shows finds in the mine, and only real ones', () => {
    const g = fill(game()); expect(litOn(game(), 1)).toEqual([])
    for (let floor = 1; floor < 40; floor++) { const l = litOn(g, floor), face = faceOf(g, floor); expect(new Set(l).size).toBe(T.jewels.tool.length); for (const i of l) { expect(i).toBeLessThan(BLOCKS); expect(['vein', 'geode']).toContain(face[i]) } }
    expect(digView(gather(g, D))!.spots.filter(s => s.lit)).toHaveLength(T.jewels.tool.length)
  })
  it('lights a find that is still hidden when it is set in the middle of a floor', () => {
    const face = faceOf(game(), 1), finds = face.flatMap((b, i) => b === 'vein' || b === 'geode' ? [i] : [])
    for (const last of finds) { const open = finds.filter(i => i !== last).reduce((a, i) => a | 1 << i, 0), g = setGem(game({ dig: { from: 0, spent: 5, floor: 1, open, stones: {} } }), 'mine', NOW); expect(litOn(g, 1)).toEqual([last]) }
  })
  it('also helps whoever lets the pick dig by itself', () => { const ore = (g: Game) => digAll(gather(g, D)).trades.mine!.s; expect(ore(fill(game(), ['mine']))).toBeGreaterThan(ore(game())) })
  it('makes mixed trees worth more, and only those', () => {
    const hours = (g: Game, two: 'oak' | 'birch') => treeView(gather({ ...g, grove: { ...g.grove!, trees: [{ k: 'birch', at: 0 }, { k: two, at: 0 }] } }, D), 0)!.hours, by = (T.grove.mixed + T.jewels.tool.length * T.jewels.mixed) / T.grove.mixed
    expect(hours(fill(game()), 'oak') / hours(game(), 'oak')).toBeCloseTo(by); expect(hours(fill(game()), 'birch')).toBe(hours(game(), 'birch'))
  })
  it('draws rare fish', () => {
    const rare = (g: Game) => Array.from({ length: 600 }, (_, spent) => bite(gather({ ...g, water: { from: -1e6, spent, log: {} } }, D), 0, .5, 12)!).filter(c => FISHES[c.fish.id].kind === 2).length; expect(rare(fill(game())) / rare(game())).toBeGreaterThan(1.4)
  })
})
