import { describe, expect, it } from 'vitest'
import { ascend, blankGame, reconcile } from './game'
import { gather, powerOf } from './layers'
import { CHASED, HUNTED, LEFT_BY, STARTER } from './items'
import { chaseAll, chasedOf, finished, GIFTS, SETS, wholeSets } from './chase'
import { gives, joinFinds, QUESTS, questOf, seek, seekOn, veiled } from './quests'
import { weekOf } from './dungeon'
import { captainsOf, FORTRESSES, mapOf } from './march'
import { TROPHIES } from './rivals'
import { FOES } from './spoils'
import { THEMES } from './weekly'
import { BARE } from './wardrobe'
import { gift } from './tree'
import { TUNING as T } from './tuning'
import { addDays } from '../../lib/dates'
import type { Game, Streak } from './types'

const D = '2026-12-20', NOW = new Date(2026, 11, 20, 12).getTime(), none = () => [] as Streak[], run = (best: number, unit: 'day' | 'week' = 'day') => () => [{ id: 'a', name: 'a', best, unit, per: unit === 'week' ? 7 : 1 }]
const hero = (more: Partial<Game> = {}): Game => ({ ...blankGame(), start: '2026-06-01', at: NOW, run: { wave: 400, part: 0 }, days: { [addDays(D, -1)]: { p: 1, e: 100 }, [D]: { p: 1, e: 100 } }, worn: { ...STARTER, head: 'crown' }, ...more })
const look = (g: Game, s = none, now = NOW) => seek(gather(g, D), s, now), got = (g: Game) => Object.keys(g.finds ?? {}), at = (g: Game, id: string, s = none) => questOf({ f: gather(g, D), streaks: s }, id)!

