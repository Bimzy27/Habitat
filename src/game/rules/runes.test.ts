import { describe, expect, it } from 'vitest'
import { formCost, stockIn } from './evolve'
import { blankGame, fillGame, reconcile, view, wear } from './game'
import { ITEMS, REALMS } from './items'
import { gather } from './layers'
import { attune, DOES, joinRunes, learntIn, runeOn, RUNES, runesOf, runeWorth } from './runes'
import { attuneAll, castIn, SPELLS, spellsOf, worthAt } from './spells'
import { foundIn } from './spoils'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import type { School } from './stats'

const DAY = '2026-06-30', R = T.runes, NOW = Date.parse(DAY + 'T12:00:00Z')
const at = (level: number) => Object.fromEntries(SPELLS.map(s => [s.id, level - 1]))
const hero = (o: Partial<Game> = {}, e = 1e5): Game => { const g = { ...blankGame(), start: '2026-06-01', at: NOW, run: { wave: 60, part: 0 }, hunt: { e: REALMS.map(() => e) }, spells: at(15), days: Object.fromEntries(Array.from({ length: 29 }, (_, i) => [`2026-06-${String(i + 1).padStart(2, '0')}`, { e: 100, p: 500, b: 100 }])), loot: Object.fromEntries(ITEMS.map((x, i) => [`t${i}`, { at: NOW, items: [x.id], gold: 0, gems: 0, relic: null }])), ...o } as unknown as Game; return wear(g, 'dawn') }
const by = (g: Game, school: School, id = 'cleave') => attune(g, id, 15, school)

describe('elements for spells', () => {
  it('open with the level of a spell, once there are spoils in the world', () => { expect(runesOf(hero(), 'cleave', R.level - 1)).toBeNull(); expect(runesOf(hero(), 'cleave', R.level)).toHaveLength(RUNES.length); expect(runesOf({ ...hero(), hunt: null } as Game, 'cleave', 20)).toBeNull(); const g = hero(); expect(attune(g, 'cleave', R.level - 1, 'fire')).toBe(g) })
  it('have every magic of the realms, each good for something else', () => { expect([...RUNES].sort()).toEqual([...new Set(REALMS.map(r => r.school))].sort()); expect(new Set(RUNES.map(r => DOES[r])).size).toBe(RUNES.length) })
  it('cost spoils of a realm with that magic, once, and change for free after that', () => {
    const g = hero(), a = by(g, 'nature'); expect(runeOn(a, 'cleave')).toBe('nature'); expect(stockIn(g, 0) - stockIn(a, 0)).toBe(R.cost); expect(foundIn(a, 0)).toBe(foundIn(g, 0))
    const b = by(a, 'arcane'), c = by(b, 'nature'); expect(runeOn(c, 'cleave')).toBe('nature'); expect(learntIn(c, 'cleave').sort()).toEqual(['arcane', 'nature']); expect(REALMS.map((_, i) => stockIn(c, i))).toEqual(REALMS.map((_, i) => stockIn(b, i))); expect(by(c, 'nature')).toBe(c)
  })
  it('take from the realm he has most of, and nothing without spoils', () => {
    const two = hero({ hunt: { e: REALMS.map((_, i) => i === 4 ? 1e5 : 0) } as Game['hunt'] }); expect(by(two, 'frost').runes!.cleave.all).toEqual([4]); expect(by(two, 'fire')).toBe(two); const none = hero({}, 0); expect(attuneAll(gather(none, DAY)).runes).toBeUndefined()
  })
  it('share the spoils with the pets', () => { const own = { boar: { at: 1, n: 0, fed: 0, form: 1 } }, g = hero(), p = hero({ pets: { from: 0, pal: 'boar', own } } as Partial<Game>); expect(stockIn(g, 0) - stockIn(by(p, 'nature'), 0)).toBe(R.cost + formCost('boar', 1)[0].n) })
  it('make him stronger where they say, in their own stance only, and never outweigh the spell', () => {
    const g = hero(), was = view(g, [], DAY); for (const r of RUNES) { const v = view(by(g, r), [], DAY), more = (r === 'shadow' ? v.stances.melee.boss > was.stances.melee.boss : v.stances.melee.power > was.stances.melee.power); expect(more, r).toBe(true); expect(v.stances.magic.power).toBe(was.stances.magic.power); for (const s of SPELLS) for (const l of [10, 25]) expect(runeWorth(r, Math.floor(l / 5)) / T.spells.kinds[DOES[r]]).toBeLessThan(worthAt(s, l) / T.spells.kinds[s.kind] / 2) }
    const all = view(attuneAll(gather(g, DAY)), [], DAY); expect(all.spells.every(s => s.rune)).toBe(true); expect(all.power / was.power).toBeGreaterThan(1.02); expect(all.power / was.power).toBeLessThan(1.4)
  })
  it('reach the fight, and the page', () => { const g = by(hero(), 'frost'); expect(castIn(gather(g, DAY), 'melee').find(s => s.id === 'cleave')!.el).toBe('frost'); expect(spellsOf(gather(g, DAY)).find(s => s.spell.id === 'cleave')!.rune).toBe('frost') })
  it('are kept from both devices, and old saves have none', () => {
    const a = by(hero(), 'fire'), b = by(by(hero(), 'frost'), 'nature'), j = joinRunes(a.runes, b.runes)!; expect(j.cleave.on).toBe('fire'); expect(learntIn({ runes: j }, 'cleave').sort()).toEqual(['fire', 'frost', 'nature']); expect(joinRunes(b.runes, a.runes)!.cleave.all).toEqual(j.cleave.all)
    expect(runeOn(reconcile({ ...a, acted: 2 }, { ...b, acted: 1 }) as Game, 'cleave')).toBe('fire'); expect(fillGame(blankGame()).runes).toBeUndefined(); expect(runeOn({ runes: { cleave: { on: 'gibberish', all: [99] } } }, 'cleave')).toBeNull()
  })
})
