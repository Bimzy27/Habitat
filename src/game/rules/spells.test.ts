import { describe, expect, it } from 'vitest'
import { midnight } from '../../lib/dates'
import { begin, blankGame, reconcile, spellAll, view, wear } from './game'
import { ITEMS, STARTER } from './items'
import { gather } from './layers'
import { castIn, knows, learn, scrollCost, scrollsEver, SPELL, SPELLS, spellsOf, TEACHES, teachers, worthAt } from './spells'
import { ARMS, STANCE, STANCES } from './stances'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2027-01-04', T0 = midnight(D).getTime() + 8 * 3600_000, S = T.spells
const game = (p: Partial<Game> = {}): Game => ({ ...begin(blankGame(), D, T0), run: { wave: 60, part: 0 }, ...p })
const days = (n: number) => ({ [D]: { e: 100 * n, p: 0 } }), having = (items: string[], p: Partial<Game> = {}) => game({ loot: { 'chest-0': { items, gold: 0, at: 1, v: 2 } }, ...p }), see = (g: Game) => view(g, [], D)

describe('spells', () => {
  it('are taught by every weapon, in its own stance', () => {
    const arms = ITEMS.filter(i => (ARMS as string[]).includes(i.slot)); for (const i of arms) { const s = SPELL[TEACHES[i.id]]; expect(s, i.id).toBeTruthy(); expect(STANCE[s.stance].arm, i.id).toBe(i.slot) }
    expect(Object.keys(TEACHES).sort()).toEqual(arms.map(i => i.id).sort()); for (const s of SPELLS) expect(teachers(s.id).length).toBeGreaterThan(0)
    for (const x of STANCES) { const mine = SPELLS.filter(s => s.stance === x.id); expect(new Set(mine.map(s => s.kind)).size).toBe(6); expect(mine).toHaveLength(6); expect(knows(Object.values(STARTER)).has(mine[0].id)).toBe(true) }
  })
  it('stay known whether the weapon is worn or not, and only help their own stance', () => {
    const g = having(['bo-star']), f = gather(g, D); expect(castIn(f, 'ranged').map(s => s.id)).toEqual(['split', 'star']); expect(castIn(f, 'melee').map(s => s.id)).toEqual(['cleave'])
    const up = { ...g, spells: { star: 20 } }, a = see(g), b = see(up); expect(b.stances.ranged.power).toBeGreaterThan(a.stances.ranged.power); expect(b.stances.melee.power).toBe(a.stances.melee.power); expect(b.power).toBeGreaterThan(a.power); expect(see(wear(up, 'bo-star')).spells).toEqual(b.spells)
  })
  it('are paid with scrolls from habits and weapons, which never run into the red', () => {
    let g = having(['knight', 'da-shiv'], { days: days(3) }), f = gather(g, D); expect(scrollsEver(f)).toBe(12 + 2 * S.weapon); expect(see(g).scrolls).toBe(18); expect(learn(f, 'star')).toBe(g)
    g = learn(f, 'gash'); expect(see(g)).toMatchObject({ scrolls: 17 }); expect(see(g).spells.find(s => s.spell.id === 'gash')).toMatchObject({ level: 2, stars: 0, known: true }); expect(see({ ...g, spells: { cleave: 24, gash: 24 } }).scrolls).toBe(0)
    g = spellAll(g, D); f = gather(g, D); const v = see(g); expect(v.spells.some(s => s.can)).toBe(false); expect(v.ready.spells).toBe(false); expect(spellAll(g, D)).toBe(g); expect(spellAll(having(['knight'], { run: { wave: 5, part: 0 }, days: days(9) }), D).spells).toBeUndefined()
  })
  it('stop where his level says, and at five stars', () => {
    const rich = having(ITEMS.map(i => i.id), { days: days(8) }), l = see(spellAll(rich, D)), top = T.cap.spell(l.level); expect(Math.max(...l.spells.map(s => s.level))).toBeLessThanOrEqual(top)
    const all = spellsOf(gather({ ...rich, days: days(9000), spells: Object.fromEntries(SPELLS.map(s => [s.id, 99])) }, D)); for (const s of all) expect(s).toMatchObject({ level: S.max, stars: 5, cost: null, can: false }); expect(scrollCost(1)).toBe(1); expect(scrollCost(S.max - 1)).toBe(5)
  })
  it('make every fifth level a bigger step', () => { for (const s of SPELLS) for (let l = 1; l < S.max; l++) { const step = worthAt(s, l + 1) - worthAt(s, l); expect(step).toBeGreaterThan(0); if ((l + 1) % S.star === 0) expect(step).toBeGreaterThan((worthAt(s, 2) - worthAt(s, 1)) * 3) } })
  it('leave no stance and no spell the only right one', () => {
    const g = having(ITEMS.map(i => i.id), { days: days(30) }), was = see(g), by = SPELLS.map(s => { const v = see({ ...g, spells: { [s.id]: 14 } }); return Math.max(v.power / was.power, 1 + (v.stances[s.stance].boss / was.stances[s.stance].boss - 1) / 3) }); expect(Math.max(...by) - 1).toBeLessThan(((Math.min(...by)) - 1) * 4)
  })
  it('keep the higher level of two devices', () => { const a = game({ spells: { cleave: 3, split: 1 }, acted: 2 }), b = game({ spells: { split: 4 }, acted: 9 }); for (const [x, y] of [[a, b], [b, a]]) expect(reconcile(x, y).spells).toEqual({ cleave: 3, split: 4 }) })
})
