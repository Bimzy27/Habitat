import { describe, expect, it } from 'vitest'
import { BOON, BOONS, blowsAt, damageOf, delveAll, DOORS, doorsFor, enter, joinDelve, keysOf, leader, plainPicks, raidBoss, raidRealm, roomsOf, scoreOf, settleRaid, spoils, weekOf, type BoonId, type Hero } from './dungeon'
import { blankGame, open, reconcile, view } from './game'
import { gather } from './layers'
import { build, PROFILES } from './lab'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import { ITEM } from './items'

const D = T.delve, DAY = '2026-06-10', NOW = Date.parse('2026-06-10T12:00:00Z') // a Wednesday
const hero = (full = 5): Game => ({ ...blankGame(), start: '2026-06-01', at: NOW, run: { wave: 140, part: 0 }, days: Object.fromEntries(Array.from({ length: full }, (_, i) => [`2026-06-0${i + 1}`, { e: 100, p: 500, b: 100 }])), delve: { from: 0, spent: 0, runs: [] } })
const crew = (g: Game) => gather(g, DAY), strong: Hero = { streak: 40, power: 1e12, rate: 100 }

describe('dungeons', () => {
  it('give keys for habits and never for waiting', () => {
    const g = hero(); expect(keysOf(crew(g))).toBe(5 * T.fullDay / D.effort)
    expect(keysOf(gather(g, '2026-06-30'))).toBe(keysOf(crew(g))); expect(keysOf(crew({ ...g, delve: null }))).toBe(0)
  })
  it('let nobody in without the streak, a key or a choice in every room', () => {
    const g = hero(), f = crew(g)
    for (const d of DOORS) { const p = plainPicks(g, d); expect(enter(f, { ...strong, streak: d.days - 1 }, d, p, NOW)).toBeNull(); expect(enter(f, { ...strong, streak: d.days }, d, p, NOW)).not.toBeNull(); expect(enter(f, strong, d, p.slice(1), NOW)).toBeNull() }
    const other = BOONS.map(b => b.id).find(b => !roomsOf(g, DOORS[0])[0].includes(b))!, p = plainPicks(g, DOORS[0])
    expect(enter(f, strong, DOORS[0], [other, p[1], p[2]], NOW)).toBeNull(); expect(enter(crew(hero(0)), strong, DOORS[0], plainPicks(hero(0), DOORS[0]), NOW)).toBeNull()
    expect(doorsFor(0)).toEqual([]); expect(doorsFor(7).map(d => d.days)).toEqual([1, 3, 7])
  })
  it('wait with the same rooms until a key is used, so nothing can be tried again', () => {
    const g = hero(), d = DOORS[1], n = enter(crew(g), strong, d, plainPicks(g, d), NOW)!
    expect(roomsOf(g, d)).toEqual(roomsOf(g, d)); expect(roomsOf(n.g, d)).not.toEqual(roomsOf(g, d)); expect(new Set(roomsOf(g, d).flat()).size).toBe(6); expect(keysOf(crew(n.g))).toBe(keysOf(crew(g)) - 1)
  })
  it('ask more and pay more behind each door', () => {
    for (let i = 1; i < DOORS.length; i++) { const a = DOORS[i - 1], b = DOORS[i]; expect(b.days).toBeGreaterThan(a.days); expect(b.needs).toBeGreaterThan(a.needs); expect(b.hours).toBeGreaterThan(a.hours); expect(damageOf(b, 1000, 50)).toBeGreaterThan(damageOf(a, 1000, 50)); expect(blowsAt(b, 2000)).toBeLessThanOrEqual(blowsAt(a, 2000)) }
    expect(blowsAt(DOORS[0], 1)).toBe(D.blows[0]); expect(blowsAt(DOORS[3], 1e15)).toBe(D.blows[1])
    // Even a poor run behind the hardest open door is worth more than a perfect one behind the door before.
    for (let i = 1; i < DOORS.length; i++) expect(DOORS[i].hours * .7).toBeGreaterThanOrEqual(DOORS[i - 1].hours)
  })
  it('make the choice matter: a perfect run is there to be found, and no boon is always best', () => {
    const won = new Map<BoonId, number>(), seen = new Map<BoonId, number>()
    for (let k = 0; k < 200; k++) for (const n of [3, 5, 8]) {
      const rooms = roomsOf({ ...hero(), start: `x${k}` }, DOORS[0]), all = [0, 1, 2, 3, 4, 5, 6, 7].map(b => rooms.map((r, i) => r[b >> i & 1])).map(p => ({ p, s: scoreOf(rooms, n, p) })).sort((a, b) => b.s - a.s)
      if (n === D.blows[1]) expect(all[0].s).toBe(100); expect(all[0].s).toBeGreaterThan(all[7].s * 1.05); for (const b of rooms.flat()) seen.set(b, (seen.get(b) ?? 0) + 1); for (const b of all[0].p) won.set(b, (won.get(b) ?? 0) + 1)
    }
    for (const b of BOONS) { const part = won.get(b.id)! / seen.get(b.id)!; expect(part, b.id).toBeGreaterThan(.1); expect(part, b.id).toBeLessThan(.95) }
  })
  it('adds up damage like the database does', () => { expect(damageOf(DOORS[0], 100, 100)).toBe(100); expect(damageOf(DOORS[3], 800, 50)).toBe(450); expect(DOORS.map(d => [d.days, d.worth])).toEqual([[1, 1], [3, 1.4], [7, 2], [30, 3]]) })
  it('can be left to itself, with every key', () => { const g = hero(), n = delveAll(crew(g), strong, NOW); expect(keysOf(crew(n))).toBe(0); expect(n.delve!.runs).toHaveLength(10); expect(new Set(n.delve!.runs.map(r => r.at)).size).toBe(10); expect(n.gold).toBeGreaterThan(g.gold); expect(delveAll(crew(g), { ...strong, streak: 0 }, NOW)).toBe(g) })
  it('names every picture that is needed', () => { for (const b of BOONS) expect(BOON[b.id].icon).toBeTruthy(); expect(ITEM).toBeTruthy() })
})

