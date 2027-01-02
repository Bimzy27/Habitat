import { describe, expect, it } from 'vitest'
import { blankGame, carveAll, reconcile, view, workAll } from './game'
import { gather, powerOf } from './layers'
import { CHASED, HUNTED, ITEMS } from './items'
import { allItems, ownedItems } from './gear'
import { aim, agedLeft, canCut, carveNext, chaseAll, chasedOf, chestsUp, cut, pieceOf, PIECES, pullsFor, pullWorth, RECIPES, wanting } from './chase'
import { around, descend, digView, faceOf, joinDig, strike } from './mine'
import { joinGrove, plant, tend, treeView } from './grove'
import { castAll, joinWater, land } from './water'
import { dress, lookOf, looksOf } from './wardrobe'
import { give } from './lab'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2026-12-20', NOW = Date.UTC(2026, 11, 20), DAY = T.fullDay
const hero = (more: Partial<Game> = {}, effort = 1e5): Game => ({ ...blankGame(), start: '2026-12-01', at: NOW, run: { wave: 400, part: 0 }, days: { [D]: { p: 1, e: effort } }, dig: { from: 0, spent: 0, floor: 4, open: 0, stones: {} }, grove: { trees: [], heart: 0, totems: {}, felled: 0 }, water: { from: 0, spent: 0, log: {} }, trades: { mine: { s: 0, w: 5000 }, wood: { s: 0, w: 5000 }, fish: { s: 0, w: 5000 } }, ...more } as Game)
const f = (g: Game) => gather(g, D), power = (g: Game) => powerOf(f(g)).power
const open = (g: Game, what: string) => strike(f(g), faceOf(g, g.dig!.floor).indexOf(what as 'down'))
const down = (g: Game) => descend(open(g, 'down'))

