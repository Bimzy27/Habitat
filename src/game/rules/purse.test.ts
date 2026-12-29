import { describe, expect, it } from 'vitest'
import type { Habit, State } from '../../lib/types'
import { addDays, midnight, range, weekStart } from '../../lib/dates'
import { apply, flatten, KNOWN } from '../../lib/records'
import { blank } from '../../lib/store'
import { streak } from '../../lib/streaks'
import { bank, blankGame, open, settle, view } from './game'
import { buy, canBuy, credit, dailyChests, fullDay, gemsOf, lead, pause, pausedTo, rescue, toBig, tokensOf, useShields } from './purse'
import { deedsOn, streaksOf } from './signals'
import { standing } from './standing'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2026-12-28', NOW = midnight(D).getTime() + 1e7, back = (n: number) => addDays(D, -n), days = (from: number, to = 0) => range(back(from), back(to))
const habit = (id: string, schedule: Habit['schedule'] = { type: 'daily' }): Habit => ({ id, name: id, icon: 'star', color: 1, schedule, target: 1, source: { kind: 'manual' }, created: back(200) })
/** A life: which days each habit was done. */
const life = (habits: Habit[], did: Record<string, string[]>, game: Partial<Game> = {}): State => { const logs: State['logs'] = {}; for (const id in did) for (const d of did[id]) (logs[d] ??= {})[id] = 1; return { ...blank(), onboarded: true, habits, logs, game: { ...blankGame(), start: back(200), at: NOW, ...game } } }
const rich = (g = 1e4, s = 0, p = 0): Partial<Game> => ({ ledger: { test: { g, s, p, at: 1 } } }), now = (s: State) => streak(s, s.habits[0], D).current, put = (s: State, game: Game): State => ({ ...s, game })

describe('shields and pauses', () => {
  const broken = life([habit('a')], { a: [...days(30, 2), D] }, rich(0, 1))
  it('brings a streak back over one missed day, without making it longer', () => {
    expect(now(broken)).toBe(1); expect(rescue(broken, D)).toEqual({ days: [back(1)], name: 'a', streak: 30, unit: 'day' })
    const s = put(broken, useShields(broken.game, [back(1)])); expect(now(s)).toBe(30); expect(tokensOf(s.game, 'shield')).toBe(0); expect(rescue(s, D)).toBeNull()
  })
  it('is never spent twice on a day, and never without having one', () => {
    const g = useShields(broken.game, [back(1)]); expect(useShields(g, [back(1)])).toBe(g); expect(useShields(broken.game, [back(1), back(3)])).toBe(broken.game)
  })
  it('asks for a shield for each missed day, and gives up on what is long gone', () => {
    expect(rescue(life([habit('a')], { a: days(30, 4) }), D)?.days).toEqual([back(3), back(2), back(1)])
    expect(rescue(life([habit('a')], { a: days(30, 9) }), D)).toBeNull(); expect(rescue(life([habit('a')], { a: days(3, 2) }), D)).toBeNull(); expect(rescue(life([habit('a')], { a: days(30, 1) }), D)).toBeNull()
  })
  it('does not spend shields on a habit that has no streak', () => { expect(rescue(life([habit('never'), habit('a')], { a: [...days(30, 3), back(1)] }), D)?.days).toEqual([back(2)]) })
  it('fills in for a session of a weekly goal', () => {
    const w = weekStart(D), did = [1, 2, 3, 4].flatMap(n => [0, 2, ...(n > 1 ? [4] : [])].map(d => addDays(w, d - 7 * n))), s = life([habit('gym', { type: 'weekly', times: 3 })], { gym: did }, rich(0, 1)), r = rescue(s, D)!
    expect(now(s)).toBe(0); expect(r.days).toHaveLength(1); expect(now(put(s, useShields(s.game, r.days)))).toBe(3)
  })
  it('pauses three days, once at a time', () => {
    const s = life([habit('a')], { a: days(20) }, rich(0, 0, 2)), g = pause(s.game, D); expect(pausedTo(g, D)).toEqual({ from: D, to: addDays(D, 2) }); expect(tokensOf(g, 'pause')).toBe(1); expect(pause(g, addDays(D, 1))).toBe(g)
    const later = addDays(D, 3); expect(streak(put(s, g), s.habits[0], later).current).toBe(21); expect(streak(s, s.habits[0], later).current).toBe(0)
  })
})

