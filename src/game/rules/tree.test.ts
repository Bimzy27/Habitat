import { describe, expect, it } from 'vitest'
import { addDays, midnight } from '../../lib/dates'
import { startWave, VOWS } from './chapters'
import { ascend, bank, begin, blankGame, fillGame, reconcile, trainCost, trying, view } from './game'
import { canLearn, learnAll, pointsLeft } from './talents'
import { TUNING as T } from './tuning'
import { BRANCHES, canGrow, canUproot, grow, growAll, linesOf, loose, NODE, NODES, paid, REACH, skillsOf, uproot, wayCost, wayTo, LINKS } from './tree'
import type { Game } from './types'
import { served } from './trades'
import { isBoss, lasts, PLAIN } from './waves'

const D = '2027-01-04', HOUR = 3600_000, T0 = midnight(D).getTime() + 8 * HOUR
const hero = (wave: number, n: number, p: Partial<Game> = {}): Game => ({ ...begin(blankGame(), addDays(D, 1 - n), T0), run: { wave, part: 0 }, days: Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(D, -i), { e: 100, p: 0, b: 100, k: { focus: 100 } }])), ...p })
const see = (g: Game) => view(g, [], D), g = hero(900, 20, { feathers: 400, climb: 1, tops: [900], gold: 1000, train: { might: 10, speed: 3 } }), own = (...tree: string[]): Game => ({ ...g, tree })

