import { describe, expect, it } from 'vitest'
import { bondOf, BONDS, nextBond, readBond, settleBond } from './bond'
import { rankAmong } from './clan'
import { blankGame, view } from './game'
import { giftDue, takeGift } from './invite'
import { gemsOf } from './purse'
import { readWorn } from './standing'
import { TUNING as T } from './tuning'

const g0 = blankGame()
describe('Shared oaths', () => {
  it('leave a sign at each mark, once, also on two devices', () => {
    expect(settleBond(g0, BONDS[0] - 1, 1)).toBeNull(); const a = settleBond(g0, 31, 1)!, b = settleBond(g0, 31, 2)!; expect(a.mark).toBe(30); expect(bondOf(a.g)).toBe('30'); expect(settleBond(a.g, 31, 3)).toBeNull()
    expect(bondOf({ ledger: { ...a.g.ledger, ...b.g.ledger } })).toBe('30'); expect(bondOf(settleBond(a.g, 400, 3)!.g)).toBe('100'); expect(nextBond(7)).toBe(30); expect(nextBond(100)).toBeNull()
  })
  it('are a look and nothing else', () => { const g = settleBond(g0, 100, 1)!.g, v = (x: typeof g0) => view({ ...x, race: 'human' }, [], '2027-01-02'); expect(v(g).power).toBe(v(g0).power); expect(gemsOf(g)).toBe(gemsOf(g0)) })
  it('take nothing from other people as it is', () => { for (const x of ['8', 'constructor', 30, null, {}]) expect(readBond(x)).toBe(''); expect(readWorn({ bond: '30' }).bond).toBe('30'); expect(readWorn({ bond: '<b>' })).not.toHaveProperty('bond') })
})
describe('Ranks among friends', () => {
  it('follow the order that was picked, and equals share a place', () => {
    const p = (name: string, renown: number, power: number) => ({ name, renown, power, streak: 1 }) as never, l = [p('a', 5, 1), p('b', 9, 2), p('c', 5, 1)] as Parameters<typeof rankAmong>[0]
    expect(rankAmong(l, 'renown').map(x => [x.name, x.place])).toEqual([['b', 1], ['a', 2], ['c', 2]]); expect(l[0]).not.toHaveProperty('place')
  })
})
it('who was invited gets gems once, for a kept streak and never for joining', () => {
  const { mark, gems } = T.invite.guest; expect(giftDue(g0, 0)).toBe(false); expect(giftDue(g0, mark)).toBe(true); const g = takeGift(g0, 1); expect(gemsOf(g) - gemsOf(g0)).toBe(gems); expect(giftDue(g, 30)).toBe(false); expect(takeGift(g, 2)).toBe(g)
})