describe('earning tokens', () => {
  const at = (n: number, more: Habit[] = []) => life([habit('a'), ...more], Object.fromEntries(['a', ...more.map(h => h.id)].map(id => [id, days(n - 1)])))
  const have = (g: Game) => [tokensOf(g, 'shield'), tokensOf(g, 'pause')]
  it('gives a shield for a week and a pause for a month', () => { expect(have(credit(at(6), D, 1))).toEqual([0, 0]); expect(have(credit(at(7), D, 1))).toEqual([1, 0]); expect(have(credit(at(30), D, 1))).toEqual([1, 1]) })
  it('gives no more for more habits, nor for asking again', () => { const s = at(7, [habit('b'), habit('c')]), g = credit(s, D, 1); expect(have(g)).toEqual([1, 0]); expect(credit(put(s, g), D, 2)).toBe(g) })
  it('gives no second one when a late tick moves the mark', () => { const s = at(16), g = credit(s, D, 1), t = put({ ...s, logs: { ...s.logs, [back(16)]: { a: 1 }, [back(17)]: { a: 1 } } }, g); expect(credit(t, D, 2)).toBe(g) })
  it('gives both when two weeks are caught up at once', () => { expect(have(credit(at(14), D, 1))).toEqual([2, 0]) })
  it('goes on giving', () => { let g = blankGame(); g.start = back(200); const all = at(100); for (const d of days(99)) g = credit({ ...all, game: g, logs: Object.fromEntries(Object.entries(all.logs).filter(([k]) => k <= d)) }, d, 1); expect(have(g)).toEqual([14, 3]) })
  it('counts a week as seven days', () => { const s = life([habit('w', { type: 'weekly', times: 1 })], { w: [0, 7, 14].map(back) }); expect(lead(s, D)).toBe(21) })
})

describe('gems', () => {
  const full = (n: number) => life([habit('a'), habit('b')], { a: days(n - 1), b: days(n - 1) }), chests = (s: State) => dailyChests(s.game, d => deedsOn(s, d), D)
  it('brings one chest for each day with everything done', () => {
    const s = full(3); expect(chests(s).map(r => r.id)).toEqual([2, 1, 0].map(n => `daily-${back(n)}`)); const g = open(s.game, chests(s)[2], NOW); expect(gemsOf(g)).toBe(T.gems.daily); expect(chests(put(s, g))).toHaveLength(2)
    expect(chests(life([habit('a'), habit('b')], { a: [D] }))).toEqual([]); expect(fullDay([])).toBe(false)
  })
  it('does not ask for more training than planned', () => { const s = life([habit('gym', { type: 'weekly', times: 2 }), habit('a')], { a: [D] }); expect(chests(s)).toHaveLength(1); expect(fullDay(deedsOn(life([habit('gym', { type: 'weekly', times: 2 })], {}), D))).toBe(false) })
  it('has a big one every seventh time', () => { let s = full(8); for (const r of chests(s)) s = put(s, open(s.game, r, NOW)); expect(gemsOf(s.game)).toBe(7 * T.gems.daily + T.gems.big); expect(toBig(s.game)).toBe(T.gems.every - 1) })
  it('buys only what can be paid for and carried', () => {
    const g = { ...blankGame(), ...rich(T.shield.price * 9) }; expect(canBuy(blankGame(), 'shield')).toBe('poor'); expect(buy(blankGame(), 'shield', 'x', 1).ledger).toEqual({}); let n = g; for (let i = 0; i < 9; i++) n = buy(n, 'shield', String(i), 1)
    expect(tokensOf(n, 'shield')).toBe(T.shield.hold); expect(gemsOf(n)).toBe(T.shield.price * (9 - T.shield.hold)); expect(canBuy(n, 'shield')).toBe('full')
  })
  it('syncs line by line', () => { const s = life([habit('a')], {}, { ...rich(5), guards: { [D]: { k: 'shield' } } }), f = flatten(s); expect([...f.keys()].every(k => KNOWN.test(k))).toBe(true); const back = apply(blank(), f).game; expect(back.ledger).toEqual(s.game.ledger); expect(back.guards).toEqual(s.game.guards); expect(f.get('hero')).not.toHaveProperty('ledger') })
})

describe('never pay to win', () => {
  // The same life twice: once without the store, once with all the gems and tokens in the world, all of it used.
  const did = { a: [...days(60, 41), ...days(39, 20), ...days(18, 3), D], b: days(60, 5) }, days0 = Object.fromEntries(days(60).map(d => [d, { e: 80, p: 100 }])), plain = life([habit('a'), habit('b')], did, { days: days0, run: { wave: 120, part: 0 } })
  let g: Game = { ...plain.game, ...rich(1e6, 50, 50) }; for (let i = 0; i < 5; i++) g = buy(buy(g, 'shield', `s${i}`, 1), 'pause', `p${i}`, 1)
  const payer = put(plain, pause(useShields(g, [40, 19, 2, 1, 4, 3].map(back)), D))
  it('keeps the streak a person sees', () => { expect(now(payer)).toBeGreaterThan(40); expect(now(plain)).toBe(1) })
  it('gives no Power, no rewards and no faster fight', () => {
    const v = (s: State) => { const { owned, ...x } = view(s.game, streaksOf(s, D), D); return { ...x, owned: [...owned] } }; expect(v(payer)).toEqual(v(plain))
    const later = (s: State) => { const { ledger: _l, guards: _g, ...x } = bank(settle(s.game, d => deedsOn(s, d), D, NOW), NOW + 5e7).game; return x }; expect(later(payer)).toEqual(later(plain))
  })
  it('moves nobody on the leaderboard', () => { expect(standing(payer, D, NOW)).toEqual(standing(plain, D, NOW)) })
})
