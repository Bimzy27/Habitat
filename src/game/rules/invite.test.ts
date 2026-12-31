import { describe, expect, it } from 'vitest'
import { blankGame, view } from './game'
// @ts-expect-error plain JavaScript without types
import { ICONS } from '../art/icons.js'
import { befriended, collectPacks, forgetFriends, gemsOfPacks, type Guest, heralds, MARKS, packsFor, plateOf, readGuests, readPlate, rowsOf } from './invite'
import { gemsOf } from './purse'
import { held } from './stances'
import { TUNING as T } from './tuning'

const I = T.invite, guest = (n: number, reached: number): Guest => ({ id: `aaaaaaa${n}`, reached, name: '', race: null }), many = (n: number, reached: number) => Array.from({ length: n }, (_, i) => guest(i, reached)), g0 = blankGame()
describe('Inviting friends', () => {
  it('pays for kept streaks only, never for just joining', () => { expect(packsFor(g0, many(5, 0))).toEqual([]); expect(gemsOfPacks(packsFor(g0, [guest(1, 3)]))).toBe(I.packs[3]); expect(gemsOfPacks(packsFor(g0, [guest(1, 7)]))).toBe(I.packs[3] + I.packs[7]) })
  it('pays each pack once, also on two devices', () => {
    const l = [guest(1, 7)], a = collectPacks(g0, l, 1), b = collectPacks(g0, l, 2); expect(gemsOf(a) - gemsOf(g0)).toBe(I.packs[3] + I.packs[7]); expect(collectPacks(a, l, 3)).toBe(a)
    expect(gemsOf({ ...a, ledger: { ...a.ledger, ...b.ledger } })).toBe(gemsOf(a)); expect(gemsOfPacks(packsFor(a, [guest(1, 30)]))).toBe(I.packs[30])
  })
  it('only so many friends bring any, however often one collects', () => {
    const all = MARKS.reduce((n, m) => n + I.packs[m], 0) * I.friends; expect(gemsOfPacks(packsFor(g0, many(40, 30)))).toBe(all)
    const half = collectPacks(g0, many(I.friends, 3), 1), next = collectPacks(half, [...many(I.friends, 3), ...Array.from({ length: 9 }, (_, i) => guest(100 + i, 30))], 2); expect(next).toBe(half); expect(gemsOf(collectPacks(half, many(I.friends, 30), 2)) - gemsOf(g0)).toBe(all)
  })
  it("the Herald's nameplate asks for a week from each, and stays when a friend is gone", () => {
    expect(plateOf(collectPacks(g0, many(I.plate, 3), 1))).toBe(''); expect(plateOf(collectPacks(g0, many(I.plate - 1, 30), 1))).toBe(''); const g = collectPacks(g0, many(I.plate, 7), 1); expect(plateOf(g)).toBe('herald'); expect(heralds(g)).toBe(I.plate); expect(packsFor(g, [])).toEqual([]); expect(befriended(g).size).toBe(I.plate); expect(plateOf(forgetFriends(g))).toBe('')
  })
  it('a page shows no more friends than bring gems, and those with a streak are never left out', () => { const g = collectPacks(g0, [guest(77, 7)], 1), l = rowsOf(g, [...many(20, 0), guest(50, 3)]); expect(l.length).toBe(I.friends); expect(l.slice(0, 2).map(f => f.id).sort()).toEqual([guest(50, 0).id, guest(77, 0).id]) })
  it('makes nobody stronger', () => { const v = (g: typeof g0) => view({ ...g, race: 'human' }, [], '2026-12-31'), a = v(g0), b = v(collectPacks(g0, many(I.friends, 30), 1)); expect(b.power).toBe(a.power); expect(b.sheet).toEqual(a.sheet) })
  it('the nameplate is not something to wear in a fight', () => { expect(held({ weapon: 'dawn', plate: 'herald' } as never, 'melee')).not.toHaveProperty('plate') })
  it('takes nothing from the server or from other people as it is', () => {
    expect(readPlate('herald')).toBe('herald'); for (const x of ['constructor', 5, null, {}]) expect(readPlate(x)).toBe(''); expect(readGuests('no')).toEqual([])
    expect(readGuests([{ id: 'aaaaaaaa', reached: 12, name: '<b>', race: 'dragon' }, { id: '../x', reached: 7 }, null, { id: 'bbbbbbbb', reached: 'x', name: 'Lyra', race: 'elf' }])).toEqual([{ id: 'aaaaaaaa', reached: 7, name: '', race: null }, { id: 'bbbbbbbb', reached: 0, name: 'Lyra', race: 'elf' }])
  })
  it('has a drawing', () => expect(ICONS).toHaveProperty('layer-invite'))
})
