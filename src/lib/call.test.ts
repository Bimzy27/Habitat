import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { calls, DAYS } from './call'
import { blank } from './store'
import { today } from './dates'
import type { Habit, State } from './types'

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 2, 1, 9)) }); afterEach(() => vi.useRealTimers())
const habit = (x: Partial<Habit> = {}): Habit => ({ id: 'a', name: 'Secret thing', icon: 'read', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: today(), ...x })
const state = (call: string | null, habits = [habit()]): State => { const s = blank(); return { ...s, habits, settings: { ...s.settings, call }, game: { ...s.game, race: 'human', start: today() } } }
const days = (s: State) => calls(s, Date.now()).map(c => Math.round((+new Date(c.at).setHours(0, 0, 0, 0) - +new Date(2027, 2, 1)) / 864e5))

test('off until somebody asks for it', () => { expect(blank().settings.call).toBe(null); for (const x of [null, '']) expect(calls(state(x), Date.now())).toEqual([]) })
test('every evening of a week, then three more further apart, then silence, and never two on one day', () => {
  const s = state('20:00'); expect(days(s)).toEqual(DAYS); expect(new Set(days(s)).size).toBe(DAYS.length); for (const c of calls(s, Date.now())) { expect(c.at.getHours()).toBe(20); expect(c.id).toBeGreaterThanOrEqual(80_000) }
  vi.setSystemTime(new Date(2027, 2, 1, 20, 30)); expect(days(s)[0]).toBe(1)
})
test('quiet on a day that is done, asks for nothing, is held by a pause, or has a reminder of its own close by', () => {
  const s = state('20:00'); expect(days({ ...s, logs: { [today()]: { a: 1 } } })[0]).toBe(1)
  expect(days({ ...s, game: { ...s.game, guards: { ...s.game.guards, [today()]: { k: 'shield' } } } })[0]).toBe(1)
  expect(days(state('20:00', [habit({ reminder: '20:30' })]))).toEqual([]); expect(days(state('20:00', [habit({ reminder: '08:00' })]))).toEqual(DAYS); expect(days(state('20:00', []))).toEqual([])
  expect(days(state('20:00', [habit({ schedule: { type: 'days', days: [5, 6] } })]))).toEqual([5, 6, 12]) // the later ones look for a day that asks for something
})
test('the words change from evening to evening and tell nothing about anybody', () => {
  const all = calls(state('20:00'), Date.now()); for (let i = 1; i < all.length; i++) expect(all[i].title).not.toBe(all[i - 1].title)
  for (const c of all) { expect(c.title + c.body).not.toMatch(/Secret|missed|lose|broke|fail|streak/i); expect(c.title + c.body).not.toContain('{') }
})
