import { describe, expect, it } from 'vitest'
import { begin, blankGame, reconcile } from './game'
import { build, PROFILES } from './lab'
import { gather, powerOf } from './layers'
import { buildOf, canSign, GOALS, joinSign, sign, signAll, SIGNATURES, signed, signLevel, signOf, signWorth, unsigned } from './signature'
import { STANCES } from './stances'
import { forget, learnAll, rank } from './talents'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2026-06-10', three = (goal: string): Game['sign'] => Object.fromEntries(STANCES.map(s => [s.id, { id: `${s.id}-${goal}`, on: '' }])), hero = (): Game => ({ ...blankGame(), start: '2026-06-01' })
describe('signature moves', () => {
  it('are three for each stance, one of every kind, and open one after the other', () => {
    expect(SIGNATURES).toHaveLength(9); expect(new Set(SIGNATURES.map(s => s.name)).size).toBe(9); expect(STANCES.map(s => signLevel(s.id))).toEqual([...T.sign.opens].sort((a, b) => a - b))
    const g = hero(); expect(canSign(g, 'melee', T.sign.opens[0] - 1, D)).toBe(false); expect(sign(g, 'ranged-giant', T.sign.opens[0], D)).toBe(g); expect(sign(g, 'nonsense', 99, D)).toBe(g); expect(signOf(sign(g, 'melee-giant', T.sign.opens[0], D), 'melee')?.goal).toBe('giant')
  })
  it('can be changed for free, once a day for each stance', () => {
    const a = sign(hero(), 'melee-giant', 99, D); expect(sign(a, 'melee-hoard', 99, D)).toBe(a); expect(signOf(sign(a, 'ranged-hoard', 99, D), 'ranged')).toBeTruthy(); expect(signOf(sign(a, 'melee-hoard', 99, '2026-06-11'), 'melee')?.goal).toBe('hoard')
    const auto = signAll(a, 99); expect(signOf(auto, 'melee')?.goal).toBe('giant'); expect(unsigned(auto, 99)).toEqual([]); expect(new Set(STANCES.map(s => signOf(auto, s.id)!.goal)).size).toBe(3); expect(signOf(sign(auto, 'magic-giant', 99, D), 'magic')?.goal).toBe('giant'); expect(signAll(auto, 99)).toBe(auto)
  })
  it('never change Power, and each is the best at its own thing', () => {
    const s = build(PROFILES.find(p => p.id === 'end')!, Date.parse('2026-06-10T12:00:00Z')).s.game, day = Object.keys(s.days).sort().pop()!, at = (sign: Game['sign']) => powerOf(gather({ ...s, sign }, day)), none = at(undefined)
    for (const goal of GOALS) { const x = at(three(goal)); expect(x.power).toBe(none.power); const more = { giant: x.bosses.melee / none.bosses.melee, trail: x.surge / none.surge, hoard: x.gold / none.gold }; for (const k of GOALS) if (k === goal) expect(more[k], k).toBeGreaterThan(1.4); else expect(more[k], `${goal} ${k}`).toBeCloseTo(1) }
  }, 30000)
  it('grow with the points in the tree of their stance, and keep when the points are taken back', () => {
    const g = { ...hero(), sign: three('trail') }, full = learnAll(g, 60); expect(signWorth(g, 'melee', 'giant')).toBe(T.sign.gives.giant); expect(signWorth(full, 'melee', 'giant')).toBeGreaterThan(T.sign.gives.giant * 1.3); expect(signed(full, 'trail')).toBeGreaterThan(signed(g, 'trail')); expect(signed(g, 'hoard')).toBe(0); expect(forget(full).sign).toEqual(g.sign)
  })
  it('lead the button that spends all points to what fits them', () => { const at = (goal: string) => learnAll({ ...hero(), sign: three(goal) }, 46), a = at('giant'), b = at('trail'); expect(rank(a, 'r-venom')).toBeGreaterThan(rank(b, 'r-venom')); expect(rank(b, 'r-bounce')).toBeGreaterThan(rank(a, 'r-bounce')) })
  it('name who picks three of a kind', () => { expect(buildOf({ sign: three('hoard') })).toBe('hoard'); expect(buildOf({ sign: { ...three('hoard'), magic: { id: 'magic-giant', on: '' } } })).toBeNull(); expect(buildOf({})).toBeNull() })
  it('keep the later choice of two devices, and mean nothing to a save from before', () => {
    const a = { melee: { id: 'melee-giant', on: '2026-06-09' } }, b = { melee: { id: 'melee-hoard', on: D }, magic: { id: 'magic-trail', on: '' as const } }; expect(joinSign(a, b)).toEqual(b); expect(joinSign(b, a)).toEqual(b); expect(reconcile({ ...hero(), sign: a, acted: 2 }, { ...hero(), sign: b, acted: 1 }).sign).toEqual(b); expect(begin(hero(), D, 1).sign).toBeUndefined()
  })
})
