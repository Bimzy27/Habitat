import { describe, expect, it } from 'vitest'
import { bagOf, BOON, BOONS, blowsAt, damageOf, delveAll, DOORS, doorsFor, enter, guardOf, type Hero, hoursOf, joinDelve, type Kind, keysOf, leader, oddsOf, openRun, plainWay, raidBoss, raidRealm, type Room, roomsOf, scoreOf, settleRaid, spoils, step, type Step, strikes, weekOf } from './dungeon'
import { blankGame, open, reconcile, view } from './game'
import { gather } from './layers'
import { build, PROFILES } from './lab'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import { ITEM } from './items'

const D = T.delve, DAY = '2026-06-10', NOW = Date.parse('2026-06-10T12:00:00Z') // a Wednesday
const hero = (full = 5): Game => ({ ...blankGame(), start: '2026-06-01', at: NOW, run: { wave: 140, part: 0 }, days: Object.fromEntries(Array.from({ length: full }, (_, i) => [`2026-06-0${i + 1}`, { e: 100, p: 500, b: 100 }])), delve: { from: 0, spent: 0, runs: [] } })
const crew = (g: Game) => gather(g, DAY), strong: Hero = { streak: 40, power: 1e12, rate: 100, might: { melee: 3, ranged: 2, magic: 1 } }

