import type { Rarity } from './types'
import type { Stance } from './stances'
import { worth, type Procs } from './procs'
import { tr } from '../../lib/words'

/**
 * The stat system of a classic fantasy MMO, set up like World of Warcraft: Forever: five attributes feed everything else.
 * Strength 2 attack power. Agility attack power, 2 armor, crit and dodge. Stamina 15 health a point above 20.
 * Intellect 15 mana, spell crit, and spell power for a Spellblade. Spirit regeneration.
 * This file only does the sums. Where the points come from is in layers.ts.
 */
export type Attr = 'str' | 'agi' | 'sta' | 'int' | 'spi'
export type School = 'arcane' | 'fire' | 'frost' | 'nature' | 'shadow'
export type StatKey = Attr | School | 'ap' | 'sp' | 'heal' | 'crit' | 'hit' | 'exp' | 'def' | 'dodge' | 'parry' | 'block' | 'armor' | 'hp5' | 'mp5' | 'skill' | 'dps'
export type Stats = Partial<Record<StatKey, number>>
export const ATTRS: Attr[] = ['str', 'agi', 'sta', 'int', 'spi']
export const SCHOOLS: School[] = ['arcane', 'fire', 'frost', 'nature', 'shadow']
/** The five kinds of magic. */
export const SCHOOL: Record<School, string> = { arcane: tr('Arcane'), fire: tr('Fire'), frost: tr('Frost'), nature: tr('Nature'), shadow: tr('Shadow') }
export const STAT: Record<StatKey, string> = {
  str: tr('Strength'), agi: tr('Agility'), sta: tr('Stamina'), int: tr('Intellect'), spi: tr('Spirit'), ap: tr('Attack Power'), sp: tr('Spell Power'), heal: tr('Healing Power'), crit: tr('Critical Strike'), hit: tr('Hit'), exp: tr('Expertise'), def: tr('Defense'),
  dodge: tr('Dodge'), parry: tr('Parry'), block: tr('Block'), armor: tr('Armor'), hp5: tr('Health per 5 sec'), mp5: tr('Mana per 5 sec'), skill: tr('Weapon Skill'), dps: tr('Damage per second'), arcane: tr('Arcane Resistance'), fire: tr('Fire Resistance'), frost: tr('Frost Resistance'), nature: tr('Nature Resistance'), shadow: tr('Shadow Resistance')
}
export const add = (a: Stats, b: Stats, k = 1): Stats => { const n = { ...a }; for (const q in b) n[q as StatKey] = (n[q as StatKey] ?? 0) + b[q as StatKey]! * k; return n }

/** Percentages that talents and other systems add on top. */
export interface Mods { attr: Record<Attr, number>; all: number; off: number; tough: number; rec: number; boss: number; crit: number; hit: number; dodge: number; guard: number; /** what talents set loose in one stance */ procs?: Procs }
export const noMods = (): Mods => ({ attr: { str: 1, agi: 1, sta: 1, int: 1, spi: 1 }, all: 1, off: 1, tough: 1, rec: 1, boss: 1, crit: 0, hit: 0, dodge: 0, guard: 0 })

/** What the character sheet shows. Chances are fractions. */
export interface Sheet {
  attr: Record<Attr, number>; health: number; mana: number
  dps: number; ap: number; sp: number; heal: number; crit: number; spellCrit: number; hit: number; miss: number; missBoss: number; expertise: number; skill: number
  armor: number; absorb: number; defense: number; dodge: number; parry: number; block: number; blockValue: number; hp5: number; mp5: number
  resist: Record<School, number>; resisted: Record<School, number>
}
// A rating gives less and less the more there is of it, and never passes its ceiling. A higher level needs more rating for the same chance.
const rise = (x: number, half: number, top: number) => top * x / (x + half)
const half = (level: number) => 60 + 6 * level

/**
 * Turns attributes and ratings into the sheet and one number, Power. Damage, toughness and recovery are added up, so no
 * attribute is worth more than another and no kind of habit is the right one. Power rises with the cube of that sum, so the
 * sheet keeps numbers a person can read while Power can grow for years.
 */
