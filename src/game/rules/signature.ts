import type { Game } from './types'
import type { DateKey } from '../../lib/types'
import { STANCES, type StanceId } from './stances'
import { PATHS, TALENT } from './talents'
import { TUNING as T } from './tuning'
import { pct, tr } from '../../lib/words'

/**
 * Signature moves, the big choice on the page Talents, asked for by the owner on 2 Jan 2027: one for each stance, out of three. Each is the best at one thing (bosses, habits or gold), none gives Power,
 * and each has a strike of its own in the fight (../art/signature.js). Every point in the tree of its stance makes it stronger. Three of a kind have a name (BUILDS).
 * Changing is free, once a day for each stance, so nobody has to switch back and forth all day to get the most out of it. Ids are saved, never rename one.
 */
export type Goal = 'giant' | 'trail' | 'hoard'
export interface Signature { id: string; stance: StanceId; goal: Goal; name: string }
const S = T.sign
export const GOALS: Goal[] = ['giant', 'trail', 'hoard']
/** icon: the sign that stands for this everywhere (Signs.tsx). build: what someone is called who picks it three times. */
export const GOAL: Record<Goal, { icon: string; what: string; build: string; says: (n: number) => string }> = {
  giant: { icon: 'sign-boss', what: tr('For bosses'), build: tr('Giant Slayer'), says: n => tr('+{p} power against bosses', { p: pct(n) }) },
  trail: { icon: 'skill-road', what: tr('For habits'), build: tr('Trailblazer'), says: n => tr('Habits push you {p} further', { p: pct(n) }) },
  hoard: { icon: 'relic-coin', what: tr('For gold'), build: tr('Treasure Hunter'), says: n => tr('+{p} gold', { p: pct(n) }) }
}
const NAMES: Record<StanceId, Record<Goal, string>> = {
  melee: { giant: tr('Crownsplitter'), trail: tr('Stampede'), hoard: tr('Shakedown') },
  ranged: { giant: tr('The Long Needle'), trail: tr('Tailwind'), hoard: tr('Golden Arrow') },
  magic: { giant: tr('Spear of the Sky'), trail: tr('Breaking Wave'), hoard: tr('Ring of Riches') }
}
export const SIGNATURES: Signature[] = STANCES.flatMap(s => GOALS.map(goal => ({ id: `${s.id}-${goal}`, stance: s.id, goal, name: NAMES[s.id][goal] })))
export const SIGNATURE = Object.fromEntries(SIGNATURES.map(s => [s.id, s]))
export const movesFor = (s: StanceId) => SIGNATURES.filter(x => x.stance === s)

type Has = Pick<Game, 'talents' | 'sign'>
/** The level at which a stance gets one. */
export const signLevel = (s: StanceId) => S.opens[STANCES.findIndex(x => x.id === s)]
export const signOf = (g: Pick<Game, 'sign'>, s: StanceId): Signature | null => { const x = SIGNATURE[g.sign?.[s]?.id ?? '']; return x?.stance === s ? x : null }
/** What a goal gives in one stance. Bosses are weak to one stance at a time, so there it counts in full, while habits and gold go by all three together. */
export const signWorth = (g: Has, s: StanceId, goal: Goal) => S.gives[goal] * (1 + S.point * Math.min(S.most, PATHS.find(p => p.id === s)!.talents.reduce((a, t) => a + Math.min(TALENT[t.id].max, g.talents[t.id] ?? 0), 0)))
/** All he gets for habits or for gold. */
export const signed = (g: Has, goal: Goal) => STANCES.reduce((n, s) => n + (signOf(g, s.id)?.goal === goal ? signWorth(g, s.id, goal) : 0), 0)
export const signsFor = (g: Pick<Game, 'sign'>, goal: Goal) => STANCES.filter(s => signOf(g, s.id)?.goal === goal).length
/** What he is called with three of a kind. */
export const buildOf = (g: Pick<Game, 'sign'>): Goal | null => GOALS.find(k => signsFor(g, k) === STANCES.length) ?? null

/** One choice a day. One that "Spend all for me" made can be changed at once. */
export const canSign = (g: Pick<Game, 'sign'>, s: StanceId, level: number, day: DateKey) => level >= signLevel(s) && !(signOf(g, s) && g.sign![s]!.on >= day)
export const sign = (g: Game, id: string, level: number, day: DateKey): Game => { const x = SIGNATURE[id]; return x && signOf(g, x.stance)?.id !== id && canSign(g, x.stance, level, day) ? { ...g, sign: { ...g.sign, [x.stance]: { id, on: day } } } : g }
/** Stances that wait for a choice. */
export const unsigned = (g: Pick<Game, 'sign'>, level: number) => STANCES.filter(s => level >= signLevel(s.id) && !signOf(g, s.id))
/** For whoever would rather not choose: one of each kind. A choice that was made is never touched. */
export function signAll(g: Game, level: number): Game {
  for (const s of unsigned(g, level)) { const goal = [...GOALS].sort((a, b) => signsFor(g, a) - signsFor(g, b))[0]; g = { ...g, sign: { ...g.sign, [s.id]: { id: `${s.id}-${goal}`, on: '' } } } }
  return g
}
/** Two devices: for each stance the later choice. */
export function joinSign(a: Game['sign'], b: Game['sign']): Game['sign'] { const n = { ...b, ...a }; for (const k in n) { const s = k as StanceId, x = a?.[s], y = b?.[s]; if (x && y && y.on > x.on) n[s] = y } return n }
