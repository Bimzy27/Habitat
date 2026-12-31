import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { canPay, FORMS, formCost, HOME, LAST, stockIn } from './evolve'
import { blankGame, reconcile } from './game'
import { gather, powerOf } from './layers'
import { evolve, evolveAll, joinPets, lookOfPet, petOf, PETS, worthOf } from './pets'
import { foundIn } from './spoils'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const DAY = '2026-06-10', P = T.pets, MUCH = Array.from({ length: LAST + 1 }, () => 1e5)
const hero = (e: number[] | null = MUCH, form = 0, fed = 1000): Game => ({ ...blankGame(), start: '2026-06-01', at: Date.parse('2026-06-10T12:00:00Z'), hunt: e && { ...blankGame().hunt, e }, pets: { from: 0, pal: 'boar', own: Object.fromEntries(PETS.map((p, i) => [p.id, { at: i + 1, n: 0, fed, ...(form && { form }) }])) } } as Game)
const k = (g: Game, level = 60) => ({ ...gather(g, DAY), level })

describe('greater forms', () => {
  it('asks each pet for the spoils of a realm of its own, and all of them for the last one', () => {
    expect(new Set(Object.values(HOME)).size).toBe(PETS.length); expect(Object.values(HOME)).not.toContain(LAST)
    for (const p of PETS) { expect(formCost(p.id, 1).map(c => c.realm)).toEqual([HOME[p.id]]); expect(formCost(p.id, FORMS).map(c => c.realm)).toEqual([HOME[p.id], LAST]) }
  })
  it('takes spoils and a level, and nothing goes without them', () => {
    const none = hero(MUCH.map(() => 0)); expect(evolve(k(none), 'boar')).toBe(none); expect(evolveAll(k(hero(null))).pets!.own.boar.form).toBeUndefined()
    const young = hero(MUCH, 0, 0); expect(petOf(k(young), 'boar').next!.can).toBe(false); expect(evolve(k(young), 'boar')).toBe(young)
    const g = hero(), was = stockIn(g, 0), n = evolve(k(g), 'boar'); expect(n.pets!.own.boar.form).toBe(1); expect(was - stockIn(n, 0)).toBe(formCost('boar', 1)[0].n); expect(foundIn(n, 0)).toBe(foundIn(g, 0)); expect(stockIn(n, 1)).toBe(stockIn(g, 1))
  })
  it('never spends the same spoils twice', () => {
    let e = 0; while (foundIn(hero(MUCH.map((_, i) => i === 0 ? e : 0)), 0) < P.forms[0].own) e += 10
    const g = hero(MUCH.map((_, i) => i === 0 ? e : 0)), n = evolve(k(g), 'boar'); expect(n.pets!.own.boar.form).toBe(1); expect(canPay(n, formCost('boar', 1))).toBe(false); expect(stockIn(n, 0)).toBeLessThan(P.forms[0].own)
  })
  it('ends with the last form, and keeps level, collar and treats', () => {
    const g = hero(), n = evolveAll(k(g)); for (const p of PETS) { const a = petOf(k(g), p.id), b = petOf(k(n), p.id); expect(b.form).toBe(FORMS); expect(b.next).toBeNull(); expect(b.level).toBe(a.level); expect(b.counts).toBeCloseTo(a.counts * P.help[FORMS]) } expect(evolveAll(k(n))).toBe(n)
  })
  it('helps more with each form, and never raises Power or an attribute', () => {
    for (let f = 1; f <= FORMS; f++) expect(worthOf(5, false, 0, f)).toBeGreaterThan(worthOf(5, false, 0, f - 1))
    const a = powerOf(k(hero())), b = powerOf(k(hero(MUCH, FORMS))); expect(b.power).toBe(a.power); expect(b.sheet).toEqual(a.sheet); expect(b.gold).toBeGreaterThan(a.gold)
  })
  it('keeps the greater form when two devices meet', () => {
    const a = hero(MUCH, 1), b = hero(MUCH, 2); expect(joinPets(a.pets, b.pets)!.own.boar.form).toBe(2); expect(joinPets(b.pets, a.pets)!.own.boar.form).toBe(2); expect(reconcile({ ...a, acted: 2 }, { ...b, acted: 1 }).pets!.own.mole.form).toBe(2)
  })
  it('has a painting for every form', () => { for (const p of PETS) for (let f = 1; f <= FORMS; f++) { const id = lookOfPet(p.id, f); expect(existsSync(`src/assets/items/pet-${id}.webp`), id).toBe(true); for (let i = 0; i < 6; i++) expect(existsSync(`src/assets/pieces/pet-${id}-${i}.webp`), `${id}-${i}`).toBe(true) } })
})