describe('items that are chased', () => {
  it('are never in a chest, are his once they are found, and a look is still only a look', () => {
    expect(HUNTED).toHaveLength(152); expect(ITEMS.some(i => HUNTED.includes(i))).toBe(false); const g = hero(), all = chaseAll(g, true); expect(chasedOf(all).size).toBe(152); expect(chasedOf(g).size).toBe(0); expect([...ownedItems(all)]).toEqual([...ownedItems(g)]); expect(allItems(all).size).toBe(ownedItems(g).size + 152); expect(give(g, ['he-vein'])).toBe(g)
    expect(power(chaseAll({ ...g, finds: {} }, false))).toBe(power(g)); expect(power(all) / power(g)).toBeLessThan(1.5); const on = dress(dress(all, 'head', 'he-vein'), 'ranged', 'bo-wreck'); expect(lookOf(on)).toMatchObject({ head: 'he-vein', ranged: 'bo-wreck' }); expect(power(on)).toBe(power(all)); expect(dress(g, 'head', 'he-vein')).toBe(g); expect(looksOf(all, new Set()).size).toBe(152)
  })
  it('mining: a piece lies on the next floor, the numbers count it, and one left behind waits below', () => {
    const g = hero(); expect(faceOf(g, 4)).not.toContain('piece'); const a = down(g), at = faceOf(a, 5).indexOf('piece'), was = faceOf({ ...a, dig: { ...a.dig!, due: undefined } }, 5); expect(at).toBeGreaterThan(-1); expect(was[at]).toBe('rock'); expect(faceOf(a, 5).filter((b, i) => b !== was[i])).toEqual(['piece'])
    const next = around(at).find(i => faceOf(a, 5)[i] !== 'down')!, v = digView(f(strike(f(a), next)))!; expect(v.spots[next].near).toBeGreaterThan(0)
    expect(faceOf(down(a), 6)).toContain('piece'); const b = open(a, 'piece'); expect(b.dig).toMatchObject({ pieces: 1, hit: 5, due: 8 }); expect(faceOf(b, 5)[at]).toBe('piece'); expect(digView(f(b))!.spots[at].block).toBe('piece'); let c = down(b); expect(faceOf(c, 6)).not.toContain('piece'); c = down(down(c)); expect(faceOf(c, 8)).toContain('piece')
    expect(chasedOf({ ...c, dig: { ...c.dig!, pieces: 3 } })).toEqual(new Set(['ha-vein'])); expect(pieceOf(0)!.id).toBe('ha-vein'); expect(pieceOf(3, true)!.id).toBe('ha-vein'); expect(pieceOf(PIECES)).toBeUndefined(); expect(faceOf({ ...a, dig: { ...a.dig!, pieces: PIECES } }, 5)).not.toContain('piece')
  })
  it('woodcutting: ancient trees are carved into what he picks, each tree once', () => {
    const g = hero({ grove: { trees: [], heart: 7, totems: {}, felled: 9, old: 9, aged: { birch: 4 } } }); expect(canCut(g, 'ha-amber')).toBe(true); expect(canCut(g, 'fe-amber')).toBe(false); const a = cut(g, 'ha-amber'); expect(a.grove).toMatchObject({ heart: 4, cut: ['ha-amber'] }); expect(agedLeft(a.grove!, 'birch')).toBe(2); expect(cut(a, 'ha-amber')).toBe(a); expect(canCut(a, 'wr-amber')).toBe(false); expect(cut(a, 'nonsense')).toBe(a)
    expect(Object.keys(RECIPES)).toHaveLength(12)
  })
  it('woodcutting: what he saves up for grows ancient, and its heartwood is not carved into totems', () => {
    const old = { trees: [{ k: 'birch' as const, at: 1e5 - 2 * DAY }, { k: 'birch' as const, at: 1e5 - 2 * DAY }, { k: 'birch' as const, at: 1e5 - 2 * DAY }], heart: 5, totems: {}, felled: 0 }, g = hero({ grove: old }); expect(treeView(f(g), 0)!.age).toBe('ripe'); expect(tend(f(g)).grove!.felled).toBe(3)
    const a = aim(g, 'ha-amber'), n = tend(f(a)).grove!; expect(wanting(a.grove!, 'birch')).toBe(2); expect(n.felled).toBe(1); expect(n.trees.slice(0, 2)).toEqual(old.trees.slice(0, 2)); expect(aim(a, 'ha-amber').grove!.aim).toBeUndefined(); expect(carveAll(a, 9).grove!.heart).toBeGreaterThanOrEqual(3); expect(carveAll(g, 9).grove!.heart).toBeLessThan(3)
    const empty = tend(f(aim(hero(), 'bd-amber'))).grove!; expect(empty.trees.filter(t => t!.k === 'oak').length).toBeGreaterThanOrEqual(3)
    let w = aim(hero(), 'ha-amber'); for (let d = 1; d < 9; d++) w = tend({ ...f(w), effort: 1e5 + d * DAY }); expect(w.grove!.aged!.birch).toBeGreaterThanOrEqual(2); expect(carveNext({ ...w, grove: { ...w.grove!, heart: 9 } }).grove!.cut).toContain('ha-amber'); expect(plant(f(w), 0, 'birch')).toBe(w)
  })
  it('fishing: a perfect pull counts at any hour, dawn and dusk count without one', () => {
    expect([pullWorth(.5, 12), pullWorth(.9, 12), pullWorth(.1, 6), pullWorth(1, 18), pullWorth(1, 20)]).toEqual([0, 1, 1, 2, 1]); let g = hero(); for (let i = 0; i < pullsFor(0); i++) { expect(chasedOf(g).size).toBe(0); g = land(f(g), 0, 1, 12) } expect(chasedOf(g)).toEqual(new Set(['ha-wreck'])); expect(land(f(g), 0, .3, 12).water!.deep).toBe(g.water!.deep)
    const few = hero({ water: { from: 1e5 - 4 * T.water.effort, spent: 0, log: {} } }); expect(castAll(f(few), 12).water!.deep).toBeUndefined(); expect(castAll(f(few), 18).water!.deep).toBe(4); expect(chestsUp(chaseAll(g, true).water)).toMatchObject({ n: 12, into: 0 })
  })
  it('joins two devices without losing or doubling anything', () => {
    const a = { from: 0, spent: 5, floor: 5, open: 3, stones: {}, pieces: 2, due: 9, hit: 5 }, b = { from: 0, spent: 9, floor: 6, open: 0, stones: {}, due: 5 }; expect(joinDig(a, b)).toMatchObject({ floor: 6, pieces: 2, due: 9, hit: 5 }); expect(joinDig(b, a)).toEqual(joinDig(a, b))
    const o = { trees: [], heart: 2, totems: {}, felled: 3, aged: { birch: 4 }, cut: ['ha-amber'], aim: 'wr-amber' }, p = { trees: [], heart: 9, totems: {}, felled: 2, aged: { oak: 1 }, cut: ['wr-amber'] }; const j = joinGrove(o, p)!; expect(j).toMatchObject({ aged: { birch: 4, oak: 1 }, cut: ['ha-amber', 'wr-amber'] }); expect(j.aim).toBeUndefined()
    expect(joinWater({ from: 0, spent: 1, log: {}, deep: 4 }, { from: 0, spent: 2, log: {} })!.deep).toBe(4); const x = hero({ dig: a, acted: 1 }), y = hero({ dig: b, acted: 2 }); expect(reconcile(x, y).dig).toEqual(reconcile(y, x).dig)
  })
  it('lets whoever does it all with one button find them too, over months', () => {
    let g = hero({ dig: { from: 0, spent: 0, floor: 1, open: 0, stones: {} } }, 0), n = [0, 0]; for (let d = 1; d <= 120; d++) { g = { ...g, days: { [D]: { p: 1, e: d * DAY } } }; g = workAll(carveNext(g), D, NOW + (d % 2 ? 0 : 6) * 3600e3); if (d === 21) n[0] = chasedOf(g).size } n[1] = chasedOf(g).size
    expect(n[0]).toBeGreaterThanOrEqual(2); expect(n[1]).toBeGreaterThan(12); expect(n[1]).toBeLessThan(36); expect(view(g, [], D).owned.has('ha-vein')).toBe(true); expect(CHASED.mine).toHaveLength(12)
  })
})
