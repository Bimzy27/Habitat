import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addDays } from '../../lib/dates'
import { blankGame, view } from './game'
import { firstWeekly, freshSigil, goalOf, joinWeekly, lookAtSigils, noteWeek, readSigil, sigilName, sigilOf, themeOf, THEMES, wearSigil, weeklyOf, weeksUntil } from './weekly'
import { nextRung, RUNGS, STEPS, stepOf, weekLevel } from './weeklevel'
import { gift } from './tree'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const W = T.weekly, WOLF = '2026-12-28', of = (id: string) => addDays(WOLF, 7 * THEMES.findIndex(x => x.id === id)), at = (d: string, h = 12) => +new Date(`${d}T${String(h).padStart(2, '0')}:00:00`)
type Day = Game['days'][string]
/** So many full days in each of the three weeks before this Monday, and these days in the week itself: effort, or r for rest. */
const hero = (monday: string, before: number, now: (number | 'r')[] = []): Game => {
  const days: Game['days'] = {}; for (const w of [1, 2, 3]) for (let i = 0; i < before; i++) days[addDays(monday, i - 7 * w)] = { e: T.fullDay, p: 0 } as Day
  now.forEach((x, i) => { days[addDays(monday, i)] = (x === 'r' ? { e: 0, p: 0, r: 1 } : { e: x, p: 0 }) as Day }); return { ...blankGame(), start: addDays(monday, -21), race: 'human', days, weekly: { from: monday, won: {} } }
}
const F = T.fullDay
describe('The weekly challenge', () => {
  it('changes every Monday, for everybody alike, and comes round again', () => {
    expect(themeOf(WOLF).id).toBe('wolf'); expect(themeOf(addDays(WOLF, 7)).id).toBe('anvil'); expect(themeOf(addDays(WOLF, 7 * THEMES.length)).id).toBe('wolf'); expect(themeOf(addDays(WOLF, -7)).id).toBe('oak')
    THEMES.forEach((x, i) => expect(x.aim).not.toBe(THEMES[(i + 1) % THEMES.length].aim)); expect(weeksUntil('wolf', '2027-01-03')).toBe(0); expect(weeksUntil('wolf', '2027-01-04')).toBe(THEMES.length - 1)
    expect(weeklyOf(hero(WOLF, 5), WOLF).days).toBe(7); expect(weeklyOf(hero(WOLF, 5), '2027-01-03').days).toBe(1)
  })
  it('has a picture for every sigil and for the ring of each metal', () => { for (const x of [...THEMES.map(x => x.id), 'ring-2', 'ring-3', 'ring-4']) expect(existsSync(`src/assets/items/sigil-${x}.webp`), x).toBe(true) })
  it('asks for a usual week, never for a perfect one', () => { const w = of('anvil'); expect(goalOf(hero(w, 7), w).need).toBe(W.most); expect(goalOf(hero(w, 3), w).need).toBe(3); expect(goalOf(hero(w, 0), w).need).toBe(W.least); expect(goalOf({ ...hero(w, 0), start: w }, w).need).toBe(W.least) })
  it('counts nothing past a full day', () => { const w = of('anvil'); expect(goalOf(hero(w, 5, [F * 9]), w).n).toBe(1) })
  it('days in a row: rest does not break them, a missed day does', () => { expect(goalOf(hero(WOLF, 5, [F, 'r', F, F]), WOLF)).toMatchObject({ n: 3, done: true }); expect(goalOf(hero(WOLF, 5, [F, F, 0, F]), WOLF)).toMatchObject({ n: 2, done: false }) })
  it('the weekend: a day of rest is kept, but an empty week wins nothing', () => { const w = of('axes'); expect(goalOf(hero(w, 3, [F, 0, F, 0, 0, 'r', 'r']), w).done).toBe(true); expect(goalOf(hero(w, 3, ['r', 'r', 'r', 'r', 'r', 'r', 'r']), w).done).toBe(false); expect(goalOf(hero(w, 3, [0, 0, 0, 0, 0, 40, 60]), w).done).toBe(true) })
  it('chests and runs count in their own week only', () => {
    const c = of('crown'), box = (d: string) => ({ items: [], gold: 0, at: at(d) }), g = { ...hero(c, 5), loot: { 'chest-1': box(addDays(c, -1)), 'chest-2': box(c), 'chest-3': box(addDays(c, 6)), 'chest-4': box(addDays(c, 7)), 'b0-1': box(c) } }; expect(goalOf(g, c)).toMatchObject({ aim: 'chests', n: 2, need: 4 })
    const d = of('dragon'); expect(goalOf({ ...hero(d, 5), loot: { [`daily-${addDays(d, -1)}`]: box(d), [`daily-${d}`]: box(addDays(d, 8)) } }, d).n).toBe(1)
    const r = of('serpent'), run = (x: string) => ({ at: at(x), door: 1, score: 50 }); expect(goalOf({ ...hero(r, 5), delve: { from: 0, spent: 3, runs: [run(addDays(r, -1)), run(r), run(addDays(r, 2))] } }, r)).toMatchObject({ aim: 'runs', n: 2, need: 3 })
  })
  it('asks for full days while the dungeons are shut, and keeps to it for that week', () => { const w = of('serpent'), g = noteWeek(hero(w, 4, [F]), w); expect(goalOf(g, w).aim).toBe('full'); expect(noteWeek(g, w)).toBe(g); expect(goalOf({ ...g, delve: { from: 0, spent: 0, runs: [] } }, w).aim).toBe('full') })
  it('is won once a week, goes on by itself, and turns bronze the second time', () => {
    const g = noteWeek(hero(WOLF, 5, [F, F, F]), addDays(WOLF, 2)); expect(sigilOf(g)).toBe('wolf'); expect(freshSigil(g)).toBe(true); expect(freshSigil(lookAtSigils(g))).toBe(false); expect(noteWeek(g, addDays(WOLF, 3))).toBe(g)
    const off = wearSigil(g, 'wolf'); expect(sigilOf(off)).toBe(''); expect(sigilOf(wearSigil(off, 'wolf'))).toBe('wolf'); expect(wearSigil(g, 'oak')).toBe(g)
    const later = addDays(WOLF, 7 * THEMES.length), days = { ...g.days }; for (const i of [0, 1, 2]) days[addDays(later, i)] = { e: F, p: 0 } as Day; expect(sigilOf(noteWeek({ ...g, days }, addDays(later, 2)))).toBe('wolf-2')
  })
  it('still counts what came in late, but nothing from before it opened', () => { const g = hero(WOLF, 5, [F, F, F]); expect(noteWeek(g, addDays(WOLF, 8)).weekly!.won.wolf).toEqual([WOLF]); expect(noteWeek({ ...g, weekly: firstWeekly(addDays(WOLF, 8)) }, addDays(WOLF, 8)).weekly!.won.wolf).toBeUndefined() })
  const won = (n: number): Game => ({ ...hero(WOLF, 5, [F, F, F]), run: { wave: 120, part: 0 }, weekly: { from: WOLF, won: Object.fromEntries(THEMES.map((x, i) => [x.id, Array.from({ length: Math.floor((n + THEMES.length - 1 - i) / THEMES.length) }, (_, k) => addDays(WOLF, 7 * (i + 12 * k)))]).filter(x => x[1].length)) } })
  it('raises the weekly level by one with every win, up to gold in every sigil', () => {
    for (const n of [0, 1, 7, 12, 13, 47, 48]) expect(weekLevel(won(n)), `${n}`).toBe(n); expect(weekLevel(won(60))).toBe(THEMES.length * STEPS); expect(stepOf(won(60), 'wolf')).toBe(STEPS); expect(sigilOf({ ...won(60), weekly: { ...won(60).weekly!, wear: 'wolf' } })).toBe('wolf-4'); expect(weekLevel(blankGame())).toBe(0)
  })
  it('brings something with each of the first four wins, never makes anyone wait over four, and ends with the last sigil in gold', () => {
    expect(RUNGS.slice(0, 4).map(r => r.at)).toEqual([1, 2, 3, 4]); RUNGS.forEach((r, i) => { if (i) { expect(r.at - RUNGS[i - 1].at).toBeGreaterThan(0); expect(r.at - RUNGS[i - 1].at).toBeLessThanOrEqual(4) } }); expect(RUNGS.at(-1)!.at).toBe(THEMES.length * STEPS); expect(nextRung(4)!.at).toBe(6); expect(nextRung(48)).toBeUndefined()
    for (const k of new Set(RUNGS.map(r => r.gift))) { expect(gift(won(0), k), k).toBe(0); expect(gift(won(48), k), k).toBeCloseTo(RUNGS.filter(r => r.gift === k).reduce((n, r) => n + r.n, 0)) }
  })
  it('makes habits count for more, but gives no Power by itself', () => { const a = view(won(0), [], WOLF), b = view(won(48), [], WOLF); expect(b.power).toBe(a.power); expect(b.boost).toBe(a.boost); expect(b.surge).toBeGreaterThan(a.surge); expect(b.surge / a.surge).toBeLessThan(1.2) })
  it('takes nothing from other players as it is', () => { for (const x of ['oak-2', 'oak-3', 'oak-4']) expect(readSigil(x)).toBe(x); expect(sigilName('oak-4')).toBe('The Oak, Gold'); expect(readSigil('oak')).toBe('oak'); for (const x of ['oak-5', 'oak-1', 'king', '<b>', '', 7, null, { a: 1 }]) expect(readSigil(x)).toBe('') })
  it('joins two devices without losing a sigil', () => {
    const a = { from: WOLF, won: { wolf: [WOLF], oak: ['2027-03-15'] }, wear: '' }, b = { from: '2027-01-04', won: { wolf: ['2027-03-22', WOLF] }, wear: 'wolf', seen: 2 }
    expect(joinWeekly(a, b)).toEqual({ from: WOLF, won: { oak: ['2027-03-15'], wolf: [WOLF, '2027-03-22'] }, wear: '', seen: 2 }); expect(joinWeekly(b, a)!.won).toEqual(joinWeekly(a, b)!.won); expect(joinWeekly(null, b)).toBe(b); expect(joinWeekly(undefined, undefined)).toBe(null)
  })
})
