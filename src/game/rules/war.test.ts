import { describe, expect, it } from 'vitest'
import { blankGame, roll } from './game'
import { gather, powerOf } from './layers'
import { FIRST, LISTS, missing, OPENS, PARTS, readFlag, saysFlag, TRIMS } from './banner'
import { type Past, FROM, frameOf, RANKS, goalChests, rankAt, readFrame, readFront, readRanked, readReplay, settleGoal, settleWar, warChests, weekFor } from './war'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import { addDays } from '../../lib/dates'

const SQL = Object.values(import.meta.glob('../../../supabase/migrations/*_clan_battles.sql', { query: '?raw', import: 'default', eager: true }))[0] as string
const MON = '2027-01-04', NOW = Date.UTC(2027, 0, 10), ID = '11111111-1111-1111-1111-111111111111', W = T.war
const hero = (n = 0): Game => ({ ...blankGame(), start: '2026-11-02', race: 'human', days: Object.fromEntries([-21, -14, -7, 0].flatMap(o => Array.from({ length: n }, (_, i) => [addDays(MON, o + i), { e: T.fullDay, p: 100 }]))) as Game['days'] })
const past = (n: number, p: Partial<Past> = {}): Past[] => Array.from({ length: n }, (_, i) => ({ week: addDays(MON, 7 * i), season: 1, won: i % 2 === 0, rank: 1, end: null, ...p }))

