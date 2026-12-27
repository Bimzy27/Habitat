import type { Game } from './types'
import type { Mods } from './stats'

/** Three paths. A level gives one point. Each row opens after more points in the same path, and points can be taken back for free. */
export interface Talent { id: string; name: string; row: number; max: number; says: (n: number) => string; does: (m: Mods & { surge: number; gold: number }, n: number) => void }
export interface Path { id: string; name: string; about: string; talents: Talent[] }
export const ROW = 5 // points in the path for each further row
const pct = (n: number) => `${Math.round(n * 10) / 10}%`
export const PATHS: Path[] = [
  { id: 'blade', name: 'Blade', about: 'Hit harder', talents: [
    { id: 'heavy', name: 'Heavy Hands', row: 0, max: 5, says: n => `+${pct(n * 2)} Strength`, does: (m, n) => { m.attr.str += n * .02 } }, { id: 'keen', name: 'Keen Edge', row: 0, max: 5, says: n => `+${pct(n)} critical strike chance`, does: (m, n) => { m.crit += n * .01 } },
    { id: 'nimble', name: 'Nimble Steps', row: 1, max: 5, says: n => `+${pct(n * 2)} Agility`, does: (m, n) => { m.attr.agi += n * .02 } }, { id: 'sure', name: 'Sure Grip', row: 1, max: 5, says: n => `+${pct(n)} chance to hit`, does: (m, n) => { m.hit += n * .01 } },
    { id: 'giant', name: 'Giantfeller', row: 2, max: 5, says: n => `+${pct(n * 2)} power against bosses`, does: (m, n) => { m.boss += n * .02 } }, { id: 'whirl', name: 'Whirling Steel', row: 2, max: 5, says: n => `+${pct(n)} damage`, does: (m, n) => { m.off += n * .01 } }
  ] },
  { id: 'bulwark', name: 'Bulwark', about: 'Outlast anything', talents: [
    { id: 'iron', name: 'Iron Will', row: 0, max: 5, says: n => `+${pct(n * 2)} Stamina`, does: (m, n) => { m.attr.sta += n * .02 } }, { id: 'hide', name: 'Thick Hide', row: 0, max: 5, says: n => `+${pct(n * 2)} toughness and armor`, does: (m, n) => { m.tough += n * .02 } },
    { id: 'side', name: 'Sidestep', row: 1, max: 5, says: n => `+${pct(n)} chance to dodge`, does: (m, n) => { m.dodge += n * .01 } }, { id: 'stead', name: 'Steadfast', row: 1, max: 5, says: n => `+${pct(n)} chance to parry and block`, does: (m, n) => { m.guard += n * .01 } },
    { id: 'breath', name: 'Deep Breath', row: 2, max: 5, says: n => `+${pct(n * 3)} health and mana regeneration`, does: (m, n) => { m.rec += n * .03 } }, { id: 'unbroken', name: 'Unbroken', row: 2, max: 5, says: n => `+${pct(n / 2)} all attributes`, does: (m, n) => { m.all += n * .005 } }
  ] },
  { id: 'arcana', name: 'Arcana', about: 'Magic and fortune', talents: [
    { id: 'mind', name: 'Bright Mind', row: 0, max: 5, says: n => `+${pct(n * 2)} Intellect`, does: (m, n) => { m.attr.int += n * .02 } }, { id: 'calm', name: 'Inner Calm', row: 0, max: 5, says: n => `+${pct(n * 2)} Spirit`, does: (m, n) => { m.attr.spi += n * .02 } },
    { id: 'rune', name: 'Runic Blade', row: 1, max: 5, says: n => `+${pct(n)} damage`, does: (m, n) => { m.off += n * .01 } }, { id: 'echo', name: 'Long Echo', row: 1, max: 5, says: n => `Habits surge ${pct(n * 3)} further`, does: (m, n) => { m.surge += n * .03 } },
    { id: 'gold', name: 'Golden Touch', row: 2, max: 5, says: n => `+${pct(n * 4)} gold`, does: (m, n) => { m.gold += n * .04 } }, { id: 'kindle', name: 'Kindled Soul', row: 2, max: 5, says: n => `+${pct(n / 2)} all attributes`, does: (m, n) => { m.all += n * .005 } }
  ] }
]
export const TALENT = Object.fromEntries(PATHS.flatMap(p => p.talents.map(t => [t.id, { ...t, path: p }])))
const rank = (g: Game, id: string) => Math.min(TALENT[id]?.max ?? 0, g.talents[id] ?? 0)
export const inPath = (g: Game, p: Path) => p.talents.reduce((a, t) => a + rank(g, t.id), 0)
export const spent = (g: Game) => PATHS.reduce((a, p) => a + inPath(g, p), 0)
/** One point from the second level on. */
export const pointsLeft = (g: Game, level: number) => Math.max(0, level - 1 - spent(g))
export const canLearn = (g: Game, id: string, level: number) => { const t = TALENT[id]; return !!t && rank(g, id) < t.max && inPath(g, t.path) >= t.row * ROW && pointsLeft(g, level) > 0 }
export const learn = (g: Game, id: string, level: number): Game => canLearn(g, id, level) ? { ...g, talents: { ...g.talents, [id]: rank(g, id) + 1 } } : g
/** For anyone who would rather not choose: fills the paths in turn, so nothing is wasted. */
export function learnAll(g: Game, level: number): Game {
  for (let i = 0; i < 200; i++) { const p = [...PATHS].sort((a, b) => inPath(g, a) - inPath(g, b)).find(p => p.talents.some(t => canLearn(g, t.id, level))); if (!p) break; const t = p.talents.filter(t => canLearn(g, t.id, level)).sort((a, b) => b.row - a.row || rank(g, a.id) - rank(g, b.id))[0]; g = learn(g, t.id, level) }
  return g
}
export const forget = (g: Game): Game => spent(g) ? { ...g, talents: {} } : g
export const applyTalents = (g: Game, m: Mods & { surge: number; gold: number }) => { for (const id in TALENT) { const n = rank(g, id); if (n) TALENT[id].does(m, n) } }
