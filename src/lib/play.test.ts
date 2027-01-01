import { describe, expect, it } from 'vitest'
import { notes, stateOf } from '../../tools/play.mjs'

const files: Record<string, string> = { 'first.txt': '<en-US>\nHello\n</en-US>', '1.45.458.txt': '<en-US>\n• A timer\n</en-US>\n<de-DE>\n• Ein Timer\n</de-DE>', '1.47.500.txt': '<en-US>\nLater\n</en-US>' }
const of = (version: string, from: string, languages = ['en-US', 'de-DE'], subjects = ['A new pet (#7)', '']) => notes(Object.keys(files), (f) => files[f], version, from, subjects, languages)

describe('what Google Play says is new', () => {
  it('takes the notes that were written for this update, in the languages of the store page', () => {
    expect(of('1.45.458', '1.43.400')).toEqual([{ language: 'en-US', text: '• A timer' }, { language: 'de-DE', text: '• Ein Timer' }])
    expect(of('1.46.470', '1.43.400', ['en-US'])).toEqual([{ language: 'en-US', text: '• A timer' }])
  })
  it('finds notes that were written before their build had a number', () => { const f = { ...files, '1.48.0.txt': '<en-US>\nEarly\n</en-US>' } as Record<string, string>; expect(notes(Object.keys(f), x => f[x], '1.48.510', '1.47.500', [], ['en-US'])).toEqual([{ language: 'en-US', text: 'Early' }]); expect(notes(Object.keys(f), x => f[x], '1.49.520', '1.48.510', ['Small things'], ['en-US'])[0].text).toBe('• Small things') })
  it('never repeats notes from before, or tells of a later version', () => expect(of('1.46.470', '1.45.458')).toEqual([{ language: 'en-US', text: '• A new pet' }]))
  it('stays within the 500 characters Google allows', () => {
    const [n] = of('1.46.470', '1.45.458', ['en-US'], Array.from({ length: 40 }, (_, i) => `Change number ${i} of many`))
    expect(n.text.length).toBeLessThanOrEqual(500); expect(n.text.split('\n').length).toBeGreaterThan(10)
  })
  it('knows how far a version is', () => {
    const r = (s: string) => [{ activeArtifacts: [{ versionCode: 458 }], releaseLifecycleState: 'RELEASE_LIFECYCLE_STATE_' + s }]
    expect(['IN_REVIEW', 'PUBLISHED', 'NOT_APPROVED', 'DRAFT'].map((s) => stateOf(r(s), '1.45.458'))).toEqual(['review', 'live', 'rejected', ''])
    expect(stateOf(r('PUBLISHED'), '1.46.470')).toBe('')
  })
})
