import { describe, expect, it } from 'vitest'
import { addDays } from '../../lib/dates'
import { drilled, learned, TRACK, TRACKS } from './drills'
import { ascend, blankGame, fillGame, train, trainAll, trainCost, view } from './game'
import { since, type Glimpse } from './since'
import { gift, says } from './tree'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2026-03-02', NEW = TRACKS.filter(t => !t.attrs)
/** A hero with something of everything, so that each drill finds what it works on. */
const hero = (wave: number, more: Partial<Game> = {}): Game => ({ ...blankGame(), start: addDays(D, -30), at: new Date(2026, 2, 2, 12).getTime(), gold: 1e15, run: { wave, part: 0 }, tops: [], days: Object.fromEntries(Array.from({ length: 31 }, (_, i) => [addDays(D, -i), { e: 100, p: 0, k: { gym: 100 } }])), ...more })
const see = (g: Game) => view(g, [], D)

describe('the trainer', () => {
  it('teaches more wave by wave, never two at once and never together with another system', () => {
    const at = NEW.map(t => t.opens); expect(at).toEqual([...at].sort((a, b) => a - b)); expect(new Set([...at, ...Object.values(T.opens)]).size).toBe(at.length + Object.keys(T.opens).length); expect(NEW.map(t => t.price)).toEqual(NEW.map(t => t.price).sort((a, b) => a - b))
    for (const t of NEW) { expect(train(hero(t.opens - 1), t.id).train).toEqual({}); expect(train(hero(t.opens), t.id).train).toEqual({ [t.id]: 1 }) }
  })
  it('keeps what is open through an ascension, but the lessons start over', () => { const g = trainAll(hero(600)), a = ascend(g, D); expect(a.climb).toBe(1); expect(a.train).toEqual({}); expect(train(a, 'march').train).toEqual({ march: 1 }) })
  it('stops every drill at what the level allows', () => { const g = trainAll(hero(9999)), cap = T.cap.train(see(g).level); for (const t of TRACKS) expect(g.train[t.id], t.id).toBe(cap) })
  it('spends on the cheapest lesson first, and asks more for what opens later', () => { const cheap = trainAll(hero(9999, { gold: 5000 })); expect(cheap.train.might).toBeGreaterThan(5); expect(cheap.train.master).toBeUndefined(); expect(cheap.gold).toBeLessThan(trainCost(cheap.train.might, cheap)); for (const t of NEW) expect(trainCost(3, {}, t.id)).toBeGreaterThan(trainCost(3)) })
  it('helps something with every drill, and never makes anything worse', () => {
    const loot = { r: { items: ['runeblade'], gold: 0, at: 1, relic: 'heart' } }, pets = { from: 0, pal: 'raven', own: { raven: { at: 1, n: 40, fed: 4 } } } as unknown as Game['pets'], g = hero(1650, { loot, pets }), was = see(g)
    for (const t of TRACKS) {
      const y: Game = { ...g, train: { [t.id]: 20 } }, v = see(y); expect(v.power, t.id).toBeGreaterThanOrEqual(was.power); expect(v.power, t.id).toBeLessThan(was.power * 1.6); expect(v.level).toBe(was.level); expect(v.secs).toBeLessThanOrEqual(was.secs)
      if (t.on === 'rule') { expect(gift(y, t.gives!) - gift(g, t.gives!), t.id).toBeCloseTo(20 * t.each); expect(says(t.gives!, .1)).toContain('10%') } else expect(drilled(y, t.gives ?? 'str')).toBe(0)
      if (t.on === 'sheet') expect(JSON.stringify([v.power, v.bossPower, v.rate, v.surge]), t.id).not.toBe(JSON.stringify([was.power, was.bossPower, was.rate, was.surge]))
    }
    const one = (id: string) => see({ ...g, train: { [id]: 20 } }); expect(one('spells').power).toBeGreaterThan(was.power); expect(one('lore').power).toBeGreaterThan(was.power); expect(one('toil').trades[0].rate).toBeGreaterThan(was.trades[0].rate); expect(one('beasts').pets.find(p => p.pet.id === 'raven')!.counts).toBeGreaterThan(was.pets.find(p => p.pet.id === 'raven')!.counts)
  })
  it('counts a rule once: what it adds there is not on the sheet as well', () => { const v = see(hero(500, { train: { march: 10 } })), w = see(hero(500)); expect(v.surge / w.surge).toBeCloseTo(1 + 10 * T.train.drills.march[1]) })
  it('listens to the vows', () => { for (const id of ['spells', 'might']) { const n = (vow: string[]) => learned({ train: { [id]: 10 }, vow }, TRACK[id]); for (const v of ['hand', 'table'] as const) { expect(n([v])).toBeCloseTo(n([]) * T.vows[v].train); expect(n([v])).toBeGreaterThan(0) } } expect(train(hero(999, { vow: ['hand'] }), 'spells').train).toEqual({ spells: 1 }) })
  it('asks more and more for late lessons, so there is always one to save up for', () => { const [from, more] = T.train.late; expect(trainCost(from) / trainCost(from - 1)).toBeCloseTo(T.train.grows, 2); expect(trainCost(from + 10) / trainCost(from)).toBeCloseTo((T.train.grows * more) ** 10, -1) })
  it('loads a hero from before', () => { const g = fillGame({ start: D, train: { might: 4 } }); expect(g.train).toEqual({ might: 4 }); expect(learned(g, TRACK.master)).toBe(0) })
  it('is told on coming back, but not all of it to whoever just got the new version', () => {
    const one = (at: number, open: string[]) => ({ at, start: D, climb: 0, wave: 50, gold: 0, level: 1, power: 1, trades: {}, stock: {}, study: {}, open, v: 2, day: D, done: [] }) as Glimpse, now = one(9e6, ['gear', 'drill-might', 'drill-edge'])
    expect(since(one(0, ['gear', 'drill-might']), now)?.opened).toEqual(['drill-edge']); expect(since({ ...one(0, ['gear']), v: undefined }, now)).toBeNull()
  })
})
