import type { Game } from './types'
import type { Mods, School } from './stats'
import { STARTER } from './items'
import type { StanceId } from './stances'
import { TUNING as T } from './tuning'
import { attune, empower, runeOn, type RuneView, runesOf } from './runes'
import { pct, tr } from '../../lib/words'

/**
 * Spells: what each weapon teaches. Finding a weapon teaches its spell for good, whether it is worn or not, and every spell he knows is cast in turn in its stance.
 * Levels are bought with scrolls, and every fifth level is a star: a bigger step, and a bigger spell in the fight (../art/spells.js).
 * Scrolls come from habits, and a few with every weapon. They are worked out and never saved: only the levels are (g.spells), so no balance can go wrong.
 * Levels stop where the hero's level says, as every upgrade does.
 */
export type SpellKind = 'off' | 'boss' | 'crit' | 'tough' | 'rec' | 'all'
export interface Spell { id: string; stance: StanceId; kind: SpellKind; name: string; about: string }
const row = (stance: StanceId, l: [string, SpellKind, string, string][]): Spell[] => l.map(([id, kind, name, about]) => ({ id, stance, kind, name, about }))
/** Each stance has one spell of every kind, so none of them is the right one to raise. Ids are saved, never rename one. */
export const SPELLS: Spell[] = [
  ...row('melee', [
    ['cleave', 'off', tr('Wide Swing'), tr('One long cut through the whole front line.')], ['quake', 'boss', tr('Ground Hammer'), tr('The ground breaks open in front of you.')], ['gash', 'crit', tr('Three Cuts'), tr('Quick, deep and where it hurts.')],
    ['whirl', 'tough', tr('Ring of Steel'), tr('Blades turn around you. Nobody gets close.')], ['roar', 'rec', tr('Pride Roar'), tr('They step back. You breathe again.')], ['flame', 'all', tr('Wyrmfire'), tr('A cone of fire, straight from the blade.')]
  ]),
  ...row('ranged', [
    ['split', 'off', tr('Split Shot'), tr('One arrow leaves. Three arrive.')], ['rain', 'rec', tr('Arrow Rain'), tr('A whole quiver comes down at once.')], ['snare', 'tough', tr('Bramble Snare'), tr('Thorns hold them where they stand.')],
    ['pierce', 'boss', tr('Straight Through'), tr('Shield, armor and whoever stands behind.')], ['gale', 'crit', tr('Gale Arrow'), tr('The wind carries it, and everyone with it.')], ['star', 'all', tr('Star Shot'), tr('Shot up as an arrow. Comes down as a star.')]
  ]),
  ...row('magic', [
    ['spark', 'off', tr('Spark Leap'), tr('Jumps from one enemy to the next.')], ['roots', 'tough', tr('Grasping Roots'), tr('The forest reaches up and holds on.')], ['moon', 'rec', tr('Moonbeam'), tr('Cold light from right above.')],
    ['ember', 'crit', tr('Ember Burst'), tr('One ball of fire, thrown hard.')], ['void', 'boss', tr('Quiet Void'), tr('Pulls everything in, then closes.')], ['bloom', 'all', tr('First Bloom'), tr('The oldest flower opens, and light bursts out.')]
  ])
]
export const SPELL: Record<string, Spell> = Object.fromEntries(SPELLS.map(s => [s.id, s]))
/** Which weapon teaches what. Every weapon teaches one spell (tested). */
const TAUGHT: Record<string, string> = {
  cleave: 'club knight cleaver ax-wood ax-doom', quake: 'breaker bell anchor meteor maul', gash: 'da-shiv da-viper thorn jaw petal', whirl: 'storm fang dawn', roar: 'lion soul black', flame: 'runeblade dragon kiln',
  split: 'bo-bent bo-twin', rain: 'bo-short bo-yew', snare: 'bo-long bo-horn bo-snake', pierce: 'bo-cross bo-bolt bo-bat bo-drake', gale: 'bo-wind bo-blade bo-ice', star: 'bo-star bo-thunder', spark: 'st-twig wd-spark wd-bone', roots: 'st-oak st-crook', moon: 'st-moon st-raven wd-comet', ember: 'st-ember st-lamp st-claw', void: 'wd-void st-hour st-crown', bloom: 'st-tree wd-rose'
}
export const teachers = (spell: string) => TAUGHT[spell].split(' ')
export const TEACHES: Record<string, string> = Object.fromEntries(Object.keys(TAUGHT).flatMap(s => teachers(s).map(w => [w, s])))
export const knows = (owned: Iterable<string>) => { const k = new Set<string>(); for (const id of owned) if (TEACHES[id]) k.add(TEACHES[id]); return k }

