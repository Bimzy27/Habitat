import type { Game, Look, Oath } from './types'
import { effortOf, shownAs } from './artifact'
import { told } from './chapters'
import type { Crew } from './trades'
import { FISH } from './water'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * The Oath Weapon, the second goal for the weeks after everything has opened. He chooses a blade, a bow or a staff and forges it in six steps. Each asks for some full days of habits,
 * gold, and one deed out in the world, a different part of the game every time, counted from the moment the step began.
 * It grows in his hand after the second, the fourth and the last step, and gets its name at the end. It is a look worn over the weapon he fights with, so it never gives Power
 * and no better find ever takes it away. Other players see it. Once one is done, the next can be sworn.
 */
const O = T.oath
export type OathKind = 'blade' | 'bow' | 'staff'
export const OATHS: { id: OathKind; name: string; arm: 'weapon' | 'ranged' | 'magic' }[] = [{ id: 'blade', name: tr('Oath Blade'), arm: 'weapon' }, { id: 'bow', name: tr('Oath Bow'), arm: 'ranged' }, { id: 'staff', name: tr('Oath Staff'), arm: 'magic' }]
/** One step. count: how often the deed has been done in all, to: the page where it is done, needs: what has to be open for it. */
export interface Step { id: string; name: string; deed: string; to: string; needs: string; icon: string; count: (g: Game, o: Oath) => number }
const RARE = FISH.filter(x => x.kind === 2).map(x => x.id)
export const STEPS: Step[] = [
  { id: 'ore', name: tr('Ore@oath'), deed: tr('Reach a vault in the mine'), to: 'trades', needs: 'mine', icon: 'tool-mine', count: g => Math.floor((g.dig?.floor ?? 0) / T.dig.vault) },
  { id: 'haft', name: tr('Haft@oath'), deed: tr('Fell an ancient tree'), to: 'trades', needs: 'wood', icon: 'tool-wood', count: g => g.grove?.old ?? 0 },
  { id: 'quench', name: tr('Quench@oath'), deed: tr('Land a rare fish'), to: 'trades', needs: 'fish', icon: 'tool-fish', count: g => RARE.reduce((a, id) => a + (g.water?.log[id]?.n ?? 0), 0) },
  { id: 'trial', name: tr('Trial@oath'), deed: tr('Finish a dungeon with a score of {n}', { n: O.score }), to: 'dungeons', needs: 'dungeons', icon: 'layer-dungeons', count: (g, o) => (g.delve?.runs ?? []).filter(r => r.at > o.at && r.score >= O.score).length },
  { id: 'oath', name: tr('Oath@oath'), deed: tr('Complete a full ascension'), to: 'feathers', needs: 'feathers', icon: 'ascension', count: g => told(g) },
  { id: 'waking', name: tr('Waking@oath'), deed: tr('Bring a boss down for good'), to: 'journey', needs: '', icon: 'layer-train', count: g => [...g.tops, g.run.wave].reduce((a, w) => a + Math.floor((w - 1) / T.wave.perFall), 0) }
]
/** Names to choose from when it is done. Saved by their place here, so only ever add to the end. */
export const NAMES = [tr('Daybreaker'), tr('The Last Promise'), tr('Ironvow'), tr('Grudgebearer'), tr('The Unbroken Word'), tr('Stormvow'), tr('Winterbane'), tr('Embertongue'), tr('Hundred Dawns'), tr('Quiet Thunder'), tr('Nightfall'), tr('Old Faithful')]

