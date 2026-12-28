import { describe, expect, it } from 'vitest'
import { addDays, midnight } from '../../lib/dates'
import { bank, begin, blankGame, fillGame, forgeCost, forgeOf, oreCost, reconcile, settle, tradeAll, upgrade, view, wearBest } from './game'
import { ITEM, REALMS } from './items'
import { raise, season, sharpen, skillCap, TRADES } from './trades'
import { TUNING as T } from './tuning'
import type { Deed, Game } from './types'

const D = '2027-01-04', HOUR = 3600_000, T0 = midnight(D).getTime() + 8 * HOUR, did: Deed[] = [{ id: 'a', name: 'a', kind: 'focus', part: 1, extra: false }]
const at = (wave: number, p: Partial<Game> = {}): Game => ({ ...begin(blankGame(), D, T0), run: { wave, part: 0 }, ...p }), days = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(D, i - n), { e: 100, p: 0, b: 100, k: { focus: 100 } }]))
const grown = (n: number, p: Partial<Game> = {}) => at(600, { start: addDays(D, -n), days: days(n), ...p }), see = (g: Game) => view(g, [], D)

describe('professions', () => {
  it('have a spot and a keepsake for every realm', () => { for (const t of TRADES) { expect(t.spots).toHaveLength(REALMS.length); expect(t.finds).toHaveLength(REALMS.length) } expect(new Set(TRADES.flatMap(t => [...t.spots, ...t.finds])).size).toBe(42); expect(T.trades.spots).toHaveLength(REALMS.length) })
  it('open one by one and work side by side', () => { expect([100, 101, 251, 401].map(w => see(at(w)).trades.filter(t => t.open).length)).toEqual([0, 1, 2, 3]); expect(Object.keys(bank(at(90), T0 + HOUR / 60).game.trades)).toEqual([]); const g = bank(at(600), T0 + 5 * HOUR).game; expect(Object.keys(g.trades)).toEqual(['mine', 'wood', 'fish']); expect(g.trades.mine!.w).toBeCloseTo(10); expect(g.trades.wood!.w).toBeCloseTo(5) })
  it('give the same however often they are asked, across levels and spots', () => {
    const g = grown(12, { tools: { mine: 6 } }); let a = g; for (let i = 1; i <= 92; i++) a = bank(a, T0 + i * HOUR / 4).game; const b = bank(g, T0 + 23 * HOUR).game
    for (const t of TRADES) { expect(a.trades[t.id]!.w).toBeCloseTo(b.trades[t.id]!.w, 5); expect(a.trades[t.id]!.s).toBeCloseTo(b.trades[t.id]!.s, 4) } expect(see(b).trades[0].level).toBeGreaterThan(1)
  })
  it('get far more from a day of habits than from a day of waiting', () => { const g = at(600), idle = bank(g, T0 + 24 * HOUR).game, busy = settle(g, () => did, D, T0); expect(busy.trades.wood!.w).toBe(T.trades.habit); expect(busy.trades.wood!.w).toBeGreaterThanOrEqual(2 * idle.trades.wood!.w); expect(settle(busy, () => did, D, T0)).toBe(busy) })
  it('never get far past his level, though the store still fills', () => { let g = at(600); for (let i = 0; i < 60; i++) g = bank(g, g.at + 24 * HOUR).game; const v = see(g), m = v.trades[0]; expect(m.level).toBe(skillCap(v.level)); expect(m.capped).toBe(true); expect(m.into).toBe(m.need); const n = bank(g, g.at + HOUR).game; expect(n.trades.mine!.w).toBe(g.trades.mine!.w); expect(n.trades.mine!.s).toBeGreaterThan(g.trades.mine!.s) })
  it('make him stronger, and never weaker', () => { const g = grown(20), p = see(g).power; expect(see({ ...g, trades: { mine: { w: 3000, s: 0 } } }).power).toBeGreaterThan(p); expect(see({ ...g, trades: { fish: { w: 3000, s: 0 } } }).power).toBeGreaterThan(p); expect(see({ ...g, halls: { hall: 5 } }).power).toBeGreaterThan(p) })
  it('put the feast on the table only on a day with a habit', () => { const g = grown(3), fed = { ...g, days: { ...g.days, [D]: { e: 1, p: 0 } } }, stew = (x: Game) => see({ ...x, feast: 'stew' }).power, gold = (x: Game) => see({ ...x, feast: 'plate' }).power; expect(stew(g)).toBe(gold(g)); expect(stew(fed)).toBeGreaterThan(gold(fed)); expect(see(fed).feast).toBe(true) })
})
describe('what goods buy', () => {
  it('takes the price once, and stops at what his level allows', () => {
    const g = grown(10, { gold: 1e9, trades: { mine: { w: 0, s: 0 }, wood: { w: 0, s: 1e9 }, fish: { w: 0, s: 1e9 } } }); expect(raise(g, 'hall', 5).trades.wood!.s).toBe(1e9 - T.halls.cost); expect(raise(g, 'nonsense', 5)).toBe(g); expect(raise(g, 'hall', 0)).toBe(g); expect(season({ ...g, trades: {} }, 'stew', 5).dishes).toEqual({}); expect(sharpen(g, 'mine', 5).tools.mine).toBe(1)
    const level = see(g).level, all = tradeAll(g, { level, best: 600 }); expect(new Set(Object.values(all.halls))).toEqual(new Set([T.cap.hall(level)])); expect(Object.values(all.dishes)).toHaveLength(4); expect(tradeAll(all, { level, best: 600 })).toBe(all); expect(tradeAll(g, { level, best: 90 })).toBe(g); expect(tradeAll(g, { level, best: 600 }, 'fish').halls).toEqual({})
  })
  it('keeps upgrades with the slot when something better goes in', () => {
    const g = grown(20, { gold: 1e6, loot: { a: { items: ['squire', 'paladin'], gold: 0, at: 1, v: 3 } }, trades: { mine: { w: 0, s: 1000 } } }), a = upgrade(upgrade(upgrade(g, 'squire'), 'squire'), 'squire'); expect(forgeOf(a, 'paladin')).toBe(3); expect(a.trades.mine!.s).toBe(1000 - oreCost(ITEM.squire, 2)); expect(oreCost(ITEM.squire, 1)).toBe(0); expect(forgeCost(ITEM.squire, 1)).toBe(forgeCost(ITEM.paladin, 1))
    expect(upgrade({ ...a, trades: {} }, 'squire').forge).toEqual(a.forge); expect(forgeOf(wearBest(a, D), 'paladin')).toBe(3)
  })
})
describe('saves', () => {
  it('from before there were professions still load', () => { const { trades: _a, tools: _b, halls: _c, dishes: _d, focus: _e, feast: _f, ...old } = grown(5); const g = fillGame(old); expect(g.trades).toEqual({}); expect(see(bank(g, T0 + HOUR).game).trades[0].stock).toBeGreaterThan(0) })
  it('join on two devices without losing work', () => {
    const hero = (g: Game) => { const { days: _, loot: _l, forge: _f, ...h } = g; return h }, a = grown(5, { acted: 5, trades: { mine: { w: 50, s: 10 } }, halls: { hall: 2 } }), b = grown(5, { acted: 2, trades: { mine: { w: 80, s: 500 }, wood: { w: 5, s: 5 } }, halls: { war: 1 } })
    const x = reconcile(a, hero(b)), y = reconcile(b, hero(a)); expect(x.trades).toEqual(y.trades); expect(x.trades).toEqual({ mine: { w: 80, s: 10 }, wood: { w: 5, s: 5 } }); expect(x.halls).toEqual({ hall: 2, war: 1 })
  })
})
