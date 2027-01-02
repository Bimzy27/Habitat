import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addDays, midnight } from '../../lib/dates'
import { bank, become, begin, blankGame, fillGame, forgeOf, freeSwap, freeTurn, open, ownedItems, reconcile, settle, takeOff, toldSwap, trainAll, trying, turn, view, wear, wearBest } from './game'
import { tokensOf } from './purse'
import { itemPoints, itemStats, rankOf } from './gear'
import { gather, layersOf, powerOf } from './layers'
import { DOLL, ITEM, ITEMS, POSITIONS, RARITIES, slotsFor, STARTER } from './items'
import { raceOf, RACES } from './races'
import { ARMS, held, STANCES, weakAt } from './stances'
import { BUILDS, derive, noMods, type Stats } from './stats'
import { canLearn, forget, inPath, isOld, learn, learnAll, PATHS, pointsLeft, spent } from './talents'
import { TUNING } from './tuning'
import type { Deed, Game, Kind } from './types'
import { DMG } from '../art/procs.js'

const D = '2027-01-04', HOUR = 3600_000, T0 = midnight(D).getTime() + 8 * HOUR
const game = (p: Partial<Game> = {}): Game => ({ ...begin(blankGame(), D, T0), ...p })
const having = (ids: string[], p: Partial<Game> = {}) => game({ loot: { 'chest-0': { items: ids, gold: 0, at: 1, v: 2 } }, ...p })
const even = (n: number): Stats => ({ str: n, agi: n, sta: n, int: n, spi: n }), flat = { lean: { str: 1, agi: 1, sta: 1, int: 1, spi: 1 }, ap: 1, sp: 1 }
const sheet = (x: Stats, shield = false, stance = flat) => derive(x, noMods(), 1, { shield, school: 'fire', stance })

