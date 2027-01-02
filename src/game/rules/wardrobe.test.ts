import { describe, expect, it } from 'vitest'
import { blankGame, reconcile, roll, view } from './game'
import { gather, powerOf } from './layers'
import { HUNTED, ITEMS, STARTER } from './items'
import { chaseAll } from './chase'
import { artEffort } from './artifact'
import { firstOath } from './oath'
import { held, poses } from './stances'
import { readWorn } from './standing'
import { bookOf } from './book'
import { BARE, chosen, disguised, dress, inKit, joinLooks, keep, looked, looksFor, lookOf, noteLooks, plain, REAL, seenAt, wearKit } from './wardrobe'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const D = '2026-12-20', NOW = Date.UTC(2026, 11, 20), all = ITEMS.map(i => i.id)
const hero = (items: string[] = all, more: Partial<Game> = {}): Game => ({ ...blankGame(), start: '2026-12-01', at: NOW, worn: { ...STARTER, weapon: 'knight', head: 'visor', off: 'of-plank' }, loot: { x: { items, gold: 0, at: 1, v: 3 } }, ...more })
const power = (g: Game) => powerOf(gather(g, D)).power
const sworn = { ...firstOath(), kind: 'bow', step: 2, done: { blade: { name: 3, at: 1 } } }
describe('the wardrobe', () => {
  it('shows what he wears until something is chosen', () => { const g = hero(); expect(lookOf(g)).toBe(g.worn); expect(disguised(g)).toBe(false); expect(chosen(g, 'head')).toBeUndefined(); expect(plain(g)).toBe(g) })
  it('puts any found item over the gear, and his Power never moves', () => {
    const g = hero(), n = dress(dress(dress(g, 'head', 'crown'), 'weapon', 'dragon'), 'back', BARE); expect(lookOf(n)).toMatchObject({ head: 'crown', weapon: 'dragon' }); expect(n.worn).toBe(g.worn); expect(power(n)).toBe(power(g)); expect(view(n, [], D).sets).toEqual(view(g, [], D).sets)
    expect(held(lookOf(n), 'melee').off).toBeUndefined(); expect(held(lookOf(g), 'melee').off).toBe('of-plank'); expect(readWorn(lookOf(n))).toEqual(lookOf(n)); expect(lookOf(plain(n))).toBe(n.worn)
  })
  it('only takes what was found, where it fits, and hides no more than helmet, shoulders and cape', () => {
    const g = hero(['crown']); expect(dress(g, 'weapon', 'dragon')).toBe(g); expect(dress(g, 'body', 'crown')).toBe(g); expect(dress(g, 'body', BARE)).toBe(g); expect(dress(g, 'head', REAL)).toBe(g); expect(dress(g, 'ring1', 'ri-copper')).toBe(g); expect(seenAt(dress(g, 'head', BARE), 'head')).toBeUndefined(); expect(chosen(dress(g, 'head', BARE), 'head')).toBe(BARE); expect(dress(dress(g, 'head', BARE), 'head').looks!.on).toEqual({})
    expect(lookOf({ ...g, looks: { on: { head: 'nonsense', legs: 'crown', magic: 'oa-staff-3' } } })).toBe(g.worn)
  })
  it('offers every shape of an Oath Weapon that was forged, and lets it grow while nothing else is chosen', () => {
    const g = hero(all, { oath: sworn }), ids = (s: 'weapon' | 'ranged' | 'magic') => looksFor(g, new Set(all), s).filter(x => x.id.startsWith('oa-')).map(x => x.id); expect(ids('weapon')).toEqual(['oa-blade-3', 'oa-blade-2', 'oa-blade-1']); expect(ids('ranged')).toEqual(['oa-bow-1']); expect(ids('magic')).toEqual([])
    expect(lookOf(g).oath).toBe('blade-3-3 bow-1'); expect(lookOf(dress(g, 'weapon', 'oa-blade-1')).oath).toBe('blade-1 bow-1'); expect(dress(g, 'ranged', 'oa-bow-2')).toBe(g)
    const own = dress(g, 'weapon'); expect(own.looks!.on.weapon).toBe(REAL); expect(held(lookOf(own), 'melee').weapon).toBe('knight'); const back = dress(own, 'weapon', 'oa-blade-3'); expect(back.looks!.on).toEqual({}); expect(lookOf(back)).toEqual(lookOf(g)); expect(poses(lookOf(back))).toBe('melee'); expect(lookOf(plain(g))).toBe(g.worn)
  })
  it('counts an artifact weapon as what he wears, and keeps its aura under another look', () => {
    const g = hero(all, { oath: sworn, artifact: { kind: 'axe', from: -artEffort(24), at: 1, tree: {} } }); expect(lookOf(g)).toMatchObject({ artifact: 'axe-3', oath: 'bow-1' }); expect(held(lookOf(g), 'melee').weapon).toBe('aw-axe-3'); expect(chosen(g, 'weapon')).toBeUndefined(); expect(looksFor(g, new Set(all), 'weapon').slice(0, 4).map(x => x.id)).toEqual(['aw-axe-3', 'aw-axe-2', 'aw-axe-1', 'oa-blade-3'])
    const n = dress(g, 'weapon', 'dragon'), h = held(lookOf(n), 'melee'); expect(h).toMatchObject({ weapon: 'dragon', aura: 'aw-axe-3' }); expect(held(lookOf(n), 'ranged')).not.toHaveProperty('aura'); expect(power(n)).toBe(power(g)); expect(readWorn(lookOf(n))).toEqual(lookOf(n)); expect(held(lookOf(dress(g, 'weapon', 'oa-blade-2')), 'melee').weapon).toBe('oa-blade-2')
    const young = dress(g, 'weapon', 'aw-axe-1'); expect(held(lookOf(young), 'melee').weapon).toBe('aw-axe-1'); expect(dress(g, 'weapon', 'aw-axe-4')).toBe(g); expect(dress(g, 'weapon', 'aw-bow-1')).toBe(g); expect(dress(n, 'weapon', 'aw-axe-3').looks!.on).toEqual({}); expect(dress(n, 'weapon').looks!.on).toEqual({})
    const bare = plain(n); expect(held(lookOf(bare), 'melee').weapon).toBe('aw-axe-3'); expect(disguised(bare)).toBe(false); const kit = keep(young, 0), other = { ...kit, artifact: { ...kit.artifact!, kind: 'bow' } }; expect(held(lookOf(other), 'melee').weapon).toBe('oa-blade-3'); expect(held(lookOf(other), 'ranged').weapon).toBe('aw-bow-3')
  })
  it('keeps an Oath Weapon hidden that was hidden before there was a wardrobe', () => {
    const g = hero(all, { oath: { ...sworn, hide: 1 } }); expect(lookOf(g)).toBe(g.worn); const n = dress(g, 'head', 'crown'); expect(n.oath!.hide).toBeUndefined(); expect(lookOf(n)).toEqual({ ...g.worn, head: 'crown' }); expect(lookOf(dress(g, 'weapon', 'oa-blade-3')).oath).toBe('blade-3-3')
  })
  it('keeps outfits as they were seen, whatever he wears later', () => {
    const g = keep(dress(hero(), 'back', BARE), 1); expect(inKit(g, 1)).toBe(true); const later = { ...plain(g), worn: { ...g.worn, head: 'crown', back: 'wings' } }; expect(inKit(later, 1)).toBe(false); const on = wearKit(later, 1); expect(inKit(on, 1)).toBe(true); expect(lookOf(on)).toMatchObject({ head: 'visor' }); expect(lookOf(on).back).toBeUndefined(); expect(wearKit(g, 0)).toBe(g); expect(keep(g, T.wardrobe.outfits)).toBe(g)
  })
  it('brings a bonus at each mark, which stays', () => {
    const f = (g: Game) => gather(g, D), few = hero(all.slice(0, Math.ceil((ITEMS.length + HUNTED.length) / 4))), g = noteLooks(f(few)); expect(g.looks!.mark).toBe(25); expect(noteLooks(f(g))).toBe(g); expect(looked(g, 'push')).toBe(.05); expect(looked(g, 'chest')).toBe(.15); expect(looked(g, 'all')).toBe(0)
    const top = noteLooks(f(chaseAll(hero(all, { dig: { from: 0, spent: 0, floor: 1, open: 0, stones: {} }, grove: { trees: [], heart: 0, totems: {}, felled: 0 }, water: { from: 0, spent: 0, log: {} } }), true))), lost = { ...top, finds: undefined, loot: {}, dig: null, grove: null, water: null }; expect(top.looks!.mark).toBe(100); expect(noteLooks(f(lost))).toBe(lost); expect(power(top)).toBeGreaterThan(power(hero())); expect(power(top) / power({ ...top, looks: null })).toBeLessThan(1.3)
    const chest = { id: 'chest-4', title: '', why: '', grade: 'chest' as const }; expect(roll(chest, g, NOW).gold).toBeCloseTo(roll(chest, few, NOW).gold * 1.15); const title = bookOf(lost, view(lost, [], D)).titles.find(t => t.id === 'wardrobe')!; expect(title.at).toBe(title.of)
  })
  it('joins two devices: the last choice, every outfit and the higher mark', () => {
    const a = { on: { head: 'crown' }, kits: [null, { head: 'hood' }], mark: 10 }, b = { on: {}, kits: [{ head: 'visor' }], mark: 25 }, j = joinLooks(a, b)!; expect(j.on).toEqual(a.on); expect(j.mark).toBe(25); expect(j.kits!.slice(0, 3)).toEqual([{ head: 'visor' }, { head: 'hood' }, null]); expect(joinLooks(null, b)).toBe(b)
    const x = hero(all, { looks: a, acted: 5 }), y = hero(all, { looks: b, acted: 9 }); expect(reconcile(x, y).looks!.on).toEqual({}); expect(reconcile(y, x).looks).toEqual(reconcile(x, y).looks)
  })
})
