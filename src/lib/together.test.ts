import { describe, expect, it } from 'vitest'
import type { Habit, State } from './types'
import { addDays } from './dates'
import { blank } from './store'
import { hasHabit, leaves, readHabits, readWeek, shownBy, takeOver, weekOf } from './together'

const T = '2026-12-31', habit = (id: string, name: string, more: Partial<Habit> = {}): Habit => ({ id, name, icon: 'star', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: '2026-12-20', ...more })
const state = (habits: Habit[], logs: State['logs'] = {}): State => ({ ...blank(), onboarded: true, habits, logs })
const three = { [T]: { a: 1 }, [addDays(T, -1)]: { a: 1 }, [addDays(T, -2)]: { a: 1 } }

describe('what friends see', () => {
  it('is no habit that was not ticked for them, and nothing of an archived one', () => {
    const s = state([habit('a', 'Read', { share: true }), habit('b', 'Quit smoking'), habit('c', 'Old', { share: true, archived: true })], three), x = shownBy(s, T)
    expect(x.habits.map(h => h.name)).toEqual(['Read']); expect(JSON.stringify(x)).not.toMatch(/smoking|Old/)
    expect(x.habits[0]).toMatchObject({ days: '0000111', run: 3, ends: addDays(T, 2) }); expect(x.week).toEqual(weekOf(s, T)); expect(x.week!.days[6]).toEqual([1, 2])
    expect(shownBy({ ...s, profile: { ...s.profile, showWeek: false } }, T).week).toBeNull()
  })
  it('never says how a linked habit went, or what it is linked to', () => {
    const linked: Habit[] = [habit('a', 'Steps', { source: { kind: 'steps' }, target: 8000 }), habit('b', 'Lift', { source: { kind: 'workout', group: 'gym' } }), habit('c', 'Food', { source: { kind: 'food' } }), habit('d', 'Learn', { source: { kind: 'app', packageName: 'com.secret', appName: 'Secret', minMinutes: 5 } }), habit('e', 'Was linked', { past: [{ to: addDays(T, -1), schedule: { type: 'daily' }, target: 1, source: { kind: 'steps' } }] })]
    const x = shownBy(state(linked.map(h => ({ ...h, share: true, reminder: '08:00' })), three), T).habits
    expect(x).toHaveLength(5); for (const h of x) expect(Object.keys(h).sort()).toEqual(['color', 'icon', 'name', 'schedule', 'target'])
  })
  it('fits the days of others onto our own, and drops a streak that has run out', () => {
    const [h] = shownBy(state([habit('a', 'Read', { share: true })], three), T).habits
    expect(readHabits([h], T)[0]).toMatchObject({ run: 3, days: [false, false, false, false, true, true, true] })
    expect(readHabits([h], addDays(T, 2))[0]).toMatchObject({ run: 3, days: [false, false, true, true, true, null, null] }); expect(readHabits([h], addDays(T, 3))[0].run).toBe(0)
    expect(readHabits([h], addDays(T, 400))[0].days).toEqual(Array(7).fill(null)); expect(readHabits([h], addDays(T, -1))[0].days).toHaveLength(7)
    expect(readWeek({ day: T, days: Array(7).fill([2, 3]) }, addDays(T, 1))).toEqual([...Array(6).fill([2, 3]), null])
  })
  it('asks nothing of a day that is paused or planned as rest, so an oath goes on', () => {
    const s = state([habit('a', 'Read')], { [T]: { a: 1 } }), d = addDays(T, -1), held = (k: 'pause' | 'shield') => weekOf({ ...s, game: { ...s.game, guards: { [d]: { k } } } } as State, T).days[5]
    expect(held('pause')).toEqual([0, 0]); expect(held('shield')).toEqual([0, 1]); expect(weekOf(s, T).days[6]).toEqual([1, 1])
  })
  it('takes nothing from others as it is', () => {
    for (const x of [null, 7, {}, { day: 'x', days: [] }, { day: T, days: [1] }]) expect(readWeek(x, T)).toBeNull()
    expect(readWeek({ day: T, days: [null, [9, 3], ['a', 'b'], [-1, 5], [1], {}, [1, 1e9]] }, T)).toEqual([[0, 0], [3, 3], [0, 0], [0, 5], [0, 0], [0, 0], [1, 200]])
    expect(readHabits('x', T)).toEqual([]); expect(readHabits([null, 4, {}, { name: '  ' }, { name: 'A' }, { name: 'a ' }], T)).toHaveLength(1)
    expect(readHabits([{ name: '\u202eRead\u0000 it'.padEnd(90, 'x'), icon: 4, color: 99, schedule: { type: 'days', days: [9, 'x', 2, 2] }, target: -5, unit: {}, days: '11', run: 5 }], T)[0]).toEqual({ name: 'Read it'.padEnd(88, 'x').slice(0, 40), icon: 'star', color: 8, schedule: { type: 'days', days: [2] }, target: 1, days: null, run: 0, weeks: false })
  })
})
describe('taking habits over', () => {
  const theirs = readHabits([{ name: 'read', icon: 'book', target: 5, schedule: { type: 'daily' } }, { name: 'Run', schedule: { type: 'weekly', times: 2 }, target: 1 }, { name: 'Draw' }], T)
  const mine = state([habit('a', 'Read', { target: 3 }), habit('b', 'Cook'), habit('c', 'Draw', { archived: true, source: { kind: 'food' } })], { ...three, [addDays(T, -5)]: { c: 1 } })
  it('adds only what is missing, and leaves the rest as it was', () => {
    const n = takeOver(mine, theirs, T); expect(n.habits.map(h => [h.name, !!h.archived])).toEqual([['Read', false], ['Cook', false], ['Draw', false], ['Run', false]])
    expect(n.habits[0]).toBe(mine.habits[0]); expect(n.logs).toEqual(mine.logs); expect(n.habits[2].id).toBe('c'); for (const h of n.habits.slice(2)) { expect(h.source.kind).toBe('manual'); expect(h.share).toBeUndefined() }
    expect(takeOver(n, theirs, T)).toEqual(n)
  })
  it('replaces by archiving, and deletes nothing', () => {
    expect(leaves(mine, theirs).map(h => h.name)).toEqual(['Cook']); const n = takeOver(mine, theirs, T, true)
    expect(n.habits.filter(h => !h.archived).map(h => h.name)).toEqual(['Read', 'Draw', 'Run']); expect(n.habits.find(h => h.id === 'b')).toMatchObject({ archived: true }); expect(n.logs).toEqual(mine.logs); expect(hasHabit(n, 'cook')).toBe(false)
  })
})
