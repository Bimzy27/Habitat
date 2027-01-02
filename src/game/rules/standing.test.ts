import { describe, expect, it } from 'vitest'
import type { Habit, State } from '../../lib/types'
import { addDays, midnight, weekStart } from '../../lib/dates'
import { blank } from '../../lib/store'
import { ITEM } from './items'
import { bestStreak, readPlayer, renownOf, standing } from './standing'

const D = '2027-01-07', habit = (id: string, p: Partial<Habit> = {}): Habit => ({ ...({ id, name: 'Secret habit ' + id, icon: 'book', color: 1, target: 1, unit: '', schedule: { type: 'daily' }, source: { kind: 'manual' }, created: '2026-12-01' } as unknown as Habit), ...p })
const kept = (habits: Habit[], days: Record<string, string[]>): State => ({ ...blank(), habits, logs: Object.entries(days).reduce((l, [id, ds]) => { for (const d of ds) (l[d] ??= {})[id] = 1; return l }, {} as State['logs']) })
const back = (n: number, from = D) => Array.from({ length: n }, (_, i) => addDays(from, -i))

describe('streak for the leaderboard', () => {
  it('takes the longest one that is still running', () => { const s = kept([habit('a'), habit('b'), habit('c')], { a: back(4), b: back(9, addDays(D, -1)), c: back(20, addDays(D, -3)) }); expect(bestStreak(s, D)).toEqual({ days: 9, best: 20, ends: addDays(D, 1) }) })
  it('knows when it breaks', () => { expect(bestStreak(kept([habit('a')], { a: back(4) }), D).ends).toBe(addDays(D, 2)); expect(bestStreak(kept([habit('a')], {}), D)).toEqual({ days: 0, best: 0, ends: D }) })
  it('counts a kept week as seven days and gives it a week to go on', () => { const w = weekStart(D), s = kept([habit('g', { schedule: { type: 'weekly', times: 1 } } as Partial<Habit>)], { g: [addDays(w, -14), addDays(w, -7), w] }); expect(bestStreak(s, D)).toEqual({ days: 21, best: 21, ends: addDays(w, 14) }) })
  it('leaves archived habits out', () => expect(bestStreak(kept([habit('a', { archived: true })], { a: back(4) }), D).days).toBe(0))
})
describe('what others see', () => {
  it('holds nothing about habits, food or the person', () => { const s = kept([habit('a')], { a: back(3) }), x = standing(s, D, midnight(D).getTime() + 1e7); expect(Object.keys(x).sort()).toEqual(['best', 'book', 'ends', 'level', 'power', 'race', 'since', 'streak', 'style', 'wave', 'worn']); expect(JSON.stringify(x)).not.toContain('Secret'); expect(x.ends).toBe(midnight(addDays(D, 3)).toISOString()) })
  it('uses the same sum as the database', () => { expect(renownOf(100, 10)).toBe(110); expect(renownOf(800, 0)).toBe(200); expect(renownOf(100, 400)).toBe(200); expect(renownOf(0, 0)).toBe(0) })
  it('never trusts an entry from another device', () => {
    expect(readPlayer({ name: '<b>x</b>' })).toBeNull(); expect(readPlayer(null)).toBeNull(); expect(readPlayer({ name: 5 })).toBeNull()
    const p = readPlayer({ name: 'Odd', race: 'dragon', side: 'maw', style: 'x', level: -4, book: 37, power: 'lots', streak: Infinity, worn: { weapon: 'constructor', head: 'dawn', off: 'of-kite', nope: 'dawn', as: 'dawn' }, me: 'yes' })!
    expect(p).toMatchObject({ race: 'orc', side: 'maw', level: 1, power: 0, streak: 0, book: 25, me: false, worn: { off: 'of-kite' } }); expect(Object.values(p.worn).every(i => ITEM[i!])).toBe(true)
  })
  it('shows a people it does not know yet as the first of that side, and whether it is a man or a woman', () => { const p = (x: object) => readPlayer({ name: 'Odd', ...x })!; expect(p({ race: 'centaur', side: 'maw', worn: { as: 'f' } })).toMatchObject({ race: 'orc', worn: { as: 'f' } }); expect(p({ race: 'centaur' }).race).toBe('human'); expect(p({ race: 'elf', side: 'maw' }).side).toBe('dawn') })
  it('puts the bow of an older app where bows go now', () => { expect(readPlayer({ name: 'Odd', race: 'elf', worn: { weapon: 'bo-long' } })!.worn).toEqual({ ranged: 'bo-long' }) })
})
