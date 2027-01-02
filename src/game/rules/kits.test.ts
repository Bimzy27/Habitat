import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ascend, bank, blankGame, reconcile, settle, trying, upgradeAll, view, wearBest } from './game'
import { chaseAll, chasedOf } from './chase'
import { fitting, gather, powerOf, strongest } from './layers'
import { allItems, itemLevel, itemPoints, ripe, wear } from './gear'
import { CHASED, HUNTED, ITEM, STARTER } from './items'
import { evenAt, inFight, type Kit, kitsIn, kitOf, KITS, ownGift, wornGifts } from './kits'
import { maxed } from './lab'
import { digAll, strikesOf } from './mine'
import { plant, treeView } from './grove'
import { rareBy } from './jewels'
import { speedOf } from './trades'
import { gift, says, type Gift } from './tree'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2026-12-20', NOW = Date.UTC(2026, 11, 20), K = T.kits
const hero = (wave = 2400): Game => chaseAll({ ...blankGame(), race: 'human', start: '2026-12-01', at: NOW, worn: { ...STARTER }, run: { wave, part: 0 }, days: { [D]: { p: 1, e: 9000, k: { gym: 3000, stretch: 3000, rest: 3000 } } }, dig: { from: 0, spent: 0, floor: 4, open: 0, stones: {} }, grove: { trees: [], heart: 0, totems: {}, felled: 0 }, water: { from: 0, spent: 0, log: {} }, hunt: { e: [500, 500, 500, 500, 500, 500, 500] }, trades: { mine: { s: 0, w: 5000 }, wood: { s: 0, w: 5000 }, fish: { s: 0, w: 5000 } } }, true)
const f = (g: Game) => gather(g, D), ARMOUR = ['head', 'shoulder', 'back', 'body', 'wrist', 'hands', 'waist', 'legs', 'feet']
/** A hero in the first n armour pieces of a set, over what he wears. */
const inSet = (g: Game, k: Kit, n = 9): Game => k.items.filter(id => ARMOUR.includes(ITEM[id].slot)).slice(0, n).reduce((g, id) => wear(g, id), g)
const whole = KITS.filter(k => k.items.filter(id => ARMOUR.includes(ITEM[id].slot)).length >= 9)