const SCALE = 3, asPower = (score: number) => 100 * (score / 100) ** SCALE
export function derive(raw: Stats, m: Mods, level: number, o: { shield: boolean; school: School; stance: Pick<Stance, 'lean' | 'ap' | 'sp'> }): { sheet: Sheet; power: number; boss: number } {
  const g = (k: StatKey) => raw[k] ?? 0, attr = Object.fromEntries(ATTRS.map(a => [a, g(a) * m.attr[a] * m.all])) as Record<Attr, number>, { str, agi, sta, int, spi } = attr, h = half(level)
  const crit = .05 + m.crit + rise(g('crit') + agi * .15, h, .4), spellCrit = .05 + m.crit + rise(g('crit') + int * .15, h, .4)
  const hit = m.hit + rise(g('hit') + g('skill') * 2, h / 3, .1), expertise = rise(g('exp') + g('skill') * 2, h / 3, .1), miss = Math.max(0, .05 - hit), missBoss = Math.max(0, .09 - hit)
  const defense = level * 5 + g('def'), dodge = .05 + m.dodge + rise(g('dodge') + g('def') * .3 + agi * .15, h, .25), parry = .05 + m.guard + rise(g('parry') + g('def') * .3 + str * .05, h, .15), block = o.shield ? .05 + m.guard + rise(g('block') + g('def') * .3, h, .25) : 0
  const armor = 2 * agi + g('armor') * m.tough, absorb = Math.min(.75, armor / (armor + 400 + 85 * level)), resisted = Object.fromEntries(SCHOOLS.map(k => [k, rise(g(k), h / 2, .75)])) as Record<School, number>
  // Three pillars. Each attribute gives one point in all, split over what it does. The way he fights makes some count for more and others for less.
  const w = o.stance.lean
  const luck = { crit: (crit + spellCrit) / 2, dodge, parry }, plain = m.procs ? worth(m.procs, luck) : { hits: 1 + luck.crit, crits: 0 }, lone = m.procs ? worth(m.procs, luck, true) : plain
  const swing = (missing: number, foe: number, w = plain) => w.hits * (1 - missing) * (1 - Math.max(0, foe - expertise)), base = 1.05 * .95 * .95
  const off = (str * w.str + .5 * agi * w.agi + .8 * int * w.int + .5 * o.stance.ap * g('ap') * m.all + .8 * o.stance.sp * g('sp') * m.all + g('dps') * m.all) * m.off, guard = 1 / ((1 - dodge) * (1 - parry) * (1 - block * .35) * (1 - absorb * .7) * (1 - resisted[o.school] * .3))
  const tough = (.5 * agi * w.agi + sta * w.sta) * m.tough * (guard * .9025) ** .35, rec = (.2 * int * w.int + spi * w.spi + (g('hp5') + g('mp5') + .5 * g('heal')) * m.all) * m.rec
  // Health that comes back with every hit, or with the critical ones.
  const back = (w: typeof plain) => 1 + (m.procs?.siphon ?? 0) + (m.procs?.thirst ?? 0) * w.crits, hard = tough * (1 + (m.procs?.frost ?? 0) * .5)
  const power = Math.round(asPower(off * swing(miss, .05) * back(plain) / base + hard + rec)), boss = asPower(off * swing(missBoss, .115, lone) * back(lone) / (1.05 * .91 * .885) + hard + rec) * m.boss
  const ap = 2 * str + agi + g('ap') * m.all, sp = int + (g('sp') + g('heal') / 3) * m.all, weapon = 2 + level * .3 + g('dps') * 1.6
  return {
    power, boss, sheet: {
      attr, health: Math.round(60 + Math.min(20, sta) + Math.max(0, sta - 20) * 15 + level * 12), mana: Math.round(60 + int * 15), dps: (weapon * m.all ** .5 + ap / 14 + sp / 14) * m.off * swing(miss, .05), ap, sp, heal: int + (g('heal') + g('sp')) * m.all, crit, spellCrit, hit, miss, missBoss, expertise, skill: level * 5 + g('skill'),
      armor, absorb, defense, dodge, parry, block, blockValue: Math.round(o.shield ? str / 20 + armor * .02 : 0), hp5: (spi * .5 + g('hp5') * m.all) * m.rec, mp5: (spi * .6 + int * .1 + g('mp5') * m.all) * m.rec, resist: Object.fromEntries(SCHOOLS.map(k => [k, g(k)])) as Record<School, number>, resisted
    }
  }
}

// ---- how points are spread over an item
/** What an item is made for. The shares add up to one, and each share buys its stat at the price below. */
export type Build = 'might' | 'swift' | 'hardy' | 'mystic' | 'calm' | 'guard' | 'duelist' | 'war' | 'sage' | 'mender' | 'hunter' | 'balanced'
export const BUILDS: Record<Build, Stats> = {
  might: { str: .5, sta: .3, crit: .2 }, swift: { agi: .5, sta: .2, hit: .15, dodge: .15 }, hardy: { sta: .6, str: .2, hp5: .2 }, mystic: { int: .45, sp: .35, crit: .2 }, calm: { spi: .5, int: .2, mp5: .3 }, guard: { sta: .35, def: .25, block: .2, parry: .2 },
  duelist: { agi: .35, crit: .25, exp: .2, ap: .2 }, war: { str: .35, ap: .35, exp: .15, hit: .15 }, sage: { int: .35, spi: .35, sp: .3 }, mender: { heal: .4, int: .25, spi: .35 }, hunter: { agi: .4, ap: .4, hit: .2 }, balanced: { str: .2, agi: .2, sta: .2, int: .2, spi: .2 }
}
/** Points a stat costs. An attribute costs one. */
const PRICE: Partial<Record<StatKey, number>> = { ap: .5, sp: .8, heal: .5, armor: .1 }
export const spread = (points: number, build: Stats): Stats => Object.fromEntries(Object.entries(build).map(([k, share]) => [k, points * share! / (PRICE[k as StatKey] ?? 1)]))
export const QUALITY: Record<Rarity, { name: string; color: string }> = { poor: { name: tr('Shabby'), color: '#a89f8f' }, common: { name: tr('Common'), color: '#e8ebf2' }, uncommon: { name: tr('Uncommon'), color: '#52e05c' }, rare: { name: tr('Rare'), color: '#5fa8ff' }, epic: { name: tr('Epic'), color: '#c98aff' }, legendary: { name: tr('Legendary'), color: '#ff9a3c' } }
