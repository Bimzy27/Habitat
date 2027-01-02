import type { Game, Pets, Streak } from './types'
import type { Mods } from './stats'
import { isFull } from './chapters'
import { gift } from './tree'
import { bossesBefore, fallsBefore } from './waves'
import { collarBy, jewelsOf } from './jewels'
import { canPay, type Cost, formCost, FORMS, stockIn } from './evolve'
import { TUNING as T } from './tuning'
import { num, pct, tr } from '../../lib/words'

/**
 * Pets, idea of the owner, after the ones in Idle Obelisk Miner: each is found by one deed, and each grows by doing what it loves. Three show what they ask for,
 * so there is something to work towards. Three are secret and give only a riddle, for whoever tries everything the game has.
 * Treats make any of them grow faster. They come from effort alone and are worked out like strikes, so no balance is saved.
 * Every pet that was found helps all the time, and the one that walks beside him counts double. None of them raises an attribute: they push along what is there already.
 * Saved is only which were found, how much of its deed had been done by then, and the treats each got. The rest follows.
 */
export type PetId = 'boar' | 'raven' | 'tortoise' | 'mimic' | 'mole' | 'phoenix'
/** What a pet can grow by: something that is counted anyway and only ever goes up. */
export type Love = 'full' | 'bosses' | 'active' | 'runs' | 'work' | 'falls'
export interface Known { g: Game; effort: number; active: number; best: number }
/** All that is needed to know how far a pet has come. Rules that know less than that only ask about pets that need less. */
type Grown = Pick<Known, 'g'> & Partial<Known> & { level: number }
export interface Goal { n: number; of: number }
export interface Pet {
  id: PetId; name: string; kind: string; line: string
  secret?: boolean
  goal: string // what it asks for. With a secret one this is only told once it is found
  riddle?: string
  way: (k: Known, streaks: () => Streak[]) => Goal
  love: Love; loves: string
  effect: (n: number) => string
}
const P = T.pets, crafts = (g: Game) => [g.dig && Object.keys(g.dig.stones).length > 0, (g.grove?.felled ?? 0) > 0, Object.keys(g.water?.log ?? {}).length > 0].filter(Boolean).length
/** The longest running streak of one habit, against so many days or, for a weekly goal, weeks. */
export const streak = (l: Streak[], days: number, weeks: number): Goal => ({ n: Math.min(days, Math.max(0, ...l.map(s => s.unit === 'day' ? s.best : Math.floor(s.best * s.per / 7 * days / weeks)))), of: days })
export const PETS: Pet[] = [
  { id: 'raven', name: tr('Tollbeak'), kind: tr('Raven'), line: tr('Takes a cut of everything.'), goal: tr('Bring down the boss of wave {n}', { n: P.ravenFalls * T.wave.perFall }), way: k => ({ n: Math.min(k.best - 1, P.ravenFalls * T.wave.perFall), of: P.ravenFalls * T.wave.perFall }), love: 'bosses', loves: tr('Grows with every boss you beat'), effect: n => tr('+{p} gold', { p: pct(n * P.gold) }) },
  { id: 'boar', name: tr('Grudge'), kind: tr('War boar'), line: tr('Never lets go of anything.'), goal: tr('Keep one habit for {n} days in a row', { n: P.boarDays }), way: (_, s) => streak(s(), P.boarDays, 1), love: 'full', loves: tr('Grows with every full day of habits'), effect: n => tr('Habits push you {p} further', { p: pct(n * P.surge) }) },
  { id: 'tortoise', name: tr('Old Rampart'), kind: tr('Siege tortoise'), line: tr('Has outlived nine sieges.'), goal: tr('Keep one habit for {n} days in a row', { n: P.tortoiseDays }), way: (_, s) => streak(s(), P.tortoiseDays, 5), love: 'active', loves: tr('Grows with every day you show up'), effect: n => tr('Fights {n} h longer while you are away', { n: num(n * P.away) }) },
  { id: 'mimic', name: tr('Latch'), kind: tr('Mimic'), line: tr('Never pays, always collects.'), secret: true, riddle: tr('Three doors, and something behind each of them that is not a chest.'), goal: tr('Go behind three different dungeon doors'), way: ({ g }) => ({ n: Math.min(3, new Set((g.delve?.runs ?? []).map(r => r.door)).size), of: 3 }), love: 'runs', loves: tr('Grows with every dungeon run'), effect: n => tr('+{p} from dungeon runs', { p: pct(n * P.haul) }) },
  { id: 'mole', name: tr('Undermaw'), kind: tr('Crystal mole'), line: tr('Hears a pickaxe a mile off.'), secret: true, riddle: tr('It listens for a stone, a falling tree and a splash.'), goal: tr('Find a stone, fell a tree and land a fish'), way: ({ g }) => ({ n: crafts(g), of: 3 }), love: 'work', loves: tr('Grows with every strike, tree and catch'), effect: n => tr('Professions work {p} faster', { p: pct(n * P.work) }) },
  { id: 'phoenix', name: tr('Cinderwake'), kind: tr('Phoenix'), line: tr('An ending never stopped it.'), secret: true, riddle: tr('It only rises where something great has ended.'), goal: tr('Ascend after {n} full days', { n: T.feathers.full }), way: ({ g }) => ({ n: (g.chapters ?? []).some(isFull) || g.climb > (g.chapters ?? []).length ? 1 : 0, of: 1 }), love: 'falls', loves: tr('Grows with every boss that falls for good'), effect: n => tr('+{p} power against bosses', { p: pct(n * P.boss) }) }
]
export const PET = Object.fromEntries(PETS.map(p => [p.id, p])) as Record<PetId, Pet>