describe('what chased items do while they are worn', () => {
  it('every one belongs to a set or has something of its own, and each step says what it does', () => {
    expect(whole).toHaveLength(10); for (const i of HUNTED) expect(+!!kitOf(i.id) + +!!ownGift(i.id), i.id).toBe(1); for (const id in K.own) expect(ITEM[id], id).toBeDefined()
    for (const t of [...KITS.flatMap(k => k.tiers), ...HUNTED.flatMap(i => ownGift(i.id) ?? [])]) expect(says(t.gift, t.n)).toBeTruthy()
    for (const k of KITS) expect(k.items.every(id => CHASED[k.set].some(i => i.id === id))).toBe(true)
  })
  it('gives each whole set something no other set gives', () => { const last = whole.map(k => k.tiers.at(-1)!.gift); expect(new Set(last).size).toBe(last.length); for (const k of whole) expect(k.tiers.map(t => t.at)).toEqual([3, 6, 9]) })
  it('grow with every boss that falls for good, lose nothing with an ascension, and stay behind the best of the last realm', () => {
    const at = (wave: number, tops: number[] = []) => itemPoints(ripe({ run: { wave, part: 0 }, tops }, ITEM['he-siege'])); let was = 0
    for (let w = 1; w < 1400; w += 50) { const n = at(w); expect(n).toBeGreaterThanOrEqual(was); was = n } expect(at(1, [1400])).toBe(at(1400)); expect(at(9e3)).toBe(at(1101))
    expect(was).toBeLessThan(itemPoints(ITEM.sun)); expect(was).toBeGreaterThan(itemPoints(ITEM.dragonhelm)); const late = { run: { wave: 9e3, part: 0 }, tops: [] }; expect(itemLevel(ripe(late, ITEM['he-siege']))).toBeLessThan(itemLevel(ITEM.sun)); expect(ripe(late, ITEM.sun)).toBe(ITEM.sun)
  })
  it('count for nothing in the bag, so nobody grows or shrinks just because looks became items', () => { const g = hero(), none = chaseAll(g, false); expect(allItems(g).size).toBe(allItems(none).size + 152); const was = T.quests.all; T.quests.all = 0 /* what finished sets give for good is another thing */; expect(powerOf(f(g)).power).toBe(powerOf(f(none)).power); T.quests.all = was })
  it('judge an outfit before it is worn exactly as it is afterwards', () => { const g = hero(), fit = fitting(f(g)); for (const k of KITS) { const on = k.items.reduce((g, id) => wear(g, id), g); expect(fit(on.worn), k.id).toBe(powerOf(f(on)).power) } for (const i of HUNTED.filter(i => ownGift(i.id))) { const on = wear(g, i.id); expect(fit(on.worn), i.id).toBe(powerOf(f(on)).power) } })
  it('never add Power through what changes a rule elsewhere', () => { const g = inSet(hero(), whole[0]), power = powerOf(f(g)).power; for (const k of whole) for (const t of k.tiers) if (!inFight(t.gift)) { const was = whole[0].tiers; whole[0].tiers = [{ ...t, at: 3 }]; const x = { ...g, worn: { ...g.worn } }; const n = powerOf(f(x)).power; whole[0].tiers = []; const y = { ...g, worn: { ...g.worn } }; expect(n, t.gift).toBe(powerOf(f(y)).power); whole[0].tiers = was } expect(power).toBeGreaterThan(0) })
  it('pieces of many sets never give more than one whole set', () => { expect(kitsIn(Object.fromEntries(['mine', 'wood', 'fish', 'fang'].flatMap((id, i) => KITS.find(k => k.id === id)!.items.slice(0, 2).map((x, j) => [`${i}${j}`, x]))) as Game['worn'], 1).every(k => k.n === 2)).toBe(true); for (const [a, b] of [[3, 3], [3, 6], [6, 3]]) expect(evenAt(a) + evenAt(b)).toBeLessThanOrEqual(evenAt(9)); expect(3 * evenAt(3)).toBeLessThanOrEqual(evenAt(9)); expect(evenAt(2)).toBe(0) })
  it('the step in the middle is worth about the same in every set', () => {
    const g = inSet(hero(), whole[0], 6), worth = whole.map(k => { const t = k.tiers[1], was = whole[0].tiers; whole[0].tiers = []; const a = powerOf(f({ ...g, worn: { ...g.worn } })); whole[0].tiers = [t]; const b = powerOf(f({ ...g, worn: { ...g.worn } })); whole[0].tiers = was; return { id: k.id, k: t.gift, by: (t.gift === 'boss' ? b.stances.melee.boss / a.stances.melee.boss : t.gift === 'surge' ? b.surge / a.surge : b.power / a.power) - 1 } })
    for (const w of worth) { expect(w.by, `${w.id} ${w.k} ${w.by}`).toBeGreaterThan(.015); expect(w.by, `${w.id} ${w.k} ${w.by}`).toBeLessThan(.12) }
  })
})

describe('whole sets against the best that chests hold', () => {
  let g: Game, best = 0, by: Record<string, number> = {}; const was = T.quests.all // what finished sets give for good counts with any outfit, so it is left out here
  afterAll(() => { T.quests.all = was })
  beforeAll(() => {
    T.quests.all = 0; const top = maxed({ ...hero(), artifact: null, worn: { ...STARTER } }, D, NOW), none = wearBest({ ...chaseAll(top, false), worn: { ...STARTER } }, D); g = chaseAll({ ...none }, true)
    best = trying(none, D)(none.worn); const fit = trying(g, D); by = Object.fromEntries(whole.map(k => [k.id, fit(inSet(g, k).worn) / best]))
  })
  it('over the best of everything else, whatever a whole set takes away it gives back in its own way, and none falls far behind', () => { const l = Object.values(by); expect(Math.max(...l), JSON.stringify(by)).toBeLessThan(1); expect(Math.min(...l), JSON.stringify(by)).toBeGreaterThan(.5) }) // .6 until his talents all went to the stance of his artifact weapon: what a set has for the other two now counts for less
  it('with the rest of the bag to go with it, every set is about as good as the others, and all of them together are not much better', () => {
    const bare = chaseAll(g, false), most = (ids: string[]) => { const x = { ...f(bare), owned: new Set([...allItems(bare), ...ids]) }; return fitting(x)(strongest(x)) / best }, l = Object.fromEntries(whole.map(k => [k.id, most(k.items)])), says = JSON.stringify(l)
    expect(Math.min(...Object.values(l)), says).toBeGreaterThan(.99); expect(Math.max(...Object.values(l)), says).toBeLessThan(1.25); expect(most(HUNTED.map(i => i.id)), says).toBeLessThan(1.35)
  }, 60_000)
})