describe('dungeons', () => {
  it('give keys for habits and never for waiting', () => {
    const g = hero(); expect(keysOf(crew(g))).toBe(5 * T.fullDay / D.effort)
    expect(keysOf(gather(g, '2026-06-30'))).toBe(keysOf(crew(g))); expect(keysOf(crew({ ...g, delve: null }))).toBe(0)
  })
  it('let nobody in without the streak, a key or a way through every room', () => {
    const g = hero(), f = crew(g)
    for (const d of DOORS) { const p = plainWay(g, d); expect(enter(f, { ...strong, streak: d.days - 1 }, d, p, NOW)).toBeNull(); expect(enter(f, { ...strong, streak: d.days }, d, p, NOW)).not.toBeNull(); expect(enter(f, strong, d, p.slice(1), NOW)).toBeNull() }
    expect(enter(f, strong, DOORS[0], [2, 0, 0], NOW)).toBeNull(); expect(enter(crew(hero(0)), strong, DOORS[0], [0, 0, 0], NOW)).toBeNull()
    expect(doorsFor(0)).toEqual([]); expect(doorsFor(7).map(d => d.days)).toEqual([1, 3, 7])
  })
  it('wait with the same rooms until they are gone through, and keep what was chosen, so nothing can be tried again', () => {
    const g = hero(), d = DOORS[1], n = enter(crew(g), strong, d, plainWay(g, d), NOW)!
    expect(roomsOf(g, d)).toEqual(roomsOf(g, d)); expect(roomsOf(n.g, d)).not.toEqual(roomsOf(g, d)); expect(keysOf(crew(n.g))).toBe(keysOf(crew(g)) - 1); expect(n.g.delve!.on).toBeUndefined()
    // The first room takes the key. After that only this run can go on, in the same rooms, also without a streak.
    const a = step(crew(g), strong, d, 0, NOW)!; expect(a.won).toBeNull(); expect(keysOf(crew(a.g))).toBe(keysOf(crew(g)) - 1); expect(openRun(a.g)).toBe(d); expect(roomsOf(a.g, d)).toEqual(roomsOf(g, d)); expect(step(crew(a.g), strong, DOORS[0], 0, NOW)).toBeNull()
    const b = step(crew(a.g), { ...strong, streak: 0 }, d, 1, NOW + 1)!, c = step(crew(b.g), strong, d, 0, NOW + 2)!; expect(b.g.delve!.on!.steps).toHaveLength(2); expect(c.won).toBeTruthy(); expect(c.g.delve!.on).toBeUndefined(); expect(c.g.delve!.runs).toHaveLength(1); expect(keysOf(crew(c.g))).toBe(keysOf(crew(a.g)))
    expect(enter(crew(g), strong, d, [0, 1, 0], NOW)!.won).toEqual(c.won); const all = delveAll(crew(a.g), strong, NOW + 5); expect(all.delve!.runs).toHaveLength(10); expect(all.delve!.on).toBeUndefined()
  })
  it('offer two things of a different kind in every room, each of them in turn', () => {
    const seen = new Set<string>(); for (let k = 0; k < 60; k++) for (const [a, b] of roomsOf({ ...hero(), start: `x${k}` }, DOORS[2])) { expect(a.kind).not.toBe(b.kind); for (const o of [a, b]) { seen.add(o.kind); expect(!!o.boon).toBe(o.kind === 'gift' || o.kind === 'guard'); if (o.kind === 'guard') expect(guardOf(DOORS[2], o).realm).toBe(DOORS[2].realm) } }
    expect([...seen].sort()).toEqual(['altar', 'gift', 'guard', 'loot'])
  })
  it('have guards that win now and then, less against the best weapon and never against a signature move for bosses', () => {
    const d = DOORS[0], foe = (k: number) => ({ kind: 'guard' as const, boon: 'edge' as const, foe: k }), might = { melee: 9, ranged: 5, magic: 5 }; expect(oddsOf({ might, g: {} }, d, foe(1)).p).toBe(D.odds); expect(oddsOf({ might, g: {} }, d, foe(0)).p).toBeCloseTo(D.odds + D.strong)
    expect(oddsOf({ might, g: { sign: { melee: { id: 'melee-giant', on: '' } } } }, d, foe(0)).p).toBe(1); expect(oddsOf({ might, g: { sign: { melee: { id: 'melee-giant', on: '' } } } }, d, foe(2)).p).toBe(D.odds)
    let won = 0, n = 0; for (let k = 0; k < 360; k++) { const g = { ...hero(), start: `2025-${String(1 + Math.floor(k / 28) % 12).padStart(2, '0')}-${String(1 + k % 28).padStart(2, '0')}` }, i = roomsOf(g, d)[0].findIndex(o => o.kind === 'guard'); if (i < 0) continue; const x = step(crew(g), { ...strong, might: { melee: 1, ranged: 1, magic: 1 } }, d, i, NOW)!; n++; won += x.step.w! } expect(won / n).toBeGreaterThan(D.odds); expect(won / n).toBeLessThan(.9)
    const room: Room[] = [[foe(0), { kind: 'loot' }]], had = (w: number) => strikes(5, bagOf({}, room, [{ i: 0, w }])); expect(had(1)).toHaveLength(6); expect(had(1)[0]).toBeCloseTo(1.3); expect(had(0)).toEqual([1, 1, 1, 1])
  })
  it('ask more and pay more behind each door', () => {
    for (let i = 1; i < DOORS.length; i++) { const a = DOORS[i - 1], b = DOORS[i]; expect(b.days).toBeGreaterThan(a.days); expect(b.needs).toBeGreaterThan(a.needs); expect(b.hours).toBeGreaterThan(a.hours); expect(damageOf(b, 1000, 50)).toBeGreaterThan(damageOf(a, 1000, 50)); expect(blowsAt(b, 2000)).toBeLessThanOrEqual(blowsAt(a, 2000)) }
    expect(blowsAt(DOORS[0], 1)).toBe(D.blows[0]); expect(blowsAt(DOORS[3], 1e15)).toBe(D.blows[1])
    // Even a poor run behind the hardest open door is worth more than a perfect one behind the door before.
    for (let i = 1; i < DOORS.length; i++) expect(DOORS[i].hours * .7).toBeGreaterThanOrEqual(DOORS[i - 1].hours)
  })
  it('make the choice matter, and no kind of room is always the right one', () => {
    const won = new Map<Kind, number>(), seen = new Map<Kind, number>(); let worst = 0, best = 0
    for (let k = 0; k < 200; k++) for (const n of [3, 5, 8]) {
      // What a way is worth: the hours it brings, those of Monday's chest with them, with guards as likely as they are.
      const rooms = roomsOf({ ...hero(), start: `x${k}` }, DOORS[0]), worth = (way: number[], at = 0, steps: Step[] = []): number => { if (at === 3) { const b = bagOf({}, rooms, steps); return hoursOf({ door: 1, score: scoreOf(rooms, n, b) }) * 1.7 / DOORS[0].hours + b.loot } const p = D.odds + D.strong / 3; return rooms[at][way[at]].kind === 'guard' ? p * worth(way, at + 1, [...steps, { i: way[at], w: 1 }]) + (1 - p) * worth(way, at + 1, [...steps, { i: way[at], w: 0 }]) : worth(way, at + 1, [...steps, { i: way[at] }]) }
      const all = Array.from({ length: 8 }, (_, b) => [0, 1, 2].map(i => b >> i & 1)).map(way => ({ way, s: worth(way) })).sort((a, b) => b.s - a.s); best += all[0].s; worst += all[7].s
      for (const o of rooms.flat()) seen.set(o.kind, (seen.get(o.kind) ?? 0) + 1); all[0].way.forEach((i, r) => { const o = rooms[r][i].kind; won.set(o, (won.get(o) ?? 0) + 1) })
    }
    expect(best / worst).toBeGreaterThan(1.25); for (const [k, n] of seen) { expect(won.get(k)! / n, k).toBeGreaterThan(.2); expect(won.get(k)! / n, k).toBeLessThan(.8) }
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
    const g = hero(), a = enter(crew(g), strong, DOORS[0], plainWay(g, DOORS[0]), NOW)!.g, b = settleRaid(enter(crew(g), strong, DOORS[1], plainWay(g, DOORS[1]), NOW + 5)!.g, [{ week: '2026-06-01', share: 1, won: true }])
    const j = joinDelve(a.delve, b.delve)!; expect(j.runs).toHaveLength(2); expect(Object.keys(j.weeks!)).toEqual(['2026-06-01']); expect(j).toEqual(joinDelve(b.delve, a.delve)); expect(reconcile({ ...a, acted: 2 }, { ...b, acted: 1 }).delve).toEqual(j)
    // A run that is not over: the device that got further, and nothing once it is over on one of them.
    const one = step(crew(g), strong, DOORS[0], 0, NOW)!.g, two = step(crew(one), strong, DOORS[0], 1, NOW + 9)!.g, end = step(crew(two), strong, DOORS[0], 1, NOW + 20)!.g; expect(joinDelve(one.delve, two.delve)!.on).toEqual(two.delve!.on); expect(joinDelve(one.delve, end.delve)).toEqual(end.delve); expect(joinDelve(g.delve, one.delve)!.on).toEqual(one.delve!.on)
  })
  it('opens for a hero on his way, early on', () => { const m = build(PROFILES.find(p => p.id === 'study')!, NOW); expect(m.s.game.delve).toBeTruthy() })
})
