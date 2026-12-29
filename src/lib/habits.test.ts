import { describe, expect, it } from 'vitest'
import type { DateKey, Habit, State } from './types'
import { addDays, midnight, range } from './dates'
import { AREAS, blank, fromTemplate, hasLike, likely, migrate, TEMPLATES } from './store'
import { apply, flatten } from './records'
import { change, isDone, streak, valueOn } from './streaks'
import { blankGame, settle, view } from '../game/rules/game'
import { dailyChests } from '../game/rules/purse'
import { deedsOn, streaksOf } from '../game/rules/signals'
import { standing } from '../game/rules/standing'
import { TUNING } from '../game/rules/tuning'

const D = '2026-12-28', NOW = +midnight(D) + 12 * 3600_000, back = (n: number) => addDays(D, -n), BEND = 'com.bowerydigital.bend'
const habit = (more: Partial<Habit> = {}): Habit => ({ id: 'h', name: 'Stretch with Bend', icon: 'stretch', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: back(30), ...more })
const app = (more = {}): Habit['source'] => ({ kind: 'app', packageName: BEND, appName: 'Bend', minMinutes: 3, ...more })
const state = (h: Habit[], more: Partial<State> = {}): State => ({ ...blank(), onboarded: true, habits: h, game: { ...blankGame(), start: back(30), at: NOW }, ...more })
const days = (n: number, to = 0) => range(back(n), back(to)), minutes = (d: DateKey[], m = 10) => ({ [BEND]: Object.fromEntries(d.map(x => [x, m])) }), ticks = (id: string, d: DateKey[], v = 1) => Object.fromEntries(d.map(x => [x, { [id]: v }]))
const now = (s: State, i = 0) => streak(s, s.habits[i], D).current
const linked = () => state([habit({ source: app() })], { appUsage: minutes(days(20)) })

describe('changing a habit', () => {
  it('keeps habits and links from before the update as they were', () => { const s = migrate(JSON.parse(JSON.stringify(linked()))); expect(s.habits).toEqual(linked().habits); expect(now(s)).toBe(21) })
  it('keeps the streak when an app is unlinked, today included', () => {
    const s = change(linked(), habit(), D); expect(now(s)).toBe(21); expect(standing(s, D, NOW).streak).toBe(21)
    expect(isDone({ ...s, appUsage: minutes(days(20, -1)) }, s.habits[0], addDays(D, 1))).toBe(false)
  })
  it('keeps the streak when an app is linked, and reads it from today on', () => {
    const s = change(state([habit()], { logs: ticks('h', days(12, 1)) }), habit({ source: app() }), D); expect(now(s)).toBe(12)
    expect(now({ ...s, appUsage: minutes([D]) })).toBe(13)
  })
  it('lets the new source count at once when today was half done by hand', () => { const s = change(state([habit({ target: 8 })], { logs: ticks('h', [D], 3) }), habit({ target: 8, source: app() }), D); expect(valueOn({ ...s, appUsage: minutes([D]) }, s.habits[0], D)).toBe(8) })
  it('neither breaks a streak with a higher goal nor makes one with a lower goal', () => {
    const s = state([habit({ target: 8 })], { logs: ticks('h', days(10, 1), 8) }); expect(now(change(s, habit({ target: 10 }), D))).toBe(10)
    const weak = state([habit({ target: 8 })], { logs: ticks('h', days(10, 1), 2) }); expect(now(change(weak, habit({ target: 1 }), D))).toBe(0)
  })
  it('keeps days off that were days off', () => {
    const s = state([habit({ schedule: { type: 'days', days: [0, 2, 4] } })]); s.logs = ticks('h', days(20, 1).filter(d => [1, 3, 5].includes(midnight(d).getDay()))); const was = now(s); expect(was).toBeGreaterThan(5); expect(now(change(s, habit(), D))).toBe(was)
  })
  it('carries weeks over when the number of times changes', () => {
    const w = (times: number): Habit['schedule'] => ({ type: 'weekly', times }), s = state([habit({ schedule: w(2) })], { logs: ticks('h', days(28, 1).filter(d => [1, 3].includes(midnight(d).getDay()))) }), was = now(s)
    expect(was).toBe(4); expect(now(change(s, habit({ schedule: w(5) }), D))).toBe(4)
  })
  it('breaks a once weekly habit where a whole week was missed', () => { const s = state([habit({ schedule: { type: 'weekly', times: 1 } })], { logs: ticks('h', [back(25), back(3), back(1)]) }); expect(now(change(s, habit(), D))).toBe(2) })
  it('remembers one version a day, and none when it is changed back', () => {
    let s = change(linked(), habit(), D); expect(s.habits[0].past).toHaveLength(1); s = change(s, { ...s.habits[0], target: 4 }, D); expect(s.habits[0].past).toHaveLength(1)
    expect(change(s, habit({ source: app() }), D).habits[0].past).toBeUndefined(); expect(change(linked(), habit({ name: 'Stretch', source: app() }), D).habits[0].past).toBeUndefined()
  })
  it('reaches other devices', () => { const s = change(linked(), habit(), D), n = apply(blank(), flatten(s)); expect(n.habits[0].past).toEqual(s.habits[0].past) })
  it('only shows the minutes when that is all the link is for', () => { const s = state([habit({ source: app({ watch: true }) })], { appUsage: minutes(days(5)) }); expect(now(s)).toBe(0) })
})

