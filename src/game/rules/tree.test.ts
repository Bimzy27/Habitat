import { describe, expect, it } from 'vitest'
import { addDays, midnight } from '../../lib/dates'
import { paceOf, startWave, VOWS } from './chapters'
import { ascend, bank, begin, blankGame, fillGame, forgeCost, open, oreCost, reconcile, settle, studyHours, trainCost, trying, view } from './game'
import { maxed } from './lab'
import { canLearn, learnAll, pointsLeft } from './talents'
import { TUNING as T } from './tuning'
import { tokensOf } from './purse'
import { BRANCHES, canGrow, canUproot, grow, growAll, linesOf, loose, NODE, NODES, paid, REACH, skillsOf, uproot, wayCost, wayTo, LINKS } from './tree'
import type { Game } from './types'
import { served, toolCost } from './trades'
import { isBoss, lasts, PLAIN } from './waves'

const D = '2027-01-04', HOUR = 3600_000, T0 = midnight(D).getTime() + 8 * HOUR
const hero = (wave: number, n: number, p: Partial<Game> = {}): Game => ({ ...begin(blankGame(), addDays(D, 1 - n), T0), run: { wave, part: 0 }, days: Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(D, -i), { e: 100, p: 0, b: 100, k: { focus: 100 } }])), ...p })
const see = (g: Game) => view(g, [], D), g = hero(900, 20, { feathers: 400, climb: 1, tops: [900], gold: 1000, train: { might: 10, speed: 3 } }), own = (...tree: string[]): Game => ({ ...g, tree })

