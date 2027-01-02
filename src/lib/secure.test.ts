import { expect, it } from 'vitest'
import { blank } from './store'
import { addDays, today } from './dates'
import { secureNow } from './secure'
import type { State } from './types'

const d = today(), grown = (n: number, over: Partial<State['game']> = {}): State => { const s = blank(), created = addDays(d, -40); return { ...s, habits: [{ id: 'a', name: 'A', icon: 'star', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created } as unknown as State['habits'][number]], logs: Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(d, -i), { a: 1 }])), game: { ...s.game, ...over } } }
it('asks only once there is something to lose', () => {
  expect(secureNow(grown(1), d, [])).toBe(''); expect(secureNow(grown(3), d, [])).toBe('streak')
  expect(secureNow(grown(1, { days: { [d]: { e: 100, p: 0 } } }), d, [])).toBe(''); expect(secureNow(grown(1, { days: { [d]: { e: 100, p: 0 } }, loot: { x: {} as never } }), d, [])).toBe('chest')
})
it('twice ever, with a week between', () => {
  expect(secureNow(grown(20), d, [{ d: addDays(d, -3), by: 'chest' }])).toBe(''); expect(secureNow(grown(20), d, [{ d: addDays(d, -9), by: 'chest' }])).toBe('week')
  expect(secureNow(grown(20), d, [{ d: addDays(d, -90), by: 'chest' }, { d: addDays(d, -60), by: 'week' }])).toBe('')
})
