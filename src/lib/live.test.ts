import { describe, expect, it } from 'vitest'
import { note } from '../../tools/live.mjs'

const at = (n: number) => `2026-12-30T1${n}:00Z`
describe('which version is live where', () => {
  it('follows a version through the review of a store', () => {
    let s = note({}, { kind: 'note', place: 'play', version: '1.43.400', status: 'review', at: at(0) })
    expect(s.places.play).toEqual({ next: { version: '1.43.400', status: 'review', at: '2026-12-30T10:00:00.000Z' } })
    s = note(s, { kind: 'note', place: 'play', version: '1.43.400', status: 'live', at: at(1) })
    s = note(s, { kind: 'note', place: 'play', version: '1.44.420', status: 'rollout', share: '20', at: at(2) })
    expect(s.places.play.now?.version).toBe('1.43.400'); expect(s.places.play.next).toMatchObject({ version: '1.44.420', share: 20 })
    s = note(s, { kind: 'note', place: 'play', version: '1.44.420', status: 'live', at: at(3) })
    expect(s.places.play).toEqual({ now: { version: '1.44.420', at: '2026-12-30T13:00:00.000Z' } })
    expect(s.log.map(l => l.status)).toEqual(['live', 'rollout', 'live', 'review'])
  })
  it('goes back to an earlier version, and leaves the other places alone', () => {
    let s = note({}, { kind: 'cut', place: 'web', version: '1.44.430', status: 'live', at: at(1) })
    s = note(s, { kind: 'note', place: 'play-testing', version: '1.44.430', status: 'live', at: at(1) })
    s = note(s, { kind: 'undo', place: 'web', version: '1.44.420', status: 'live', at: at(2) })
    expect(s.places.web.now?.version).toBe('1.44.420'); expect(s.places['play-testing'].now?.version).toBe('1.44.430')
  })
  it('turns away what cannot be right', () => {
    for (const bad of [{ place: 'moon' }, { version: '1.44' }, { status: 'gone' }, { status: 'rollout' }, { at: 'soon' }]) expect(() => note({}, { kind: 'note', place: 'web', version: '1.44.430', status: 'live', at: at(1), ...bad })).toThrow()
  })
})
