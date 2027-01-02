import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { artEffort, ARTIFACTS, artLevel, artOf, boonOf, BRANCH_ICONS, imbue, imbueAll, joinArtifact, lent, lift, opened, readArtifact, shownAs, swap, take, TREE, unbind, type ArtKind } from './artifact'
import { ascend, blankGame, reconcile, trying, view, wearBest } from './game'
import { maxed, openAll, toArtifact, toPurse, toWave } from './lab'
import { lookOf } from './wardrobe'
import { tokensOf } from './purse'

import { held, poses } from './stances'
import { ITEM, STARTER } from './items'
import { itemPoints, ripe } from './gear'
import { learnAll, PATHS, rank, reached } from './talents'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const A = T.artifact, D = '2027-02-01', NOW = Date.UTC(2027, 1, 1), KINDS = ARTIFACTS.map(a => a.id)
const hero = (more: Partial<Game> = {}): Game => ({ ...blankGame(), start: '2026-12-01', race: 'human', at: NOW, acted: NOW, worn: { ...STARTER }, run: { wave: T.opens.artifact, part: 0 }, days: { '2026-12-01': { e: 9000, p: 0, k: { focus: 9000 } } }, ...more })
/** Somebody who did a bit of everything, with what the realms before the artifact leave. */
const fine = (() => { const d = openAll(toWave({ ...hero(), days: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`2026-12-${String(i % 31 + 1).padStart(2, '0')}`, { e: 300, p: 0, k: { gym: 50, stretch: 50, move: 50, food: 50, focus: 50, water: 50 } }])) }, T.opens.artifact), [], D, NOW); return wearBest({ ...d, talents: {} }, D) })()
const at = (kind: ArtKind, level: number, all = false) => toArtifact(hero(), D, kind, level, NOW, all), see = (g: Game) => view(g, [], D)