const S = T.spells
export const levelIn = (g: Pick<Game, 'spells'>, id: string) => Math.min(S.max, 1 + (g.spells?.[id] ?? 0))
export const starsAt = (level: number) => Math.floor(level / S.star)
/** Scrolls from this level to the next. */
export const scrollCost = (level: number) => 1 + starsAt(level)
/** What it adds at a level, as a fraction. */
export const worthAt = (s: Spell, level: number) => (level * S.each + starsAt(level) * S.perStar) * S.kinds[s.kind]
export const effectOf = (s: Spell, level: number) => sayKind(s.kind, worthAt(s, level))
export const sayKind = (kind: SpellKind, n: number) => { const p = { p: pct(n, 1) }; return { off: tr('+{p} damage', p), boss: tr('+{p} power against bosses', p), crit: tr('+{p} crit', p), tough: tr('+{p} toughness', p), rec: tr('+{p} recovery', p), all: tr('+{p} all attributes', p) }[kind] }

/** What this needs to know of him, see Facts in layers.ts. */
interface Known { g: Game; effort: number; level: number; owned: Set<string> }
const spent = (g: Pick<Game, 'spells'>) => Object.keys(g.spells ?? {}).reduce((a, id) => { let n = 0; if (SPELL[id]) for (let l = 1; l < levelIn(g, id); l++) n += scrollCost(l); return a + n }, 0)
const starters = new Set(Object.values(STARTER))
/** Every scroll there ever was, and what is left of them. */
export const scrollsEver = (f: Known) => Math.floor(f.effort / S.effort) + S.weapon * [...f.owned].filter(id => TEACHES[id] && !starters.has(id)).length
export const scrollsLeft = (f: Known) => Math.max(0, scrollsEver(f) - spent(f.g))
export interface SpellView { spell: Spell; known: boolean; level: number; stars: number; cost: number | null; cap: boolean; can: boolean; rune: School | null; runes: RuneView[] | null } // cost: null at the very top. cap: his level holds it back
export function spellsOf(f: Known): SpellView[] {
  const k = knows(f.owned), left = scrollsLeft(f), top = Math.min(S.max, T.cap.spell(f.level))
  return SPELLS.map(spell => { const known = k.has(spell.id), level = known ? levelIn(f.g, spell.id) : 0, cost = level < S.max ? scrollCost(Math.max(1, level)) : null, cap = level >= top; return { spell, known, level, stars: starsAt(level), cost, cap, can: known && !cap && cost !== null && cost <= left, rune: known ? runeOn(f.g, spell.id) : null, runes: known ? runesOf(f.g, spell.id, level) : null } })
}
export const learn = (f: Known, id: string): Game => spellsOf(f).find(s => s.spell.id === id)?.can ? { ...f.g, spells: { ...f.g.spells, [id]: (f.g.spells?.[id] ?? 0) + 1 } } : f.g
/** Spends every scroll on whichever spell is furthest behind, for whoever would rather not choose. */
export function learnAll<F extends Known>(f: F): Game { for (let i = 0; i < 2000; i++) { const s = spellsOf(f).filter(s => s.can).sort((a, b) => a.level - b.level)[0]; if (!s) break; f = { ...f, g: learn(f, s.spell.id) } } return f.g }
/** What the spells of a stance do for it. times: how often each is cast, for whoever has the talent that casts some twice. */
export function cast(f: Known, stance: StanceId, m: Mods, times = 1) {
  const k = knows(f.owned)
  for (const s of SPELLS) { if (s.stance !== stance || !k.has(s.id)) continue; const n = worthAt(s, levelIn(f.g, s.id)) * times; if (s.kind === 'crit') m.crit += n; else m[s.kind] *= 1 + n; empower(f.g, s, starsAt(levelIn(f.g, s.id)), m, times) }
}
/** The ones he casts in a stance, for the fight. */
export const castIn = (f: Pick<Known, 'g' | 'owned'>, stance: StanceId) => { const k = knows(f.owned); return SPELLS.filter(s => s.stance === stance && k.has(s.id)).map(s => ({ id: s.id, name: s.name, stars: starsAt(levelIn(f.g, s.id)), el: runeOn(f.g, s.id) ?? undefined })) }
/** Gives every spell without an element one, from the realm he has most spoils of. For the bots and the lab: a person picks. */
export function attuneAll(f: Known): Game { let { g } = f; for (const s of spellsOf(f)) { if (s.rune) continue; const r = runesOf(g, s.spell.id, s.level)?.filter(r => r.can).sort((a, b) => b.cost.has - a.cost.has)[0]; if (r) g = attune(g, s.spell.id, s.level, r.school) } return g }
/** Two devices: a level that was bought stays bought. */
export const joinSpells = (a: Game['spells'], b: Game['spells']): Game['spells'] => { if (!a || !b) return a ?? b; const m = { ...a }; for (const k in b) m[k] = Math.max(m[k] ?? 0, b[k]); return m }
export const spellOfWeapon = (id: string): Spell | undefined => SPELL[TEACHES[id]]
