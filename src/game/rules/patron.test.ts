import { describe, expect, it } from 'vitest'
import { addDays, keyOf } from '../../lib/dates'
import { apply, flatten, KNOWN } from '../../lib/records'
import { blank } from '../../lib/store'
import { blankGame, forgeCost, trainCost, view } from './game'
import { build, playDays, PROFILES } from './lab'
import { deliver, forgetPacks, invested, PACKS, perk, pointsOf, showsPacks, tell, tierOf, TIERS, toTell } from './patron'
import { gemsOf, tokensOf } from './purse'
import { ITEM } from './items'
import { gift, helpsWith, thanksWith } from './tree'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2026-12-28', all = PACKS.map(p => ({ order: `o-${p.id}`, pack: p.id })), game = (days: number, e = 100): Game => ({ ...blankGame(), start: addDays(D, -days), days: Object.fromEntries(Array.from({ length: days }, (_, i) => [addDays(D, -i), { e, p: 100 }])) })

describe('supporter packs', () => {
  it('stay unknown until a week of habits is behind him, then are told once', () => {
    expect(toTell(game(6), D)).toBe(false); expect(toTell(game(5, 150), D)).toBe(false); expect(toTell(game(10, 50), D)).toBe(false); expect(toTell(game(14, 50), D)).toBe(true)
    const g = game(7); expect(showsPacks(g)).toBe(false); expect(toTell(g, D)).toBe(true); const t = tell(g, 5); expect(toTell(t, D)).toBe(false); expect(showsPacks(t)).toBe(true); expect(tell(t, 9)).toBe(t); expect(invested(blankGame(), D)).toBe(false)
  })
  it('count each order once, also those from before anyone was told', () => {
    const early = deliver(game(2), all.slice(0, 1), 1); expect(tierOf(early)).toBe(1); expect(toTell(early, D)).toBe(false); expect(showsPacks(early)).toBe(true)
    const g = deliver(early, all, 2); expect(pointsOf(g)).toBe(PACKS.reduce((n, p) => n + p.points, 0)); expect(deliver(g, all, 3)).toBe(g); expect(deliver(g, [{ order: 'x', pack: 'gone' }], 3)).toBe(g); expect(forgetPacks(tell(g, 1)).ledger).toEqual({})
  })
  it('reach every tier, and the last one with all packs', () => { expect(TIERS.every((t, i) => !i || t.at > TIERS[i - 1].at)).toBe(true); expect(tierOf(deliver(game(9), all, 1))).toBe(TIERS.length) })
  it('sync line by line, and read nothing into the purse', () => {
    const g = tell(deliver(game(9), all, 1), 2), f = flatten({ ...blank(), onboarded: true, game: g }); expect([...f.keys()].every(k => KNOWN.test(k))).toBe(true); expect(apply(blank(), f).game.ledger).toEqual(g.ledger); expect([gemsOf(g), tokensOf(g, 'shield'), tokensOf(g, 'pause')]).toEqual([0, 0, 0])
  })
  it('add to the skill tree without passing for it', () => {
    const g = deliver(game(9), all, 1), id = Object.keys(ITEM)[0]; expect(gift({ ...g, tree: ['road-a'] }, 'boots')).toBeCloseTo(T.tree.gives.boots + perk(g, 'boots')); expect(helpsWith(g, 'train')).toEqual([]); expect(thanksWith(g, 'train')).toHaveLength(1); expect(thanksWith(game(9), 'train')).toEqual([])
    expect(trainCost(9, g)).toBeLessThan(trainCost(9)); expect(forgeCost(ITEM[id], 6, g)).toBeLessThan(forgeCost(ITEM[id], 6))
  })
})
describe('never too pay to win', () => {
  it('sells no attribute, damage, set, feather or push from habits', () => { const ok = ['gold', 'haggle', 'away', 'work', 'tools', 'forge', 'thrift', 'scholar', 'delve', 'pals', 'boots']; for (const t of TIERS) for (const k in t.gives) expect(ok).toContain(k) })
  it('changes no Power at the moment of buying', () => { const g = { ...game(9), race: 'human' }, v = (g: Game) => view(g, [], D); expect(v(deliver(g, all, 1)).power).toBe(v(g).power); expect(v(deliver(g, all, 1)).sheet).toEqual(v(g).sheet); expect(v(deliver(g, all, 1)).rewards).toEqual(v(g).rewards) })
  it('keeps the biggest supporter close to someone who never paid, with the same habits', () => {
    const start = playDays(build(PROFILES.find(p => p.id === 'new')!, 1.8e12, {}), 8), paid = { ...start, s: { ...start.s, game: deliver(start.s.game, all, start.now) } }
    // One boss more or less is one chest more or less, and on a single day that alone can be a fifth of the Power. So it is the mean of the three days that counts, with a limit for each of them too.
    let a = start, b = paid; const seen: string[] = [], by: number[] = []
    for (const days of [7, 23, 30]) { a = playDays(a, days); b = playDays(b, days); const [x, y] = [a, b].map(m => view(m.s.game, [], keyOf(new Date(m.now)))); seen.push(`${(y.power / x.power).toFixed(3)} power, wave ${x.wave} and ${y.wave}, level ${x.level} and ${y.level}`); by.push(y.power / x.power); expect(y.power / x.power, seen.join(' | ')).toBeLessThan(1.25); expect(y.wave / x.wave, seen.join(' | ')).toBeLessThan(1.1); expect(y.level).toBe(x.level) }
    expect(by.reduce((a, b) => a + b, 0) / by.length, seen.join(' | ')).toBeLessThan(1.15)
  }, 60_000)
})
