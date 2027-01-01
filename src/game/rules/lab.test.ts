import { describe, expect, it } from 'vitest'
import { keyOf, midnight } from '../../lib/dates'
import { view } from './game'
import { ITEM, ITEMS, STARTER } from './items'
import { isChased } from './chase'
import { ownedItems, wear } from './gear'
import { build, finishWork, give, LAST, maxed, openAll, playDays, PROFILES, take, toLevel, toMastery, toRelic, toWave } from './lab'
import { toTell } from './patron'
import { deedsOn, streaksOf } from './signals'
import { TUNING } from './tuning'
import { settle } from './game'

const NOW = midnight('2027-03-10').getTime() + 9 * 3600_000, made = Object.fromEntries(PROFILES.map(p => [p.id, build(p, NOW, { race: 'orc' })]))
const day = (id: string) => keyOf(new Date(made[id].now)), see = (id: string) => view(made[id].s.game, streaksOf(made[id].s, day(id)), day(id)), week = made.study.s.game, D = day('study')

describe('profiles', () => {
  it('stand where they say', () => {
    expect(made.boot.s.onboarded).toBe(false); expect([see('new').wave, see('new').level]).toEqual([1, 1])
    for (const [id, opens] of [['relics', TUNING.opens.relics], ['study', TUNING.opens.study], ['trades', TUNING.opens.fish], ['feathers', TUNING.opens.feathers], ['end', LAST]] as const) expect(see(id).wave, id).toBe(opens - 2)
    expect(see('hoard').rewards.length).toBeGreaterThan(10); expect([...ownedItems(made.hoard.s.game)]).toEqual(Object.values(STARTER)); expect(see('back').flame).toBe(0); expect(see('ascend').ready.feathers).toBe(true); expect(made.second.s.game.climb).toBe(1); expect(see('max').level).toBe(60); expect(ownedItems(made.max.s.game).size).toBe(ITEMS.length)
  })
  it('show gear in the lead after a month, without dwarfing everything else', () => { const l = view(made.back.s.game, [], day('back')).layers.filter(x => x.id !== 'level'), gear = l.find(x => x.id === 'gear')!.mult; expect(gear).toBeGreaterThan(4); expect(gear).toBeLessThan(12); expect(gear / Math.max(...l.filter(x => x.id !== 'gear').map(x => x.mult))).toBeLessThan(6) })
  it('end close to today, with a character and a new day to play', () => { for (const p of PROFILES) if (p.id !== 'boot') { const m = made[p.id]; expect(Math.abs(m.now - NOW) / 864e5, `${p.id}: change "about" in PROFILES`).toBeLessThan(6); expect(m.s.game.race).toBe('orc'); expect(deedsOn(m.s, day(p.id)).every(d => !d.part), p.id).toBe(true) } })
  it('bring the letter about supporter packs a full week in, whatever day of the week it is', () => { for (const p of PROFILES.filter(p => ['study', 'ascend'].includes(p.id))) for (let i = 0; i < 7; i++) { const m = build(p, midnight('2026-12-27').getTime() + (i * 24 + 9) * 3600_000), d = keyOf(new Date(m.now)); expect(toTell(m.s.game, d), `${p.id} ${d}`).toBe(true) } }, 30_000)
  it('are not changed by opening them', () => { for (const p of PROFILES) if (p.id !== 'boot') { const { s, now } = made[p.id]; expect(settle(s.game, d => deedsOn(s, d), day(p.id), now), p.id).toBe(s.game) } })
})
describe('cheats', () => {
  it('set the level both ways, and habits do not undo it', () => { for (const n of [30, 5]) { const g = toLevel(made.end.s.game, day('end'), n + 20); expect(view(g, [], day('end')).level).toBe(n + 20); expect(settle(g, d => deedsOn(made.end.s, d), day('end'), made.end.now)).toBe(g) } expect(view(toLevel(week, D, 30), [], D).level).toBe(30); expect(view(toLevel(made.new.s.game, day('new'), 12), [], day('new')).level).toBe(12) })
  it('set what habits built', () => { for (const n of [0, 7, 20]) expect(view(toMastery(week, D, 'gym', Math.max(n, 7)), [], D).mastery.gym.level).toBe(Math.max(n, 7)) })
  it('give and take items', () => { const g = give(week, ['dawn', 'nonsense']), o = (x: typeof g) => view(x, [], D).owned; expect(o(g).has('dawn')).toBe(true); expect(o(g).size).toBe(o(week).size + 1); expect(o(take(g, ['dawn']))).toEqual(o(week)); const armed = wear(give(week, ['dawn']), 'dawn'), worn = take(armed, ['dawn']); expect(worn.worn.weapon).toBe(STARTER.weapon); expect([...ownedItems(take(week, ITEMS.map(i => i.id)))]).toEqual(Object.values(STARTER)) })
  it('take only what was asked from old chests', () => { const old = { ...week, loot: { 'b0-1': { items: ['antler'], gold: 0, at: 1 } } }, o = view(take(old, ['antler']), [], D).owned; expect([...o].map(i => ITEM[i]).filter(i => i.rarity !== 'poor' && !isChased(i.id)).map(i => i.realm)).toEqual([0, 0]) })
  it('set relics both ways', () => { for (const n of [5, 0]) expect(view(toRelic(toRelic(week, 'coin', 3), 'coin', n), [], D).relics.coin ?? 0).toBe(n) })
  it('let bosses be beaten again after going back', () => { const g = toWave(made.end.s.game, 51), v = view(g, [], day('end')); expect(v.wave).toBe(51); expect(Object.keys(g.loot).filter(k => k[0] === 'b')).toEqual(['b0-1']); expect(Object.values(g.worn).every(id => v.owned.has(id!))).toBe(true); const again = toWave(g, 151); expect([...view(openAll(again, [], D, NOW), [], D).owned].filter(i => ITEM[i].realm === 0).length).toBeGreaterThanOrEqual(3) })
  it('finish work and max everything', () => { expect(finishWork({ ...week, lab: { id: 'lore', until: 9e15 } })).toMatchObject({ lab: null, study: { lore: 1 } }); expect(view(maxed(week, D, NOW), [], D).power).toBeGreaterThan(see('end').power) })
  it('play on a day at a time', () => { const m = playDays(made.study, 3); expect(keyOf(new Date(m.now))).not.toBe(D); expect(m.s.game.run.wave).toBeGreaterThan(week.run.wave); expect(streaksOf(m.s, keyOf(new Date(m.now)))[0].best).toBe(streaksOf(made.study.s, D)[0].best + 3) })
})