describe('Banners', () => {
  it('have the same parts on both sides, and as many as the numbers say', () => { for (const l of Object.values(LISTS)) for (const p of PARTS) if (p !== 'second') expect(l[p]).toHaveLength(OPENS[p].length); expect(OPENS.second).toHaveLength(OPENS.field.length); expect(TRIMS).toHaveLength(RANKS.length) })
  it('open with the same battles here and in the database', () => { for (const p of PARTS) expect(SQL).toContain(`when '${p}' then (array[${OPENS[p].join(', ')}])[n + 1]`) })
  it('begin with something nobody has to win, and show nothing that does not exist', () => {
    for (const side of ['dawn', 'maw'] as const) { for (const p of PARTS) expect(missing(p, FIRST[side][p], 0)).toBe(0); for (const x of [null, 5, 'x', { emblem: 99, field: -1, shape: 1.5, pattern: '2', second: null }]) expect(readFlag(x, side)).toEqual(FIRST[side]); expect(readFlag({ ...FIRST[side], emblem: 8 }, side).emblem).toBe(8); expect(saysFlag(FIRST[side], side)).not.toContain('undefined') }
  })
})
describe('Ranks', () => {
  it('begin where the database has them', () => { for (let r = 1; r < FROM.length; r++) { expect(SQL).toContain(`when rating >= ${FROM[r]} then ${r}`); expect(rankAt(FROM[r])).toBe(r); expect(rankAt(FROM[r] - 1)).toBe(r - 1) } expect(RANKS).toHaveLength(FROM.length); expect(W.ranks).toHaveLength(FROM.length); expect(W.ends).toHaveLength(FROM.length) })
})
describe('The week', () => {
  it('is measured by what is usual, five days at most', () => { expect(weekFor(hero(3), addDays(MON, 6))).toEqual({ week: MON, done: 3, usual: 3 }); expect(weekFor(hero(7), addDays(MON, 6)).usual).toBe(5); expect(weekFor(hero(0), MON)).toEqual({ week: MON, done: 0, usual: 1 }) })
})
describe('What battles bring', () => {
  it('a chest for everyone who fought, half as much again for a win, each once', () => {
    const g = settleWar(hero(3), past(2), NOW)!.g, l = warChests(g); expect(l).toHaveLength(2); expect(settleWar(g, past(2), NOW)).toBeNull()
    const [w, x] = l.map(r => roll(r, g, NOW)); expect(w.items).toEqual([]); expect(w.gold! / x.gold!).toBeCloseTo(1 + W.win, 1); expect(w.gems ?? 0).toBe(0)
  })
  it('gems for every new rank of a season, and not again for the same one', () => {
    const a = settleWar(hero(), past(1, { rank: 3 }), NOW)!; expect(a.won).toMatchObject({ gems: W.ranks[1] + W.ranks[2] + W.ranks[3], rank: 3 }); expect(settleWar(a.g, past(2, { rank: 2 }), NOW)!.won.gems).toBe(0)
    expect(settleWar(a.g, [...past(1, { rank: 3 }), ...past(1, { rank: 3, season: 2, week: addDays(MON, 70) })], NOW)!.won.gems).toBe(a.won.gems)
  })
  it('more for the top ranks at the end, for who fought half of the season', () => {
    const last = (n: number, end: number) => settleWar(hero(), past(n, { rank: 5, end }), NOW)!; expect(last(W.faithful - 1, 5).won).toMatchObject({ end: null, frame: null }); expect(last(W.faithful, 5).won).toMatchObject({ end: 5, frame: 5 }); expect(last(W.faithful, 5).won.gems - last(W.faithful - 1, 5).won.gems).toBe(W.ends[5]); expect(last(W.faithful, 1).won.end).toBeNull()
    expect(frameOf(last(W.faithful, 5).g)).toBe(5); expect(frameOf(hero())).toBe(0)
  })
  it('never Power', () => { const g = hero(3), after = settleWar(g, past(8, { rank: 5, end: 5 }), NOW)!.g, p = (x: Game) => powerOf(gather(x, MON)).power; expect(p(after)).toBe(p(g)) })
})
describe('The goal of a clan', () => {
  it('brings one chest a week, less than a battle does, and never Power', () => {
    const g = hero(3), a = settleGoal(g, [MON, MON], NOW)!; expect(goalChests(a)).toHaveLength(1); expect(settleGoal(a, [MON], NOW)).toBeNull(); expect(settleGoal(a, [], NOW)).toBeNull(); expect(warChests(a)).toEqual([])
    const l = roll(goalChests(a)[0], a, NOW), w = settleWar(g, past(1, { won: false }), NOW)!.g, b = roll(warChests(w)[0], w, NOW); expect(l.items).toEqual([]); expect(l.gems ?? 0).toBe(0); expect(l.gold!).toBeGreaterThan(0); expect(l.gold!).toBeLessThan(b.gold!)
    expect(powerOf(gather(a, MON)).power).toBe(powerOf(gather(g, MON)).power)
  })
})
describe('What comes from the server', () => {
  it('is not taken as it is', () => {
    for (const x of [null, 5, 'x', {}, { week: 'now' }]) expect(readFront(x, NOW)).toBeNull(); expect(readReplay(null)).toBeNull(); expect(readReplay({ fight: 999, armies: [[], []] })).toBeNull(); expect(readRanked({})).toEqual([])
    const f = readFront({ week: MON, now: NOW + 500, march: { clan: ID, way: 'sneaky' }, clans: { [ID]: { marching: ['Ann', '<b>'], battles: [null, { id: 'x' }, { id: ID, week: MON, side: 1, cards: [{ name: '<i>', banner: 7 }], won: 1 }] }, x: {} }, past: [{ week: MON, rank: 99 }, 5] }, NOW)!
    expect(f).toMatchObject({ skew: 500, march: null, past: [{ rank: RANKS.length - 1, won: false, end: null }] }); expect(Object.keys(f.clans)).toEqual([ID]); expect(f.clans[ID].marching).toEqual(['Ann']); expect(f.clans[ID].battles).toHaveLength(1); expect(f.clans[ID].battles[0]).toMatchObject({ own: 1, won: true }); expect(f.clans[ID].battles[0].cards[0].name).toBe('?')
    const r = readReplay({ fight: 1, seed: 7, won: 1, armies: [[{ n: 'Ann', r: 'nobody', s: 'melee', m: .8, w: {} }, { n: '<b>', r: 'elf', s: 'magic', m: .7 }, { s: 'x', m: 1 }], [{ r: 'orc', s: 'ranged', m: 1 }]] })!; expect(r.armies.map(a => a.length)).toEqual([2, 1]); expect(r.armies[0][1].n).toBe(''); expect(r.armies[0][0].r).toBe('human'); expect(readReplay({ fight: 1, seed: 7, won: 1, armies: [[{ r: 'orc', s: 'melee', m: 1 }], [{ r: 'elf', s: 'magic', m: 1 }]] })!.armies.map(a => a[0].r)).toEqual(['orc', 'elf'])
  })
  it('a frame is one of five', () => { for (const x of [0, 6, '9', null, '1x', 3]) expect(readFrame(x)).toBe(''); expect(readFrame('3')).toBe('3') })
})
