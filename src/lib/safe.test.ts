import { describe, expect, it } from 'vitest'
import { newest } from './safe'

describe('the second copy on an iPhone', () => {
  const copy = (at: number) => JSON.stringify({ at, s: { habits: [] }, m: null })
  it('takes the newer of the two', () => { expect(newest([copy(1), copy(2)])?.file).toBe(1); expect(newest([copy(3), copy(2)])?.file).toBe(0) })
  it('falls back to the older one when the newer was cut off', () => expect(newest([copy(1), copy(2).slice(0, -5)])?.at).toBe(1))
  it('finds nothing in empty, missing or strange files', () => expect(newest([null, '']) ?? newest(['null', '{"at":5}'])).toBeNull())
})
