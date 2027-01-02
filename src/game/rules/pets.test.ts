import { describe, expect, it } from 'vitest'
import { blankGame, fillGame, reconcile, view } from './game'
import { gather, powerOf } from './layers'
import { awayBy, discover, feed, feedAll, feedUp, goalOf, growthFor, haulBy, joinPets, meet, palOf, PET, petOf, PETS, treatsOf, walkWith, workFor } from './pets'
import { since } from './since'
import { TUNING as T } from './tuning'
import type { Game, Streak } from './types'

const DAY = '2026-06-10', NOW = Date.parse('2026-06-10T12:00:00Z'), P = T.pets
const hero = (o: Partial<Game> = {}, full = 9): Game => ({ ...blankGame(), start: '2026-06-01', at: NOW, days: Object.fromEntries(Array.from({ length: full }, (_, i) => [`2026-06-0${i + 1}`, { e: 100, p: 500, b: 100 }])), ...o })
const run = (best: number, unit: 'day' | 'week' = 'day') => () => [{ id: 'h', best, current: best, unit, per: unit === 'week' ? 7 : 1 }] as unknown as Streak[], none = () => [] as Streak[]
const crew = (g: Game) => gather(g, DAY), look = (g: Game, s = none) => discover(crew(g), s, NOW), has = (g: Game) => Object.keys(g.pets?.own ?? {}).sort()

