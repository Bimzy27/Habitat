import { describe, expect, it } from 'vitest'
import { armsOf, besiege, canMarch, costOf, exits, FORTRESSES, fortNow, joinMarch, joins, mapOf, marchAll, marchOpens, marchTo, pathOf, ROWS, siegeLeft, stepsOf, storm, strength, wallsOf, type Stop } from './march'
import { BOONS } from './dungeon'
import { blankGame, reconcile, settle, view } from './game'
import { gather } from './layers'
import { bookOf } from './book'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import { addDays } from '../../lib/dates'

const M = T.march, DAY = '2026-06-30', NOW = Date.parse('2026-06-30T12:00:00Z')
const hero = (full = 60, start = '2026-05-01'): Game => ({ ...blankGame(), start, at: NOW, run: { wave: 600, part: 0 }, days: Object.fromEntries(Array.from({ length: full }, (_, i) => [addDays(start, i), { e: 100, p: 500, b: 100 }])), march: { from: 0, spent: 0, fort: 0, way: [], siege: 0 } })
const crew = (g: Game) => gather(g, DAY)
const roads = (map: Stop[][]): Stop[][] => map.slice(1).reduce<Stop[][]>((l, row) => l.flatMap(p => row.filter(s => joins(p.at(-1)!, s)).map(s => [...p, s])), map[0].map(s => [s]))
const needs = (road: Stop[], fort: number) => { let n = 0; while (strength(armsOf(road, n).blows) < wallsOf(fort)) n++; return n }

describe('the Long March', () => {
  it('moves on with full days of habits and never by waiting', () => { const g = hero(5); expect(stepsOf(crew(g))).toBe(5); expect(stepsOf(gather(g, '2027-01-01'))).toBe(5); expect(stepsOf(crew({ ...g, march: null }))).toBe(0); expect(stepsOf(gather({ ...g, days: { ...g.days, '2026-05-06': { e: 50, p: 1, b: 50 } } }, DAY))).toBe(5) })
  it('opens after three weeks of full days, and for those with fewer planned days after some weeks of play', () => {
    expect(marchOpens(2100, 21)).toBe(true); expect(marchOpens(2099, 30)).toBe(false); expect(marchOpens(700, 35)).toBe(true); expect(marchOpens(600, 90)).toBe(false)
    // An old hero is not handed weeks of steps at once.
    const g = settle({ ...hero(40), march: null }, () => [{ id: 'a', name: 'A', kind: 'body', part: 1 } as never], '2026-06-12', Date.parse('2026-06-12T12:00:00Z')); expect(g.march?.fort).toBe(0); expect(stepsOf(gather(g, '2026-06-12'))).toBeLessThanOrEqual(M.start)
  })
  it('has a map that is the same every time, where every stop can be reached and none is a dead end', () => {
    for (let k = 0; k < 60; k++) {
      const g = { ...hero(), start: `x${k}` }, map = mapOf(g, k % 9), all = map.flat(); expect(mapOf(g, k % 9)).toEqual(map); expect(map).toHaveLength(ROWS); expect(new Set(all.flatMap(s => s.boon ?? [])).size).toBe(BOONS.length); expect(all.filter(s => s.kind === 'captain')).toHaveLength(M.captains)
      map.forEach((row, r) => { expect(row.filter(s => s.kind === 'captain').length).toBeLessThanOrEqual(1); for (const s of row) { if (r) expect(map[r - 1].some(p => joins(p, s))).toBe(true); if (r < ROWS - 1) expect(map[r + 1].some(n => joins(s, n))).toBe(true) } })
    }
    expect(mapOf(hero(), 0)).not.toEqual(mapOf(hero(), 1))
  })
  it('makes the road matter, and nobody is kept out for long', () => {
    const best: number[] = [], usual: number[] = []
    for (let k = 0; k < 60; k++) for (const fort of [0, 3, 6]) { const l = roads(mapOf({ ...hero(), start: `x${k}` }, fort)).map(r => needs(r, fort)).sort((a, b) => a - b); expect(l.at(-1)! - l[0]).toBeGreaterThanOrEqual(2); expect(l.at(-1)!).toBeLessThanOrEqual(10); best.push(l[0]); usual.push(l[l.length >> 1]) }
    const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length; expect(mean(best)).toBeLessThan(.3); expect(mean(usual)).toBeGreaterThan(.8); expect(mean(usual)).toBeLessThan(4)
  })
  it('only goes where the road leads, for the steps it takes', () => {
    let g = hero(3); expect(exits(g)).toHaveLength(3); expect(marchTo(crew(hero(0)), 100, 0)).toBeNull(); const a = marchTo(crew(g), 100, 0)!; expect(a.g.march!.way).toEqual([0]); expect(stepsOf(crew(a.g))).toBe(2); g = a.g
    expect(marchTo(crew(g), 100, 1)).toBeNull() // from the left lane only the left road goes on
    expect(storm(crew(g), 100, NOW)).toBeNull(); expect(besiege(crew(g))).toBe(g)
  })
  it('takes a fortress in about two weeks of habits, pays for it, and sets out for the next', () => {
    let g = hero(120), at = 0; const took: number[] = []
    for (let i = 0; i < 400 && g.march!.fort < 7; i++) { const x = marchAll({ ...crew(g), effort: g.march!.spent * 100 + 200 }, 100, NOW); if (x.march!.fort > g.march!.fort) { took.push(x.march!.spent - at); at = x.march!.spent } g = x }
    expect(took).toHaveLength(7); for (const n of took) { expect(n).toBeGreaterThanOrEqual(ROWS + 1); expect(n).toBeLessThanOrEqual(ROWS + 9) } expect(g.march!.won).toHaveLength(7); expect(g.gold).toBeGreaterThan(0); expect(fortNow(g.march!)).toBe(FORTRESSES[0])
    const page = bookOf(g, view(g, [], DAY)).sections.find(s => s.id === 'march')!; expect(page.n).toBe(7)
  })
  it('gives no Power', () => { const g = hero(60), n = marchAll(crew(g), 100, NOW); expect(n.march!.fort).toBeGreaterThan(2); expect(view(n, [], DAY).power).toBe(view(g, [], DAY).power) })
  it('says when there is something to do', () => { const g = hero(1); expect(canMarch(crew(g))).toBe(true); expect(view(g, [], DAY).ready.march).toBe(true); expect(canMarch(crew(hero(0)))).toBe(false); expect(costOf({ kind: 'captain' })).toBe(2); expect(siegeLeft(blankGame())).toBe(0); expect(pathOf(g)).toEqual([]) })
  it('loses nothing between two devices', () => { const g = hero(20), a = marchTo(crew(g), 100, 0)!.g, b = marchTo(crew(marchTo(crew(g), 100, 1)!.g), 100, 0)?.g ?? a, j = joinMarch(a.march, b.march)!; expect(j).toEqual(joinMarch(b.march, a.march)); expect(j.way).toEqual(b.march!.way); expect(joinMarch(null, a.march)).toBe(a.march); expect(reconcile({ ...a, acted: 2 }, { ...b, acted: 1 }).march).toEqual(j) })
})
