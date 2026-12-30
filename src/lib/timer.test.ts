import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit, State } from './types'
import { blank, migrate } from './store'
import { flatten } from './records'
import { applyTaps } from '../widget/snapshot'
import { clock, ends, isRunning, leftOf, pause, settle, start } from './timer'

const D = '2026-03-10', NEXT = '2026-03-11', MIN = 60_000
const study = (p: Partial<Habit> = {}): Habit => ({ id: 'h', name: 'Study', icon: 'book', color: 1, schedule: { type: 'daily' }, target: 30, unit: 'minutes', timer: true, source: { kind: 'manual' }, created: '2026-03-01', ...p })
const state = (h = study()): State => ({ ...blank(), habits: [h] })
const at = (h: number, m = 0, day = 10) => { const t = new Date(2026, 2, day, h, m); vi.setSystemTime(t); return +t }
beforeEach(() => { vi.useFakeTimers(); at(12) })
afterEach(() => { vi.useRealTimers() })

describe('a timed habit', () => {
  it('finishes itself when the time is up, also long after the app was closed', () => {
    let s = start(state(), 'h', at(12)); expect(isRunning(s, 'h')).toBe(true); expect(leftOf(s, s.habits[0], at(12, 10))).toBe(20 * MIN); expect(ends(s, at(12, 10))[0].at).toBe(at(12, 30))
    expect(settle(s, at(12, 29)).s).toBe(s)
    const r = settle(s, at(9, 0, 12)); expect(r.done.map(h => h.id)).toEqual(['h']); s = r.s; expect(s.logs).toEqual({ [D]: { h: 30 } }); expect(s.timers).toEqual({})
  })
  it('stands still while paused and goes on from there', () => {
    let s = pause(start(state(), 'h', at(12)), 'h', at(12, 12)); expect(s.logs[D].h).toBe(12); expect(s.timers).toEqual({})
    expect(leftOf(s, s.habits[0], at(14))).toBe(18 * MIN); s = start(s, 'h', at(14)); expect(settle(s, at(14, 17)).done).toEqual([]); expect(settle(s, at(14, 18)).s.logs[D].h).toBe(30)
  })
  it('counts for the day it was started on, also when paused after midnight', () => {
    let s = start(state(), 'h', at(23, 50)); expect(settle(s, at(0, 20, 11)).s.logs).toEqual({ [D]: { h: 30 } })
    s = pause(s, 'h', at(0, 5, 11)); expect(s.logs[D].h).toBe(15); s = start(s, 'h', at(0, 10, 11)); expect(settle(s, at(0, 25, 11)).s.logs).toEqual({ [D]: { h: 30 } })
  })
  it('starts a new day afresh when last night was left paused', () => {
    let s = pause(start(state(), 'h', at(23, 50)), 'h', at(0, 5, 11)); const now = at(9, 0, 11); expect(leftOf(s, s.habits[0], now)).toBe(30 * MIN)
    s = settle(s, now).s; expect(s.timers).toEqual({}); s = start(s, 'h', now); expect(settle(s, at(9, 30, 11)).s.logs[NEXT].h).toBe(30)
  })
  it('keeps what was timed when the habit is archived or linked, and lets go when it is deleted or done', () => {
    const s = start(state(), 'h', at(12)), now = at(12, 10)
    for (const p of [{ archived: true }, { source: { kind: 'food' } }, { timer: undefined }] as Partial<Habit>[]) { const n = settle({ ...s, habits: [study(p)] }, now); expect(n.s.timers).toEqual({}); expect(n.s.logs[D].h).toBe(10); expect(n.done).toEqual([]) }
    expect(settle({ ...s, habits: [] }, now).s.timers).toEqual({}); const n = settle({ ...s, logs: { [D]: { h: 30 } } }, now); expect(n.s.timers).toEqual({}); expect(n.done).toEqual([])
  })
  it('never loses minutes when the clock of the phone goes back', () => { const s = pause(start({ ...state(), logs: { [D]: { h: 8 } } }, 'h', at(12)), 'h', at(11, 30)); expect(s.logs[D].h).toBe(8) })
  it('does not start what is done, linked or not timed', () => { for (const s of [{ ...state(), logs: { [D]: { h: 30 } } }, state(study({ source: { kind: 'food' } })), state(study({ timer: undefined }))]) expect(start(s, 'h').timers).toEqual({}) })
  it('stays on this device, and old saves open without one', () => { expect([...flatten(start(state(), 'h')).keys()].some(k => /timer/.test(k))).toBe(false); expect(migrate({ habits: [] }).timers).toEqual({}) })
  it('can still be finished by a tap on the widget', () => { expect(applyTaps(state(), [{ n: '1', id: 'h', d: D }]).logs[D].h).toBe(30) })
  it('reads like a clock', () => { expect([30 * MIN, 59_001, 1, 0, 65 * MIN].map(clock)).toEqual(['30:00', '1:00', '0:01', '0:00', '1:05:00']) })
})