describe('stats', () => {
  it('follow the classic sums', () => {
    const { sheet: s } = sheet({ ...even(20), str: 50, sta: 60 }); expect(s.ap).toBe(120); expect(s.health).toBe(60 + 20 + 40 * 15 + 12); expect(s.mana).toBe(60 + 300); expect(s.armor).toBe(40)
    expect(sheet({ ...even(20), agi: 80 }).sheet.dodge).toBeGreaterThan(sheet(even(20)).sheet.dodge); expect(sheet({ ...even(20), agi: 80 }).sheet.crit).toBeGreaterThan(sheet(even(20)).sheet.crit)
  })
  it('keep every chance within bounds, however much there is', () => {
    const s = sheet({ ...even(1e6), crit: 1e6, hit: 1e6, exp: 1e6, dodge: 1e6, parry: 1e6, block: 1e6, def: 1e6, armor: 1e9, fire: 1e6 }, true).sheet
    expect(s.crit).toBeLessThan(.5); expect(s.miss).toBe(0); expect(s.dodge).toBeLessThan(.31); expect(s.parry).toBeLessThan(.21); expect(s.block).toBeLessThan(.31); expect(s.absorb).toBe(.75); expect(s.resisted.fire).toBeLessThanOrEqual(.75); expect(sheet(even(20)).sheet.block).toBe(0)
  })
  it('make no attribute, and so no kind of habit, the wrong one', () => {
    const gain = (['str', 'agi', 'sta', 'int', 'spi'] as const).map(a => sheet({ ...even(40), [a]: 60 }).power); expect(Math.max(...gain) / Math.min(...gain)).toBeLessThan(1.12)
    for (const s of STANCES) expect(Object.values(s.lean).reduce((a, b) => a + b, 0)).toBeCloseTo(5)
  })
  it('are never negative for more of anything', () => { for (const k of Object.keys(BUILDS.balanced)) expect(sheet({ ...even(20), [k]: 30 }).power).toBeGreaterThan(sheet(even(20)).power) })
})
describe('gear', () => {
  it('gives every slot something to find and every item a place', () => { for (const p of POSITIONS) expect(ITEMS.some(i => slotsFor(i).includes(p))).toBe(true); expect(DOLL.left.length).toBe(DOLL.right.length); for (const i of ITEMS) { expect(Object.values(itemStats(i, 3, 20)).every(v => v! > 0), i.id).toBe(true); expect(Object.values(BUILDS[i.build]).reduce((a, b) => a! + b!, 0)).toBeCloseTo(1) } })
  it('gives each realm a set of ten', () => { for (let r = 0; r < 7; r++) expect(ITEMS.filter(i => i.realm === r)).toHaveLength(10) })
  it('keeps both hands honest', () => {
    const g = having(['dawn', 'knight', 'of-kite', 'wd-spark']), x = wear(wear(wear(g, 'knight'), 'of-kite'), 'wd-spark'); expect(x.worn).toEqual({ ...STARTER, weapon: 'knight', magic: 'wd-spark', off: 'of-kite' }); expect(held(x.worn, 'melee')).toMatchObject({ weapon: 'knight', off: 'of-kite' }); expect(held(x.worn, 'magic')).toMatchObject({ weapon: 'wd-spark', off: 'of-kite' }); expect(held(x.worn, 'ranged').off).toBeUndefined(); expect('ranged' in held(x.worn, 'ranged')).toBe(false)
    const y = wear(x, 'dawn'); expect(y.worn.off).toBe('of-kite'); expect(held(y.worn, 'melee')).toMatchObject({ weapon: 'dawn' }); expect(held(y.worn, 'melee').off).toBeUndefined(); expect(view(x, [], D).stances.melee.sheet.block).toBeGreaterThan(0); expect(view(y, [], D).stances.melee.sheet.block).toBe(0); expect(takeOff(x, 'off').worn.off).toBeUndefined()
  })
  it('fills both fingers and never wears one ring twice', () => { let g = having(['ri-jade', 'ri-bone'], { worn: {} }); g = wear(wear(g, 'ri-jade'), 'ri-bone'); expect(g.worn).toEqual({ ring1: 'ri-jade', ring2: 'ri-bone' }); expect(wear(g, 'ri-jade', 'ring2').worn).toEqual({ ring1: 'ri-bone', ring2: 'ri-jade' }) })
  it('finds an outfit nothing can improve by swapping one piece', () => {
    const g = having(ITEMS.filter((_, i) => i % 3 === 0).map(i => i.id)), best = wearBest(g, D), score = trying(best, D), top = score(best.worn)
    for (const id of ownedItems(best)) for (const p of slotsFor(ITEM[id])) if (ITEM[id].slot !== 'off') expect(score(wear(best, id, p).worn)).toBeLessThanOrEqual(top)
  })
  it('makes old chests hold more, the same every time', () => { const g = game({ loot: { 'b0-1': { items: ['antler'], gold: 0, at: 1 }, 'chest-3': { items: ['knight'], gold: 0, at: 1 } } }), o = ownedItems(g); expect([...o].filter(i => ITEM[i].realm === 0).sort()).toEqual(['antler', 'ha-wood', 'sh-wood']); expect([...o].filter(i => ITEM[i].rarity !== 'poor')).toHaveLength(5); expect([...ownedItems(g)]).toEqual([...o]) })
  it('has a weapon for each stance, and takes up the one a wave is weak to', () => {
    const g = having(['knight', 'bo-star', 'st-oak']), worn = ['knight', 'bo-star', 'st-oak'].reduce((x, i) => wear(x, i), g); expect(worn.worn).toEqual({ ...STARTER, weapon: 'knight', ranged: 'bo-star', magic: 'st-oak' })
    const v = view(worn, [], D); expect(v.stances.ranged.power).toBeGreaterThan(v.stances.melee.power * 1.1); for (const wave of [2, 5, 8]) { const x = view({ ...worn, run: { wave, part: 0 } }, [], D); expect(x.stance).toBe(weakAt(wave)); expect(x.sheet).toEqual(x.stances[weakAt(wave)].sheet) }
  })
  it('gives waves a weakness in threes, and the three bosses of a realm one each', () => {
    const l = Array.from({ length: 1050 }, (_, i) => weakAt(i + 1)); expect(new Set(l).size).toBe(3); for (let w = 1; w <= 1050; w += 10) { for (const k of [0, 3, 6]) expect(new Set(l.slice(w - 1 + k, w + 2 + k)).size).toBe(1); expect(new Set(l.slice(w - 1, w + 8)).size).toBe(3) }
    for (let r = 0; r < 7; r++) expect(new Set([1, 2, 3].map(n => weakAt((r * 3 + n) * 50))).size).toBe(3); expect(new Set([10, 20, 30, 40, 50].map(weakAt)).size).toBe(1)
  })
  it('makes the stances worth about the same for someone who has nothing', () => { const p = Object.values(view(game(), [], D).stances).map(x => x.power); expect(Math.max(...p) / Math.min(...p)).toBeLessThan(1.1) })
  it('finds a plain weapon first', () => { const [first] = open(game(), { id: 'chest-0', title: '', why: '', grade: 'chest' }, 1).loot['chest-0'].items; expect(ITEM[first]).toMatchObject({ rarity: 'common' }); expect(ARMS).toContain(ITEM[first].slot) })
  it('starts everyone in rags with a club, and leaves nobody without a weapon', () => {
    const g = game(); expect(g.worn).toEqual(STARTER); expect(rankOf(g.worn).name).toBe('Nobody'); for (const id of Object.values(STARTER)) { expect(ITEM[id].rarity).toBe('poor'); expect(ownedItems(g).has(id)).toBe(true) }
    const x = wear(having(['knight']), 'knight'); expect(takeOff(x, 'weapon').worn.weapon).toBe('club'); expect(begin(x, D, T0).worn).toEqual(x.worn)
  })
  it('makes every better quality clearly better, in any slot', () => { for (let i = 1; i < RARITIES.length; i++) for (const s of ['weapon', 'body', 'ring'] as const) { const [a, b] = [i - 1, i].map(n => itemPoints({ ...ITEM.rags, slot: s, rarity: RARITIES[n] })); expect(b / a).toBeGreaterThan(1.4) } })
  it('fills early chests with plain things and late ones with great ones', () => {
    const find = (from: number) => Array.from({ length: 60 }, (_, i) => open(game({ start: addDays(D, i) }), { id: `chest-${from + i % 3}`, title: '', why: '', grade: 'chest' }, 1)).flatMap(g => Object.values(g.loot).flatMap(l => l.items)).map(id => RARITIES.indexOf(ITEM[id].rarity)), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
    const early = find(0), late = find(45); expect(Math.max(...early)).toBeLessThan(3); expect(Math.min(...early)).toBeGreaterThan(0); expect(mean(late)).toBeGreaterThan(mean(early) + 1.5)
  })
  it('names an outfit by its quality', () => { const all = (q: string) => Object.fromEntries(POSITIONS.map(p => [p, ITEMS.find(i => slotsFor(i).includes(p) && i.rarity === q && (!i.two || q === 'legendary'))?.id])); expect(['common', 'uncommon', 'rare', 'legendary'].map(q => rankOf(all(q)).name)).toEqual(['Recruit', 'Fighter', 'Veteran', 'Legend']) })
  it('lets him keep the highest title an outfit gave him', () => {
    const all = (q: string) => Object.fromEntries(POSITIONS.map(p => [p, ITEMS.find(i => slotsFor(i).includes(p) && i.rarity === q && (!i.two || q === 'legendary'))?.id])), was = game({ worn: all('legendary') }), top = rankOf(was.worn).n
    const g = bank({ ...bank(was, T0 + HOUR).game, worn: all('common') }, T0 + 2 * HOUR).game; expect(g.title).toBe(top); expect(rankOf(g.worn, g.title)).toMatchObject({ name: 'Legend', next: 1 }); expect(rankOf(all('common'), 3)).toMatchObject({ name: 'Veteran', next: 0 })
    expect(bank(game(), T0 + HOUR).game.title).toBeUndefined(); expect(bank(game({ worn: all('rare') }), T0 + HOUR).game.title).toBe(3)
    for (const [x, y] of [[g, game({ acted: 9 })], [game({ acted: 9 }), g]]) expect(reconcile(x, y).title).toBe(top)
  })
  it('forgets the way of fighting that could once be picked', () => { const g = fillGame({ race: 'elf', path: 'bow' } as Partial<Game>); expect(g.race).toBe('elf'); expect('path' in g).toBe(false) })
})
describe('talents', () => {
  const lv = 40
  it('open row by row, stop at their limit and come back for free', () => {
    let g = game(); expect(canLearn(g, 'm-exec', lv)).toBe(false); expect(learn(g, 'm-might', 1)).toBe(g); for (let i = 0; i < 9; i++) g = learn(g, 'm-might', lv); expect(g.talents['m-might']).toBe(5); expect(canLearn(g, 'm-cleave', lv)).toBe(true); expect(canLearn(g, 'm-exec', lv)).toBe(false); expect(pointsLeft(g, lv)).toBe(34); expect(spent(forget(g))).toBe(0)
  })
  it('can spend themselves', () => { const g = learnAll(game(), lv); expect(pointsLeft(g, lv)).toBe(0); expect(PATHS.map(p => inPath(g, p))).toEqual([13, 13, 13]) })
  it('are twelve for each stance, each with a picture and an id of its own', () => {
    const all = PATHS.flatMap(p => p.talents); expect(PATHS.map(p => [p.id, p.talents.length])).toEqual(STANCES.map(s => [s.id, 12])); expect(new Set(all.map(t => t.id)).size).toBe(36); expect(new Set(all.map(t => t.name)).size).toBe(36)
    for (const t of all) expect(existsSync(`src/assets/items/${t.art}.webp`), t.art).toBe(true)
  })
  it('that build on another stand below it in the same tree, and wait for it', () => {
    for (const p of PATHS) for (const t of p.talents) if (t.after) { const a = p.talents.find(x => x.id === t.after)!; expect(a.tier).toBeLessThan(t.tier); const full = { ...game(), talents: Object.fromEntries(p.talents.filter(x => x.id !== a.id && x.id !== t.id).map(x => [x.id, x.max])) }; expect(canLearn(full, t.id, 60), t.id).toBe(false); expect(canLearn({ ...full, talents: { ...full.talents, [a.id]: 1 } }, t.id, 60), t.id).toBe(true) }
  })
  it('each make their own stance stronger, and only that one', () => {
    const g = game({ worn: { weapon: 'runeblade', ranged: 'bo-long', magic: 'st-moon' } as Game['worn'], loot: { 'chest-0': { items: ['runeblade', 'bo-long', 'st-moon'], gold: 0, at: 1, v: 2 } }, start: addDays(D, -60), days: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [addDays(D, -i), { e: 100, p: 0 }])), run: { wave: 90, part: 0 } }), by = (talents: Game['talents']) => powerOf(gather({ ...g, talents }, D)).might, was = by({})
    for (const p of PATHS) for (const t of p.talents) { if (t.kind === 'gold' || t.kind === 'surge') continue; const base = t.after ? Object.fromEntries(['m-over', 'r-double', 'a-bolt', 'a-chain'].map(x => [x, 1])) : {}, a = by(base), b = by({ ...base, [t.id]: t.max }); expect(b[p.id], t.id).toBeGreaterThan(a[p.id]); for (const o of PATHS) if (o !== p) expect(b[o.id], t.id).toBeCloseTo(a[o.id]) }
    const full = by(Object.fromEntries(PATHS.flatMap(p => p.talents.map(t => [t.id, t.max])))); for (const p of PATHS) expect(full[p.id] / was[p.id]).toBeLessThan(6)
  })
  it('do as much damage in the fight as the rules say', () => { for (const [k, n] of Object.entries(DMG)) expect(TUNING.talents.dmg[k as 'bolt'], k).toBe(n) })
  it('from the trees before 1.39 come back as points spent in the new ones, once', () => {
    const now = T0 + HOUR, days = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [addDays(D, -i), { e: 100, p: 0 }])), old = game({ days, start: addDays(D, -40), talents: { heavy: 5, keen: 3, iron: 2, mind: 1 } }), g = begin(old, D, now); expect(spent(g)).toBe(11); expect(isOld(g)).toBe(false); expect(begin(g, D, now)).toEqual(g); expect(spent(forget(g))).toBe(0)
    const poor = begin(game({ talents: { heavy: 5 } }), D, now); expect(isOld(poor)).toBe(false); expect(pointsLeft(poor, 1)).toBe(0)
  })
})
describe('two devices', () => { it('keep a side that only one of them knows about', () => { const a = game({ race: 'orc', acted: 1 }), b = game({ acted: 2 }), { days: _d, loot: _l, forge: _f, ...ra } = a, { days: _e, loot: _m, forge: _g, ...rb } = b; expect(reconcile(b, ra).race).toBe('orc'); expect(reconcile(a, rb).race).toBe('orc') }) })
describe('who you are', () => {
  const days = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(D, i), { e: 100, p: 0 }]))
  it('is chosen once, and changed only for a streak pause, whatever the level', () => {
    const g = become(game(), 'orc', 1); expect(g).toMatchObject({ race: 'orc' }); expect(become(g, 'elf', 1)).toBe(g); const high = { ...g, days: days(1200) }; expect(become(high, 'elf', 1)).toBe(high)
    const on = { ...g, ledger: { swap: { at: 1 }, x: { p: 1, at: 1 } } }; expect(become(on, 'orc', 1)).toBe(on); const e = become(on, 'elf', 1); expect(e).toMatchObject({ race: 'elf', remade: 1 }); expect(tokensOf(e, 'pause')).toBe(0); expect(become(e, 'orc', 1)).toBe(e)
  })
  it('is changed once for free by whoever played before the six new peoples came, and by nobody who starts now', () => {
    const old = game({ race: 'orc', ledger: { x: { p: 1, at: 1 } } }), e = become(old, 'stoneborn', 5, 'f'); expect(freeSwap(old)).toBe(true); expect(e).toMatchObject({ race: 'stoneborn', as: 'f', remade: 1 }); expect(tokensOf(e, 'pause')).toBe(1); expect(freeSwap(e)).toBe(false)
    const paid = become(e, 'troll', 6); expect(paid).toMatchObject({ race: 'troll', remade: 2 }); expect(tokensOf(paid, 'pause')).toBe(0); expect(become(paid, 'elf', 7)).toBe(paid)
    expect(become(old, 'orc', 5)).toBe(old); expect(freeSwap(turn(old, 'f', 5))).toBe(true); expect(freeSwap(toldSwap(old, 5))).toBe(true); expect(freeSwap(become(game(), 'elf', 1))).toBe(false); expect(freeSwap(game())).toBe(false)
    // Used on one phone, it is used on the other as well.
    expect(reconcile(game({ race: 'orc', acted: 9 }), { ...e, acted: 2 })).toMatchObject({ race: 'stoneborn', as: 'f' }); expect(freeSwap({ ...old, ledger: { ...old.ledger, ...e.ledger } })).toBe(false)
  })
  it('is a man or a woman, changed for a streak shield, and only to look at', () => {
    const g = { ...become(game(), 'orc', 1, 'f'), ledger: { swap: { at: 1 }, x: { s: 1, at: 1 } } }, m = turn(g, 'm', 5); expect(g.as).toBe('f'); expect(m).toEqual({ ...g, as: 'm', turned: 1, ledger: { ...g.ledger, 'turn-1': { s: -1, at: 5 } } }); expect(tokensOf(m, 'shield')).toBe(0); expect(turn(m, 'f', 6)).toBe(m); expect(turn(g, 'f', 6)).toBe(g); expect(layersOf(gather(m, D), 1)).toEqual(layersOf(gather(g, D), 1)); expect(become(game(), 'ogre', 1).as).toBe('f')
    expect(reconcile({ ...m, acted: 2 }, { ...g, acted: 1 }).as).toBe('m')
    const paid = game({ race: 'elf', as: 'f', remade: 1, acted: 1 }); expect(reconcile(game({ race: 'orc', as: 'm', acted: 9 }), paid)).toMatchObject({ race: 'elf', as: 'f' })
  })
  it('is asked once for free whether he is a man or a woman, when there was no choice before', () => {
    const old = game({ race: 'orc', ledger: { swap: { at: 1 }, x: { s: 1, at: 1 } } }), f = turn(old, 'f', 5); expect(freeTurn(old)).toBe(true); expect(f).toMatchObject({ as: 'f', turned: 1 }); expect(tokensOf(f, 'shield')).toBe(1); expect(freeTurn(f)).toBe(false); expect(tokensOf(turn(f, 'm', 6), 'shield')).toBe(0); expect(freeTurn(become(game(), 'orc', 1))).toBe(false)
  })
  it('keeps man or woman where it was paid for, whichever device was used last, and another people brings it along', () => {
    const g = game({ race: 'orc', as: 'm', acted: 9, ledger: { swap: { at: 1 }, x: { s: 2, p: 1, at: 1 } } }), f = { ...turn(g, 'f', 5), acted: 2 }; for (const [x, y] of [[g, f], [f, g]]) expect(reconcile(x, y)).toMatchObject({ as: 'f', turned: 1 })
    const both = turn({ ...g }, 'f', 7); expect(tokensOf({ ...f, ledger: { ...f.ledger, ...both.ledger } }, 'shield')).toBe(1)
    const e = become(g, 'elf', 8, 'f'); expect(tokensOf(e, 'shield')).toBe(2); expect(tokensOf(e, 'pause')).toBe(0); expect(reconcile(f, e)).toMatchObject({ race: 'elf', as: 'f', remade: 1 })
  })
  it('costs one pause when two devices both change it', () => { const g = game({ race: 'orc', ledger: { swap: { at: 1 }, x: { p: 2, at: 1 } } }), a = become(g, 'elf', 5), b = become(g, 'dwarf', 9); expect(tokensOf({ ...a, ledger: { ...a.ledger, ...b.ledger } }, 'pause')).toBe(1) })
  it('stays changed when an older device was used last', () => { const old = game({ race: 'orc', acted: 9 }), now = game({ race: 'elf', remade: 1, acted: 2 }); for (const [x, y] of [[old, now], [now, old]]) expect(reconcile(x, y)).toMatchObject({ race: 'elf', remade: 1 }) })
})
describe('peoples', () => { it('keep the hero of someone who was an ogre, now a dark elf', () => { expect(raceOf('ogre')).toMatchObject({ name: 'Dark elf', side: 'maw' }) }); it('are worth about the same', () => { const p = RACES.map(r => view(game({ race: r.id }), [], D).power); expect(Math.max(...p) / Math.min(...p)).toBeLessThan(1.05) }) })

