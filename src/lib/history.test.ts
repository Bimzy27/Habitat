import { describe, expect, it } from 'vitest'
import type { Habit, State } from './types'
import { addDays, range } from './dates'
import { blank } from './store'
import { apply, flatten } from './records'
import { bestWeekday, byWeek, byWeekday, ever, lastMonth, lately, markOf, pctOf, rateOf, table, thisMonth } from './history'
import { monthly } from './rhythm'

const D = '2027-03-10' /* a Wednesday */, habit = (p: Partial<Habit> = {}): Habit => ({ id: 'h', name: 'H', icon: 'star', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: '2027-01-01', ...p })
const life = (h: Habit, days: string[], more: Partial<State> = {}): State => { const b = blank(), s = { ...b, onboarded: true, habits: [h], ...more }; return { ...s, logs: { ...Object.fromEntries(days.map(d => [d, { h: 1 }])), ...more.logs } } }

describe('a day in the calendar', () => {
  it('says what it was', () => {
    const h = habit({ created: '2027-03-01', schedule: { type: 'days', days: [0, 1, 2, 3, 4] } }), b = blank(), s = life(h, ['2027-03-01'], { skips: { '2027-03-02': { h: 1 } }, game: { ...b.game, guards: { '2027-03-03': { k: 'rest', from: '2027-03-03' }, '2027-03-04': { k: 'shield' } } } })
    expect(['2027-02-26', '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06', D, '2027-03-11'].map(d => markOf(s, h, d, undefined, D))).toEqual(['off', 'kept', 'skip', 'rest', 'shield', 'missed', 'off', 'open', 'off'])
    expect(markOf(life({ ...h, avoid: true }, [], { logs: { '2027-03-05': { h: 0 } } }), { ...h, avoid: true }, '2027-03-05', undefined, D)).toBe('slip')
  })
  it('of a goal of so many times is never missed', () => { const h = habit({ schedule: { type: 'weekly', times: 3 } }); expect(markOf(life(h, []), h, '2027-03-02', undefined, D)).toBe('off') })
})
describe('how much was kept', () => {
  it('leaves out what was not planned, skipped or rested, and today while it is open', () => {
    const h = habit({ created: '2027-03-01', schedule: { type: 'days', days: [0, 2] } }), s = life(h, ['2027-03-01', '2027-03-02']); expect(ever(s, h, D)).toEqual({ k: 1, n: 3 }); expect(ever(life(h, ['2027-03-01'], { skips: { '2027-03-03': { h: 1 } } }), h, D)).toEqual({ k: 1, n: 2 }); expect(ever(life(h, ['2027-03-01', D]), h, D)).toEqual({ k: 2, n: 4 })
  })
  it('counts a shielded day as missed, because it was', () => { const b = blank(), h = habit({ created: '2027-03-08' }), s = life(h, ['2027-03-08'], { game: { ...b.game, guards: { '2027-03-09': { k: 'shield' } } } }); expect(ever(s, h, D)).toEqual({ k: 1, n: 2 }) })
  it('counts the times of a weekly goal, never more than it asks for, and not what the running week still owes', () => {
    const h = habit({ created: '2027-02-15', schedule: { type: 'weekly', times: 2 } }), s = life(h, ['2027-02-15', '2027-02-16', '2027-02-17', '2027-02-23', '2027-03-08']); expect(ever(s, h, D)).toEqual({ k: 4, n: 7 }) // 2 of 2, 1 of 2, 0 of 2, 1 so far
    expect(ever(life({ ...h, created: '2027-02-21' }, []), { ...h, created: '2027-02-21' }, '2027-02-22')).toEqual({ k: 0, n: 1 }) // made on a Sunday: one day was left
  })
  it('and of a monthly one', () => { const h = habit({ schedule: monthly(2) }), s = life(h, ['2027-01-05', '2027-02-05', '2027-02-06', '2027-03-02']); expect(ever(s, h, D)).toEqual({ k: 4, n: 5 }); expect(rateOf(s, h, '2027-03-08', '2027-03-14', { t: D, weeks: true })).toEqual({ k: 0, n: 0 }) })
  it('each week belongs to one month', () => { const h = habit({ schedule: { type: 'weekly', times: 1 } }), s = life(h, []), sum = lastMonth(s, [h], D).n + thisMonth(s, [h], D).n; expect(lastMonth(s, [h], D).n).toBe(4); expect(sum).toBe(5) })
  it('takes earlier ticks with it, and a past under other rules', () => { const h = habit({ created: '2027-03-08', past: [{ to: '2027-03-08', schedule: { type: 'days', days: [6] }, target: 1, source: { kind: 'manual' } }] }); expect(ever(life(h, ['2027-03-07', '2027-03-09']), h, D)).toEqual({ k: 2, n: 2 }) })
  it('looks at thirty days', () => { const h = habit(); expect(lately(life(h, range(addDays(D, -40), addDays(D, -20))), h, D)).toEqual({ k: 10, n: 29 }) })
  it('rounds so that only a clean record says 100', () => { expect([{ k: 999, n: 1000 }, { k: 5, n: 5 }, { k: 1, n: 1000 }, { k: 0, n: 9 }].map(pctOf)).toEqual(['99%', '100%', '1%', '0%']) })
})
it('weeks and weekdays add up', () => {
  const h = habit({ created: '2027-02-01' }), days = range('2027-02-01', '2027-03-09').filter(d => new Date(d + 'T12:00').getDay() !== 5), s = life(h, days), w = byWeek(s, [h], 3, D); expect(w.map(x => x.r)).toEqual([{ k: 6, n: 7 }, { k: 6, n: 7 }, { k: 2, n: 2 }]); expect(w[2].w).toBe('2027-03-08')
  expect(byWeekday(s, [h], '2027-02-01', D)[4]).toEqual({ k: 0, n: 5 }); expect(bestWeekday(s, h, D)).toBeNull() // six are as good
  expect(bestWeekday(life(h, days.filter(d => new Date(d + 'T12:00').getDay() === 2 || d < '2027-02-08')), h, D)).toBe(1); const g = habit({ schedule: { type: 'weekly', times: 1 } }); expect(bestWeekday(life(g, ['2027-02-06', '2027-02-13', '2027-02-20', '2027-02-22']), g, D)).toBe(5)
})
it('the table has a line for each day that mattered and cannot run anything in a spreadsheet', () => {
  const h = habit({ name: '=SUM(1), "x"', created: '2027-03-07', schedule: { type: 'days', days: [0, 1] } }), s = life(h, ['2027-03-08'], { notes: { '2027-03-07': { h: 'rain,\nall day' } } }), lines = table(s, D).replace('\ufeff', '').split('\r\n'); expect(lines[0]).toBe('date,habit,status,amount,goal,unit,note')
  expect(lines[1]).toBe(`2027-03-07,"'=SUM(1), ""x""",not planned,0,1,,"rain,\nall day"`); expect(lines[2]).toContain(',kept,1,1,,'); expect(lines[3]).toContain(',missed,0,1,,'); expect(lines).toHaveLength(5)
})
it('a note travels as a record of its own, and is gone when it is emptied', () => {
  const s = life(habit(), [], { notes: { [D]: { h: 'Rain' } } }), flat = flatten(s); expect(flat.get(`note/${D}/h`)).toBe('Rain'); expect(apply(blank(), new Map([[`note/${D}/h`, 'Rain']])).notes).toEqual({ [D]: { h: 'Rain' } }); expect(apply(s, new Map([[`note/${D}/h`, null]])).notes).toEqual({})
})