export const oathOpens = (effort: number, days: number) => { const full = effort / T.fullDay; return full >= O.opens || days >= O.weeks[0] * 7 && full >= O.weeks[1] }
export const firstOath = (): Oath => ({ kind: '', step: 0, from: 0, base: 0, at: 0, done: {} })
/** Which of its three shapes it has after so many steps. 0: nothing to show yet. */
export const formAt = (step: number) => Math.floor(step / 2)
/** He swears himself to one. What was started stays until it is done, so there is no going back and forth. */
export function swearTo(f: Pick<Crew, 'g' | 'effort'>, kind: OathKind, now: number): Game {
  const o = f.g.oath; if (!o || o.kind || o.done[kind]) return f.g
  return { ...f.g, oath: next({ ...o, kind, step: 0, from: f.effort }, f.g, now) }
}
const next = (o: Oath, g: Game, now: number): Oath => { const { met: _, ...x } = o, y = { ...x, at: now }; return { ...y, base: STEPS[y.step]?.count(g, y) ?? 0 } }
export interface OathView { kind: OathKind; step: number; now: Step; days: number; part: number; met: boolean; gold: number; can: boolean; last: boolean }
export const deedDone = (g: Game) => { const o = g.oath; return !!o?.kind && (!!o.met || STEPS[o.step].count(g, o) > o.base) }
/** How the step he is on stands. days: full days so far, part: the same from 0 to 1. */
export function oathOf(f: Pick<Crew, 'g' | 'effort'>, rate: number): OathView | null {
  const o = f.g.oath; if (!o?.kind) return null
  const had = Math.max(0, f.effort - o.from) / T.fullDay, gold = Math.round(rate * O.gold), met = deedDone(f.g)
  return { kind: o.kind as OathKind, step: o.step, now: STEPS[o.step], days: Math.min(O.days, Math.floor(had)), part: Math.min(1, had / O.days), met, gold, can: met && had >= O.days && f.g.gold >= gold, last: o.step === STEPS.length - 1 }
}
/** Finishes a step. Days beyond what it took count for the next one, up to a whole step, so nobody loses any while a deed is still open. name: for the last step. */
export function forgeOath(f: Pick<Crew, 'g' | 'effort'>, rate: number, now: number, name = 0): Game {
  const { g } = f, v = oathOf(f, rate), o = g.oath; if (!v?.can || !o) return g
  const paid = { ...g, gold: g.gold - v.gold }
  if (v.last) return { ...paid, oath: { ...firstOath(), ...(o.hide && { hide: 1 as const }), done: { ...o.done, [v.kind]: { name: Math.max(0, Math.min(NAMES.length - 1, Math.floor(name))), at: now } } } }
  return { ...paid, oath: next({ ...o, step: o.step + 1, from: Math.max(o.from + O.days * T.fullDay, f.effort - O.days * T.fullDay) }, g, now) }
}
/** Writes down that a deed was done, because dungeon runs are forgotten after some weeks. Called with discover(). */
export const noteDeed = (g: Game): Game => g.oath && !g.oath.met && deedDone(g) ? { ...g, oath: { ...g.oath, met: 1 } } : g
/** While he looks for an ancient tree, the button that does all the woodcutting leaves ripe ones standing. */
export const keepsTrees = (g: Game) => !!g.oath?.kind && STEPS[g.oath.step].id === 'haft' && !deedDone(g)

// ---- how it is seen
/** His outfit as others see it: what he wears, his artifact weapon in its stance, and his Oath Weapons in the others. Whoever draws him starts from this. */
export function lookOf(g: Game): Look { const w = oathLook(g), artifact = g.artifact && shownAs({ g, effort: effortOf(g) }); return artifact ? { ...w, artifact } : w }
/** What is in his hands of the Oath Weapon: "blade-3-7 bow-1", the kind, its shape and its name once it has one. */
function oathLook(g: Game): Look {
  const o = g.oath; if (!o || o.hide) return g.worn
  const l = OATHS.flatMap(k => o.done[k.id] ? `${k.id}-3-${o.done[k.id]!.name}` : o.kind === k.id && formAt(o.step) ? `${k.id}-${formAt(o.step)}` : [])
  return l.length ? { ...g.worn, oath: l.join(' ') } : g.worn
}
/** The names of someone's finished ones. */
export const namesOf = (w: Look) => parse(w.oath).flatMap(x => x.name === undefined ? [] : { kind: x.kind, name: NAMES[x.name] })
const parse = (s?: string) => (s ?? '').split(' ').flatMap(x => { const m = /^(blade|bow|staff)-([1-3])(?:-(\d{1,2}))?$/.exec(x); return m ? { kind: m[1] as OathKind, form: +m[2], name: m[3] && NAMES[+m[3]] ? +m[3] : undefined } : [] })
/** Other people's come from their devices, so only what makes sense gets through. */
export const readOath = (s: unknown) => typeof s === 'string' && s.length < 60 ? parse(s).slice(0, 3).map(x => [x.kind, x.form, x.name].filter(y => y !== undefined).join('-')).join(' ') : ''

/** Two devices: whichever got further, and nothing that was finished is lost. */
export function joinOath(own: Oath | null | undefined, other: Oath | null | undefined): Oath | null {
  if (!own || !other) return own ?? other ?? null
  const n = (o: Oath) => Object.keys(o.done).length, far = (n(other) - n(own) || (other.kind ? 1 : 0) - (own.kind ? 1 : 0) || other.step - own.step || (other.met ?? 0) - (own.met ?? 0) || own.at - other.at) > 0 ? other : own
  const done = { ...other.done, ...own.done }, { hide: _, ...x } = far, y = { ...x, ...(own.hide && { hide: 1 as const }), done }
  return y.kind && done[y.kind as OathKind] ? { ...firstOath(), ...(own.hide && { hide: 1 as const }), done } : y
}
