import { afterEach, expect, it } from 'vitest'
import { drop, holdNews, holds, hush, nextNote, notes, push, staysFor } from './notes'

afterEach(hush)
it('says everything, one after the other', () => {
  for (const says of ['a', 'b', 'a', 'c']) push({ says }); expect(notes().map(n => n.says)).toEqual(['a', 'b', 'c'])
  const n = nextNote(notes(), true)!; expect(n.says).toBe('a'); n.at = 1; push({ says: 'd' }); expect(nextNote(notes(), true)).toBe(n); drop(n.id); expect(nextNote(notes(), true)!.says).toBe('b')
})
it('answers go before news of the game, and the news waits in the calm view', () => {
  push({ says: 'a find', game: true }); push({ says: 'saved' }); expect(notes().map(n => n.says)).toEqual(['saved', 'a find'])
  drop(notes()[0].id); expect(nextNote(notes(), false)).toBeUndefined(); expect(nextNote(notes(), true)!.says).toBe('a find')
  holdNews(); expect(holds()).toBeGreaterThan(1400); expect(holds(Date.now() + 1600)).toBe(0)
})
it('what can be undone is never crowded out', () => { push({ says: 'deleted', undo: () => {} }); for (let i = 0; i < 20; i++) push({ says: `${i}` }); expect(notes()[0].says).toBe('deleted'); expect(notes().length).toBeLessThan(9); expect(staysFor(notes()[0], true)).toBeGreaterThan(5000) })