describe('the web', () => {
  it('holds together: every node can be reached, stands in its own place and says what it does', () => {
    expect(new Set(NODES.map(n => n.id)).size).toBe(BRANCHES.length * 24); expect(NODES.filter(n => n.kind === 'skill')).toHaveLength(12); expect(NODES.filter(n => n.kind === 'keystone')).toHaveLength(12)
    for (const n of NODES) { expect(wayTo(g, n.id).at(-1), n.id).toBe(n.id); expect(linesOf(n).length).toBeGreaterThan(0); expect(Object.values(n.gives).every(x => x > 0), n.id).toBe(true); expect(Math.hypot(...n.at) + 34).toBeLessThan(REACH); expect(!!n.name).toBe(n.kind !== 'small') }
    for (const [i, a] of NODES.entries()) for (const b of NODES.slice(i + 1)) expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]), `${a.id} and ${b.id}`).toBeGreaterThan(52)
    expect(LINKS.every(([a, b]) => (!a || NODE[a]) && NODE[b])).toBe(true)
  })
  it('gives a first chapter a skill, and lasts for months', () => { expect(Math.max(...BRANCHES.map(b => wayCost(blankGame(), `${b.id}-s`)))).toBeLessThanOrEqual(20); expect(paid(NODES.map(n => n.id))).toBeGreaterThan(1000) })
})
describe('growing it', () => {
  it('takes feathers for the node and the way there, or nothing at all', () => {
    const n = grow(g, 'fury-n'); expect(n.tree).toEqual(['fury-a', 'fury-b', 'fury-n']); expect(loose(n)).toBe(400 - wayCost(g, 'fury-n')); expect(grow(n, 'fury-n')).toBe(n); expect(grow(g, 'nothing')).toBe(g)
    const poor = { ...g, feathers: 4 }; expect(grow(poor, 'fury-n')).toBe(poor); expect(canGrow(poor)).toBe(true); expect(canGrow({ ...g, feathers: 1 })).toBe(false); expect(wayTo(own('fury-a', 'fury-c', 'fury-s'), 'storm-n')).toEqual(['fury-p', 'storm-n'])
  })
  it('feathers alone give nothing', () => { expect(see({ ...g, feathers: 1e6 }).power).toBe(see({ ...g, feathers: 0 }).power) })
  it('can be left to the app, which spends all it can', () => { const n = growAll(g); expect(canGrow(n)).toBe(false); expect(skillsOf(n).length).toBeGreaterThan(2); expect(growAll({ ...g, feathers: 1e6 }).tree).toHaveLength(NODES.length); expect(growAll(n)).toBe(n) })
  it('can be started over for a streak shield each time', () => {
    const two = { ...g, ledger: { test: { s: 2, at: 1 } } }, n = uproot(growAll(two), 1); expect(loose(n)).toBe(400); expect(tokensOf(n, 'shield')).toBe(1); const again = uproot(growAll(n), 2); expect(again.tree).toEqual([]); expect(tokensOf(again, 'shield')).toBe(0); expect(again.uprooted).toBe(2)
    const poor = growAll(again); expect(canUproot(poor)).toBe(false); expect(uproot(poor, 3)).toBe(poor); expect(canUproot(two)).toBe(false)
    const old = { ...growAll(two), uprooted: 5 }; expect(uproot(old, 1).uprooted).toBe(6)
  })
  it('gives back what heirlooms once cost', () => { const old = fillGame({ ...g, heirs: { way: 3, purse: 2 } }); expect(loose(old)).toBe(400) })
})
describe('what nodes do', () => {
  it('no node makes anything worse', () => {
    const v = see(g); for (const n of NODES) { const w = see(own(n.id)); expect(w.power, n.id).toBeGreaterThanOrEqual(v.power); expect(w.power, n.id).toBeLessThan(v.power * 1.75); expect(w.surge, n.id).toBeGreaterThanOrEqual(v.surge); expect(w.rate, n.id).toBeGreaterThanOrEqual(v.rate); expect(w.secs, n.id).toBeLessThanOrEqual(v.secs); expect(w.bossPower, n.id).toBeGreaterThanOrEqual(v.bossPower); expect(w.rewards).toEqual(v.rewards); expect(w.level).toBe(v.level) }
  })
  // One test for each branch: every node looks for the best outfit anew, which takes a while on a slow machine.
  it.each([...new Set(NODES.map(n => n.id.split('-')[0]))])('changes something for every single node of %s', branch => {
    // A hero with something of everything, halfway through his feast day, so that each node finds what it works on.
    const now = T0 + HOUR, m = maxed(hero(900, 30, { climb: 3, race: 'orc', chapters: [{ c: 0, f: 9, d: 20, v: [] }, { c: 1, f: 9, d: 20, v: [] }] }), D, now), rich: Game = { ...m, feast: 'roast', talents: {}, tree: [], tops: [900, 900], gold: 5000, worn: { ...m.worn, ring1: 'ri-jade', body: 'bark', head: 'antler' }, run: { wave: 900, part: 0 } }
    const all = (x: Game, w = 900) => { const y = { ...x, run: { wave: w, part: 0 } }, v = see(y), more = { ...y, days: { ...y.days, [D]: { e: 0, p: 0 } } }; return JSON.stringify([v.power, v.bossPower, v.secs, v.surge, v.rate, v.away, v.points, v.ascend, v.sheet, startWave(y), trainCost(5, y), studyHours(3, y), toolCost(3, y), forgeCost({ slot: 'weapon' }, 9, y), oreCost({ slot: 'weapon' }, 9, y), paceOf(y), v.trades.map(t => t.rate), ascend(y, D).train, see(more).surge, bank(y, y.at + HOUR).game.gold]) }
    const base = all(rich); for (const n of NODES.filter(n => n.id.split('-')[0] === branch)) { if (['hoard-t', 'hoard-i', 'craft-m', 'storm-i'].includes(n.id)) continue /* chests, runs and the push of a full day have tests of their own */; expect(all({ ...rich, tree: [n.id] }), n.id).not.toBe(base) }
  }, 30_000)
  it('a full day pushes on at once with the crown, and chests hold more gold with deep coffers', () => {
    const at = (tree: string[], part: number) => { const x = { ...g, tree, tops: [], days: { ...g.days, [D]: { e: 0, p: 0, b: 0 } }, run: { wave: 11, part: 0 }, at: T0 }; return settle(x, d => d === D ? [{ id: 'a', name: 'a', kind: 'focus', part, extra: false }] : [], D, T0).run.wave }
    expect(at(['storm-i'], 1)).toBeGreaterThan(at([], 1)); expect(at(['storm-i'], .5)).toBe(at([], .5))
    const chest = (tree: string[]) => open({ ...g, tree }, { id: 'chest-1', grade: 'chest', title: '', why: '' }, T0).gold - g.gold; expect(chest(['hoard-i'])).toBe(2 * chest([]))
  })
  it('skills change single waves', () => {
    const p = { ...PLAIN, every: 6, rush: 3, cut: .15 }, t = (w: number, q = p) => lasts(w, 500, 500, q); expect(t(906)).toBe(T.wave.blow); expect(t(901)).toBeCloseTo(t(901, PLAIN) / 2); expect(t(904)).toBe(t(904, PLAIN)); expect(isBoss(900)).toBe(true); expect(t(900)).toBeCloseTo(t(900, PLAIN) * .85)
  })
  it('the fight still comes out the same however often it is looked at', () => {
    const x = { ...g, tree: NODES.map(n => n.id), run: { wave: 850, part: 0 } }, once = bank(x, x.at + 6 * HOUR).game; let often: Game = x; for (let i = 1; i <= 360; i++) often = bank(often, x.at + i * 60_000).game
    expect(often.run.wave).toBe(once.run.wave); expect(often.run.part).toBeCloseTo(once.run.part, 5); expect(often.gold / once.gold).toBeCloseTo(1, 6)
  })
  it('head starts, kept training, cheaper lessons, talents and the second dish', () => {
    expect(ascend(own('road-n', 'road-m'), D)).toMatchObject({ run: { wave: 360 }, train: { might: 5, speed: 1 } }); expect(trainCost(5, own('hoard-n'))).toBeLessThan(trainCost(5)); const m = own('storm-m'); expect(pointsLeft(m, 10)).toBe(pointsLeft(g, 10) + 3); const full = learnAll(m, 10), back: Game = { ...full, tree: [] }; expect(pointsLeft(back, 10)).toBe(0); expect(canLearn(back, 'm-might', 10)).toBe(false)
    const x = { ...own('craft-n'), feast: 'roast' }; expect([served(x, 'stew'), served(x, 'roast'), served(x, 'pie')]).toEqual([true, true, false]); expect(trying(x, D)(x.worn)).toBe(see(x).power)
  })
  it('keeps habits first: with the whole tree, a day of them still beats a day without', () => { const all = { ...g, tree: NODES.map(n => n.id) }, idle = { ...all, days: { ...all.days, [D]: { e: 0, p: 0 } } }; expect(see(all).power).toBeGreaterThan(see(idle).power); expect(see(all).secs).toBeLessThan(see(idle).secs); expect(VOWS.every(v => see({ ...all, vow: [v.id] }).power > see(all).power * .7)).toBe(true) })
})
describe('two devices', () => {
  const strip = (x: Game) => { const { days: _d, loot: _l, forge: _f, ledger: _e, guards: _g, ...h } = x; return h }, both = (a: Game, b: Game) => { const x = fillGame(reconcile(a, strip(b))), y = fillGame(reconcile(b, strip(a))); expect(x.tree).toEqual(y.tree); expect(x.uprooted).toBe(y.uprooted); return x }
  it('join what both bought, as far as the feathers go', () => {
    const a = { ...grow(g, 'fury-n'), acted: 5 }, b = { ...grow(g, 'ward-s'), acted: 9 }; expect(both(a, b).tree).toEqual([...a.tree!, ...b.tree!].sort()); const tight = both({ ...a, feathers: 20 }, { ...b, feathers: 20 }); expect(tight.tree).toEqual(b.tree); expect(loose(tight)).toBeGreaterThanOrEqual(0)
  })
  it('never bring back nodes that were given up', () => { const a = { ...growAll(g), acted: 9 }, b = { ...uproot(growAll({ ...g, ledger: { test: { s: 1, at: 1 } } }), 1), acted: 5 }; expect(both(a, b).tree).toEqual([]) })
})
