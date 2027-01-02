import { readdirSync } from 'node:fs'
import { TOPICS } from './workshop'
import { describe, expect, it } from 'vitest'
import type { Habit, State } from '../../lib/types'
import { addDays, midnight, weekStart } from '../../lib/dates'
import { blank, migrate } from '../../lib/store'
import { apply, flatten, print } from '../../lib/records'
import { ART } from '../art/gear.js'
import { ascend, bank, begin, blankGame, bossAt, capOf, don, dresses, effortOf, fillGame, forgeCost, hope, HERO, open, ownedItems, realmAt, reconcile, retry, roll, settle, study, studyHours, train, trainAll, trying, upgrade, view, wear, wearBest, worth } from './game'
import { ITEM, ITEMS, RARITIES, REALMS, RELICS } from './items'
import { LAYERS } from './layers'
import { TEACHES } from './spells'
import { fight, isBoss, mustHave, place, seconds } from './waves'
import { deedsOn, kindOf } from './signals'
import { fullDay } from './purse'
import { dates, every, monthly } from '../../lib/rhythm'
import { TUNING } from './tuning'
import type { Deed, Game } from './types'

const D = '2027-01-04' // a Monday
const deed = (id: string, part = 1, extra = false): Deed => ({ id, name: id, kind: 'focus', part, extra })
const habit = (id: string, p: Partial<Habit> = {}): Habit => ({ id, name: id, icon: 'star', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: D, ...p })
const app = (habits: Habit[], logs: State['logs'] = {}): State => ({ ...blank(), onboarded: true, habits, logs })
const HOUR = 3600_000, T0 = midnight(D).getTime() + 8 * HOUR // eight in the morning
const game = () => begin(blankGame(), D, T0), at = (wave: number, p: Partial<Game> = {}): Game => ({ ...game(), run: { wave, part: 0 }, ...p })

describe('a clock that ran ahead', () => {
  const YEAR = 365 * 24 * HOUR
  it('does not leave the hero standing until that day comes', () => { const ahead = { ...bank(game(), T0 + YEAR).game, lab: { id: 'x', until: T0 + YEAR + 3 * HOUR } } as unknown as Game, back = begin(ahead, D, T0 + HOUR); expect(back.at).toBe(T0 + HOUR); expect(back.run).toEqual(ahead.run); expect(back.lab!.until).toBe(T0 + 4 * HOUR); expect(bank(back, T0 + 2 * HOUR).game.at).toBe(T0 + 2 * HOUR) })
  it('by a few minutes is left alone, because two devices are never quite in step', () => { const g = { ...game(), at: T0 + HOUR / 6 }; expect(begin(g, D, T0).at).toBe(g.at) })
})