describe('what sets change elsewhere', () => {
  const kit = (id: string) => KITS.find(k => k.id === id)!, g = hero(), on = (id: string) => inSet(g, kit(id))
  it('only works while they are worn', () => { for (const k of whole) { const x = inSet(g, k); for (const t of k.tiers) { if (inFight(t.gift)) continue; expect(gift(x, t.gift) - gift(g, t.gift), `${k.id} ${t.gift}`).toBeCloseTo(t.n, 9) } expect(gift({ ...x, worn: { ...STARTER } }, k.tiers[2].gift)).toBe(gift(g, k.tiers[2].gift)) } })
  it('counts the piece that Full Regalia adds to what was begun', () => { const x = inSet(g, kit('mine'), 5), y = { ...x, tree: ['ward-m'] }; expect(wornGifts(x.worn)['tough' as Gift]).toBeUndefined(); expect(wornGifts({ ...x.worn }, 1)['tough' as Gift]).toBeGreaterThan(0); expect(powerOf(f(y)).power).toBeGreaterThan(powerOf(f(x)).power) })
  it('Deepvein saves a strike now and then, the same ones on every device', () => { const few = (g: Game) => ({ ...g, dig: { ...g.dig!, from: 9000 - 100 * T.dig.effort } }), a = digAll(f(few(g))), b = digAll(f(few(on('mine')))); expect(strikesOf(f(b))).toBe(0); expect(b.dig!.floor).toBeGreaterThan(a.dig!.floor); expect(digAll(f(few(on('mine')))).dig).toEqual(b.dig) })
  it('Amberheart plants trees a ring old, Wreckbone draws rare fish, and each speeds up its own profession', () => {
    const t = (g: Game) => treeView(f(plant(f(g), 0, 'birch')), 0)!.rings; expect(t(g)).toBe(0); expect(t(on('wood'))).toBe(1); expect(rareBy(on('fish')) - rareBy(g)).toBeCloseTo(1)
    for (const id of ['mine', 'wood', 'fish'] as const) for (const t of ['mine', 'wood', 'fish'] as const) { const n = speedOf(f(on(id)), t) / speedOf(f(g), t); const had = 1 + gift(g, ({ mine: 'mining', wood: 'felling', fish: 'fishing' } as const)[t]); if (t === id) expect(n).toBeCloseTo((had + .25) / had); else expect(n).toBeCloseTo(1) }
  })
  it('Skyrisen brings feathers for the days it was worn, and nothing for being put on at the last moment', () => {
    const calm = { ...g, from: 0, worn: { ...STARTER } }, n = (g: Game) => view(g, [], D).ascend, days = (g: Game, d: string) => settle({ ...g, start: '2026-12-01' }, day => day === d ? [{ kind: 'gym', part: 1, weight: 1, key: 'x' } as never] : [], d, NOW + 864e5)
    expect(n(calm)).toBeGreaterThan(50); expect(n(inSet(calm, kit('feathers')))).toBe(n(calm)); expect(n({ ...calm, quill: 900 })).toBeGreaterThan(n(calm)); expect(n({ ...calm, quill: 1e12 })).toBeLessThanOrEqual(n(calm) * 2 + 1)
    const worn = days(inSet(calm, kit('feathers')), '2026-12-21'); expect(worn.quill ?? 0).toBeGreaterThan(0); expect(days(calm, '2026-12-21').quill).toBeUndefined(); expect(ascend(worn, '2026-12-21').quill).toBe(0)
  })
  it('two devices keep what was worn last and everything found', () => { const a = { ...on('wood'), acted: 5 }, b = { ...chaseAll(g, false), worn: { ...STARTER }, acted: 2 }, n = reconcile(a, b) as Game; expect(n.worn).toEqual(a.worn); expect(chasedOf(n).size).toBe(152); expect(reconcile(b, a).worn).toEqual(a.worn) })
  it('can be upgraded like everything else, and the fight goes on', () => { const x = { ...on('king'), gold: 1e5 }; expect(Object.keys(upgradeAll(x).forge).length).toBeGreaterThan(0); expect(bank(x, NOW + 36e5).game.run.wave).toBeGreaterThanOrEqual(x.run.wave); expect(view(x, [], D).kits[0]).toMatchObject({ n: 9 }) })
})
