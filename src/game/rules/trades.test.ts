import { describe, expect, it } from 'vitest'
import { addDays, midnight } from '../../lib/dates'
import { bank, begin, blankGame, fillGame, forgeCost, forgeOf, oreCost, reconcile, settle, tradeAll, upgrade, view, wearBest, workAll } from './game'
import { ITEM, REALMS } from './items'
import { gather } from './layers'
import { around, BLOCKS, descend, digView, faceOf, STONES, stoneLevel, stonesFor, strike, strikesOf } from './mine'
import { carve, fell, plant, plotsOf, totemCost, treeView, waiting } from './grove'
import { baitOf, bite, bookStars, castAll, FISH, land, starsOf } from './water'
import { raise, season, sharpen, skillCap, TRADES } from './trades'
import { TUNING as T } from './tuning'
import type { Deed, Game } from './types'

const D = '2027-01-04', HOUR = 3600_000, T0 = midnight(D).getTime() + 8 * HOUR, did: Deed[] = [{ id: 'a', name: 'a', kind: 'focus', part: 1, extra: false }]
const at = (wave: number, p: Partial<Game> = {}): Game => ({ ...begin(blankGame(), D, T0), run: { wave, part: 0 }, ...p }), days = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(D, i - n), { e: 100, p: 0, b: 100, k: { focus: 100 } }]))
const grown = (n: number, p: Partial<Game> = {}) => at(600, { start: addDays(D, -n), days: days(n), ...p }), see = (g: Game) => view(g, [], D)

