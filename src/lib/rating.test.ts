import { describe, expect, it } from 'vitest'
import { ASK, mayAsk } from './rating'

const NOW = Date.UTC(2027, 2, 10), ago = (days: number) => NOW - days * 864e5
describe('asking for a rating', () => {
  it('waits until somebody knows the app', () => { expect(mayAsk(0, [], NOW)).toBe(false); expect(mayAsk(ASK.full - .1, [], NOW)).toBe(false); expect(mayAsk(ASK.full, [], NOW)).toBe(true) })
  it('leaves months between, and stops for good', () => { expect(mayAsk(50, [ago(ASK.rest - 1)], NOW)).toBe(false); expect(mayAsk(50, [ago(ASK.rest)], NOW)).toBe(true); expect(mayAsk(999, Array.from({ length: ASK.most }, (_, i) => ago(ASK.rest * (i + 1))), NOW)).toBe(false) })
  it('stays quiet when the clock was set back', () => { expect(mayAsk(50, [NOW + 864e5], NOW)).toBe(false) })
})
