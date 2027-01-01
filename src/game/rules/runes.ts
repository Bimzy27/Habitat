import type { Game } from './types'
import type { Mods, School } from './stats'
import type { Spell, SpellKind } from './spells'
import { type Cost, stockIn } from './evolve'
import { REALMS } from './items'
import { gift } from './tree'
import { TUNING as T } from './tuning'

/**
 * Elements for spells, one of three uses for spoils the owner picked. A spell that has come far enough takes on the magic of a realm, for spoils from there:
 * it changes its colours and what it leaves behind in the fight, and helps in a second way beside its own. An element that was learned stays, and changing between them is free.
 * Saved is only which realms he paid for each spell, and the element it carries. What is left of the spoils follows (evolve.ts).
 */
const R = T.runes
/** What each magic does, whichever spell carries it. None is the right one: they weigh as much as the spells themselves do. */
export const DOES: Record<School, SpellKind> = { fire: 'off', frost: 'tough', nature: 'rec', shadow: 'boss', arcane: 'crit' }
export const RUNES: School[] = ['nature', 'frost', 'fire', 'shadow', 'arcane']
const realmsOf = (s: School) => REALMS.flatMap((r, i) => r.school === s ? [i] : [])
export const learntIn = (g: Pick<Game, 'runes'>, id: string): School[] => [...new Set((g.runes?.[id]?.all ?? []).flatMap(r => REALMS[r]?.school ?? []))]
/** The element a spell carries. */
export const runeOn = (g: Pick<Game, 'runes'>, id: string): School | null => { const on = g.runes?.[id]?.on as School | undefined; return on && learntIn(g, id).includes(on) ? on : null }
/** What an element adds, as a fraction. It grows with the stars of its spell. */
export const runeWorth = (s: School, stars: number) => (R.each + stars * R.perStar) * T.spells.kinds[DOES[s]]
/** can: there are enough spoils. cost: from the realm he has most of, because some kinds of magic live in two. */
export interface RuneView { school: School; learnt: boolean; on: boolean; cost: Cost & { has: number }; can: boolean }
export const runesOf = (g: Game, id: string, level: number): RuneView[] | null => {
  if (!g.hunt || level < R.level) return null
  const l = learntIn(g, id), on = runeOn(g, id)
  return RUNES.map(school => { const [realm, has] = realmsOf(school).map(r => [r, stockIn(g, r)]).sort((a, b) => b[1] - a[1])[0]; return { school, learnt: l.includes(school), on: on === school, cost: { realm, n: R.cost, has }, can: !l.includes(school) && has >= R.cost } })
}
/** Gives a spell an element: for spoils the first time, and for nothing once it is learned. */
export function attune(g: Game, id: string, level: number, school: School): Game {
  const r = runesOf(g, id, level)?.find(x => x.school === school); if (!r || r.on || !r.learnt && !r.can) return g
  return { ...g, runes: { ...g.runes, [id]: { on: school, all: [...(g.runes?.[id]?.all ?? []), ...(r.learnt ? [] : [r.cost.realm])] } } }
}
export function empower(g: Pick<Game, 'runes' | 'artifact'>, s: Spell, stars: number, m: Mods, times: number) {
  const on = runeOn(g, s.id), more = 1 + gift(g, 'nature'), five = gift(g, 'five')
  for (const e of learntIn(g, s.id)) { const n = runeWorth(e, stars) * times * more * (e === on ? 1 : five), k = DOES[e]; if (!n) continue; if (k === 'crit') m.crit += n; else m[k] *= 1 + n }
}
/** Two devices: whatever either of them learned, carried as on the one used last (a). */
export function joinRunes(a: Game['runes'], b: Game['runes']): Game['runes'] {
  if (!a || !b) return a ?? b; const m = { ...b, ...a }
  for (const id in m) if (a[id] && b[id]) m[id] = { on: a[id].on, all: [...new Set([...a[id].all, ...b[id].all])].sort((x, y) => x - y) }
  return m
}
