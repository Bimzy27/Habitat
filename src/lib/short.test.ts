import { expect, it } from 'vitest'
import { inFull, short } from './words'

it('numbers up to five digits are written out', () => { expect(short(0)).toBe('0'); expect(short(99_999).replace(/\D/g, '')).toBe('99999') })
it('longer ones get a letter and never more than seven signs', () => {
  expect(short(123_456)).toBe('123K'); expect(short(1_234_567)).toBe('1.23M'); expect(short(1_234_567, 4)).toBe('1.234M'); expect(short(5.6e12)).toBe('5.60T'); expect(short(1e15)).toBe('1.00aa'); expect(short(2.5e18)).toBe('2.50ab')
  for (let e = 0; e < 60; e += .37) for (const d of [3, 4]) expect(short(10 ** e, d).length, String(e)).toBeLessThan(8)
})
it('it never promises more than there is', () => { expect(short(999_999)).toBe('999K'); expect(short(1_999_999)).toBe('1.99M') })
it('the whole number is there for who asks', () => expect(inFull(1_234_567).replace(/\D/g, '')).toBe('1234567'))