describe('finding pets', () => {
  it('starts with none, and changes nothing until a deed is done', () => { const g = hero(); expect(look(g)).toBe(g); expect(view(g, [], DAY).pal).toBeNull(); expect(treatsOf(crew(g))).toBe(0) })
  it('finds one for a streak of days or weeks', () => {
    expect(has(look(hero(), run(2)))).toEqual([]); expect(has(look(hero(), run(3)))).toEqual(['boar']); expect(has(look(hero(), run(1, 'week')))).toEqual(['boar'])
    expect(has(look(hero(), run(4, 'week')))).toEqual(['boar']); expect(has(look(hero(), run(5, 'week')))).toEqual(['boar', 'tortoise']); expect(has(look(hero(), run(30)))).toEqual(['boar', 'tortoise'])
  })
  it('finds the raven when the boss has fallen, not on reaching it', () => { const at = P.ravenFalls * T.wave.perFall; expect(has(look(hero({ run: { wave: at, part: .9 } })))).toEqual([]); expect(has(look(hero({ run: { wave: at + 1, part: 0 } })))).toEqual(['raven']) })
  it('finds the secret ones for trying things', () => {
    const runs = (l: number[]) => hero({ delve: { from: 0, spent: l.length, runs: l.map((door, i) => ({ at: NOW + i, door, score: 5 })) } }); expect(has(look(runs([1, 1, 3])))).toEqual([]); expect(has(look(runs([1, 7, 3])))).toEqual(['mimic'])
    const crafts = hero({ dig: { stones: { str: 1 } } as unknown as Game['dig'], grove: { felled: 1 } as Game['grove'], water: { log: { a: { n: 1, best: .5 } } } as unknown as Game['water'] }); expect(goalOf(crew(crafts), 'mole', none)).toEqual({ n: 3, of: 3 }); expect(goalOf(crew(hero({ grove: { felled: 1 } as Game['grove'] })), 'mole', none)).toEqual({ n: 1, of: 3 })
    expect(has(look(hero({ climb: 1, chapters: [{ c: 0, f: 9, d: 1, v: [] }] })))).toEqual([]); expect(has(look(hero({ climb: 1, chapters: [{ c: 0, f: 9, d: T.feathers.full, v: [] }] })))).toEqual(['phoenix'])
  })
  it('keeps what was found when the streak is gone, and only looks at streaks when one is still missing', () => {
    const g = look(hero(), run(30)); expect(look(g)).toBe(g); const all = { ...g, pets: { ...g.pets!, own: Object.fromEntries(PETS.map(p => [p.id, { at: 1, n: 0, fed: 0 }])) } }; expect(discover(crew(all), () => { throw Error('asked') }, NOW)).toBe(all)
  })
  it('gives secrets a riddle that does not name the pet or the deed', () => { for (const p of PETS) { expect(!!p.riddle).toBe(!!p.secret); if (p.riddle) { expect(p.riddle).not.toContain(p.name); expect(p.riddle).not.toBe(p.goal) } } expect(PETS.filter(p => p.secret)).toHaveLength(3) })
  it('shows it once', () => { const g = look(hero(), run(7)); expect(view(g, [], DAY).pets.find(p => p.fresh)!.pet.id).toBe('boar'); const m = meet(g, 'boar'); expect(view(m, [], DAY).pets.some(p => p.fresh)).toBe(false); expect(meet(m, 'boar')).toBe(m) })
})
describe('growing', () => {
  const old = look(hero(), run(30))
  it('starts at level 1 and does not count what was done before', () => { for (const id of ['boar', 'tortoise'] as const) expect(petOf(crew(old), id)).toMatchObject({ level: 1, into: 0, found: true }) })
  it('grows by what it loves', () => { const g = { ...old, days: { ...old.days, '2026-06-10': { e: 100, p: 500, b: 100 } } }; expect(petOf(crew(g), 'boar').into).toBe(P.love.full); expect(petOf(crew(g), 'tortoise').into).toBe(P.love.active) })
  it('brings a few treats at first and more for effort only', () => {
    expect(treatsOf(crew(old))).toBe(P.start); const g = { ...old, days: { ...old.days, '2026-06-10': { e: 100, p: 500, b: 100 } } }; expect(treatsOf(crew(g))).toBe(P.start + 100 / P.effort); expect(treatsOf(crew({ ...old, gold: 1e9, at: NOW + 1e10 }))).toBe(P.start)
    const a = feed(crew(old), 'boar'); expect(treatsOf(crew(a))).toBe(P.start - 1); expect(petOf(crew(a), 'boar').into).toBe(P.treat); expect(feed(crew(old), 'raven')).toBe(old)
  })
  it('stops at what his level allows, wastes no treat there, and keeps what it learned', () => {
    const rich = { ...old, pets: { ...old.pets!, from: -1e6 } }, k = crew(rich), g = feedAll(k), cap = Math.min(P.max, T.cap.pet(k.level)), v = petOf(crew(g), 'boar'); expect(v.level).toBe(cap); expect(feed(crew(g), 'boar')).toBe(g); if (cap < P.max) expect(v.wait).toBeGreaterThan(k.level)
    const up = petOf({ ...crew(g), level: 60 }, 'boar'); expect(up.level).toBeGreaterThan(cap)
  })
  it('feeds up to the next level and no further', () => { const rich = { ...old, pets: { ...old.pets!, from: -1e6 } }, k = { ...crew(rich), level: 60 }, g = feedUp(k, 'boar'); expect(petOf({ ...k, g }, 'boar').level).toBe(2); expect(g.pets!.own.boar.fed).toBe(Math.ceil(growthFor(2) / P.treat)) })
})
describe('what they do', () => {
  const grown = (ids: string[], pal = '') => hero({ pets: { from: 0, pal, own: Object.fromEntries(ids.map((id, i) => [id, { at: i + 1, n: 0, fed: 1000 }])) } }), k = (g: Game) => ({ ...crew(g), level: 60 })
  it('walks with the first one until he picks another, which counts double', () => { const g = grown(['tortoise', 'boar']); expect(palOf(g)).toBe('tortoise'); expect(awayBy(k(g))).toBe(P.max * P.away * P.beside); const n = walkWith(g, 'boar'); expect(palOf(n)).toBe('boar'); expect(awayBy(k(n))).toBe(P.max * P.away); expect(walkWith(n, 'raven')).toBe(n) })
  it('never raises Power or an attribute', () => { const a = powerOf(crew(hero())), b = powerOf(crew(grown(PETS.map(p => p.id)))); expect(b.power).toBe(a.power); expect(b.sheet).toEqual(a.sheet); expect(b.gold).toBeGreaterThan(a.gold); expect(b.surge).toBeGreaterThan(a.surge); expect(b.bosses.melee).toBeGreaterThan(a.bosses.melee) })
  it('helps where it says, and nowhere without a pet', () => { const g = grown(['mole', 'mimic']), n = hero(); expect(haulBy(k(g))).toBeCloseTo(1 + P.max * P.haul); expect(workFor(k(g))).toBeCloseTo(1 + P.max * P.work * P.beside); expect([haulBy(k(n)), workFor(k(n)), awayBy(k(n))]).toEqual([1, 1, 0]) })
  it('says what it does in numbers that match', () => { expect(PET.tortoise.effect(3)).toContain('3'); expect(PET.raven.effect(2)).toContain('6%') })
})
describe('saving', () => {
  it('is told on coming back when a pet grew meanwhile, but not for one just found', () => { const a = { at: 0, start: 'x', climb: 0, wave: 1, gold: 0, level: 1, power: 1, trades: {}, stock: {}, study: {}, open: [], day: DAY, done: [], pets: { boar: 1 } }; expect(since(a, { ...a, at: 9e6, pets: { boar: 2, raven: 1 } })!.pets).toEqual([{ id: 'boar', level: [1, 2] }]); expect(since({ ...a, pets: undefined }, { ...a, at: 9e6 })).toBeNull() })
  it('opens a hero from before there were pets', () => { const { pets: _, ...was } = hero(); const g = fillGame(was); expect(g.pets).toBeNull(); expect(view(g, [], DAY).pets).toHaveLength(6) })
  it('joins two devices without losing a pet or a treat', () => {
    const a = { from: 100, pal: 'boar', own: { boar: { at: 5, n: 3, fed: 4 } } }, b = { from: 50, pal: 'raven', own: { boar: { at: 9, n: 7, fed: 6, met: 1 as const }, raven: { at: 7, n: 1, fed: 0 } } }, j = joinPets(a, b)!
    expect(j).toEqual({ from: 50, pal: 'boar', own: { boar: { at: 5, n: 3, fed: 6, met: 1 }, raven: { at: 7, n: 1, fed: 0 } } }); expect(joinPets(b, a)!.own).toEqual(j.own); expect(joinPets(null, b)).toBe(b); expect(joinPets(a, null)).toBe(a)
    const g = hero({ pets: a, acted: 2 }), o = hero({ pets: b, acted: 1 }); expect(reconcile(g, o).pets).toEqual(j); expect(has(reconcile(o, g) as Game)).toEqual(['boar', 'raven'])
  })
})
