import { describe, expect, it } from 'vitest'
import { nextUp, type Who } from './turn'

const list = (...l: Who[]) => new Map(l.map(w => [w, { go: () => {}, rest: () => w === 'milestone' ? 280 : 1600, after: w === 'secure' ? '.toast' : undefined }]))
const quiet = { staging: false, came: false, offered: false, on: () => false }
describe('one thing at a time', () => {
  it('lets a milestone go before what has opened, and that before an offer', () => {
    expect(nextUp(list('secure', 'unlock', 'milestone'), 300, quiet)).toBe('milestone'); expect(nextUp(list('secure', 'unlock'), 300, quiet)).toBe(null); expect(nextUp(list('secure', 'unlock'), 1600, quiet)).toBe('unlock')
  })
  it('makes everything but a milestone and the report wait for a push on the stage', () => { expect(nextUp(list('unlock'), 9e3, { ...quiet, staging: true })).toBe(null); expect(nextUp(list('unlock', 'milestone'), 9e3, { ...quiet, staging: true })).toBe('milestone') })
  it('tells of cheers after what has opened, and before any offer', () => { expect(nextUp(list('swap', 'oath', 'cheer', 'unlock'), 9e3, quiet)).toBe('unlock'); expect(nextUp(list('swap', 'oath', 'cheer'), 9e3, quiet)).toBe('cheer'); expect(nextUp(list('swap', 'oath'), 9e3, { ...quiet, offered: true })).toBe('oath') })
  it('offers one thing a visit, and not right after something else', () => {
    expect(nextUp(list('secure'), 2000, quiet)).toBe('secure'); expect(nextUp(list('secure'), 2000, { ...quiet, came: true })).toBe(null); expect(nextUp(list('secure'), 8000, { ...quiet, came: true })).toBe('secure')
    expect(nextUp(list('secure', 'swap'), 9e4, { ...quiet, offered: true })).toBe(null); expect(nextUp(list('secure'), 9e4, { ...quiet, on: x => x === '.toast' })).toBe(null)
  })
})