describe('effort', () => {
  it('makes a full day worth the same with two habits or eight', () => { for (const n of [1, 2, 8]) expect(effortOf(Array.from({ length: n }, (_, i) => deed(`${i}`)))).toBe(TUNING.fullDay) })
  it('counts part of a habit', () => expect(effortOf([deed('water', .5), deed('read', 0)])).toBe(25))
  it('has a ceiling for the day', () => expect(effortOf([deed('a'), ...Array.from({ length: 6 }, (_, i) => deed(`x${i}`, 1, true))])).toBe(TUNING.dayCap))
  it('makes a weekly goal a full day when it is all there is', () => { const gym = (id: string, part = 1) => deed(id, part, true); expect(effortOf([gym('g')])).toBe(100); expect(effortOf([gym('g'), gym('run', 0)])).toBe(100); expect(effortOf([gym('g'), gym('run')])).toBe(125); expect(effortOf([gym('g', 0)])).toBe(0) })
  it('pays more for each session the less a week asks for, and never more for planning less or splitting up', () => {
    const weekly = (id: string, times: number) => habit(id, { schedule: { type: 'weekly', times } }), on = (id: string, days: number[]) => days.map(i => [i, id] as const)
    const week = (habits: Habit[], did: (readonly [number, string])[]) => { const logs: State['logs'] = {}; for (const [i, id] of did) (logs[addDays(D, i)] ??= {})[id] = 1; const s = app(habits, logs); return Array.from({ length: 7 }, (_, i) => effortOf(deedsOn(s, addDays(D, i)))).reduce((a, b) => a + b, 0) }
    const all = [0, 1, 2, 3, 4, 5, 6], pay = [1, 2, 3, 4, 5, 6, 7].map(n => week([weekly('g', n)], on('g', all.slice(0, n))))
    expect(pay).toEqual([150, 300, 450, 500, 500, 600, 700]) // going more often than the goal adds nothing, planning more never costs
    expect(week([weekly('g', 3)], on('g', all))).toBe(450)
    const full = 7 * TUNING.fullDay
    expect(week([weekly('g', 3), weekly('r', 3)], [...on('g', [0, 2, 4]), ...on('r', [1, 3, 5])])).toBeLessThanOrEqual(full)
    expect(week([weekly('g', 3), habit('w', { schedule: { type: 'days', days: [0, 1, 2, 3] } })], [...on('w', [0, 1, 2, 3]), ...on('g', [4, 5, 6])])).toBeLessThanOrEqual(full)
  })
  it('makes a session worth as much as the habits beside it', () => { const w = worth([deed('a'), deed('b'), { ...deed('gym', 0, true), week: 10 }]); expect(w.get('a')).toBe(50); expect(w.get('gym')).toBeCloseTo((100 + 35 / 3) / 3); const all = worth([deed('a'), deed('b'), { ...deed('gym', 1, true), week: 10 }]); expect(all.get('a')).toBe(all.get('gym')) })
  describe('of a week', () => {
    const weekly = (id: string, times: number) => habit(id, { schedule: { type: 'weekly', times } }), plan = (id: string, days: number[]) => habit(id, { schedule: { type: 'days', days } }), all = [0, 1, 2, 3, 4, 5, 6]
    const week = (habits: Habit[], did: Record<string, number[]>) => { const logs: State['logs'] = {}; for (const id in did) for (const i of did[id]) (logs[addDays(D, i)] ??= {})[id] = 1; const s = app(habits, logs); return all.map(i => effortOf(deedsOn(s, addDays(D, i)))).reduce((a, b) => a + b, 0) }, full = 7 * TUNING.fullDay, most = full * 1.05 + 4 // and what rounding adds
    it('is no more for one daily habit and two goals of six times than for five daily habits', () => {
      const five = week(['a', 'b', 'c', 'd', 'e'].map(x => habit(x)), { a: all, b: all, c: all, d: all, e: all }), mix = week([habit('a'), weekly('g', 6), weekly('r', 6)], { a: all, g: all.slice(0, 6), r: all.slice(1) })
      expect(five).toBe(full); expect(mix).toBeGreaterThan(full); expect(mix).toBeLessThanOrEqual(most)
    })
    it('pays a little for the gym beside daily habits, and three visits alone stay a good week', () => { const gym = { a: all, b: all, c: all, g: [0, 2, 4] }; expect(week([habit('a'), habit('b'), habit('c'), weekly('g', 3)], gym)).toBeGreaterThan(full + 30); expect(week([weekly('g', 3)], { g: [0, 2, 4] })).toBe(450) })
    it('never beats seven full days by more than a little, whatever is planned', () => {
      let n = 7; const rnd = (k: number) => (n = n * 16807 % 2147483647) % k, some = (k: number) => [...all].sort(() => rnd(3) - 1).slice(0, k)
      for (let i = 0; i < 400; i++) { const did: Record<string, number[]> = {}, habits = Array.from({ length: 1 + rnd(5) }, (_, k) => { const id = `h${k}`, times = 1 + rnd(7), days = some(times), type = rnd(3); did[id] = type ? days : all; return type === 2 ? plan(id, days) : type ? weekly(id, times) : habit(id) }); expect(week(habits, did), JSON.stringify(habits.map(h => h.schedule))).toBeLessThanOrEqual(most) }
    })
    it('never pays less for a session on top', () => { for (const habits of [[habit('a'), habit('b'), weekly('g', 3)], [weekly('g', 3), weekly('r', 2)], [plan('a', [0, 1]), weekly('g', 6)]]) for (const a of [0, 1]) for (const b of [0, 1]) { const on = (g: number) => effortOf(deedsOn(app(habits, { [D]: { a, b, r: b, g } }), D)); expect(on(1)).toBeGreaterThan(on(0)) } })
  })
  describe('of a month', () => {
    const from = '2027-01-01', month = Array.from({ length: 31 }, (_, i) => addDays(from, i)), run = (habits: Habit[], did: Record<string, number[]>) => { const logs: State['logs'] = {}; for (const id in did) for (const i of did[id]) (logs[month[i]] ??= {})[id] = 1; const s = app(habits.map(h => ({ ...h, created: from })), logs); return month.map(d => effortOf(deedsOn(s, d))) }, sum = (l: number[]) => l.reduce((a, b) => a + b, 0), full = 31 * TUNING.fullDay, all = month.map((_, i) => i)
    it('pays every few days and days of the month exactly like set days', () => {
      const three = all.filter(i => i % 3 === 0); expect(run([habit('e', { schedule: every(3, from) })], { e: all })).toEqual(all.map(i => i % 3 ? 0 : 100)); expect(run([habit('m', { schedule: dates([1, 15]) })], { m: [0, 3, 14] }).filter(Boolean)).toEqual([100, 100])
      const beside = run([habit('a'), habit('e', { schedule: every(3, from) })], { a: all, e: three }); expect(new Set(beside)).toEqual(new Set([100])); expect(run([habit('a'), habit('e', { schedule: every(3, from) })], { a: all })[0]).toBe(50)
    })
    it('pays so many times a month like a session, never past the goal, and never much more than full days', () => {
      expect(run([habit('g', { schedule: monthly(2) })], { g: [3, 4, 5] }).filter(Boolean)).toEqual([150, 150]); expect(run([habit('a'), habit('g', { schedule: monthly(1) })], { a: all, g: [9] })[9]).toBe(125)
      for (let t = 1; t <= 27; t++) for (const early of [true, false]) { const g = early ? all.slice(0, t) : all.filter(i => i % Math.floor(31 / t) === 0).slice(0, t); expect(sum(run([habit('a'), habit('g', { schedule: monthly(t) })], { a: all, g })), `${t}`).toBeLessThanOrEqual(full * 1.05); expect(sum(run([habit('g', { schedule: monthly(t) })], { g }))).toBeLessThan(full) }
    })
    it('asks for nothing until the month runs short, so it never stands in the way of a full day', () => { const s = app([habit('g', { created: from, schedule: monthly(2) })], {}), at = (i: number) => deedsOn(s, month[i])[0]; expect(at(0).free).toBe(true); expect(at(28).free).toBe(true); expect(at(29).free).toBeUndefined(); expect(fullDay([deed('a'), at(5)])).toBe(true); expect(fullDay([deed('a'), at(29)])).toBe(false) })
    it('pays a tick that is moved through the month only as often as the goal asks', () => { const s = (i: number) => app([habit('g', { created: from, schedule: monthly(1) })], { [month[i]]: { g: 1 } }); let g = begin(blankGame(), from, midnight(from).getTime()); for (let i = 0; i < 20; i++) g = settle(g, d => deedsOn(s(i), d), month[i], midnight(month[i]).getTime() + 20 * HOUR); expect(Object.values(g.days).reduce((a, d) => a + d.e, 0)).toBe(150) })
  })
  it('pays a weekly goal once for each of its days, however often a tick is moved', () => {
    const s = (day: number) => app([habit('g', { schedule: { type: 'weekly', times: 3 } })], { [addDays(D, day)]: { g: 1 } }); let g = game(); for (let i = 0; i < 7; i++) g = settle(g, d => deedsOn(s(i), d), addDays(D, i), midnight(addDays(D, i)).getTime() + 20 * HOUR)
    expect(Object.values(g.days).reduce((a, d) => a + d.e, 0)).toBe(450); g = settle(g, d => deedsOn(s(7), d), addDays(D, 7), midnight(addDays(D, 7)).getTime() + 20 * HOUR); expect(g.days[addDays(D, 7)].e).toBe(150)
  })
})
describe('what the game is told', () => {
  it('reports nothing past the goal', () => { const s = app([habit('w', { target: 8 })], { [D]: { w: 30 } }); expect(deedsOn(s, D)[0].part).toBe(1) })
  it('stops rewarding gym once the weekly goal is met', () => {
    const logs = Object.fromEntries([0, 1, 2, 3, 4].map(i => [addDays(D, i), { g: 1 }])), s = app([habit('g', { schedule: { type: 'weekly', times: 3 } })], logs)
    expect([0, 1, 2, 3, 4].map(i => deedsOn(s, addDays(D, i)).length)).toEqual([1, 1, 1, 0, 0])
  })
  it('pays the same for logging food whatever was eaten', () => {
    const food = (kcal: number) => ({ ...app([habit('f', { source: { kind: 'food' } })]), foods: [{ id: 'x', date: D, meal: 'Lunch' as const, name: 'x', grams: 1, kcal, protein: 0, carbs: 0, fat: 0, via: 'text' as const }] })
    expect(effortOf(deedsOn(food(200), D))).toBe(effortOf(deedsOn(food(3000), D)))
  })
  it('leaves out rest days and old habits', () => { const s = app([habit('t', { schedule: { type: 'days', days: [1] } }), habit('o', { archived: true }), habit('later', { created: addDays(D, 1) })]); expect(deedsOn(s, D)).toEqual([]) })
  it('knows what kind of habit it is', () => { expect(kindOf(habit('a', { icon: 'water' }))).toBe('water'); expect(kindOf(habit('a', { source: { kind: 'steps' } }))).toBe('move'); expect(kindOf(habit('a', { icon: 'music' }))).toBe('focus') })
})
describe('keeping score', () => {
  const on = (g: Game, by: () => Deed[], d = D, t = T0) => settle(g, by, d, t)
  it('follows today both ways and never lowers an earlier day', () => {
    let done = 1; const by = () => [deed('a', done)]
    let g = on(game(), by); expect(g.days[D].e).toBe(100)
    done = 0; g = on(g, by); expect(g.days[D].e).toBe(0)
    done = 1; g = on(g, by); done = 0; g = on(g, by, addDays(D, 1), T0 + 24 * HOUR); expect(g.days[D].e).toBe(100)
  })
  it('keeps momentum over rest days, but not over a weekly goal that slips away', () => {
    const w = weekStart(D), play = (gym: number[]) => { const s = app([habit('g', { created: w, schedule: { type: 'weekly', times: 3 } })], Object.fromEntries(gym.map(i => [addDays(w, i), { g: 1 }]))); let g = begin(blankGame(), w, midnight(w).getTime()); for (let i = 0; i < 14; i++) g = settle(g, d => deedsOn(s, d), addDays(w, i), midnight(addDays(w, i)).getTime() + 20 * HOUR); return g }
    const kept = play([0, 2, 4, 7, 9, 11]), lost = play([0, 2, 4]); expect(kept.days[addDays(w, 1)]).toMatchObject({ e: 0, r: 1 }); expect(view(kept, [], addDays(w, 13)).flame).toBe(6); expect(lost.days[addDays(w, 10)]?.r).toBe(1); expect(lost.days[addDays(w, 12)]).toBeUndefined(); expect(view(lost, [], addDays(w, 13)).flame).toBeLessThan(3)
    expect(settle(kept, () => [], addDays(w, 13), kept.at)).toBe(kept)
  })
  it('does nothing when nothing changed, so devices do not ping-pong', () => { const g = on(game(), () => [deed('a')]); expect(on(g, () => [deed('a')], D, T0 + HOUR)).toBe(g) })
  it('pushes him ahead for a habit, once, however often it is ticked and unticked', () => {
    let done = 1; const by = () => [deed('a', done)]
    const g = on(game(), by); expect(g.run.wave).toBeGreaterThan(5)
    done = 0; const off = on(g, by); done = 1; const again = on(off, by); expect(again.run).toEqual(g.run); expect(again.gold).toBe(g.gold)
  })
  it('gets further on a day with more done', () => { const wave = (part: number) => on(game(), () => [deed('a', part)]).run.wave; expect(wave(1)).toBeGreaterThan(wave(.5)); expect(wave(.5)).toBeGreaterThan(wave(.1)) })
  it('slows momentum after a missed day instead of ending it', () => {
    let g = game(); for (let i = 0; i < 6; i++) g = { ...g, days: { ...g.days, [addDays(D, i)]: { e: 100, p: 100 } } }
    expect(view(g, [], addDays(D, 6)).flame).toBe(6); expect(view(g, [], addDays(D, 7)).flame).toBe(4); expect(view(g, [], addDays(D, 30)).flame).toBe(0)
  })
  it('never takes a level away for being away', () => { const g = { ...game(), days: { [D]: { e: 100, p: 100 } } }, v = view(g, [], D); expect(v.level).toBe(2); expect(view(g, [], addDays(D, 60)).level).toBe(2) })
})
describe('waves', () => {
  it('has a boss every tenth wave, and three that fall in each realm', () => {
    expect([1, 9, 10, 11, 20, 30].map(isBoss)).toEqual([false, false, true, false, true, true])
    expect([10, 150, 151, 1050].map(w => realmAt(Math.ceil(w / 50)))).toEqual([0, 0, 1, 6]); expect(bossAt(4)).toBe(REALMS[1].bosses[0])
  })
  it('clears faster with more power, and never stops for good', () => { expect(seconds(200, 2000)).toBeLessThan(seconds(200, 1000)); expect(seconds(40, 1e9)).toBe(TUNING.wave.least * TUNING.wave.boss); expect(Number.isFinite(seconds(500, 100))).toBe(true) })
  it('fights the same in one go as in many', () => { const a = fight({ wave: 1, part: 0 }, 5000, 300); let b = { wave: 1, part: 0 }; for (let i = 0; i < 500; i++) b = fight(b, 10, 300); expect(b.wave).toBe(a.wave); expect(b.part).toBeCloseTo(a.part, 5) })
})
describe('the clock', () => {
  it('gives the same answer whenever it is asked', () => {
    const g: Game = { ...at(20), days: { [D]: { e: 80, p: 0 } } }, end = T0 + 20 * HOUR, once = bank(g, end).game; let steps = g; for (let t = T0; t < end; t += HOUR / 2) steps = bank(steps, t).game; steps = bank(steps, end).game
    expect(steps.run.wave).toBe(once.run.wave); expect(steps.run.part).toBeCloseTo(once.run.part, 4); expect(steps.gold).toBeCloseTo(once.gold, 4)
    expect(bank(once, end).game).toBe(once); expect(bank(once, T0).game).toBe(once)
  })
  it('stops after a day away, and says what happened', () => { const a = bank(game(), T0 + 24 * HOUR), b = bank(game(), T0 + 900 * HOUR); expect(b.game.run).toEqual(a.game.run); expect(b.report.hours).toBe(24); expect(b.report.waves).toBe(b.game.run.wave - 1); expect(b.report.gold).toBeGreaterThan(100) })
  it('finishes study on time, also while away', () => {
    const g = study(at(151, { gold: 500 }), 'blade', T0); expect(g.lab?.until).toBe(T0 + studyHours(0) * HOUR); expect(study({ ...g, gold: 500 }, 'lore', T0).lab).toEqual(g.lab)
    expect(bank(g, T0 + .4 * HOUR).game.study).toEqual({}); const d = bank(g, T0 + 5 * HOUR).game; expect(d.study).toEqual({ blade: 1 }); expect(d.lab).toBeNull()
  })
  it('shortens study when a habit is finished', () => { const g = settle({ ...at(151, { lab: { id: 'blade', until: T0 + 10 * HOUR } }) }, () => [deed('a')], D, T0); expect(g.lab?.until).toBe(T0 + (10 - TUNING.study.habitHours) * HOUR) })
})
describe('layers', () => {
  it('brings everything together in one power', () => {
    const v = view({ ...at(710, { feathers: 40, tree: ['fury-a', 'fury-b', 'fury-c', 'fury-s'], train: { might: 2 }, study: { blade: 1 } }), days: { [D]: { e: 100, p: 0, k: { focus: 100 } } } }, [], D)
expect(v.layers.filter(l => l.id !== 'artifact' && (!l.open || l.mult < .99))).toEqual([]); expect(v.layers.find(l => l.id === 'feathers')!.mult).toBeGreaterThan(1.1); expect(v.power).toBeGreaterThan(view(at(710), [], D).power)
  })
  it('opens them one by one', () => { const open = (w: number) => view(at(w), [], D).layers.filter(l => l.open).length; expect([1, 11, 31, 51, 151, 231, 401, 551, 1801].map(open)).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16]); expect(LAYERS).toHaveLength(16) })
  it('ties upgrades to his level, which only habits raise', () => {
    const rich = trainAll({ ...game(), gold: 1e12 }), cap = capOf(rich, 'train'); expect(Object.values(rich.train)).toEqual([cap, cap, cap, cap]); expect(train(rich, 'might')).toBe(rich)
    const g = { ...rich, days: { [D]: { e: 100, p: 0 } } }; expect(train(g, 'might').train.might).toBe(cap + 1)
  })
  it('sets out again with feathers and keeps everything but the wave and training', () => {
    const g: Game = { ...at(750, { train: { might: 3 }, study: { blade: 2 }, forge: { knight: 1 } }), days: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [addDays(D, i), { e: 100, p: 0 }])) }, d = addDays(D, 19), n = view(g, [], d).ascend; expect(n).toBe(78)
    const a = ascend(g, d), v = view(a, [], d); expect(a.run).toEqual({ wave: 1, part: 0 }); expect(a.train).toEqual({}); expect([a.feathers, a.study, a.forge, v.best, v.level, v.ascend]).toEqual([78, g.study, g.forge, 750, view(g, [], d).level, 0])
    expect(v.rewards.filter(r => r.grade === 'boss')).toHaveLength(14); expect(ascend(at(30), D).climb).toBe(0)
  })
})
describe('two devices', () => {
  const hero = (g: Game) => { const { days: _, loot: _l, forge: _f, ...h } = g; return h }
  it('come to the same answer and lose nothing', () => {
    const a = { ...at(40, { gold: 10, acted: T0 + 5, train: { might: 4 }, worn: { weapon: 'knight' } }) }, b = { ...at(38, { gold: 900, acted: T0 + 1, train: { speed: 2 }, study: { lore: 1 }, at: T0 + 3 * HOUR }) }, x = reconcile(a, hero(b)), y = reconcile(b, hero(a))
    expect(print(x)).toBe(print(y)); expect(x.run!.wave).toBeGreaterThanOrEqual(40); expect(x.train).toEqual({ might: 4, speed: 2 }); expect(x.study).toEqual({ lore: 1 }); expect(x.worn).toEqual({ weapon: 'knight' }); expect(x.gold).toBeLessThan(900)
    expect(print(reconcile({ ...a, ...x } as Game, x))).toBe(print(x))
  })
  it('does not finish the same study twice', () => { const a = at(40, { acted: 2, lab: { id: 'lore', until: T0 + 9 * HOUR } }), b = at(40, { acted: 1, study: { lore: 1 } }); expect(reconcile(a, hero(b)).lab).toBeNull() })
})
/** With the chest for making the hero opened. */
const bare = (): Game => open(game(), view(game(), [], D).rewards[0], T0)
describe('rewards', () => {
  it('makes nobody weaker when what was found is put on, and says so when it does not help yet', () => {
    let g = game(), up = 0, held = 0; const gains: number[] = []
    for (let d = 0; d < 30; d++) {
      const day = addDays(D, d); g = bank({ ...g, days: { ...g.days, [day]: { e: 130, p: 300, k: { focus: 30, gym: 30, move: 30 } } } }, midnight(day).getTime() + 20 * HOUR).game
      for (const r of view(g, [], day).rewards) {
        const was = trying(g, day)(g.worn); g = open(g, r, 1); const ids = g.loot[r.id].items, n = don(g, ids, day), score = trying(g, day), by = score(n.worn) - score(g.worn); expect(by, r.id).toBeGreaterThanOrEqual(0); expect(score(n.worn), r.id).toBeGreaterThanOrEqual(was)
        if (!ids.length) continue; if (n === g) { held++; expect(ids.every(id => hope(g, id, day)?.have !== 0)).toBe(true) } else { up++; if (r.id.startsWith('chest-')) gains.push(by / score(g.worn)) } g = n
      }
    }
    expect(up).toBeGreaterThan(20); expect(held).toBeLessThan(up); expect(gains.slice(0, 8).sort((a, b) => a - b)[4]).toBeGreaterThan(.02)
  }, 30_000)
  it('holds a spell, a helmet and a chest piece in the first three, and dresses a new hero by itself', () => {
    let g: Game = { ...game(), days: { [D]: { e: 400, p: 400 } } }; for (let i = 0; i < 3; i++) { g = open(g, { id: `chest-${i}`, title: '', why: '', grade: 'chest' }, 1); g = don(g, g.loot[`chest-${i}`].items, D) } expect(g.worn).toMatchObject({ ranged: 'bo-short', head: 'viking', body: 'squire' }); const all = [0, 1, 2].flatMap(i => g.loot[`chest-${i}`].items); expect(all).toEqual(TUNING.firstFinds); expect(all.map(id => ITEM[id].slot)).toEqual(['ranged', 'head', 'body']); expect(TEACHES[all[0]]).not.toBe(TEACHES['bo-bent']); expect(dresses(g)).toBe(true); expect(dresses({ ...g, loot: { ...g.loot, x: { items: ['a', 'b', 'c'], gold: 0, at: 1 } } })).toBe(false)
  })
  it('gives a new hero one plain piece that is seen at once, and an old one nothing', () => {
    const r = view(game(), [], D).rewards; expect(r.map(x => x.id)).toEqual([HERO]); const l = roll(r[0], game(), T0); expect(l.items).toHaveLength(1); expect(ITEM[l.items[0]].slot).toBe('back'); expect(TUNING.firstFinds.map(id => ITEM[id].slot)).not.toContain('back'); expect(ITEM[l.items[0]].rarity).toBe('common'); expect(l.gold).toBe(0)
    expect(view(bare(), [], D).rewards).toEqual([]); const { news: _, ...old } = game(); expect(view(begin(old, D, T0), [], D).rewards).toEqual([])
  })
  it('starts with a chest for the first habit', () => { const g = { ...bare(), days: { [D]: { e: 20, p: 100 } } }; expect(view(g, [], D).rewards.map(r => r.id)).toEqual(['chest-0']) })
  it('gives each reward once, the same on every device', () => {
    const g = { ...bare(), days: { [D]: { e: 20, p: 100 } } }, r = view(g, [], D).rewards[0], a = open(g, r, 1)
    expect(open(a, r, 2)).toBe(a); expect(view(a, [], D).rewards).toEqual([]); expect(roll(r, g, 1).items).toEqual(roll(r, g, 9).items)
  })
  it('always finds something new until everything is found', () => {
    let g = game(); const n = ITEMS.filter(i => i.realm === undefined).length
    for (let i = 0; i < n; i++) g = open(g, { id: `chest-${i}`, title: '', why: '', grade: 'chest' }, 1)
    expect(ownedItems(g).size).toBe(n); const more = roll({ id: 'chest-99', title: '', why: '', grade: 'chest' }, g, 1); expect(more.items).toEqual([]); expect(more.gold).toBeGreaterThan(TUNING.chestGold)
  })
  it('rewards streaks', () => expect(view(bare(), [{ id: 'a', name: 'Read', best: 7, unit: 'day', per: 1 }], D).rewards.map(r => r.why)).toEqual(['Read: 3 days in a row', 'Read: 7 days in a row']))
  it('hands over a set one piece at a time, with a relic from every boss', () => {
    let g: Game = at(151); const bosses = view(g, [], D).rewards.filter(r => r.grade === 'boss'); expect(bosses.map(r => r.id)).toEqual(['b0-1', 'b0-2', 'b0-3']); expect(view(at(150), [], D).rewards.filter(r => r.grade === 'boss')).toHaveLength(2)
    for (const r of bosses) g = open(g, r, 1); expect(bosses.map(r => g.loot[r.id].items.length)).toEqual([1, 1, 1]); expect(bosses.every(r => g.loot[r.id].relic)).toBe(true); expect(g.loot['b0-1'].relic).toBe('heart'); expect(bosses.every(r => ITEM[g.loot[r.id].items[0]].realm === 0)).toBe(true)
    const all = wearBest({ ...g, loot: { x: { items: ITEMS.filter(i => i.realm === 0).map(i => i.id), gold: 0, at: 1, v: 3 } } }, D); expect(view(all, [], D).sets).toEqual([{ name: 'Woodwarden', worn: 10, bonus: .12 }]); expect(wearBest(all, D)).toBe(all); expect(view(all, [], D).realm).toBe(1)
  })
  it('finishes every set on later laps', () => { let g: Game = at(50 * 21 * 4); for (const r of view(g, [], D).rewards) g = open(g, r, 1); expect(ITEMS.filter(i => i.realm !== undefined).every(i => ownedItems(g).has(i.id))).toBe(true) })
  it('holds one find at most, and one that helps', () => {
    let g = game(); for (let i = 0; i < 40; i++) { const was = ownedItems(g), r = { id: `chest-${i}`, title: '', why: '', grade: 'chest' as const }; g = open(g, r, 1); const [id, ...rest] = g.loot[r.id].items; expect(rest).toEqual([]); const q = [...was].filter(x => ITEM[x].slot === ITEM[id].slot).map(x => RARITIES.indexOf(ITEM[x].rarity)).sort((a, b) => b - a), two = ['ring', 'trinket'].includes(ITEM[id].slot); expect(RARITIES.indexOf(ITEM[id].rarity), id).toBeGreaterThan(q[two ? 1 : 0] ?? -1) }
  })
  it('pays short streaks in goods and long ones with a find as well', () => { const g = at(410), on = (n: number) => roll({ id: `streak-my-habit-${n}`, title: '', why: '', grade: 'streak' }, g, 1); expect(on(7).items).toEqual([]); expect(Object.keys(on(7).mats!)).toEqual(['mine', 'wood']); expect(on(21).items).toHaveLength(1); expect(roll({ id: 'streak-a-3', title: '', why: '', grade: 'streak' }, at(5), 1).mats).toBeUndefined() })
  it('asks nobody to beat the same boss for the same chest again', () => { const ids = (tops: number[], wave: number) => view(at(wave, { tops, climb: tops.length }), [], D).rewards.filter(r => r.grade === 'boss').map(r => r.id); expect(ids([160], 120)).toEqual(['b0-1', 'b0-2', 'b0-3']); expect(ids([160], 210)).toEqual(['b0-1', 'b0-2', 'b0-3', 'b1-4']) })
})
describe('gold', () => {
  it('pays for upgrades only when there is enough', () => {
    const g = open(game(), { id: 'chest-0', title: '', why: '', grade: 'chest' }, 1), id = g.loot['chest-0'].items[0], cost = forgeCost(ITEM[id], 0)
    expect(upgrade({ ...g, gold: cost - 1 }, id).forge[id]).toBeUndefined(); const u = upgrade({ ...g, gold: cost }, id); expect(u.gold).toBe(0); expect(u.forge[id]).toBe(1)
    expect(upgrade({ ...g, gold: 1e6 }, 'dawn').gold).toBe(1e6)
  })
})
describe('fits the rest of the app', () => {
  it('says the same with signs as in words', () => { for (const x of [...RELICS, ...TOPICS]) for (const n of [1, 3, 7]) expect(`${x.effect(n)} ${'note' in x && x.note ? x.note(n) : ''}`, x.id).toContain(x.short(n).by.match(/[\d.]+%?/)![0]) })
  it('has a drawing for every item and an item for every drawing', () => expect(Object.keys(ART).filter(k => k !== 'own' && !/^(oa|aw)-/.test(k)).sort()).toEqual(Object.keys(ITEM).sort()))
  it('has a painting of every item, and one of it worn if it shows', () => {
    const at = (p: string) => readdirSync(new URL('../../assets/' + p, import.meta.url)).map(f => f.replace('.webp', '')), items = new Set(at('items')), pieces = new Set(at('pieces'))
    for (const { id, slot } of Object.values(ITEM)) { expect(items.has(id) || pieces.has('w-' + id) || pieces.has(id), id).toBe(true); if (!['ring', 'trinket'].includes(slot)) expect([id, 'w-' + id, 'leg-' + id.slice(3)].some(n => pieces.has(n)), id + ' worn').toBe(true) }
    for (let boss = 0; boss < 7; boss++) for (let pose = 0; pose < 12; pose++) expect(pieces.has(`boss${boss}-${pose}`), `boss ${boss}, pose ${pose}`).toBe(true)
  })
  it('draws every item as grand as its quality', () => { for (const i of Object.values(ITEM)) expect((ART as Record<string, { g?: number }>)[i.id].g, i.id).toBe(RARITIES.indexOf(i.rarity)) })
  it('loads data saved before the game existed, with the new charts on top', () => { const { game: _, ...old } = app([]), s = migrate({ ...old, widgets: [{ id: 'calendar', on: true }, { id: 'today', on: false }] }); expect(s.game).toEqual(blankGame()); expect(s.widgets.slice(0, 7).map(w => [w.id, w.on])).toEqual([['kept', true], ['weeks', true], ['holds', true], ['weekdays', true], ['hero', true], ['calendar', true], ['today', false]]) })
  it('carries over a hero from before there were waves', () => {
    const old = { start: D, gold: 300, at: T0, worn: { weapon: 'thorn' }, look: { hair: 'braid', skin: 2, lock: 0 }, days: { [D]: { e: 100, p: 120 } }, loot: { 'boss-0': { items: ['thorn', 'antler', 'bark', 'leaf'], gold: 200, at: 1 } }, forge: { thorn: 1 } }
    const g = settle(fillGame(old), () => [deed('a')], D, T0); expect('look' in g).toBe(false); expect(g.run.wave).toBeGreaterThan(5); expect([...ownedItems(g)].filter(i => ITEM[i].rarity !== 'poor')).toHaveLength(4); expect(begin(g, D, T0)).toMatchObject({ rules: 5, worn: { weapon: 'thorn', head: 'antler', body: 'bark', back: 'leaf' } }); expect(g.gold).toBeGreaterThanOrEqual(300); expect(g.days[D].k).toEqual({ focus: 100 })
  })
  it('syncs', () => { let g = open({ ...game(), days: { [D]: { e: 20, p: 100 } } }, { id: 'streak-a-3', title: '', why: '', grade: 'streak' }, 1); g = { ...wear(g, 'dawn'), forge: { dawn: 2 } }; const s = { ...app([habit('a')]), game: g }; expect(print(apply(blank(), flatten(s)).game)).toBe(print(g)) })
})

