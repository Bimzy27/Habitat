import { describe, expect, it } from 'vitest'
import { addDays } from '../../lib/dates'
import { duel, duelAll, duelOf, firstRivals, joinRivals, monday, needIn, rivalNow, rivalsOf, rivalsOpen, TROPHIES, weekSum } from './rivals'
import { blankGame } from './game'
import { ITEM } from './items'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import type { Crew } from './trades'

const R = T.rivals, MON = '2027-01-04', SUN = '2027-01-10', NOW = Date.UTC(2027, 0, 10)
/** Weeks before MON and the one it begins, each with so many full days from its Monday on. */
const hero = (...weeks: number[]): Game => { const days: Game['days'] = {}; weeks.forEach((n, w) => { for (let i = 0; i < n; i++) days[addDays(MON, (w - weeks.length + 1) * 7 + i)] = { e: T.fullDay, p: 0 } as Game['days'][string] }); return { ...blankGame(), start: '2026-11-02', race: 'human', days, rivals: firstRivals(MON) } }
const crew = (g: Game): Crew => ({ g, level: 30, effort: 0 } as unknown as Crew)
describe('Rivals', () => {
  it('open late, and for people with few planned days as well', () => { expect(rivalsOpen((R.opens - 1) * T.fullDay, 60)).toBe(false); expect(rivalsOpen(R.opens * T.fullDay, 60)).toBe(true); expect(rivalsOpen(R.weeks[1] * T.fullDay, R.weeks[0] * 7)).toBe(true); expect(rivalsOpen(2 * T.fullDay, 400)).toBe(false) })
  it('are six of the other side, dressed in things that exist', () => {
    for (const race of ['human', 'orc']) { const l = rivalsOf(race); expect(l).toHaveLength(TROPHIES.length); for (const r of l) for (const id of Object.values(r.worn)) expect(ITEM[id!], id).toBeTruthy() }
    expect(rivalsOf('human').every(r => ['orc', 'goblin', 'ogre'].includes(r.race))).toBe(true); expect(rivalsOf('goblin').every(r => ['human', 'dwarf', 'elf'].includes(r.race))).toBe(true)
  })
  it('ask for one day less than usual, never for a perfect week', () => { expect(needIn(hero(5, 5, 5, 0), MON)).toBe(4); expect(needIn(hero(7, 7, 7, 0), MON)).toBe(R.most); expect(needIn(hero(0, 0, 0, 0), MON)).toBe(R.least); expect(needIn(hero(2, 2, 2, 0), MON)).toBe(1) })
  it('count a day as one at most', () => { const g = hero(1); g.days[MON] = { ...g.days[MON], e: T.fullDay * 4 }; expect(weekSum(g, MON)).toBe(1) })
  it('meet on Sunday, and a duel that was won waits', () => {
    const g = hero(5, 5, 5, 4); expect(monday(SUN)).toBe(MON); expect(duelOf(g, addDays(MON, 5))).toMatchObject({ enough: true, ready: null, days: 1, need: 4 }); expect(duelOf(g, SUN)).toMatchObject({ ready: MON, days: 0 }); expect(duelOf(g, addDays(SUN, 20))!.ready).toBe(MON)
    expect(duelOf(hero(5, 5, 5, 3), SUN)).toMatchObject({ enough: false, ready: null }); expect(duel(crew(hero(5, 5, 5, 3)), 10, SUN, NOW)).toBeNull()
  })
  it('are beaten by three wins, and a lost week takes none away', () => {
    let g = duel(crew(hero(5, 5, 5, 5)), 10, SUN, NOW)!.g; expect(g.rivals).toMatchObject({ wins: 1, beat: 0, seen: MON }); expect(g.gold).toBe(10 * R.won); expect(duel(crew(g), 10, SUN, NOW)).toBeNull()
    for (const w of [2, 3]) { for (let i = 0; i < 7; i++) g = { ...g, days: { ...g.days, [addDays(MON, w * 7 + i)]: { ...g.days[MON], e: T.fullDay } } } }
    const first = rivalNow(g).name; g = duel(crew(g), 10, addDays(SUN, 21), NOW)!.g; expect(g.rivals!.wins).toBe(2); const last = duel(crew(g), 10, addDays(SUN, 21), NOW)!; expect(last).toMatchObject({ beaten: true, trophy: 0 }); expect(last.g.rivals).toMatchObject({ beat: 1, wins: 0, won: [NOW] }); expect(rivalNow(last.g).name).not.toBe(first)
  })
  it('bring gold and goods, nothing else', () => { const was = hero(5, 5, 5, 5), g = duelAll(crew(was), 10, SUN, NOW), { rivals: _, gold: __, trades: ___, ...rest } = g, { rivals: a, gold: b, trades: c, ...before } = was; expect(rest).toEqual(before) })
  it('join two devices at whichever got further', () => { const a = { seen: MON, beat: 1, wins: 0 }, b = { seen: MON, beat: 0, wins: 2 }; expect(joinRivals(a, b)).toBe(a); expect(joinRivals(b, a)).toBe(a); expect(joinRivals(null, b)).toBe(b); expect(joinRivals(undefined, null)).toBeNull() })
})
