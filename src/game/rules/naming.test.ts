import { describe, expect, it } from 'vitest'
import { become, blankGame, fillGame, reconcile } from './game'
import { nameOdd, nameOk, namesFor, nearName, someName } from './naming'
import { standing } from './standing'
import { blank } from '../../lib/store'

describe('names', () => {
  it('only offers names that the server takes', () => { for (const side of ['dawn', 'maw'] as const) { const all = namesFor(side); expect(all.length).toBeGreaterThan(100); expect(new Set(all).size).toBe(all.length); expect(all.filter(n => !nameOk(n))).toEqual([]) } })
  it('offers another one each time', () => { for (let i = 0; i < 50; i++) { const a = someName('maw'); expect(someName('maw', a)).not.toBe(a) } for (const l of [0, .999999]) expect(nameOk(someName('dawn', '', () => l))).toBe(true) })
  it('finds three names beside one that is taken, whatever its length and the luck', () => { for (const n of ['Abc', 'Sixteen_letters_']) for (const l of [() => 0, () => .99, Math.random]) { const x = nearName(n, l); expect(new Set(x).size).toBe(3); expect(x.every(nameOk)).toBe(true) } })
  it('tells a wrong sign from a name that is not finished', () => { expect(['', 'A', 'Ab'].some(nameOdd)).toBe(false); expect(['two words', '1st', 'Zoë', 'a-b'].every(nameOdd)).toBe(true) })
  it('stays on the hero, through a change of people and on a second device', () => {
    const g = { ...blankGame(), race: 'orc', name: 'Brakka', start: '2027-01-01', ledger: { swap: { at: 1 }, x: { p: 1, at: 1 } } }, old = { ...g, name: undefined }
    expect(become(g, 'elf', 5).name).toBe('Brakka'); expect(reconcile(old, g).name).toBe('Brakka'); expect(reconcile(g, old).name).toBe('Brakka')
    expect(reconcile({ ...g, acted: 1 }, { ...g, name: 'Newer', acted: 9 }).name).toBe('Newer')
  })
  it('drops what is no name from a save', () => { expect(fillGame({ name: '<b>x</b>' }).name).toBeUndefined(); expect(fillGame({ name: 'Brakka' }).name).toBe('Brakka'); expect('name' in fillGame({})).toBe(false) })
  it('is never sent along with the numbers of the hero', () => { const s = blank(); expect(JSON.stringify(standing({ ...s, game: { ...s.game, race: 'orc', name: 'Brakka' } }, '2027-01-02', Date.now()))).not.toContain('Brakka') })
})
