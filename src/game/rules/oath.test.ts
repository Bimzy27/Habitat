import { describe, expect, it } from 'vitest'
import { deedDone, firstOath, forgeOath, joinOath, keepsTrees, NAMES, noteDeed, oathOf, oathOpens, readOath, STEPS, swearTo } from './oath'
import { lookOf } from './wardrobe'
import { blankGame, reconcile } from './game'
import { held, poses } from './stances'
import { tend } from './grove'
import { STARTER } from './items'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const O = T.oath, FULL = T.fullDay, NOW = Date.UTC(2027, 1, 1)
const hero = (more: Partial<Game> = {}): Game => ({ ...blankGame(), start: '2026-12-01', worn: { ...STARTER }, gold: 1e6, oath: firstOath(), ...more })
/** One step after another with every deed done as soon as it is asked for. */
const through = (g: Game, steps: number, from = 0) => { for (let i = 1; i <= steps; i++) g = forgeOath({ g: { ...g, oath: { ...g.oath!, met: 1 } }, effort: from + i * O.days * FULL }, 10, NOW + i, 5); return g }
describe('the Oath Weapon', () => {
  it('opens in the sixth week, and for people with few planned days as well', () => { expect(oathOpens(34.9 * FULL, 36)).toBe(false); expect(oathOpens(35 * FULL, 36)).toBe(true); expect(oathOpens(13 * FULL, 60)).toBe(true); expect(oathOpens(5 * FULL, 400)).toBe(false) })
  it('asks for days, gold and a deed, and a deed from before does not count', () => {
    const g = swearTo({ g: hero({ dig: { from: 0, spent: 0, floor: T.dig.vault * 3, open: 0, stones: {} } }), effort: 0 }, 'blade', NOW), at = (x: Game, days: number) => oathOf({ g: x, effort: days * FULL }, 10)!
    expect(at(g, 9)).toMatchObject({ met: false, can: false, days: O.days }); const deep = { ...g, dig: { ...g.dig!, floor: T.dig.vault * 4 } }
    expect(at(deep, 4)).toMatchObject({ met: true, can: false }); expect(at({ ...deep, gold: 1 }, 9).can).toBe(false); expect(at(deep, 5).can).toBe(true)
    const n = forgeOath({ g: deep, effort: 5 * FULL }, 10, NOW); expect(n.gold).toBe(1e6 - 10 * O.gold); expect(n.oath).toMatchObject({ step: 1 }); expect(deedDone(n)).toBe(false); expect(forgeOath({ g: n, effort: 5 * FULL }, 10, NOW)).toBe(n)
  })
  it('loses no full day while a deed is still open, but banks no more than one step', () => {
    const g = { ...swearTo({ g: hero(), effort: 0 }, 'bow', NOW) }, met = { ...g, oath: { ...g.oath!, met: 1 as const } }
    expect(oathOf({ g: forgeOath({ g: met, effort: 8 * FULL }, 10, NOW), effort: 8 * FULL }, 10)!.days).toBe(3); expect(oathOf({ g: forgeOath({ g: met, effort: 40 * FULL }, 10, NOW), effort: 40 * FULL }, 10)!.days).toBe(O.days)
  })
  it('grows in his hands, hides nothing of his Power and can be put away', () => {
    let g = swearTo({ g: hero(), effort: 0 }, 'staff', NOW); expect(lookOf(g)).toBe(g.worn); g = through(g, 2); expect(held(lookOf(g), 'magic').weapon).toBe('oa-staff-1'); expect(held(lookOf(g), 'melee').weapon).toBe(STARTER.weapon)
    g = through(g, 4, 10 * FULL); expect(g.oath!.kind).toBe(''); expect(g.oath!.done.staff).toMatchObject({ name: 5 }); expect(held(lookOf(g), 'magic').weapon).toBe('oa-staff-3'); expect(poses(lookOf(g))).toBe('magic'); expect(g.worn).toEqual(STARTER)
    expect(lookOf({ ...g, oath: { ...g.oath!, hide: 1 } })).toBe(g.worn); expect(swearTo({ g, effort: 0 }, 'staff', NOW)).toBe(g); expect(swearTo({ g, effort: 0 }, 'bow', NOW).oath!.kind).toBe('bow')
  })
  it('remembers a dungeon run after the run itself is forgotten', () => {
    const g = hero({ oath: { ...firstOath(), kind: 'blade', step: 3, at: NOW }, delve: { from: 0, spent: 0, runs: [{ at: NOW - 1, door: 1, score: 100 }] } }); expect(noteDeed(g)).toBe(g)
    const won = noteDeed({ ...g, delve: { ...g.delve!, runs: [{ at: NOW + 1, door: 1, score: O.score }] } }); expect(deedDone({ ...won, delve: { ...won.delve!, runs: [] } })).toBe(true)
  })
  it('keeps ripe trees standing until one is ancient', () => {
    const g = hero({ oath: { ...firstOath(), kind: 'blade', step: STEPS.findIndex(s => s.id === 'haft') }, grove: { trees: [{ k: 'birch', at: 0 }], heart: 0, totems: {}, felled: 0 } }); expect(keepsTrees(g)).toBe(true)
    const f = { g, level: 40, effort: 0 } as Parameters<typeof tend>[0], ripe = tend({ ...f, effort: 9 * FULL }); expect(ripe.grove!.felled + (ripe.grove!.old ?? 0)).toBeLessThanOrEqual(2); const old = tend({ ...f, effort: 99 * FULL }); expect(old.grove!.old).toBe(1); expect(deedDone(old)).toBe(true)
  })
  it('takes nothing from another device that makes no sense', () => { expect(readOath('blade-3-7 bow-1')).toBe('blade-3-7 bow-1'); expect(readOath('blade-3-99 axe-1 <b>')).toBe('blade-3'); expect(readOath({})).toBe(''); expect(readOath('bow-9')).toBe('') })
  it('joins two devices without losing a finished one', () => {
    const a = { ...firstOath(), kind: 'bow', step: 2, done: { blade: { name: 1, at: 1 } } }, b = { ...firstOath(), kind: 'blade', step: 5 }; expect(joinOath(b, a)).toMatchObject({ kind: 'bow', step: 2, done: { blade: { name: 1 } } })
    const x = hero({ oath: a }), y = hero({ oath: b, acted: 5 }); expect(reconcile(x, y).oath!.done.blade).toBeTruthy(); expect(reconcile(y, x).oath).toEqual(reconcile(x, y).oath)
  })
  it('has a dozen names, all different', () => expect(new Set(NAMES).size).toBe(12))
})