describe('professions', () => {
  it('have a spot and a keepsake for every realm', () => { for (const t of TRADES) { expect(t.spots).toHaveLength(REALMS.length); expect(t.finds).toHaveLength(REALMS.length) } expect(new Set(TRADES.flatMap(t => [...t.spots, ...t.finds])).size).toBe(42); expect(T.trades.spots).toHaveLength(REALMS.length) })
  it('open one by one and work side by side', () => { expect([150, 151, 401, 551].map(w => see(at(w)).trades.filter(t => t.open).length)).toEqual([0, 1, 2, 3]); expect(Object.keys(bank(at(90), T0 + HOUR / 60).game.trades)).toEqual([]); const g = bank(at(600), T0 + 5 * HOUR).game; expect(Object.keys(g.trades)).toEqual(['mine', 'wood', 'fish']); expect(g.trades.mine!.w).toBeCloseTo(10); expect(g.trades.wood!.w).toBeCloseTo(5) })
  it('give the same however often they are asked, across levels and spots', () => {
    const g = grown(12, { tools: { mine: 6 } }); let a = g; for (let i = 1; i <= 92; i++) a = bank(a, T0 + i * HOUR / 4).game; const b = bank(g, T0 + 23 * HOUR).game
    for (const t of TRADES) { expect(a.trades[t.id]!.w).toBeCloseTo(b.trades[t.id]!.w, 5); expect(a.trades[t.id]!.s).toBeCloseTo(b.trades[t.id]!.s, 4) } expect(see(b).trades[0].level).toBeGreaterThan(1)
  })
  it('get far more from a day of habits than from a day of waiting', () => { const g = at(600), idle = bank(g, T0 + 24 * HOUR).game, busy = settle(g, () => did, D, T0); expect(busy.trades.wood!.w).toBe(T.trades.habit); expect(T.trades.habit + T.trades.play).toBeGreaterThanOrEqual(2 * idle.trades.wood!.w); expect(settle(busy, () => did, D, T0)).toBe(busy) })
  it('never get far past his level, though the store still fills', () => { let g = at(600); for (let i = 0; i < 60; i++) g = bank(g, g.at + 24 * HOUR).game; const v = see(g), m = v.trades[0]; expect(m.level).toBe(skillCap(v.level)); expect(m.capped).toBe(true); expect(m.into).toBe(m.need); const n = bank(g, g.at + HOUR).game; expect(n.trades.mine!.w).toBe(g.trades.mine!.w); expect(n.trades.mine!.s).toBeGreaterThan(g.trades.mine!.s) })
  it('make him stronger, and never weaker', () => { const g = grown(20), p = see(g).power; expect(see({ ...g, trades: { mine: { w: 3000, s: 0 } } }).power).toBeGreaterThan(p); expect(see({ ...g, trades: { fish: { w: 3000, s: 0 } } }).power).toBeGreaterThan(p); expect(see({ ...g, halls: { hall: 5 } }).power).toBeGreaterThan(p) })
  it('put the feast on the table only on a day with a habit', () => { const g = grown(3), fed = { ...g, days: { ...g.days, [D]: { e: 1, p: 0 } } }, stew = (x: Game) => see({ ...x, feast: 'stew' }).power, gold = (x: Game) => see({ ...x, feast: 'plate' }).power; expect(stew(g)).toBe(gold(g)); expect(stew(fed)).toBeGreaterThan(gold(fed)); expect(see(fed).feast).toBe(true) })
})
describe('what goods buy', () => {
  it('takes the price once, and stops at what his level allows', () => {
    const g = grown(10, { gold: 1e9, trades: { mine: { w: 0, s: 0 }, wood: { w: 0, s: 1e9 }, fish: { w: 0, s: 1e9 } } }); expect(raise(g, 'hall', 5).trades.wood!.s).toBe(1e9 - T.halls.cost); expect(raise(g, 'nonsense', 5)).toBe(g); expect(raise(g, 'hall', 0)).toBe(g); expect(season({ ...g, trades: {} }, 'stew', 5).dishes).toEqual({}); expect(sharpen(g, 'mine', 5).tools.mine).toBe(1)
    const level = see(g).level, all = tradeAll(g, { level }); expect(new Set(Object.values(all.halls))).toEqual(new Set([T.cap.hall(level)])); expect(Object.values(all.dishes)).toHaveLength(4); expect(tradeAll(all, { level })).toBe(all); expect(tradeAll({ ...g, run: { wave: 90, part: 0 } }, { level }).halls).toEqual({}); expect(tradeAll(g, { level }, 'fish').halls).toEqual({})
  })
  it('keeps upgrades with the slot when something better goes in', () => {
    const g = grown(20, { gold: 1e6, loot: { a: { items: ['squire', 'paladin'], gold: 0, at: 1, v: 3 } }, trades: { mine: { w: 0, s: 1000 } } }), a = upgrade(upgrade(upgrade(g, 'squire'), 'squire'), 'squire'); expect(forgeOf(a, 'paladin')).toBe(3); expect(a.trades.mine!.s).toBe(1000 - oreCost(ITEM.squire, 2)); expect(oreCost(ITEM.squire, 1)).toBe(0); expect(forgeCost(ITEM.squire, 1)).toBe(forgeCost(ITEM.paladin, 1))
    expect(upgrade({ ...a, trades: {} }, 'squire').forge).toEqual(a.forge); expect(forgeOf(wearBest(a, D), 'paladin')).toBe(3)
  })
})
/** A hero with everything open, that many full days after it opened. */
const after = (n: number, p: Partial<Game> = {}): Game => { const g = bank(grown(20, p), T0 + 1).game; return { ...g, days: { ...g.days, [addDays(D, -21)]: { e: n * 100, p: 0 } }, start: addDays(D, -21) } }, know = (g: Game) => gather(g, D)
describe('the mine', () => {
  it('gives strikes for habits and never for waiting', () => { const g = after(0); expect(strikesOf(know(g))).toBe(T.dig.start); expect(strikesOf(know(bank(g, T0 + 20 * HOUR).game))).toBe(T.dig.start); expect(strikesOf(know(after(1)))).toBe(T.dig.start + 10) })
  it('hides the same things in a floor every time, and always a way down', () => { const g = after(0); for (let n = 1; n < 40; n++) { const f = faceOf(g, n), c = (b: string) => f.filter(x => x === b).length; expect(f).toEqual(faceOf(g, n)); expect(f).toHaveLength(BLOCKS); expect([c('down'), c('vein'), c('geode')]).toEqual([1, T.dig.veins, n % T.dig.vault ? 1 : T.dig.vaultGeodes]) } expect(around(0)).toHaveLength(3); expect(around(12)).toHaveLength(8) })
  it('tells the truth about what is near, and takes one strike a block', () => {
    let g = after(3); const face = faceOf(g, 1), down = face.indexOf('down'); for (let i = 0; i < BLOCKS; i++) { const was = strikesOf(know(g)); if (i === down) continue; g = strike(know(g), i); expect(strikesOf(know(g))).toBe(was - 1); expect(strike(know(g), i)).toBe(g); const v = digView(know(g))!; expect(v.spots[i].near).toBe(around(i).filter(n => n > i && ['vein', 'geode'].includes(face[n])).length); expect(v.spots[i].draft).toBe(around(i).includes(down)) }
    expect(digView(know(g))!.left).toBe(0); expect(descend(g)).toBe(g); g = descend(strike(know(g), down)); expect(g.dig).toMatchObject({ floor: 2, open: 0 }); expect(Object.values(g.dig!.stones)).toEqual([1])
  })
  it('stops without strikes', () => { const g = workAll(after(0), D, T0, 'mine'); expect(strikesOf(know(g))).toBe(0); expect(Array.from({ length: BLOCKS }, (_, i) => strike(know(g), i)).every(x => x === g)).toBe(true) })
  it('pays someone who reads the rock better than someone who does not', () => {
    const clever = (g: Game) => { while (strikesOf(know(g))) { const v = digView(know(g))!; if (v.way && !v.left) { g = descend(g); continue } const score = (i: number) => around(i).reduce((a, n) => a + (v.spots[n].broken ? v.spots[n].near ? v.spots[n].near : -3 : .3), 0); g = strike(know(g), v.spots.map((s, i) => ({ s, i })).filter(x => !x.s.broken).sort((a, b) => score(b.i) - score(a.i))[0].i) } return g }
    const g = after(60), start = g.trades.mine!.s, a = clever(g), b = workAll(g, D, T0, 'mine'); expect(a.trades.mine!.w).toBeCloseTo(b.trades.mine!.w); expect(a.trades.mine!.s - start).toBeGreaterThan((b.trades.mine!.s - start) * 1.15)
  })
  it('makes stones grow, each a little slower', () => { for (let l = 0; l < 12; l++) { expect(stoneLevel(stonesFor(l))).toBe(l); expect(stoneLevel(stonesFor(l + 1) - 1)).toBe(l) } const g = after(0); for (const { attr } of STONES) expect(see({ ...g, dig: { ...g.dig!, stones: { [attr]: 3 } } }).power).toBeGreaterThan(see(g).power) })
})
describe('the grove', () => {
  const skilled: Partial<Game> = { trades: { wood: { w: 5000, s: 0 } } }
  it('starts with a ripe tree and room for more', () => { const g = after(0); expect(plotsOf(know(g))).toBe(3); expect(treeView(know(g), 0)).toMatchObject({ age: 'ripe' }); expect(waiting(know(g))).toBe(3); const n = fell(know(g), 0); expect(n.grove).toMatchObject({ heart: 1, felled: 1 }); expect(n.trades.wood!.s).toBeGreaterThan(g.trades.wood!.s); expect(fell(know(n), 0)).toBe(n) })
  it('grows with habits, waits for him and never dies', () => {
    let g = plant(know(after(0, skilled)), 1, 'oak'); const on = (n: number) => treeView(know({ ...g, days: { ...g.days, [addDays(D, -21)]: { e: n * 100, p: 0 } } }), 1)!; expect(on(0)).toMatchObject({ rings: 0, age: 'sapling', days: 4 }); expect(on(3)).toMatchObject({ age: 'young', days: 1 }); expect(on(4)).toMatchObject({ age: 'ripe', heart: 3 }); expect(on(8)).toMatchObject({ age: 'ancient', days: 0 }); expect(on(90)).toEqual(on(8)); expect(fell(know(g), 1)).toBe(g); expect(on(8).hours).toBeGreaterThan(2 * on(4).hours)
    expect(bank(g, T0 + 20 * HOUR).game.grove).toEqual(g.grove); g = plant(know(g), 1, 'iron'); expect(g.grove!.trees[1]!.k).toBe('oak')
  })
  it('gives more for two kinds side by side, and keeps to level and room', () => { const g = after(0, skilled), two = (k: 'birch' | 'iron') => treeView(know(plant(know(g), 1, k)), 0)!.hours; expect(two('iron')).toBeCloseTo(two('birch') * T.grove.mixed); const low = after(0); expect(plant(know(low), 1, 'iron')).toBe(low); expect(plant(know(low), 3, 'birch')).toBe(low) })
  it('carves what he chooses, for its price', () => { const g = after(0), r = { ...g, grove: { ...g.grove!, heart: 11 } }, a = carve(carve(r, 'wolf', 9), 'wolf', 9); expect(a.grove).toMatchObject({ heart: 11 - totemCost(0) - totemCost(1), totems: { wolf: 2 } }); expect(carve(a, 'wolf', 9)).toBe(a); expect(carve(r, 'cat', 9)).toBe(r); expect(carve(r, 'wolf', 0)).toBe(r); expect(see(a).power).toBeGreaterThan(see(r).power) })
})
describe('the water', () => {
  it('has three kinds in every water, one of them bound to an hour', () => { expect(FISH).toHaveLength(21); expect(new Set(FISH.map(f => f.name)).size).toBe(21); for (let r = 0; r < 7; r++) expect(FISH.filter(f => f.water === r && f.when)).toHaveLength(1) })
  it('lets the moment decide the size and never the kind', () => { const f = know(after(2)), bad = bite(f, 0, 0, 12)!, good = bite(f, 0, 1, 12)!; expect(good.fish).toBe(bad.fish); expect(good.size).toBeCloseTo(bad.size + T.water.skill); expect(good.cm).toBeGreaterThan(bad.cm); expect(bite(f, 6, 1, 12)).toBeNull(); expect(starsOf(undefined)).toBe(0); expect(starsOf(1)).toBe(3) })
  it('takes one bait a cast, and keeps the best of each kind', () => { let g = after(20), n = baitOf(know(g)); expect(n).toBe(T.water.start + 80); let stars = 0; while (n) { g = land(know(g), 0, (n % 5) / 4, n % 24); expect(baitOf(know(g))).toBe(--n); expect(bookStars(g)).toBeGreaterThanOrEqual(stars); stars = bookStars(g) } expect(land(know(g), 0, 1, 12)).toBe(g); expect(Object.values(g.water!.log).reduce((a, x) => a + x.n, 0)).toBe(84); expect(stars).toBeGreaterThan(5); expect(see(g).power).toBeGreaterThan(see({ ...g, water: { ...g.water!, log: {} } }).power) })
  it('can be left to itself', () => { const g = castAll(know(after(5)), 12); expect(baitOf(know(g))).toBe(0); expect(g.trades.fish!.s).toBeGreaterThan(0) })
})
describe('saves', () => {
  it('keep everything earned before each profession was a thing of its own', () => {
    const { dig: _a, grove: _b, water: _c, ...old } = grown(40, { trades: { mine: { w: 3000, s: 700 }, wood: { w: 900, s: 40 }, fish: { w: 500, s: 5 } }, halls: { hall: 3 }, tools: { mine: 4 } }), g = fillGame(old), was = see(g), n = bank(g, T0 + 1000).game, v = see(n)
    expect(v.trades.map(t => t.level)).toEqual(was.trades.map(t => t.level)); expect(v.trades.every((t, i) => t.stock >= was.trades[i].stock)).toBe(true); expect(n.halls).toEqual(g.halls); expect(n.tools).toEqual(g.tools); expect(v.power).toBeGreaterThanOrEqual(was.power); expect(v.crafts).toEqual({ mine: T.dig.start, wood: plotsOf(know(n)), fish: T.water.start })
  })
  it('join what was done in the professions on two devices', () => {
    const hero = (g: Game) => { const { days: _, loot: _l, forge: _f, ...h } = g; return h }, g = after(6, { acted: 1 }), a = { ...workAll(g, D, T0, 'mine'), acted: 9 }, b = { ...workAll(workAll(g, D, T0, 'fish'), D, T0, 'wood'), acted: 5 }
    const x = reconcile(a, hero(b)), y = reconcile(b, hero(a)); for (const k of ['dig', 'grove', 'water'] as const) expect(x[k]).toEqual(y[k]); expect(x.dig).toEqual(a.dig); expect(x.water).toEqual(b.water); expect(x.grove).toMatchObject({ felled: b.grove!.felled }); const { dig: _d, grove: _e, water: _w, ...older } = hero(a); expect(reconcile(b, older)).toMatchObject({ water: b.water, dig: b.dig })
  })
  it('from before there were professions still load', () => { const { trades: _a, tools: _b, halls: _c, dishes: _d, focus: _e, feast: _f, ...old } = grown(5); const g = fillGame(old); expect(g.trades).toEqual({}); expect(see(bank(g, T0 + HOUR).game).trades[0].stock).toBeGreaterThan(0) })
  it('join on two devices without losing work', () => {
    const hero = (g: Game) => { const { days: _, loot: _l, forge: _f, ...h } = g; return h }, a = grown(5, { acted: 5, trades: { mine: { w: 50, s: 10 } }, halls: { hall: 2 } }), b = grown(5, { acted: 2, trades: { mine: { w: 80, s: 500 }, wood: { w: 5, s: 5 } }, halls: { war: 1 } })
    const x = reconcile(a, hero(b)), y = reconcile(b, hero(a)); expect(x.trades).toEqual(y.trades); expect(x.trades).toEqual({ mine: { w: 80, s: 10 }, wood: { w: 5, s: 5 } }); expect(x.halls).toEqual({ hall: 2, war: 1 })
  })
})