describe('the web', () => {
  it('holds together: every node can be reached, stands in its own place and says what it does', () => {
    expect(new Set(NODES.map(n => n.id)).size).toBe(BRANCHES.length * 12); expect(NODES.filter(n => n.kind === 'skill')).toHaveLength(6); expect(NODES.filter(n => n.kind === 'keystone')).toHaveLength(6)
    for (const n of NODES) { expect(wayTo(g, n.id).at(-1), n.id).toBe(n.id); expect(linesOf(n).length).toBeGreaterThan(0); expect(linesOf(n).some(l => l.bad), n.id).toBe(n.kind === 'keystone'); expect(Math.hypot(...n.at) + 34).toBeLessThan(REACH); expect(!!n.name).toBe(n.kind !== 'small') }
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
  it('can be started over, once in each chapter', () => {
    const n = uproot(growAll(g)); expect(loose(n)).toBe(400); expect(canUproot(growAll(n))).toBe(false); const again = growAll(n); expect(uproot(again)).toBe(again); expect(canUproot(ascend(again, D))).toBe(true); expect(canUproot(g)).toBe(false)
  })
  it('gives back what heirlooms once cost', () => { const old = fillGame({ ...g, heirs: { way: 3, purse: 2 } }); expect(loose(old)).toBe(400) })
})
describe('what nodes do', () => {
  it('none makes him weaker, and no keystone is a must or a mistake', () => {
    const v = see(g); for (const n of NODES) { const w = see(own(n.id)); expect(w.power, n.id).toBeGreaterThanOrEqual(v.power * (n.kind === 'keystone' ? .85 : 1)); expect(w.power, n.id).toBeLessThan(v.power * 1.75); if (n.kind !== 'keystone') expect(w.bossPower, n.id).toBeGreaterThanOrEqual(v.bossPower); expect(w.rewards).toEqual(v.rewards); expect(w.level).toBe(v.level) }
  })
  it('changes something for every single node', () => {
    // A hero with something of everything, so that each node finds what it works on.
    const rich: Game = { ...hero(900, 20, { feathers: 400, climb: 2, tops: [900, 900], gold: 1e4, train: { might: 10 }, feast: 'roast', loot: { a: { items: ['antler', 'bark'], gold: 0, at: 1, v: 3, relic: 'heart' } }, trades: { mine: { w: 5000, s: 0 }, wood: { w: 5000, s: 0 }, fish: { w: 5000, s: 0 } } }), worn: { ...g.worn, head: 'antler', body: 'bark' } }
    const all = (x: Game, w = 900) => { const y = { ...x, run: { wave: w, part: 0 } }, v = see(y); return JSON.stringify([v.power, v.bossPower, v.secs, v.surge, v.rate, v.away, v.points, v.ascend, startWave(y), trainCost(5, y), v.trades.map(t => t.rate), ascend(y, D).train, bank(y, y.at + HOUR).game.gold]) }
    for (const n of NODES) { const is = { ...rich, tree: [n.id] }; if (['hoard-t', 'craft-m'].includes(n.id)) continue /* chests and runs have a test of their own */; expect([880, 895, 901, 900, 1000].some(w => all(is, w) !== all(rich, w)), n.id).toBe(true) }
  })
  it('skills change single waves', () => {
    const p = { ...PLAIN, every: 6, rush: 3, cut: .15 }, t = (w: number, q = p) => lasts(w, 500, 500, q); expect(t(906)).toBe(T.wave.blow); expect(t(901)).toBeCloseTo(t(901, PLAIN) / 2); expect(t(904)).toBe(t(904, PLAIN)); expect(isBoss(900)).toBe(true); expect(t(900)).toBeCloseTo(t(900, PLAIN) * .85)
  })
  it('the fight still comes out the same however often it is looked at', () => {
    const x = { ...g, tree: NODES.map(n => n.id), run: { wave: 850, part: 0 } }, once = bank(x, x.at + 6 * HOUR).game; let often: Game = x; for (let i = 1; i <= 360; i++) often = bank(often, x.at + i * 60_000).game
    expect(often.run.wave).toBe(once.run.wave); expect(often.run.part).toBeCloseTo(once.run.part, 5); expect(often.gold / once.gold).toBeCloseTo(1, 6)
  })
  it('head starts, kept training, cheaper lessons, talents and the second dish', () => {
    expect(ascend(own('road-n', 'road-m'), D)).toMatchObject({ run: { wave: 360 }, train: { might: 5, speed: 1 } }); expect(trainCost(5, own('hoard-n'))).toBeLessThan(trainCost(5)); const m = own('storm-m'); expect(pointsLeft(m, 10)).toBe(pointsLeft(g, 10) + 3); const full = learnAll(m, 10), back: Game = { ...full, tree: [] }; expect(pointsLeft(back, 10)).toBe(0); expect(canLearn(back, 'heavy', 10)).toBe(false)
    const x = { ...own('craft-n'), feast: 'roast' }; expect([served(x, 'stew'), served(x, 'roast'), served(x, 'pie')]).toEqual([true, true, false]); expect(trying(x, D)(x.worn)).toBe(see(x).power)
  })
  it('keeps habits first: with the whole tree, a day of them still beats a day without', () => { const all = { ...g, tree: NODES.map(n => n.id) }, idle = { ...all, days: { ...all.days, [D]: { e: 0, p: 0 } } }; expect(see(all).power).toBeGreaterThan(see(idle).power); expect(see(all).secs).toBeLessThan(see(idle).secs); expect(VOWS.every(v => see({ ...all, vow: [v.id] }).power > see(all).power * .7)).toBe(true) })
})
describe('two devices', () => {
  const strip = (x: Game) => { const { days: _d, loot: _l, forge: _f, ledger: _e, guards: _g, ...h } = x; return h }, both = (a: Game, b: Game) => { const x = fillGame(reconcile(a, strip(b))), y = fillGame(reconcile(b, strip(a))); expect(x.tree).toEqual(y.tree); expect(x.uprooted).toBe(y.uprooted); return x }
  it('join what both bought, as far as the feathers go', () => {
    const a = { ...grow(g, 'fury-n'), acted: 5 }, b = { ...grow(g, 'ward-s'), acted: 9 }; expect(both(a, b).tree).toEqual([...a.tree!, ...b.tree!].sort()); const tight = both({ ...a, feathers: 20 }, { ...b, feathers: 20 }); expect(tight.tree).toEqual(b.tree); expect(loose(tight)).toBeGreaterThanOrEqual(0)
  })
  it('never bring back nodes that were given up', () => { const a = { ...growAll(g), acted: 9 }, b = { ...uproot(growAll(g)), acted: 5 }; expect(both(a, b).tree).toEqual([]) })
})