describe('bosses that can win', () => {
  const weak = (p: Partial<Game> = {}) => at(200, p), MIN = 60_000, on = (g: Game, n: number) => settle(g, () => [deed('a', n)], D, g.at)
  it('throws back whoever is too weak, and takes nothing', () => {
    const g = weak({ gold: 50 }), v0 = view(g, [], D), mid = bank(g, T0 + 20_000).game, v1 = view(mid, [], D), end = bank(g, T0 + HOUR).game, v2 = view(end, [], D)
    expect(v0.strong).toBe(false); expect(v0.must).toBeGreaterThan(v0.power); expect(v1.boss).toBe(true); expect(v1.duel!.you).toBeLessThan(v0.duel!.you); expect(v2.down).toBe(true); expect(v2.boss).toBe(false); expect(v2.at.wave).toBeGreaterThanOrEqual(191); expect(v2.at.wave).toBeLessThan(200)
    expect(end.run.wave).toBe(200); expect(end.run.part).toBe(0); expect(v2.best).toBe(v0.best); expect(end.gold).toBeGreaterThan(g.gold); expect(bank(end, T0 + 9 * HOUR).game.gold).toBeGreaterThan(end.gold)
  })
  it('gives the same answer in one go as in many', () => {
    for (const g of [weak(), at(5), at(9, { run: { wave: 9, part: .5 } })]) { let n = g; for (let t = T0; t <= T0 + 40 * MIN; t += 7000) n = bank(n, t).game; const once = bank(g, n.at).game; expect(n.run.wave).toBe(once.run.wave); expect(n.run.down).toBe(once.run.down); expect(n.run.f ?? 0).toBeCloseTo(once.run.f ?? 0, 3); expect(n.run.part).toBeCloseTo(once.run.part, 6); expect(n.gold).toBeCloseTo(once.gold, 4) }
  })
  it('lets a habit wound it, and the wound stays', () => {
    const g = bank(at(400), T0 + HOUR).game, hit = on(g, .5), later = bank(hit, T0 + 9 * HOUR).game
    expect(hit.run.wave > 400 || hit.run.part > 0).toBe(true); expect(hit.run.wave).toBe(400); expect(mustHave(400, hit.run.part)).toBeLessThan(mustHave(400, 0)); expect(later.run.part).toBe(hit.run.part)
  })
  it('sends him back by himself once he is strong enough', () => {
    const down = { wave: 200, part: 0, down: true, f: 100 }, need = mustHave(200, 0); expect(fight(down, HOUR / 1000, need * .99, need * .99, undefined, true).down).toBe(true); const won = fight(down, HOUR / 1000, need, need, undefined, true); expect(won.wave).toBeGreaterThan(200); expect(won.bosses).toBeGreaterThan(0)
  })
  it('goes back when asked, and starts from full health', () => { const g = bank(weak(), T0 + HOUR).game, r = retry(g), v = view(r, [], D); expect(v.boss).toBe(true); expect(v.duel).toEqual({ you: 1, foe: 1 }); expect(r.run.part).toBe(g.run.part); expect(retry(weak()).run).toEqual(weak().run); expect(view(bank(r, r.at + 2 * MIN).game, [], D).down).toBe(true) })
  it('walks round and round in the nine waves before it', () => { const seen = new Set(Array.from({ length: 400 }, (_, i) => place({ wave: 200, part: 0, down: true, f: i * 37 }, 5000).wave)); expect([...seen].sort((a, b) => a - b)).toEqual([191, 192, 193, 194, 195, 196, 197, 198, 199]) })
  it('comes to the same on both devices', () => { const a = bank(weak(), T0 + HOUR).game, b = retry(a); const x = reconcile(a, b as Parameters<typeof reconcile>[1]), y = reconcile(b, a as Parameters<typeof reconcile>[1]); expect(x.run).toEqual(y.run) })
  it('never stops someone at the first boss for good who keeps habits', () => { expect(on(bank(at(10), T0 + HOUR).game, 1).run.wave).toBeGreaterThan(10) })
})