describe('artifact weapons', () => {
  it('rise with effort from the day one is taken, and change their shape four times', () => {
    expect(artLevel(0)).toMatchObject({ level: 1, into: 0 }); for (const n of [1, 12, 35, 50]) expect(artLevel(artEffort(n))).toMatchObject({ level: n, into: 0 }); const g = take({ g: hero(), effort: 9000 }, 'bow', NOW)
    expect(artOf({ g, effort: 9000 })).toMatchObject({ level: 1, form: 1, left: 0 }); expect(take({ g, effort: 9000 }, 'axe', NOW)).toBe(g); expect(A.forms.map(n => artOf({ g: at('axe', n), effort: 9000 })!.form)).toEqual([1, 2, 3, 4]); expect(artOf({ g: at('axe', 11), effort: 9000 })).toMatchObject({ form: 1, nextForm: 12 })
  })
  it('have a tree that is full at the last level, one talent after the other', () => {
    for (const k of KINDS) {
      expect(TREE[k].reduce((n, t) => n + t.max, 0)).toBe(A.tree - 1); let g = at(k, A.tree); expect(imbue(g, `${k}-0-1`, A.tree)).toBe(g); expect(imbue(g, `${k}-crown`, A.tree)).toBe(g); expect(imbue(at(k, 1), `${k}-0-0`, 1).artifact!.tree).toEqual({})
      g = imbueAll(g, A.tree); expect(TREE[k].every(t => opened(g, t))).toBe(true); expect(artOf({ g, effort: 9000 })).toMatchObject({ left: 0, spent: A.tree - 1 }); expect(unbind(g).artifact!.tree).toEqual({}); expect(imbueAll(g, 60)).toBe(g)
      expect(boonOf(g)).toEqual([`${k}-0-2`, `${k}-0-4`])
    }
  })
  it('leave his best weapons in his hands when the strongest outfit is put on', () => {
    const all = maxed(hero(), D, NOW), best = wearBest({ ...all, artifact: null }, D).worn
    for (const k of KINDS) for (const level of [1, 40]) for (const worn of [{ ...STARTER }, { ...best, magic: 'wd-spark', off: 'of-plank' }]) {
      const g = toArtifact({ ...all, worn }, D, k, level, NOW, true), on = wearBest(g, D), fit = trying(g, D)
      for (const arm of ['weapon', 'ranged', 'magic'] as const) expect(itemPoints(ripe(g, ITEM[on.worn[arm]!])) / (ITEM[on.worn[arm]!].two ? 1.55 : 1), `${k} ${level} ${arm}`).toBeGreaterThanOrEqual(itemPoints(ITEM.dawn) / 1.55)
      expect(fit(on.worn)).toBeGreaterThan(fit(worn) * (1 - A.tie)); expect(wearBest(on, D)).toBe(on)
    }
  }, 30_000)
  it('are worth the same, whichever one he takes, and never make a stance weaker', () => {
    const one = { melee: 100, ranged: 140, magic: 80 }, own = KINDS.map(k => lent(at(k, A.tree, true), 'own')); for (const n of own) expect(n).toBeCloseTo(own[0], 9); const bare = see(hero()).power
    for (const k of KINDS) for (const level of [1, 12, A.tree, 60]) { const l = lift(at(k, level), level, one); for (const s of Object.keys(one) as (keyof typeof one)[]) expect(l[s]).toBeGreaterThanOrEqual(one[s]) }
    const power = KINDS.map(k => see(at(k, A.tree, true)).power); expect(Math.max(...power) / Math.min(...power)).toBeLessThan(1.15); expect(Math.min(...power)).toBeGreaterThan(bare * 2); for (const k of KINDS) expect(see(at(k, 1)).power).toBeGreaterThan(bare)
  })
  it('make the talents of their own stance the right ones, and as good as each other, also when they are spent in one tap', () => {
    for (const points of [20, 34]) {
      const power = KINDS.map(k => {
        const g = toArtifact(fine, D, k, points - 5, NOW, true), own = ARTIFACTS.find(a => a.id === k)!.stance, left = (first: string) => { let n: Game = { ...g, talents: {} }; for (let i = 0; i < points; i++) { const id = [...PATHS].sort((a, b) => +(b.id === first) - +(a.id === first)).flatMap(p => [...p.talents].sort((a, b) => b.tier - a.tier || rank(n, a.id) - rank(n, b.id))).find(t => reached(n, t.id) && rank(n, t.id) < t.max)!.id; n = { ...n, talents: { ...n.talents, [id]: rank(n, id) + 1 } } } return see(n).power }
        const best = Math.max(...PATHS.map(p => left(p.id))), auto = see(learnAll({ ...g, talents: {} }, 99, points)).power; expect(left(own), `${k} ${points}`).toBeGreaterThan(best * (points > 30 ? .999 : .85)); expect(auto).toBeCloseTo(left(own), -6); return auto
      }); expect(Math.max(...power) / Math.min(...power), `${points}`).toBeLessThan(1.25)
    }
  }, 30_000)
  it('change for a streak pause only, keep their level and give every point back', () => {
    const g = at('axe', 24, true); expect(swap(g, 'bow', NOW)).toBe(g); const rich = toPurse(g, 'p', 1), n = swap(rich, 'bow', NOW); expect(tokensOf(n, 'pause')).toBe(0); expect(artOf({ g: n, effort: 9000 })).toMatchObject({ kind: 'bow', level: 24, left: 23 }); expect(swap(rich, 'axe', NOW)).toBe(rich)
  })
  it('lie over the weapon of their stance, for everyone to see', () => {
    const g = at('staff', 24), look = lookOf(g); expect(shownAs({ g, effort: 9000 })).toBe('staff-3'); expect(held(look, 'magic').weapon).toBe('aw-staff-3'); expect(held(look, 'melee').weapon).toBe(STARTER.weapon); expect(poses(look)).toBe('magic'); expect(g.worn).toEqual(STARTER)
    expect(['bow-4', 'bow-5', 'sword-1', '<b>', 3, null].map(readArtifact)).toEqual(['bow-4', '', '', '', '', ''])
  })
  it('stay through an ascension and on a second device', () => {
    const g = at('bow', 24, true); expect(ascend({ ...g, run: { wave: 1900, part: 0 } }, D, []).artifact).toEqual(g.artifact); const old = { ...hero(), acted: NOW + 9 }; expect(reconcile(old, g).artifact).toEqual(g.artifact); expect(reconcile(g, old).artifact).toEqual(g.artifact)
    const a = g.artifact!, b = { ...a, kind: 'axe', swaps: 1, tree: {} }; expect(joinArtifact(a, b)).toMatchObject({ kind: 'axe', swaps: 1 }); expect(joinArtifact(b, a)).toMatchObject({ kind: 'axe', swaps: 1 })
  })
  it('have a picture for every shape and every talent', () => {
    const items = KINDS.flatMap(k => [...TREE[k].map(t => t.icon), ...BRANCH_ICONS(k), `art-${k}-1`]), lost = [...items.filter(i => !existsSync(`src/assets/items/${i}.webp`)), ...KINDS.flatMap(k => A.forms.map((_, i) => `w-aw-${k}-${i + 1}`)).filter(i => !existsSync(`src/assets/pieces/${i}.webp`))]
    expect(lost).toEqual([])
  })
  it('wait for the last wave that opens anything but a second vow', () => { expect(see(toWave(hero(), T.opens.artifact - 1)).ready.artifact).toBe(false); expect(see(hero()).ready.artifact).toBe(true); expect(Object.entries(T.opens).filter(([k, n]) => k !== 'twin' && n > T.opens.artifact)).toEqual([]) })
})