describe('chased items outside the professions', () => {
  it('every one of them has a way to be found, and says it', () => {
    expect(QUESTS).toHaveLength(HUNTED.length - 36); expect(Object.keys(SETS)).toEqual(Object.keys(CHASED)); expect(LEFT_BY.slice().sort()).toEqual(FOES.flat().map(f => f.id).sort()); expect(CHASED.hunt).toHaveLength(21)
    expect([CHASED.delve.length, CHASED.pets.length, CHASED.streak.length, CHASED.march.length, CHASED.rivals.length, CHASED.feathers.length, CHASED.weekly.length]).toEqual([T.quests.doors.length + 9, 12, T.quests.streak.length, FORTRESSES.length * 2, TROPHIES.length * 2, 9 + T.quests.vows.length, THEMES.length / 2])
    for (const x of QUESTS) { const q = at(hero(), x.id); expect(q.says || q.riddle, x.id).toBeTruthy(); expect(q.goal.n, x.id).toBeLessThan(q.goal.of) }
  })
  it('nothing is found by a new hero, and nothing changes when nothing happened', () => { const g = look(hero()); expect(got(g)).toEqual([]); expect(look(g)).toBe(g) })
  it('a streak brings one after the other, and they stay when it ends', () => {
    const g = look(hero(), run(21)); expect(got(g)).toEqual(CHASED.streak.slice(0, 3).map(i => i.id)); expect(got(look(g))).toEqual(got(g)); expect(got(look(hero(), run(3, 'week')))).toHaveLength(3); expect(got(look(hero(), run(120)))).toHaveLength(9)
  })
  it('the bestiary, doors and the bosses of the week', () => {
    const e = [1e6, 0, 0, 0, 0, 0, 0], g = look(hero({ hunt: { e } })); expect(got(g).sort()).toEqual(CHASED.hunt.slice(0, 3).map(i => i.id).sort())
    const d = (runs: [number, number, number][]) => hero({ delve: { from: 0, spent: 9, runs: runs.map(([days, door, score]) => ({ at: NOW - days * 86400e3, door, score })) } }), a = look(d([[0, 1, 74]])); expect(got(a).sort()).toEqual(['ha-king', 'wr-jail']); expect(weekOf(NOW)).not.toBe(weekOf(NOW - 7 * 86400e3))
    expect(got(look(d([[0, 1, 10], [1, 1, 10], [7, 1, 10], [21, 1, 10]]))).sort()).toEqual(CHASED.delve.slice(9, 12).map(i => i.id).sort()); const b = { ...a, delve: { ...a.delve!, runs: [] } }; expect(look(b)).toBe(b)
  })
  it('the march counts a captain once for each march, also when the button does it all', () => {
    const g = hero({ march: { from: 0, spent: 0, fort: 0, way: [], siege: 0 } }); expect(captainsOf(g)).toBe(0); const map = mapOf(g); let way: number[] = []; outer: for (let row = 0; row < map.length; row++) for (const s of map[row]) if (s.kind === 'captain') { way = Array.from({ length: row + 1 }, () => 0); way[row] = s.at; break outer }
    if (way.length) expect(got(look({ ...g, march: { ...g.march!, way } }))).toEqual(['ha-siege']); expect(got(look({ ...g, march: { ...g.march!, fort: 2, caps: 1 } })).sort()).toEqual(['bo-siege', 'ha-siege', 'of-gate'])
  })
  it('rivals, sigils and ascension', () => {
    expect(got(look(hero({ race: 'orc', rivals: { seen: D, beat: 1, wins: 1 } })))).toEqual(['he-horn', 'cl-teeth', 'he-cowl']); expect(got(look(hero({ weekly: { from: D, won: Object.fromEntries(THEMES.slice(0, 5).map(t => [t.id, [D]])) } })))).toEqual(['ba-wolf', 'ba-smith'])
    const full = { c: 0, f: 9, d: T.feathers.full, v: ['craft'] }; expect(got(look(hero({ climb: 2, tops: [300, 300], chapters: [full, { ...full, d: 1, v: ['dawn'] }] }))).sort()).toEqual(['ha-sky', 'ne-sky'])
  })
  it('secrets tell nothing but a riddle until they are found', () => {
    const g = hero(), gold = (x: Game) => got(look(x)).filter(id => CHASED.secret.some(i => i.id === id)); expect(CHASED.secret.every(x => veiled(g, x.id) && at(g, x.id).riddle)).toBe(true); expect(veiled(g, 'ne-raven')).toBe(false); expect(veiled(g, 'sw-key')).toBe(true); expect(at(g, 'sw-key').riddle).toBeTruthy(); expect(veiled({ ...g, pets: { from: 0, pal: '', own: { mimic: { at: 1, n: 0, fed: 0 } } } }, 'sw-key')).toBe(false)
    expect(gold({ ...g, remade: 1 })).toEqual(['ne-coin']); expect(gold({ ...g, uprooted: 1 })).toEqual(['bo-root']); expect(gold({ ...g, looks: { on: { head: BARE, shoulder: BARE, back: BARE } } })).toEqual(['ne-mirror']); expect(gold({ ...g, ledger: { x: { g: T.quests.gems, at: 1 } } as Game['ledger'] })).toEqual(['of-hoard'])
    expect(gold({ ...g, days: { ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [addDays(D, -1 - i), { e: 0, p: 1, r: 1 }])), [D]: { p: 1, e: 10 } } })).toEqual(['wd-owl']); expect(gold({ ...g, days: { [addDays(D, -8)]: { p: 1, e: 100 }, [D]: { p: 1, e: 100 } } })).toEqual(['of-lantern']); expect(gold({ ...g, start: addDays(D, -3) })).toEqual([])
    const all = chaseAll({ ...g, dig: { from: 0, spent: 0, floor: 1, open: 0, stones: {} } }, true), vein = { ...all, finds: {}, looks: { on: { head: 'he-vein', shoulder: 'sh-vein', back: 'ba-vein', body: 'bd-vein', wrist: 'wr-vein', hands: 'ha-vein', waist: 'wa-vein', legs: 'le-vein', feet: 'fe-vein' } } }; expect(gold(vein)).toEqual(['ma-nine'])
  })
  it('a boss beaten in rags, one that won three times, and the water at both ends of a day', () => {
    const poor = look(hero({ worn: { ...STARTER }, run: { wave: 15, part: 0 } })); expect(got(look({ ...poor, run: { wave: 21, part: 0 } })), 'rags are no choice for a new hero').not.toContain('cl-beggar')
    const bag = { bag: { items: ['squire', 'le-wool', 'fe-shoes'], gold: 0, at: 1, v: 3 } }, rags = look(hero({ worn: { ...STARTER }, loot: bag, run: { wave: 15, part: 0 } })); expect(got(rags)).not.toContain('cl-beggar'); expect(got(look({ ...rags, run: { wave: 21, part: 0 } }))).toContain('cl-beggar'); const armed = look({ ...rags, worn: { ...STARTER, head: 'crown' } }); expect(got(look({ ...armed, worn: { ...STARTER }, run: { wave: 21, part: 0 } }))).not.toContain('cl-beggar')
    let g = hero({ run: { wave: 10, part: 0 } }); for (let i = 0; i < 3; i++) { g = look({ ...g, run: { ...g.run, down: true } }); g = look(g); g = look({ ...g, run: { ...g.run, down: false } }) } expect(got(g)).toEqual([]); expect(got(look({ ...g, run: { wave: 11, part: 0 } }))).toEqual(['of-dented'])
    const on = (h: number) => new Date(2026, 11, 20, h).getTime(), pull = (x: Game, h: number, d = 0) => look({ ...x, water: { ...x.water!, spent: x.water!.spent + 1 } }, none, on(h) + d * 86400e3); let w = look(hero({ water: { from: 0, spent: 3, log: {} } }), none, on(6)); w = pull(w, 6); expect(got(pull(w, 12))).toEqual([]); expect(got(pull(w, 18, 1))).toEqual([]); expect(got(pull(w, 18))).toEqual(['st-tides'])
  })
  it('a finished set helps for good, worn or not, a little with all attributes and more in its own part of the game, and two devices lose nothing', () => {
    const g = hero({ dig: { from: 0, spent: 0, floor: 4, open: 0, stones: {} }, grove: { trees: [], heart: 0, totems: {}, felled: 0 }, water: { from: 0, spent: 0, log: {} } }), all = chaseAll(g, true), p = (x: Game) => powerOf(gather(x, D)).power; expect(finished(all, 'plume')).toBe(.05); expect(finished(g, 'plume')).toBe(0); expect(finished({ finds: { 'ha-sky': 1 } }, 'plume')).toBe(0); expect(gift(all, 'pals')).toBe(.1); expect(wholeSets(all)).toEqual(Object.keys(SETS)); expect(wholeSets(g)).toEqual([]); expect(new Set(Object.values(GIFTS).map(([k]) => k)).size).toBe(12)
    for (const set of wholeSets(all)) { expect(gives(set).every(Boolean), set).toBe(true); expect(gift(all, GIFTS[set][0]), set).toBe(GIFTS[set][1]) }
    expect(all.worn).toEqual(g.worn); expect(p(all) / p(g)).toBeGreaterThan(1.1); expect(p(all) / p(g)).toBeLessThan(1.5)
    const a = { ...g, finds: { 'ha-sky': 5 }, hints: { weeks: 2, week: 20261214 } }, b = { ...g, finds: { 'ha-sky': 3, 'wr-link': 4 }, hints: { weeks: 3, week: 20261221 } }; expect(joinFinds(a, b)).toEqual({ finds: { 'ha-sky': 3, 'wr-link': 4 }, hints: { weeks: 3, week: 20261221 } }); expect(reconcile(a, b).finds).toEqual({ 'ha-sky': 3, 'wr-link': 4 })
    expect(chasedOf(seekOn(g)).size).toBe(9); expect(ascend({ ...all, climb: 1 }, D, []).finds).toEqual(all.finds)
  })
})