// ---- what they have done
const waves = (g: Game) => [...g.tops, g.run.wave]
const done: Record<Love, (k: Pick<Known, 'g'> & Partial<Known>) => number> = {
  full: k => (k.effort ?? 0) / T.fullDay, active: k => k.active ?? 0, bosses: ({ g }) => waves(g).reduce((a, w) => a + bossesBefore(w), 0), falls: ({ g }) => waves(g).reduce((a, w) => a + fallsBefore(w), 0),
  runs: ({ g }) => g.delve?.spent ?? 0, work: ({ g }) => (g.dig?.spent ?? 0) + (g.water?.spent ?? 0) + (g.grove?.felled ?? 0)
}
const own = (g: Game, id: string) => g.pets?.own[id]
/** What it takes from level 1 to this one. */
export const growthFor = (level: number) => { let n = 0; for (let l = 1; l < level; l++) n += P.next(l); return n }
export interface PetView { pet: Pet; found: boolean; fresh: boolean; beside: boolean; level: number; into: number; need: number; full: boolean; wait: number | null; jewels: number; counts: number; form: number; next: Evolving | null }
/** Its next form: the level it asks for and what it costs. can: all of it is there. */
export interface Evolving { form: number; level: number; cost: (Cost & { has: number })[]; can: boolean }
/** level: what his own level allows, see T.cap.pet. A pet that has to wait keeps what it learned meanwhile. */
export function petOf(k: Grown, id: PetId): PetView {
  const pet = PET[id], x = own(k.g, id), beside = !!x && palOf(k.g) === id, close = beside || !!x && secondOf(k.g) === id; if (!x) return { pet, found: false, fresh: false, beside, level: 0, into: 0, need: P.next(1), full: false, wait: null, jewels: 0, counts: 0, form: 0, next: null }
  const form = Math.min(FORMS, x.form ?? 0), jewels = jewelsOf(k.g, `pet-${id}`), grown = x.fed * P.treat + Math.floor(Math.max(0, done[pet.love](k) - x.n) * P.love[pet.love]), cap = Math.min(P.max, T.cap.pet(k.level)); let level = 1; while (level < cap && grown >= growthFor(level + 1)) level++
  const full = level >= P.max, need = full ? 1 : P.next(level), into = full ? 1 : Math.min(need, grown - growthFor(level)); let wait = null as number | null
  if (!full && into >= need) for (let l = k.level; l < 200; l++) if (T.cap.pet(l) > level) { wait = l; break }
  return { pet, found: true, fresh: !x.met, beside, level, into, need, full, wait, jewels, form, next: evolving(k.g, id, level, form), counts: worthOf(level, close, jewels, form) * (1 + gift(k.g, 'pals')) }
}
/** What a level counts for: twice beside him, more with each gem on its collar and more in a greater form. */
export const worthOf = (level: number, beside: boolean, jewels: number, form = 0) => level * (beside ? P.beside : 1) * collarBy(jewels) * P.help[form]
function evolving(g: Game, id: PetId, level: number, form: number): Evolving | null { if (!g.hunt || form >= FORMS) return null; const need = P.forms[form].level, cost = formCost(id, form + 1); return { form: form + 1, level: need, cost: cost.map(c => ({ ...c, has: stockIn(g, c.realm) })), can: level >= need && canPay(g, cost) } }
/** What it is called in the art: each form has paintings of its own. */
export const lookOfPet = (id: PetId, form: number) => form ? `${id}${form + 1}` : id
export const petsOf = (k: Known & { level: number }) => PETS.map(p => petOf(k, p.id))
/** Who walks beside him. The first one he found, until he picks another. */
export const palOf = (g: Game): PetId | null => { const l = g.pets?.own ?? {}; return l[g.pets?.pal ?? ''] ? g.pets!.pal as PetId : (Object.keys(l).filter(id => id in PET) as PetId[]).sort((a, b) => l[a].at - l[b].at || a.localeCompare(b))[0] ?? null }
/** With Pack Leader on the artifact bow another one counts as beside him: the one that got the most treats. */
export const secondOf = (g: Game): PetId | null => { if (!gift(g, 'pack')) return null; const l = g.pets?.own ?? {}, pal = palOf(g); return (Object.keys(l).filter(id => id in PET && id !== pal) as PetId[]).sort((a, b) => l[b].fed - l[a].fed || l[a].at - l[b].at || a.localeCompare(b))[0] ?? null }
export const goalOf = (k: Known, id: PetId, streaks: () => Streak[]): Goal => { const { n, of } = PET[id].way(k, streaks); return { n: Math.max(0, n), of } }