describe('the raid', () => {
  it('runs from Monday to Monday, with another boss each week', () => {
    expect(weekOf(NOW)).toBe('2026-06-08'); expect(weekOf(Date.parse('2026-06-14T23:59:59Z'))).toBe('2026-06-08'); expect(weekOf(Date.parse('2026-06-15T00:00:00Z'))).toBe('2026-06-15')
    expect(raidRealm('2026-06-15')).toBe((raidRealm('2026-06-08') + 1) % 7); expect(raidBoss('2026-06-08')).toBeTruthy()
  })
  it('is led by the side that did more of its own bar, not by the bigger one', () => {
    const bar = (damage: number, health: number) => ({ damage, health, fighters: 1 })
    expect(leader({ dawn: bar(50, 100), maw: bar(300, 1000) })).toBe('dawn'); expect(leader({ dawn: bar(5, 10), maw: bar(50, 100) })).toBeNull()
  })
  it('leaves everyone who fought a chest, and the winners a quarter more of the whole week', () => {
    const g = delveAll(crew(hero()), strong, NOW), week = weekOf(NOW), won = settleRaid(g, [{ week, share: 1.2, won: true }]), lost = settleRaid(g, [{ week, share: .5, won: false }])
    const a = spoils(won.delve!, week), b = spoils(lost.delve!, week), runs = a.hours; expect(b.hours).toBeGreaterThan(0); expect(b.bonus).toBe(0); expect(a.hours).toBeGreaterThan(b.hours); expect(a.bonus).toBeCloseTo((runs + a.hours) * .25)
    const r = view(won, [], DAY).rewards.filter(r => r.grade === 'raid'); expect(r.map(x => x.id)).toEqual([`raid-${week}`])
    const n = open(won, r[0], NOW); expect(n.gold).toBeGreaterThan(won.gold); expect(view(n, [], DAY).rewards.filter(r => r.grade === 'raid')).toEqual([]); expect(settleRaid(n, [{ week, share: 1.2, won: true }])).toBe(n)
    expect(spoils({ from: 0, spent: 0, runs: [], weeks: { [week]: { s: 0, w: 0 } } }, week).hours).toBe(D.least)
  })
  it('loses nothing between two devices', () => {
    const g = hero(), a = enter(crew(g), strong, DOORS[0], plainPicks(g, DOORS[0]), NOW)!.g, b = settleRaid(enter(crew(g), strong, DOORS[1], plainPicks(g, DOORS[1]), NOW + 5)!.g, [{ week: '2026-06-01', share: 1, won: true }])
    const j = joinDelve(a.delve, b.delve)!; expect(j.runs).toHaveLength(2); expect(Object.keys(j.weeks!)).toEqual(['2026-06-01']); expect(j).toEqual(joinDelve(b.delve, a.delve)); expect(reconcile({ ...a, acted: 2 }, { ...b, acted: 1 }).delve).toEqual(j)
  })
  it('opens for a hero on his way, early on', () => { const m = build(PROFILES.find(p => p.id === 'study')!, NOW); expect(m.s.game.delve).toBeTruthy() })
})
