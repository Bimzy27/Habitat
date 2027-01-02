import { expect, it } from 'vitest'
import { blank } from '../../lib/store'
import { today } from '../../lib/dates'
import { brought } from './brought'
import { begin } from './game'
import { reachedNow } from './miles'
import { TUNING as T } from './tuning'

const day = (current: number, unit: 'day' | 'week' = 'day') => ({ current, best: current, unit, per: unit === 'week' ? 7 : 1, runs: [] })
it('a streak that reaches a milestone by one more day is a moment', () => {
  expect(reachedNow({ a: day(6), b: day(2), c: day(4) }, { a: day(7), b: day(3), c: day(5) }).map(m => [m.id, m.at])).toEqual([['a', 7], ['b', 3]])
  expect(reachedNow({ a: day(4, 'week') }, { a: day(5, 'week') })[0]).toMatchObject({ at: 30, n: 5, unit: 'week' })
})
it('one that jumps, falls or is new is not', () => {
  expect(reachedNow({ a: day(1), b: day(30) }, { a: day(7), b: day(29), c: day(7) })).toEqual([])
  expect(reachedNow({ a: day(7) }, { a: day(7) })).toEqual([])
})
it('a day tells what its effort brought, and nothing that came before it', () => {
  const d = today(), g = begin(blank().game, d, Date.now()), from = { ...g, dig: { ...g.dig!, from: 0, spent: 0 }, days: { ...g.days, '2026-01-01': { e: 1000 }, [d]: { e: T.fullDay } } } as typeof g
  const b = brought(from, d); expect(b.chest).toBe(Math.round(T.fullDay / T.effortPerChest * 100)); expect(b.strikes).toBe(T.fullDay / T.dig.effort); expect(b.keys).toBe(0)
})
