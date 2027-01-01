import { describe, expect, it } from 'vitest'
import { mayOffer, newerIn, REST } from './upgrade'

const NOW = Date.UTC(2027, 0, 10)
describe('telling about a new version', () => {
  it('leaves a day after an offer', () => { expect(mayOffer(0, NOW)).toBe(true); expect(mayOffer(NOW - REST + 1, NOW)).toBe(false); expect(mayOffer(NOW - REST, NOW)).toBe(true) })
  it('does not go quiet for good when the clock was set back', () => { expect(mayOffer(NOW + 1, NOW)).toBe(true) })
  it('only takes a newer version for one', () => { expect(newerIn('1.54.600\n', '1.53.590')).toBe('1.54.600'); for (const t of ['1.53.590', '1.50.551', '', '<!doctype html>', '1.54']) expect(newerIn(t, '1.53.590'), t).toBe(null) })
})
