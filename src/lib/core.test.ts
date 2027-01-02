import { describe, expect, it } from 'vitest'
import type { Habit } from './types'
import { ribbon, streakOf, wanted } from './streaks'
import { addDays, range, weekStart } from './dates'
import { plan } from './nutrition'
import { parseFood } from './parseFood'
import { newer } from './update'
import { isOurs } from './before'
import { blank, exportJson } from './store'
import { WEB_APP } from './cloudConfig'

const H = (schedule: Habit['schedule']): Habit => ({ id: 'h', name: 'H', icon: 'x', color: 1, schedule, target: 1, source: { kind: 'manual' }, created: '2026-01-01' })
const on = (...d: string[]) => (k: string) => d.includes(k)

describe('streaks', () => {
  const T = '2026-12-26' // a Saturday
  it('keeps a daily streak alive while today is still open', () => {
    const r = streakOf(H({ type: 'daily' }), on('2026-12-23', '2026-12-24', '2026-12-25'), '2026-12-01', T)
    expect([r.current, r.best]).toEqual([3, 3])
  })
  it('breaks on a missed day and remembers the best', () => {
    const r = streakOf(H({ type: 'daily' }), on('2026-12-10', '2026-12-11', '2026-12-12', '2026-12-26'), '2026-12-01', T)
    expect([r.current, r.best, r.runs.length]).toEqual([1, 3, 2])
  })
  it('ignores days off on a fixed-day schedule', () => {
    const r = streakOf(H({ type: 'days', days: [0, 2, 4] }), on('2026-12-21', '2026-12-23', '2026-12-25'), '2026-12-21', T)
    expect(r.current).toBe(3)
    const m = ribbon(r.runs)
    expect(m.get('2026-12-22')?.state).toBe('bridge')
    expect(m.get('2026-12-25')).toEqual({ state: 'done', left: true, right: false })
  })
  it('counts weeks for a times-a-week habit and leaves the current week open', () => {
    const r = streakOf(H({ type: 'weekly', times: 2 }), on('2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22'), '2026-12-07', T)
    expect([r.current, r.unit]).toEqual([2, 'week'])
  })
  it('drops a week that fell short', () => {
    const r = streakOf(H({ type: 'weekly', times: 2 }), on('2026-12-08', '2026-12-10', '2026-12-15', '2026-12-22', '2026-12-23'), '2026-12-07', T)
    expect([r.current, r.best]).toEqual([1, 1])
  })
  it('walks across daylight saving changes', () => {
    expect(range('2026-10-01', '2026-10-31')).toHaveLength(31)
    expect(addDays('2026-04-04', 2)).toBe('2026-04-06')
    expect(weekStart('2026-12-27')).toBe('2026-12-21')
  })
})

describe('calorie plan', () => {
  const p = { sex: 'male' as const, age: 30, heightCm: 180, activity: 1.375, goalKg: 80, pace: 0.5, manualTarget: null }
  it('sets a deficit for weight loss', () => {
    const r = plan(p, 85) // resting 1830, maintain 2516, minus 550
    expect([r.resting, r.maintain, r.target, r.weeks]).toEqual([1830, 2516, 1970, 10])
  })
  it('sets a surplus for weight gain', () => expect(plan({ ...p, goalKg: 90 }, 85).target).toBe(3070))
  it('never goes under the floor', () => {
    const r = plan({ ...p, sex: 'female', heightCm: 160, age: 45, activity: 1.2, goalKg: 55, pace: 0.75 }, 62)
    expect(r.target).toBe(1200); expect(r.notes.length).toBe(1)
  })
  it('will not plan for an underweight goal', () => expect(plan({ ...p, goalKg: 50 }, 85).notes[0]).toMatch(/healthy range/))
  it('gives no target to under-18s', () => expect(plan({ ...p, age: 16 }, 85).target).toBeNull())
})

describe('food sentences', () => {
  const g = (t: string) => parseFood(t).map(x => [x.name, x.grams, x.known])
  it('reads amounts and units', () => {
    expect(g('I had two eggs on toast and a flat white')).toEqual([['Egg', 100, true], ['Toast', 38, true], ['Flat white', 240, true]])
    expect(g('200g of grilled chicken breast with 1 cup of rice')).toEqual([['Chicken breast', 200, true], ['Rice', 180, true]])
    expect(g('3 slices of pizza, a beer')).toEqual([['Pizza', 321, true], ['Beer', 375, true]])
    expect(g('half an avocado')).toEqual([['Avocado', 35, true]])
  })
  it('reads amounts that come after the food', () => {
    expect(g('chicken breast 200g, rice 150 g and eggs 2').map(x => x[1])).toEqual([200, 150, 100])
    expect(g('toast 2 eggs')).toEqual([['Toast', 38, true], ['Egg', 100, true]])
  })
  it('keeps names that contain "and" together', () => expect(g('fish and chips')).toEqual([['Fish and chips', 400, true]]))
  it('flags what it does not know instead of guessing', () => {
    const r = parseFood('a banana and some okonomiyaki')
    expect(r.map(x => [x.name, x.known])).toEqual([['Banana', true], ['Okonomiyaki', false]])
  })
  it('handles plurals', () => expect(g('strawberries, 2 sandwiches, potatoes').map(x => x[0])).toEqual(['Strawberry', 'Sandwich', 'Potato']))
})

describe('updates', () => {
  it('compares versions by number', () => {
    expect(newer('1.0.10', '1.0.9')).toBe(true)
    expect(newer('1.0.9', '1.0.9')).toBe(false)
    expect(newer('1.1.0', '1.0.40')).toBe(true)
  })
})

describe('the name of the app', () => {
  it('opens its own backups, those from before the rename, and nothing else', () => {
    expect([JSON.parse(exportJson()).app, 'habitat', 'other', undefined].map(isOurs)).toEqual([true, true, false, false])
  })
  it('knows the website', () => { expect(WEB_APP).toBe('https://streakbound.com/') })
})

describe('a weekly goal', () => {
  it('is no longer asked for once it is reached, and comes back on Monday', () => {
    const mon = weekStart('2027-01-06'), gym = { id: 'g', name: 'Gym', icon: 'gym', color: 1, schedule: { type: 'weekly', times: 2 }, target: 1, source: { kind: 'manual' }, created: addDays(mon, -30) } as Habit, s = (...days: number[]) => ({ ...blank(), habits: [gym], logs: Object.fromEntries(days.map(i => [addDays(mon, i), { g: 1 }])) })
    expect(wanted(s(0), gym, addDays(mon, 1))).toBe(true); expect(wanted(s(0, 1), gym, addDays(mon, 1))).toBe(true); expect(wanted(s(0, 1), gym, addDays(mon, 2))).toBe(false); expect(wanted(s(0, 1), gym, addDays(mon, 7))).toBe(true)
    expect(wanted({ ...s(0, 1), habits: [] }, { ...gym, schedule: { type: 'daily' } }, addDays(mon, 2))).toBe(true)
  })
})
