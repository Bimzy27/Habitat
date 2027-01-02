import { describe, expect, it } from 'vitest'
import type { Habit, State } from './types'
import { addDays, midnight, range } from './dates'
import { blank } from './store'
import { ease, easier, failing, toEase } from './easier'
import { keptLately } from './streaks'
import { blankGame, settle } from '../game/rules/game'
import { cameBack, oneHabit, proud } from '../game/rules/back'
import { deedsOn } from '../game/rules/signals'
import { glimpse } from '../game/rules/since'

const D = '2026-12-28', NOW = +midnight(D) + 9 * 3600_000, back = (n: number) => addDays(D, -n), days = (from: number, to = 0) => range(back(from), back(to))
const habit = (more: Partial<Habit> = {}): Habit => ({ id: 'h', name: 'Stretch', icon: 'star', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: back(40), ...more })
const life = (h: Habit, did: string[] = []): State => ({ ...blank(), onboarded: true, habits: [h], logs: Object.fromEntries(did.map(d => [d, { [h.id]: h.target }])), game: { ...blankGame(), start: back(40), at: NOW } })

describe('a habit that hardly ever gets done', () => {
  it('is noticed after two weeks under a third', () => { const at = (n: number) => failing(life(habit(), days(14, 1).slice(0, n)), habit(), D); expect([0, 4, 5, 14].map(at)).toEqual([true, true, false, false]); expect(failing(life(habit({ created: back(9) })), habit({ created: back(9) }), D)).toBe(false) })
  it('is not one that was changed a moment ago, skipped, resting or archived', () => {
    const past = [{ to: back(3), schedule: { type: 'daily' as const }, target: 9, source: { kind: 'manual' as const } }]; expect(failing(life(habit({ past })), habit({ past }), D)).toBe(false); expect(toEase(life(habit({ archived: true })), D)).toBeNull()
    const s = life(habit()); expect(toEase({ ...s, game: { ...s.game, guards: Object.fromEntries(days(14, 1).map(d => [d, { k: 'rest' as const, from: back(14) }])) } }, D)).toBeNull()
  })
  it('asks about a weekly goal by its weeks', () => { const h = habit({ schedule: { type: 'weekly', times: 4 } }); expect(failing(life(h, [back(8), back(12)]), h, D)).toBe(true); expect(failing(life(h, [back(8), back(9), back(12)]), h, D)).toBe(false) })
  it('offers half and fewer days, and never anything that is not smaller', () => {
    expect(easier(habit()).map(e => [e.how, e.habit.schedule])).toEqual([['fewer', { type: 'weekly', times: 3 }]]); expect(easier(habit({ target: 8 }))[0].habit.target).toBe(4); expect(easier(habit({ target: 8000 }))[0].habit.target).toBe(4000)
    expect(easier(habit({ schedule: { type: 'weekly', times: 1 } }))).toEqual([]); expect(easier(habit({ source: { kind: 'app', packageName: 'x', appName: 'X', minMinutes: 5 } }))[0].habit.source).toMatchObject({ minMinutes: 3 })
  })
  it('asks once, whatever the answer, and keeps the days before as they were', () => {
    const s = life(habit({ target: 8 })); for (const to of [easier(s.habits[0])[0].habit, 'rest' as const, null]) expect(toEase(ease(s, s.habits[0], to, D), D)).toBeNull()
    const n = ease(s, s.habits[0], easier(s.habits[0])[0].habit, D).habits[0]; expect(n.target).toBe(4); expect(n.past).toEqual([{ to: back(1), schedule: { type: 'daily' }, target: 8, source: { kind: 'manual' } }]); expect(ease(s, s.habits[0], 'rest', D).habits[0].archived).toBe(true)
  })
})

describe('coming back', () => {
  it('says how many days were kept lately, and one miss costs one', () => {
    expect(keptLately(life(habit(), days(40, 1)), habit(), D)).toEqual({ k: 29, n: 29 }); expect(keptLately(life(habit(), days(40, 2)), habit(), D)).toEqual({ k: 28, n: 29 }); const s = life(habit(), days(40, 2)); expect(keptLately({ ...s, skips: { [back(1)]: { h: 1 } } }, habit(), D)).toEqual({ k: 28, n: 28 })
    const w = habit({ schedule: { type: 'weekly', times: 1 } }); expect(keptLately(life(w, [back(7), back(21), back(28)]), w, D)).toEqual({ k: 3, n: 4 })
  })
  it('welcomes after two missed days without the app, and not before', () => {
    const played = (last: number) => { let s = life(habit(), days(40, last)); for (const d of days(40, last)) s = { ...s, game: settle(s.game, x => deedsOn(s, x), d, NOW) }; return s }, was = (s: State, n: number) => ({ ...glimpse(s, NOW)!, day: back(n) })
    const s = played(4); expect(cameBack(s, was(s, 4), D)).toBe(true); expect(cameBack(s, was(s, 1), D)).toBe(false); const near = played(2); expect(cameBack(near, was(near, 2), D)).toBe(false); expect(proud(s, D)[0].k.best).toBe(37)
  })
  it('says what the next habit really does', () => { const s = life(habit(), days(20, 4)), one = oneHabit(s, NOW)!; expect(one.h.id).toBe('h'); expect(one.times).toBeGreaterThan(1.1); expect(oneHabit({ ...s, logs: { [D]: { h: 1 } } }, NOW)).toBeNull() })
})