describe('habits of one\'s own in the game', () => {
  it('fill the day and its chest like any other, and deleting one takes nothing back', () => {
    const s = state([habit({ id: 'a', name: 'Cold shower', target: 3, unit: 'minutes' }), habit({ id: 'b' })], { logs: { [D]: { a: 3 } } }); expect(dailyChests(s.game, d => deedsOn(s, d), D)).toEqual([])
    const all = { ...s, logs: { [D]: { a: 3, b: 1 } } }, g = settle(all.game, d => deedsOn(all, d), D, NOW); expect(g.days[D].e).toBe(TUNING.fullDay); expect(dailyChests(g, d => deedsOn(all, d), D)).toHaveLength(1)
    const yesterday = { ...g, days: { ...g.days, [back(1)]: g.days[D] } }, none = { ...all, habits: [], logs: {} }; expect(settle(yesterday, d => deedsOn(none, d), D, NOW).days[back(1)].e).toBe(TUNING.fullDay)
  })
  it('do not multiply streak chests, however many there are', () => {
    const many = Array.from({ length: 40 }, (_, i) => habit({ id: `x${i}` })), s = state(many, { logs: Object.fromEntries(days(3, 1).map(d => [d, Object.fromEntries(many.map(h => [h.id, 1]))])) }), chests = (g = s.game) => view(g, streaksOf(s, D), D).rewards.filter(r => r.grade === 'streak')
    expect(chests()).toHaveLength(TUNING.streakMost); const had = { ...s.game, loot: Object.fromEntries(Array.from({ length: TUNING.streakMost }, (_, i) => [`streak-gone${i}-3`, { items: [], gold: 1, at: 1 }])) }; expect(chests(had)).toHaveLength(0)
  })
})

describe('ideas for habits', () => {
  it('come without a link to anything outside the app', () => { for (const t of TEMPLATES) expect(['manual', 'food']).toContain(t.source.kind) })
  it('are each in one area of life', () => { expect(AREAS.flatMap(a => a.ideas.map(t => t.name)).sort()).toEqual(TEMPLATES.map(t => t.name).sort()) })
  it('lend their picture to a name someone typed', () => { expect(likely('Read 10 pages')).toBe('book'); expect(likely('Bread baking')).toBeUndefined(); expect(likely('')).toBeUndefined() })
  it('leave out what someone already does', () => { expect(hasLike([habit()], { name: 'Stretch' })).toBe(true); expect(hasLike([habit({ name: 'Bread baking' })], { name: 'Read' })).toBe(false); expect(hasLike([habit({ archived: true })], fromTemplate(TEMPLATES[0], 1))).toBe(false) })
})
