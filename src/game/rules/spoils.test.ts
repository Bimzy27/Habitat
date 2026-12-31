import { describe, expect, it } from 'vitest'
import { blankGame, view } from './game'
import { gather } from './layers'
import { powerOf } from './layers'
import { bestiary, bountyAt, effortFor, firstHunt, foundIn, FOES, hunted, huntPush, huntsIn, joinHunt, rankFor, ranksIn, ranksOf, RANKS, realmOf, SPOILS, TOP, waveOf } from './spoils'
// @ts-expect-error plain JavaScript without types
import { LAIR, WEAK } from '../art/figure.js'
import { REALMS } from './items'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const H = T.hunt, DAY = '2026-06-10', hero = (more: Partial<Game> = {}): Game => ({ ...blankGame(), start: '2026-05-01', race: 'human', run: { wave: H.start, part: 0 }, ...more }), at = (hunts: number, realm = 0) => hero({ hunt: { e: REALMS.map((_, i) => i === realm ? hunts * H.effort : 0) } })
describe('Spoils and the bestiary', () => {
  it('knows the enemies the fight shows, in the order of their weakness', () => { expect(FOES.length).toBe(REALMS.length); expect(SPOILS.length).toBe(REALMS.length); FOES.forEach((l, r) => { expect(l.map(f => f.id)).toEqual(LAIR[r].own); for (const f of l) expect(WEAK[f.id]).toBe(f.stance) }) })
  it('finds the realm of a wave, also in the second round', () => { expect(realmOf(1)).toBe(0); REALMS.forEach((_, i) => { expect(realmOf(waveOf(i))).toBe(i); if (i) expect(realmOf(waveOf(i) - 1)).toBe(i - 1) }); expect(realmOf(waveOf(REALMS.length))).toBe(0) })
  it('brings a hunt for effort alone, into the realm where he stands', () => {
    const g = hero({ hunt: firstHunt(hero()) }); expect(huntsIn(g, 0).n).toBe(H.start); expect(foundIn(g, 0)).toBeGreaterThanOrEqual(H.start); expect(foundIn(g, 1)).toBe(0); expect(hunted(g, 0)).toBe(g); expect(hunted(hero(), 50).hunt).toBeNull()
    const n = hunted({ ...g, run: { wave: waveOf(1), part: 0 } }, 3 * H.effort); expect(huntsIn(n, 1).n).toBe(3); expect(huntsIn(n, 0).n).toBe(H.start)
  })
  it('gives the same whichever way it was counted, and cannot be tried again', () => {
    const l = huntsIn(at(200), 0, 0).news, half = huntsIn(at(90), 0, 0).news; expect(half).toEqual(l.slice(0, 90)); expect(huntsIn(at(200), 0, 150).news).toEqual(l.slice(150))
    const sums = [0, 0, 0]; for (const d of l) sums[d.foe] += d.n; expect(bestiary(at(200), 0).map(x => x.n)).toEqual(sums); let last = 0; for (let n = 0; n < 200; n += 10) { const r = foundIn(at(n), 0); expect(r).toBeGreaterThanOrEqual(last); last = r }
  })
  it('counts ranks up to the top', () => { expect(rankFor(0)).toBe(0); H.ranks.forEach((n, i) => { expect(rankFor(n - 1)).toBe(i); expect(rankFor(n)).toBe(i + 1) }); expect(rankFor(1e6)).toBe(TOP); expect(RANKS).toBe(REALMS.length * 3 * TOP) })
  it('pays more for the kind that leads, and pushes further in its realm, never past the top', () => {
    const e = REALMS.map((_, i) => effortFor(hero(), i, TOP)), g = hero({ hunt: { e } }); expect(ranksOf(g)).toBe(RANKS); expect(bountyAt(g, 1)).toBeCloseTo(TOP * H.gold); expect(huntPush(g)).toBeCloseTo(3 * TOP * H.push); expect(bountyAt(hero(), 1)).toBe(0); expect(bountyAt(at(0), 1)).toBe(0)
    const some = at(30), r = ranksIn(some, 0); expect(bountyAt(some, 10)).toBeCloseTo((r[0] + r[1] + r[2]) / 3 * H.gold); expect(bountyAt(some, waveOf(1))).toBe(0)
  })
  it('never raises Power', () => { const e = REALMS.map((_, i) => effortFor(hero(), i, TOP)), a = hero(), b = hero({ hunt: { e } }); expect(powerOf(gather(b, DAY)).power).toBe(powerOf(gather(a, DAY)).power); expect(view(b, [], DAY).surge).toBeGreaterThan(view(a, [], DAY).surge) })
  it('joins two devices without losing a hunt', () => { const a = { e: [30, 0, 5, 0, 0, 0, 0] }, b = { e: [10, 20] }; expect(joinHunt(a, b)!.e).toEqual([30, 20, 5, 0, 0, 0, 0]); expect(joinHunt(b, a)).toEqual(joinHunt(a, b)); expect(joinHunt(null, b)).toBe(b); expect(joinHunt(undefined, undefined)).toBeNull() })
})