// The guard rail for every change to a number: a month of play has to stay inside these bounds. Look at the values before moving them.
describe('balance', () => {
  function month(keep: number, kinds: Kind[], days = 30) {
    const done: Record<string, Deed[]> = {}; let g = game(), n = 0
    for (let i = 0; i < days; i++) {
      const d = addDays(D, i), t = midnight(d).getTime() + 20 * HOUR; done[d] = kinds.map((k, j) => ({ id: `${k}${j}`, name: k, kind: k, part: (n += keep) >= 1 ? (n--, 1) : 0, extra: false }))
      g = settle(bank(g, t).game, x => done[x] ?? [], d, t); for (const r of view(g, [], d).rewards) g = open(g, r, t); g = trainAll(wearBest(learnAll(g, view(g, [], d).level), d))
    }
    return view(g, [], addDays(D, days - 1))
  }
  const all: Kind[] = ['gym', 'stretch', 'move', 'food', 'focus', 'water', 'rest']
  it('rewards habits far more than time', () => { const full = month(1, all), half = month(.5, all), none = month(0, all); expect(full.wave).toBeGreaterThan(550); expect(full.wave).toBeLessThan(1000); expect(half.wave / full.wave).toBeGreaterThan(.55); expect(half.wave / full.wave).toBeLessThan(.9); expect(none.wave).toBeLessThan(170) })
  it('treats a reader and a lifter alike', () => { const a = month(1, ['focus']), b = month(1, ['gym']), c = month(1, ['rest', 'water']); const w = [a.wave, b.wave, c.wave]; expect(Math.max(...w) / Math.min(...w)).toBeLessThan(1.2) })
  it('moves the weapon of an old hero to the stance it is for, with its upgrades', () => {
    const old = game({ rules: 3, worn: { ...STARTER, weapon: 'bo-wind', ranged: undefined, magic: undefined }, forge: { 'bo-wind': 6 }, loot: { 'chest-0': { items: ['bo-wind', 'st-ember', 'knight'], gold: 0, at: 1, v: 3 } } }), n = begin(old, D, T0)
    expect(n.worn).toMatchObject({ ranged: 'bo-wind', magic: 'st-ember' }); expect(ITEM[n.worn.weapon!]).toMatchObject({ slot: 'weapon', rarity: 'epic' }); expect(n.loot.stances.items).toEqual([n.worn.weapon]); for (const a of ARMS) expect(forgeOf(n, n.worn[a]!)).toBe(6)
    expect(begin({ ...n, worn: { ...n.worn, weapon: 'bo-wind' } }, D, T0).worn).toEqual(n.worn); expect(begin(game({ rules: 3 }), D, T0).loot).toEqual({})
  })
  it('keeps the sheet readable', () => { const s = month(1, all).sheet; for (const a of Object.values(s.attr)) { expect(a).toBeGreaterThan(60); expect(a).toBeLessThan(900) } })
  it('carries an old hero over without a step back', () => {
    const days = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [addDays(D, i), { e: 100, p: 1, k: { focus: 100 } }])), d = addDays(D, 5), old = fillGame({ start: D, at: T0, days, gold: 200, run: { wave: 150, part: 0 }, worn: { weapon: 'runeblade', head: 'antler' }, loot: { 'chest-0': { items: ['runeblade'], gold: 1, at: 1 }, 'chest-1': { items: ['knight'], gold: 1, at: 1 }, 'chest-2': { items: ['shadow'], gold: 1, at: 1 }, 'b0-1': { items: ['antler'], gold: 1, at: 1 }, 'b0-2': { items: ['bark'], gold: 1, at: 1 } } })
    const n = begin(old, d, T0); expect(n.run).toEqual(old.run); expect(n.gold).toBe(200); expect(n.worn.weapon).toBe('runeblade'); expect([n.worn.ranged, n.worn.magic]).toEqual(['bo-long', 'st-moon']); expect(view(n, [], d).stances.melee.power).toBeGreaterThan(view(old, [], d).stances.melee.power); expect(Object.keys(n.worn).length).toBeGreaterThan(5); expect(view(n, [], d).power).toBeGreaterThan(view(old, [], d).power); expect(begin(n, d, T0)).toBe(n)
  })
})