// ---- finding them
/** Looks whether a deed has brought a new pet. What was found stays, whatever happens to the streak or the habit. Returns the same object when nothing changed. */
export function discover(k: Known, streaks: () => Streak[], now: number): Game {
  const { g } = k; if (!g.start) return g
  let list: Streak[] | null = null; const known = () => list ??= streaks(), news = PETS.filter(p => { if (own(g, p.id)) return false; const { n, of } = goalOf(k, p.id, known); return n >= of })
  if (!news.length) return g
  return { ...g, pets: { from: g.pets?.from ?? k.effort - P.start * P.effort, pal: g.pets?.pal ?? '', own: { ...g.pets?.own, ...Object.fromEntries(news.map((p, i) => [p.id, { at: now + i, n: done[p.love](k), fed: 0 }])) } } }
}
const change = (g: Game, id: string, by: Partial<Pets['own'][string]>): Game => ({ ...g, pets: { ...g.pets!, own: { ...g.pets!.own, [id]: { ...g.pets!.own[id], ...by } } } })
/** It has been shown to him. */
export const meet = (g: Game, id: string): Game => own(g, id) && !own(g, id)!.met ? change(g, id, { met: 1 }) : g
export const walkWith = (g: Game, id: string): Game => own(g, id) && palOf(g) !== id ? { ...g, pets: { ...g.pets!, pal: id } } : g

// ---- treats
export const treatsOf = ({ g, effort }: Pick<Known, 'g' | 'effort'>) => g.pets ? Math.max(0, Math.floor((effort - g.pets.from) / P.effort) - Object.values(g.pets.own).reduce((a, x) => a + x.fed, 0)) : 0
export function feed(k: Known & { level: number }, id: PetId): Game { const v = petOf(k, id); return !v.found || v.full || v.wait || treatsOf(k) < 1 ? k.g : change(k.g, id, { fed: own(k.g, id)!.fed + 1 }) }
/** Treats for one pet until it reaches its next level, or until there are none left. */
export function feedUp(k: Known & { level: number }, id: PetId): Game { const from = petOf(k, id).level; let { g } = k; for (let i = 0; i < 500; i++) { const x = { ...k, g }, n = petOf(x, id).level > from ? g : feed(x, id); if (n === g) break; g = n } return g }
/** Whether feedAll would do anything. Asked every second, so it looks for one pet and feeds nobody. */
export const canFeed = (k: Known & { level: number }) => treatsOf(k) >= 1 && petsOf(k).some(p => p.found && !p.full && !p.wait)
/** Gives them all away, always to the one that needs least for its next level. */
export function feedAll(k: Known & { level: number }): Game {
  let { g } = k; for (let i = 0; i < 1000; i++) { const x = { ...k, g }, v = petsOf(x).filter(p => p.found && !p.full && !p.wait).sort((a, b) => a.need - a.into - (b.need - b.into))[0], n = v ? feed(x, v.pet.id) : g; if (n === g) break; g = n }
  return g
}

// ---- greater forms
/** Takes on its next form. It keeps its level, its collar and what it does, and does it better. */
export function evolve(k: Known & { level: number }, id: PetId): Game { const v = petOf(k, id); return v.next?.can ? change(k.g, id, { form: v.next.form }) : k.g }
export function evolveAll(k: Known & { level: number }): Game { let { g } = k; for (const p of PETS) for (let i = 0; i < FORMS; i++) g = evolve({ ...k, g }, p.id); return g }

// ---- what they change elsewhere
const counts = (k: Grown, id: PetId) => own(k.g, id) ? petOf(k, id).counts : 0
/** What they do in the fight. Read by layers.ts beside the layers, because none of it is Power: there is nothing to multiply in the sheet. */
export function helping(k: Grown, m: Pick<Mods, 'boss'> & { surge: number; gold: number }) { if (!k.g.pets) return; m.gold *= 1 + counts(k, 'raven') * P.gold; m.surge *= 1 + counts(k, 'boar') * P.surge; m.boss *= 1 + counts(k, 'phoenix') * P.boss }
export const awayBy = (k: Grown) => counts(k, 'tortoise') * P.away
export const haulBy = (k: Grown) => 1 + counts(k, 'mimic') * P.haul
export const workFor = (k: Grown) => 1 + counts(k, 'mole') * P.work

/** Two devices: every pet either of them found, with all its treats. Who walks along follows the one used last (a). */
export function joinPets(a: Pets | null | undefined, b: Pets | null | undefined): Pets | null {
  if (!a || !b) return a ?? b ?? null
  const all = { ...b.own, ...a.own }; for (const id in all) { const x = a.own[id], y = b.own[id]; if (x && y) all[id] = { at: Math.min(x.at, y.at), n: Math.min(x.n, y.n), fed: Math.max(x.fed, y.fed), ...((x.met || y.met) && { met: 1 as const }), ...((x.form || y.form) && { form: Math.max(x.form ?? 0, y.form ?? 0) }) } }
  return { from: Math.min(a.from, b.from), pal: a.pal || b.pal, own: all }
}
