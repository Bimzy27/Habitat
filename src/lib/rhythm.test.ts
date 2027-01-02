import { describe, expect, it } from 'vitest'
import type { Habit, State } from './types'
import { addDays, range } from './dates'
import { blank } from './store'
import { anyDay, change, earnedStreak, isDue, slipped, streak, wanted } from './streaks'
import { daysIn, dates, every, falls, isTurn, monthEnd, monthly, nextDays, often, timesIn } from './rhythm'
import { deedsOn, streaksOf } from '../game/rules/signals'
import { easier, failing } from './easier'
import { readHabits, takeOver } from './together'

const D = '2027-03-10', habit = (p: Partial<Habit> = {}): Habit => ({ id: 'h', name: 'H', icon: 'star', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: '2026-11-01', ...p })
const life = (h: Habit, days: string[], more: Partial<State> = {}): State => ({ ...blank(), onboarded: true, habits: [h], logs: Object.fromEntries(days.map(d => [d, { h: 1 }])), ...more })
const all = (x: Habit['schedule'], from: string, to: string) => range(from, to).filter(d => falls(x, d))

describe('when a rhythm comes round', () => {
  it('every few days, over the end of a month and a change of the clock', () => { expect(nextDays(every(3, '2027-02-27'), '2027-02-27', 4)).toEqual(['2027-02-27', '2027-03-02', '2027-03-05', '2027-03-08']); expect(all(every(2, '2027-03-01'), '2027-03-25', '2027-04-02')).toEqual(['2027-03-25', '2027-03-27', '2027-03-29', '2027-03-31', '2027-04-02']); expect(falls(every(3, '2027-03-05'), '2027-03-02')).toBe(true) })
  it('on days of the month, and a short month puts its last day in their place, once', () => { expect(all(dates([1, 30, 31]), '2027-02-01', '2027-03-31')).toEqual(['2027-02-01', '2027-02-28', '2027-03-01', '2027-03-30', '2027-03-31']); expect(monthEnd('2028-02-05')).toBe('2028-02-29'); expect(monthEnd('2026-12-31')).toBe('2026-12-31') })
  it('is every day for an older version, which reads only set days', () => { for (const x of [every(3, D), monthly(2), dates([5])]) expect((x as { days: number[] }).days).toHaveLength(7) })
  it('says it in words', () => { expect([every(2, D), monthly(1), monthly(3), dates([1]), dates([15, 1]), { type: 'daily' } as const].map(often)).toEqual(['Every 2 days', '1 time a month', '3 times a month', 'Each month on day 1', 'Each month on days 1 and 15', 'Every day']) })
  it('counts about how often it comes', () => { expect([timesIn({ type: 'daily' }, 'weekly'), timesIn({ type: 'weekly', times: 3 }, 'monthly'), timesIn(every(3, D), 'weekly'), timesIn(every(30, D), 'weekly'), timesIn(monthly(8), 'weekly'), timesIn({ type: 'days', days: [0, 2] }, 'weekly')]).toEqual([7, 12, 2, 1, 1, 2]) })
})
describe('a streak', () => {
  it('goes on over the days between, and breaks when one of its days was missed', () => {
    const h = habit({ schedule: every(3, '2027-03-01') }), s = (...d: string[]) => life(h, d); expect(streak(s('2027-03-01', '2027-03-04', '2027-03-07'), h, D).current).toBe(3) // the 10th is open
    expect(streak(s('2027-03-01', '2027-03-04', '2027-03-07'), h, '2027-03-11').current).toBe(0); expect(streak(s('2027-03-01', '2027-03-07', '2027-03-10'), h, D)).toMatchObject({ current: 2, best: 2, unit: 'day' })
  })
  it('of a goal for the month counts months, and the running one never breaks it', () => {
    const h = habit({ schedule: monthly(2), created: '2026-12-01' }), days = ['2026-12-03', '2026-12-20', '2027-01-01', '2027-01-02', '2027-02-27', '2027-02-28']; expect(streak(life(h, days), h, D)).toMatchObject({ current: 3, best: 3, unit: 'month', per: 14 })
    expect(streak(life(h, [...days, '2027-03-01', '2027-03-02']), h, D).current).toBe(4); expect(streak(life(h, days.slice(0, 5)), h, D).current).toBe(0); expect(streak(life(h, days.slice(0, 5)), h, '2027-02-28').current).toBe(2)
    expect(streaksOf(life(h, days), D)[0]).toMatchObject({ best: 3, unit: 'month', per: 14 })
  })
  it('of months counts for no more days than its ticks would in a week', () => { expect([monthly(1), monthly(2), monthly(4), monthly(20)].map(daysIn)).toEqual([7, 14, 28, 28]) })
  it('is not touched by another rhythm, in either direction', () => {
    const d = habit({ created: '2027-02-08' }), days = range('2027-02-08', '2027-03-09'), s = life(d, days); expect(streak(s, d, D).current).toBe(30)
    const e = change(s, habit({ created: '2027-02-08', schedule: every(3, D) }), D); expect(streak(e, e.habits[0], D).current).toBe(30); const m = change(s, habit({ created: '2027-02-08', schedule: monthly(4) }), D); expect(streak(m, m.habits[0], D)).toMatchObject({ current: 2, unit: 'month' }) // both months had more than it asks for
    const back = change(m, { ...m.habits[0], schedule: { type: 'daily' } }, D); expect(streak(back, back.habits[0], D).current).toBe(30)
  })
  it('holds over a skipped day and is not earned by it', () => { const h = habit({ schedule: dates([1, 5, 9]) }), s = life(h, ['2027-03-01', '2027-03-09'], { skips: { '2027-03-05': { h: 1 } } }); expect(streak(s, h, D).current).toBe(2); expect(earnedStreak(s, h, D).current).toBe(1) })
})
describe('what a day asks for', () => {
  it('leaves a goal for the month alone until every day is needed', () => {
    const h = habit({ schedule: monthly(2) }), none = life(h, []), one = life(h, ['2027-03-04']); expect([wanted(none, h, D), anyDay(none, h, D), isDue(h, D)]).toEqual([false, true, true]); expect(wanted(none, h, '2027-03-30')).toBe(true); expect(wanted(one, h, '2027-03-30')).toBe(false); expect(wanted(one, h, '2027-03-31')).toBe(true)
    expect(wanted(one, h, '2027-03-04')).toBe(true); const two = life(h, ['2027-03-04', '2027-03-05']); expect([wanted(two, h, '2027-03-31'), anyDay(two, h, D)]).toEqual([false, false])
  })
  it('rings where the times would come if they were spread out', () => { const x = monthly(2) as Extract<Habit['schedule'], { times: number }>, turns = (had: number) => range('2027-03-01', '2027-03-31').filter(d => isTurn(x, had, d)); expect(turns(0)).toEqual(['2027-03-16', '2027-03-31']); expect(turns(1)).toEqual(['2027-03-31']) })
  it('knows a slip from a day nobody spoke of, and pays for neither', () => { const h = habit({ avoid: true }), s = life(h, [], { logs: { [D]: { h: 0 } } }); expect(slipped(s, h, D)).toBe(true); expect(slipped(s, h, addDays(D, -1))).toBe(false); expect(deedsOn(s, D)[0]).toMatchObject({ part: 0, slip: true }); expect(deedsOn(s, addDays(D, -1))[0].part).toBe(0); expect(streak(life(h, [addDays(D, -2), addDays(D, -1)]), h, D).current).toBe(2) })
})
it('a rhythm can be made smaller, and a habit to leave out is never asked about', () => {
  expect([every(3, D), monthly(4), dates([1, 10, 20])].map(schedule => easier(habit({ schedule }))[0].habit.schedule)).toMatchObject([{ type: 'monthly', times: 5 }, { type: 'monthly', times: 2 }, { type: 'monthly', times: 2 }]); expect(easier(habit({ schedule: monthly(1) }))).toEqual([])
  expect(failing(life(habit(), []), habit(), D)).toBe(true); expect(failing(life(habit({ avoid: true }), []), habit({ avoid: true }), D)).toBe(false); const m = habit({ schedule: monthly(3) }); expect(failing(life(m, []), m, D)).toBe(true); expect(failing(life(m, ['2027-02-10']), m, D)).toBe(false)
})
it('a friend’s rhythm is read with care and starts today when it is taken over', () => {
  const x = readHabits([{ name: 'a', schedule: every(4, '2027-01-01') }, { name: 'b', schedule: { type: 'monthly', times: 900 } }, { name: 'c', schedule: { type: 'dates', dates: [0, 3, 99, 'x'] } }, { name: 'd', schedule: { type: 'every', n: 'x', from: '<b>' }, avoid: true }, { name: 'e', schedule: { type: 'yearly' } }], D)
  expect(x.map(h => h.schedule)).toEqual([every(4, '2027-01-01'), monthly(27), dates([3]), every(2, D), { type: 'daily' }]); expect(x[3].avoid).toBe(true)
  const s = takeOver(blank(), x, D); expect(s.habits[0].schedule).toEqual(every(4, D)); expect(s.habits[3].avoid).toBe(true)
})
