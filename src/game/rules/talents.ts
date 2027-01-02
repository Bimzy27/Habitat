import type { Game } from './types'
import type { Attr, Mods } from './stats'
import { CROWD, LONE, type Proc, type Procs } from './procs'
import { STANCES, type Stance, type StanceId } from './stances'
import { TUNING as T } from './tuning'
import { gift } from './tree'
import { stanceOf } from './artifact'
import { pct, tr } from '../../lib/words'

/**
 * Talents, asked for by the owner: a tree for each stance, twelve in each, on three tiers of four. A level gives one point, a tier opens after more points in the same tree, and points can be taken back for free.
 * They work in their own stance only. Two at the root of each tree are plain, the rest set something loose in the fight that can be seen there (procs.ts for the rules, ../art/procs.js for the picture), and many feed each other:
 * a talent with `after` builds on another one. Ids are saved, never rename one. A new one needs a picture (`art`: an item, or a painting tal-<name> in assets/items) and, if it sets something loose, a line in worth() and in art/procs.js.
 */
export type Gives = Proc | Attr | 'crit' | 'surge' | 'gold'
export interface Talent { id: string; name: string; tier: number; max: number; kind: Gives; each: number; art: string; after?: string; says: (n: number) => string }
export interface Path { id: StanceId; stance: Stance; talents: Talent[] }
export const ROW = T.talents.row
const D = T.talents.dmg, p = (n: number) => ({ p: pct(n) }), dmg = (n: number, d: number) => ({ p: pct(n), d: pct(d) })
/** art: its picture, a painting in assets/items. each: what a rank adds. */
const node = (id: string, tier: number, max: number, kind: Gives, each: number, art: string, name: string, says: (n: number) => string, after?: string): Talent => ({ id, name, tier, max, kind, each, art, after, says: n => says(n * each) })
const crit = (n: number) => tr('+{p} critical strike chance', p(n))
const TREES: Record<StanceId, Talent[]> = {
  melee: [
    node('m-might', 0, 5, 'str', .05, 'ha-giant', tr('Heavy Hands'), n => tr('+{p} Strength', p(n))),
    node('m-keen', 0, 5, 'crit', .025, 'da-shiv', tr('Keen Edge'), crit),
    node('m-riposte', 0, 3, 'riposte', .1, 'tal-riposte', tr('Riposte'), n => tr('{p} chance to strike back after a dodge or a parry, for {d} damage', dmg(n, D.riposte))),
    node('m-bleed', 0, 3, 'bleed', .05, 'tal-bleed', tr('Deep Cuts'), n => tr('Critical hits bleed for {p} more', p(n))),
    node('m-over', 1, 3, 'over', .06, 'tal-over', tr('Overcrit'), n => tr('Critical hits have a {p} chance to overcrit, for twice the damage again', p(n))),
    node('m-cleave', 1, 3, 'cleave', .06, 'tal-cleave', tr('Follow Through'), n => tr('{p} chance that a blow cuts through everyone in reach', p(n))),
    node('m-quake', 1, 3, 'quake', .03, 'tal-quake', tr('Aftershock'), n => tr('{p} chance on every hit to break the ground, for {d} damage', dmg(n, D.quake))),
    node('m-thirst', 1, 3, 'thirst', .05, 'tal-thirst', tr('Red Harvest'), n => tr('{p} of critical damage comes back as health', p(n))),
    node('m-mega', 2, 2, 'mega', .1, 'tal-mega', tr('Mega Crit'), n => tr('An overcrit has a {p} chance to become a mega crit, for eight times the damage', p(n)), 'm-over'),
    node('m-exec', 2, 3, 'exec', .12, 'tal-exec', tr('Executioner'), n => tr('{p} more damage to enemies who are nearly dead', p(n))),
    node('m-frenzy', 2, 3, 'frenzy', .04, 'tal-frenzy', tr('Frenzy'), n => tr('Every hit in a row makes you faster, up to {p}', p(n))),
    node('m-titan', 2, 1, 'titan', .02, 'tal-titan', tr("Titan's Blow"), n => tr('{p} chance on every hit to strike like a giant, for {d} damage', dmg(n, D.titan)))
  ],
  ranged: [
    node('r-draw', 0, 5, 'agi', .05, 'fe-road', tr('Quick Draw'), n => tr('+{p} Agility', p(n))),
    node('r-eye', 0, 5, 'crit', .025, 'tal-eye', tr('Eagle Eye'), crit),
    node('r-bounce', 0, 3, 'bounce', .04, 'tal-bounce', tr('Ricochet'), n => tr('{p} chance that an arrow bounces on to the next enemy', p(n))),
    node('r-venom', 0, 3, 'venom', .04, 'tal-venom', tr('Venom Tips'), n => tr('{p} chance to poison, for {d} damage over time', dmg(n, D.venom))),
    node('r-double', 1, 3, 'double', .04, 'tal-double', tr('Double Nock'), n => tr('{p} chance to loose a second arrow', p(n))),
    node('r-mark', 1, 3, 'mark', .2, 'tal-mark', tr("Hunter's Mark"), n => tr('Critical hits do {p} more damage', p(n))),
    node('r-step', 1, 3, 'step', .25, 'tal-step', tr('Shadow Step'), n => tr('{p} chance after a dodge that your next shot is a critical hit', p(n))),
    node('r-coin', 1, 3, 'gold', .07, 'tal-coin', tr('Magpie'), n => tr('Critical hits knock coins loose: +{p} gold', p(n))),
    node('r-rain', 2, 2, 'rain', .06, 'tal-rain', tr('Black Rain'), n => tr('Critical hits have a {p} chance to call down a rain of arrows, for {d} damage', dmg(n, D.rain)), 'r-double'),
    node('r-first', 2, 3, 'first', .15, 'tal-first', tr('First Blood'), n => tr('{p} more damage to enemies who are unhurt', p(n))),
    node('r-blast', 2, 3, 'blast', .04, 'tal-blast', tr('Powder Tips'), n => tr('{p} chance that an arrow explodes, for {d} damage', dmg(n, D.blast))),
    node('r-pierce', 2, 1, 'pierce', .02, 'tal-pierce', tr('Perfect Shot'), n => tr('{p} chance for a shot through everyone, for {d} damage', dmg(n, D.pierce)))
  ],
  magic: [
    node('a-mind', 0, 5, 'int', .05, 'of-tome', tr('Bright Mind'), n => tr('+{p} Intellect', p(n))),
    node('a-wild', 0, 5, 'crit', .025, 'tal-wild', tr('Wild Magic'), crit),
    node('a-bolt', 0, 3, 'bolt', .04, 'tal-bolt', tr('Called Lightning'), n => tr('{p} chance on every hit to call down lightning, for {d} damage', dmg(n, D.bolt))),
    node('a-burn', 0, 3, 'burn', .05, 'tal-burn', tr('Slow Burn'), n => tr('{p} chance to set an enemy on fire, for {d} damage over time', dmg(n, D.burn))),
    node('a-chain', 1, 3, 'chain', .2, 'tal-chain', tr('Chain Lightning'), n => tr('Lightning has a {p} chance to leap to the next enemy', p(n)), 'a-bolt'),
    node('a-frost', 1, 3, 'frost', .05, 'tal-frost', tr('Deep Freeze'), n => tr('{p} chance to freeze an enemy, who cannot strike and takes half as much damage again', p(n))),
    node('a-echo', 1, 3, 'echo', .1, 'tal-echo', tr('Spell Echo'), n => tr('Your spells have a {p} chance to be cast twice', p(n))),
    node('a-long', 1, 3, 'surge', .05, 'relic-glass', tr('Long Echo'), n => tr('Habits push you {p} further', p(n))),
    node('a-god', 2, 2, 'god', .5, 'tal-god', tr('Wrath of the Storm'), n => tr('Lightning has a {p} chance to strike twice', p(n)), 'a-chain'),
    node('a-star', 2, 3, 'star', .02, 'tal-star', tr('Falling Star'), n => tr('{p} chance on every hit to bring down a star, for {d} damage', dmg(n, D.star))),
    node('a-siphon', 2, 3, 'siphon', .03, 'tal-siphon', tr('Soul Siphon'), n => tr('{p} of all damage comes back as health', p(n))),
    node('a-void', 2, 2, 'void', .08, 'tal-void', tr('Hungry Void'), n => tr('Critical hits have a {p} chance to open a void that pulls everyone in, for {d} damage', dmg(n, D.void)))
  ]
}
export const PATHS: Path[] = STANCES.map(s => ({ id: s.id, stance: s, talents: TREES[s.id] }))
export const TALENT = Object.fromEntries(PATHS.flatMap(p => p.talents.map(t => [t.id, { ...t, path: p }])))
/** What it is best against, where that is not everything. */
export const bestFor = (t: Talent): 'crowd' | 'long' | null => (CROWD as Gives[]).includes(t.kind) ? 'crowd' : (LONE as Gives[]).includes(t.kind) ? 'long' : null
type Has = Pick<Game, 'talents'>
export const rank = (g: Has, id: string) => Math.min(TALENT[id]?.max ?? 0, g.talents[id] ?? 0)
export const inPath = (g: Has, p: Path) => p.talents.reduce((a, t) => a + rank(g, t.id), 0)
export const spent = (g: Has) => PATHS.reduce((a, p) => a + inPath(g, p), 0)
/** One point from the second level on. */
export const pointsLeft = (g: Game, level: number) => Math.max(0, level - 1 + gift(g, 'points') - spent(g))
/** Whether its tier is open, and the one it builds on is learned. */
export const reached = (g: Has, id: string) => { const t = TALENT[id]; return !!t && inPath(g, t.path) >= t.tier * ROW && (!t.after || rank(g, t.after) > 0) }
export const canLearn = (g: Game, id: string, level: number) => reached(g, id) && rank(g, id) < TALENT[id].max && pointsLeft(g, level) > 0
export const learn = (g: Game, id: string, level: number): Game => canLearn(g, id, level) ? { ...g, talents: { ...g.talents, [id]: rank(g, id) + 1 } } : g
/** What fits his signature move less: whoever goes for bosses leaves what is best against many for last, and the other way round. */
const against = (g: Pick<Game, 'sign'>, p: Path, t: Talent) => { const goal = g.sign?.[p.id]?.id.split('-')[1]; return !!goal && bestFor(t) === (goal === 'giant' ? 'crowd' : 'long') }
/** For anyone who would rather not choose: fills the trees in turn, so no stance is left behind. An artifact weapon helps the other two along, so then its own tree comes first (tested). */
export function learnAll(g: Game, level: number, most = 999): Game {
  const own = stanceOf(g), left = (p: Path) => p.id === own ? -1 : inPath(g, p)
  for (let i = 0; i < most; i++) { const p = [...PATHS].sort((a, b) => left(a) - left(b)).find(p => p.talents.some(t => canLearn(g, t.id, level))); if (!p) break; const t = p.talents.filter(t => canLearn(g, t.id, level)).sort((a, b) => b.tier - a.tier || +against(g, p, a) - +against(g, p, b) || rank(g, a.id) - rank(g, b.id))[0]; g = learn(g, t.id, level) }
  return g
}
export const forget = (g: Game): Game => spent(g) ? { ...g, talents: {} } : g
/** Until 1.39 the trees were called Blade, Bulwark and Arcana and held other talents. Whoever spent points there finds as many spent in the new ones, and can take them back for free. */
export const isOld = (g: Has) => Object.keys(g.talents).some(id => !TALENT[id])
export const renew = (g: Game, level: number): Game => { const old = Object.entries(g.talents).filter(([id]) => !TALENT[id]).reduce((a, [, n]) => a + n, 0), kept = Object.fromEntries(Object.entries(g.talents).filter(([id]) => TALENT[id])); return learnAll({ ...g, talents: kept }, level, old) }

/** All he has of one kind, over the three trees. */
export const talent = (g: Has, k: Gives) => { let n = 0; for (const id in g.talents) if (TALENT[id]?.kind === k) n += rank(g, id) * TALENT[id].each; return n }
/** What a tree sets loose in its stance, for the rules and the fight alike. */
export const procsOf = (g: Has, s: StanceId): Procs => Object.fromEntries(TREES[s].filter(t => rank(g, t.id) && !PLAIN.has(t.kind)).map(t => [t.kind, rank(g, t.id) * t.each]))
const PLAIN = new Set<Gives>(['str', 'agi', 'sta', 'int', 'spi', 'crit', 'surge'])
export function applyTalents(g: Game, s: StanceId, m: Mods) {
  for (const t of TREES[s]) { const n = rank(g, t.id) * t.each; if (!n) continue; if (t.kind === 'crit') m.crit += n; else if (t.kind in m.attr) m.attr[t.kind as Attr] *= 1 + n }
  m.procs = procsOf(g, s)
}
