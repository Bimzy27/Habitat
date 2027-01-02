import type { Delve, Game, Mats, Reward } from './types'
import { REALMS } from './items'
import { type Foe, FOES } from './spoils'
import { signOf, signsFor } from './signature'
import { type StanceId, STANCES } from './stances'
import type { Side } from './races'
import { seed } from './luck'
import { type Crew, goods, store } from './trades'
import { haulBy } from './pets'
import { gift } from './tree'
import { TUNING as T } from './tuning'
import { keyOf } from '../../lib/dates'
import { tr } from '../../lib/words'

/**
 * Dungeons, idea of the owner: a streak is the way in. Each door asks for a longer one, and behind it things are harder and worth more. Habits bring keys, a key is one run.
 * A run is three rooms with a choice each, and then the boss. The two ways out of a room differ in kind, asked for by the owner on 2 Jan 2027: a gift is safe, a guard may win, treasure pays but does not help,
 * and an altar takes a blow for a stronger rest. All rooms can be seen from the start. What was chosen is saved at once and the key with it, so nothing can be tried again. What he does to it is taken from the bar his whole side shares (supabase/migrations/*_raid.sql).
 * On Monday everyone who fought gets a chest, and the side that did better gets more of everything.
 * The game works without the server: runs are kept here and handed in later (lib/raid.ts).
 */
const D = T.delve
export interface Door { days: number; name: string; realm: number; needs: number; worth: number; hours: number }
/** worth is written down in the database as well (private.door_worth): change both. */
export const DOORS: Door[] = [
  { days: 1, name: tr('The Low Vault'), realm: 0, ...D.doors[0] }, { days: 3, name: tr('Hall of Chains'), realm: 2, ...D.doors[1] },
  { days: 7, name: tr('The Drowned Crypt'), realm: 3, ...D.doors[2] }, { days: 30, name: tr('The Nightless Keep'), realm: 6, ...D.doors[3] }
]
export const ROOMS = 3

// ---- what helps against the boss. Which is best depends on how many blows he has and on what the next rooms offer.
export type BoonId = 'edge' | 'flurry' | 'finish' | 'opening' | 'rising' | 'twin'
export interface Boon { id: BoonId; name: string; icon: string; says: string }
export const BOONS: Boon[] = [
  { id: 'edge', name: tr('Black Whetstone'), icon: 'runeblade', says: tr('Every blow {n} stronger', { n: `+${Math.round(D.edge * 100)}%` }) },
  { id: 'flurry', name: tr('Quick Hands'), icon: 'da-viper', says: tr('{n} more blow|{n} more blows', { n: D.flurry }) },
  { id: 'finish', name: tr('Last Word'), icon: 'maul', says: tr('The last blow counts {n} times', { n: D.finish }) },
  { id: 'opening', name: tr('Kick the Door In'), icon: 'breaker', says: tr('The first blow counts {n} times', { n: D.opening }) },
  { id: 'rising', name: tr('Rising Fury'), icon: 'layer-spirit', says: tr('Each blow {n} stronger than the one before', { n: `+${Math.round(D.rising * 100)}%` }) },
  { id: 'twin', name: tr('Second Fang'), icon: 'fang', says: tr('Every second blow {n} stronger', { n: `+${Math.round(D.twin * 100)}%` }) }
]
export const BOON = Object.fromEntries(BOONS.map(b => [b.id, b])) as Record<BoonId, Boon>
/** How often he gets to strike: his strength against what the door asks for. */
export const blowsAt = (door: Door, power: number) => Math.max(D.blows[0], Math.min(D.blows[1], D.par + Math.floor(Math.log(Math.max(1, power) / door.needs) / Math.log(D.step))))
/** Each blow against the boss, one after another, where a plain one is 1. */
export function blowsOf(n: number, picks: BoonId[]): number[] {
  const has = (b: BoonId) => picks.includes(b), all = n + (has('flurry') ? D.flurry : 0)
  return Array.from({ length: all }, (_, i) => (has('edge') ? 1 + D.edge : 1) * (has('rising') ? 1 + D.rising * i : 1) * (has('twin') && i % 2 ? 1 + D.twin : 1) * (has('opening') && !i ? D.opening : 1) * (has('finish') && i === all - 1 ? D.finish : 1))
}
// ---- the rooms
export type Kind = 'gift' | 'guard' | 'loot' | 'altar'
/** foe: who stands in the way, one of the three of the door's realm, and so the stance it is weak to. */
export interface Offer { kind: Kind; boon?: BoonId; foe?: number }
export type Room = [Offer, Offer]
/** What was done in a room. i: which of the two, w: 1 when the guard fell, 0 when it did not. */
export type Step = { i: number; w?: number }
const PAIRS: [Kind, Kind][] = [['gift', 'guard'], ['gift', 'loot'], ['gift', 'altar'], ['guard', 'loot'], ['altar', 'loot']]
/** The run he is on, or the next one: its number. */
const nth = (g: Game, door: Door) => g.delve?.on?.door === door.days ? g.delve.on.n : g.delve?.spent ?? 0
/** The rooms of a run behind a door. They wait for him, so leaving and coming back changes nothing. */
export function roomsOf(g: Game, door: Door): Room[] {
  const rnd = seed(`${g.start}/delve/${nth(g, door)}/${door.days}`), pick = <X,>(l: X[]) => l.splice(Math.floor(rnd() * l.length), 1)[0], boons = BOONS.map(b => b.id), pairs = [...PAIRS]
  return Array.from({ length: ROOMS }, () => { const l = pick(pairs).map((kind): Offer => ({ kind, ...((kind === 'gift' || kind === 'guard') && { boon: pick(boons) }), ...(kind === 'guard' && { foe: Math.floor(rnd() * 3) }) })); return (rnd() < .5 ? l : l.reverse()) as Room })
}
export const guardOf = (door: Door, o: Offer): Foe => FOES[door.realm][o.foe ?? 0]
/** What he has in each stance decides about guards, and his signature moves about everything: each kind of them is good in one kind of room. */
export interface Arms { might: Record<StanceId, number>; g: Pick<Game, 'sign'> }
/** How likely the guard falls. */
export function oddsOf(a: Arms, door: Door, o: Offer): { p: number; strong: boolean; sign: boolean } {
  const s = guardOf(door, o).stance, strong = a.might[s] >= Math.max(...STANCES.map(x => a.might[x.id])), sign = signOf(a.g, s)?.goal === 'giant'
  return { p: Math.min(1, D.odds + (strong ? D.strong : 0) + (sign ? D.slayer : 0)), strong, sign }
}
/** Hours of a treasure, next to what a perfect run behind this door brings, and what an altar makes of every blow. */
export const lootOf = (g: Pick<Game, 'sign'>) => D.loot * (1 + signsFor(g, 'hoard') * D.hoarder)
export const altarOf = (g: Pick<Game, 'sign'>) => D.altar + signsFor(g, 'trail') * D.trailer
/** All that the rooms have come to so far. */
export interface Bag { boons: BoonId[]; blows: number; all: number; loot: number }
export function bagOf(g: Pick<Game, 'sign'>, rooms: Room[], steps: Step[]): Bag {
  const b: Bag = { boons: [], blows: 0, all: 1, loot: 0 }
  steps.forEach((s, k) => { const o = rooms[k][s.i]; if (o.kind === 'loot') b.loot += lootOf(g); else if (o.kind === 'altar') { b.blows--; b.all += altarOf(g) } else if (o.kind === 'gift' || s.w) { b.boons.push(o.boon!); if (o.kind === 'guard') b.blows++ } else b.blows-- })
  return b
}
/** His blows after those rooms. n: what he came with. */
export const strikes = (n: number, b: Bag) => blowsOf(Math.max(1, n + b.blows), b.boons).map(x => x * b.all)
const total = (n: number, b: Bag) => strikes(n, b).reduce((a, x) => a + x, 0), PATHS = Array.from({ length: 2 ** ROOMS }, (_, k) => Array.from({ length: ROOMS }, (_, i): Step => ({ i: k >> i & 1, w: 1 })))
/** 0 to 100: against the best that could be done there with all the blows there are. */
export const scoreOf = (rooms: Room[], n: number, b: Bag) => Math.min(100, Math.round(100 * total(n, b) / Math.max(...PATHS.map(p => total(D.blows[1], bagOf({}, rooms, p))))))
/** One to three skulls for a run. */
export const skullsOf = (score: number) => 1 + D.skulls.filter(n => score >= n).length
/** The same sum as raid_strike in the database. */
export const damageOf = (door: Door, power: number, score: number) => Math.max(1, Math.round(100 * Math.cbrt(power / 100) * door.worth * part(score)))
/** Half for being there, half for how well it went. */
const part = (score: number) => .5 + score / 200
/** What a run brings home goes by how well it went far more than what it does to the boss, which the database counts as well. */
const pay = (score: number) => D.pay[0] + (D.pay[1] - D.pay[0]) * score / 100

// ---- keys and runs
export const keysOf = ({ g, effort }: Crew) => g.delve ? Math.max(0, Math.floor((effort - g.delve.from) / D.effort) - g.delve.spent) : 0
export const firstDelve = (effort: number): Delve => ({ from: effort - D.start * D.effort, spent: 0, runs: [] })
export const doorsFor = (streak: number) => DOORS.filter(d => streak >= d.days)
export interface Haul { gold: number; mats?: Mats }
/** What so many hours of work and gold come to right now. rate: his gold an hour. */
export const haul = (f: Crew, rate: number, hours: number): Haul => ({ gold: Math.round(rate * hours), mats: goods(f, hours) })
export const hoursOf = (r: { door: number; score: number }) => (DOORS.find(d => d.days === r.door)?.hours ?? 0) * pay(r.score)
export interface Hero { streak: number; power: number; rate: number; might: Record<StanceId, number> }
/** Whether the next run is the first of its day, which a talent of the artifact axe doubles. */
export const paysDouble = (g: Game, now: number) => (g.delve?.runs.filter(r => keyOf(new Date(r.at)) === keyOf(new Date(now))).length ?? 0) < gift(g, 'share')
export interface Won { score: number; damage: number; blows: number[]; haul: Haul; loot: Haul | null }
/** Goes through one room. The first one takes the key and the last one leads to the boss, and then `won` says how it went. Null when he cannot go in. i: the left or the right way. */
export function step(f: Crew, h: Hero, door: Door, i: number, now: number): { g: Game; step: Step; won: Won | null } | null {
  const { g } = f, d = g.delve, on = d?.on; if (!d || on && on.door !== door.days || !on && (h.streak < door.days || keysOf(f) < 1)) return null
  const rooms = roomsOf(g, door), had = on?.steps ?? [], o = rooms[had.length]?.[i]; if (!o) return null
  const s: Step = o.kind === 'guard' ? { i, w: +(seed(`${g.start}/guard/${nth(g, door)}/${door.days}/${had.length}`)() < oddsOf({ might: h.might, g }, door, o).p) } : { i }, steps = [...had, s], run = { n: on?.n ?? d.spent, at: on?.at ?? now, door: door.days, steps }, spent = d.spent + (on ? 0 : 1)
  if (steps.length < ROOMS) return { g: { ...g, delve: { ...d, spent, on: run } }, step: s, won: null }
  const { on: _, ...rest } = d, n = blowsAt(door, h.power), bag = bagOf(g, rooms, steps), score = scoreOf(rooms, n, bag), more = (1 + gift(g, 'delve')) * haulBy(f) * (paysDouble(g, now) ? 2 : 1), base = hoursOf({ door: door.days, score }) * more, extra = door.hours * bag.loot * more, all = haul(f, h.rate, base + extra)
  const at = Math.max(now, run.at, ...d.runs.map(r => r.at + 1)), old = now - D.weeks * WEEK
  return { step: s, won: { score, damage: damageOf(door, h.power, score), blows: strikes(n, bag), haul: all, loot: extra ? haul(f, h.rate, extra) : null }, g: { ...g, gold: g.gold + all.gold, trades: store(g, all.mats), delve: { ...rest, spent, runs: [...d.runs.filter(r => r.at > old), { at, door: door.days, score }] } } }
}
/** Goes on with a run to its end, each room as `way` says. */
export function enter(f: Crew, h: Hero, door: Door, way: number[], now: number): { g: Game; won: Won; steps: Step[] } | null {
  const steps: Step[] = []; let g = f.g
  for (const i of way) { const x = step({ ...f, g }, h, door, i, now); if (!x) return null; g = x.g; steps.push(x.step); if (x.won) return { g, won: x.won, steps } }
  return null
}
/** The door of the run he is in the middle of. */
export const openRun = (g: Game) => DOORS.find(d => d.days === g.delve?.on?.door)
/** Takes the rooms that are left without much thought, for whoever would rather not choose. */
export const plainWay = (g: Game, door: Door): number[] => { const rnd = seed(`${g.start}/blind/${nth(g, door)}/${door.days}`), way = Array.from({ length: ROOMS }, () => rnd() < .5 ? 0 : 1); return way.slice(g.delve?.on?.door === door.days ? g.delve.on.steps.length : 0) }
/** Ends the run he is on, and uses every key behind the hardest door that is open. */
export function delveAll(f: Crew, h: Hero, now: number): Game {
  const on = openRun(f.g); let g = on ? enter(f, h, on, plainWay(f.g, on), now)?.g ?? f.g : f.g; const door = doorsFor(h.streak).pop(); if (!door) return g
  for (let n = keysOf({ ...f, g }); n > 0; n--) g = enter({ ...f, g }, h, door, plainWay(g, door), now)?.g ?? g
  return g
}

// ---- the week, Monday to Monday by the clock of the server
const DAY = 86_400_000, WEEK = 7 * DAY, MONDAY = 4 * DAY // the first Monday there was
export const weekOf = (at: number) => new Date(Math.floor((at - MONDAY) / WEEK) * WEEK + MONDAY).toISOString().slice(0, 10)
/** Every week another boss waits at the end. */
export const raidRealm = (week: string) => (Math.floor((Date.parse(week) - MONDAY) / WEEK) % REALMS.length + REALMS.length) % REALMS.length
export const raidBoss = (week: string) => REALMS[raidRealm(week)].bosses[2]
export interface Bar { health: number; damage: number; fighters: number }
/** share: how much of its boss a side brought down. Past 1 it is on the next one. */
export const shareOf = (b: Bar) => b.health > 0 ? b.damage / b.health : 0
export const leader = (s: Record<Side, Bar>): Side | null => { const a = shareOf(s.dawn), b = shareOf(s.maw); return a === b ? null : a > b ? 'dawn' : 'maw' }

// ---- the chest on Monday
/** Writes down how a week ended, once the server says so. That is what puts the chest there. */
export function settleRaid(g: Game, past: { week: string; share: number; won: boolean }[]): Game {
  if (!g.delve) return g; const had = g.delve.weeks ?? {}, news = past.filter(p => !had[p.week] && !g.loot[`raid-${p.week}`])
  return news.length ? { ...g, delve: { ...g.delve, weeks: { ...had, ...Object.fromEntries(news.map(p => [p.week, { s: Math.round(p.share * 1000) / 1000, w: p.won ? 1 : 0 }])) } } } : g
}
/** What a week's chest holds, in hours. The side that won gets its bonus on everything the week brought: the runs and the chest. */
export function spoils(d: Delve, week: string): { hours: number; bonus: number } {
  const w = d.weeks?.[week], runs = d.runs.filter(r => weekOf(r.at) === week).reduce((a, r) => a + hoursOf(r), 0), hours = Math.max(D.least, runs * (D.chest[0] + D.chest[1] * Math.min(1, w?.s ?? 0)))
  return { hours, bonus: w?.w ? (runs + hours) * D.bonus : 0 }
}
export const raidChests = (g: Game): Reward[] => Object.entries(g.delve?.weeks ?? {}).map(([week, w]) => ({ id: `raid-${week}`, grade: 'raid' as const, title: w.w ? tr('Spoils of victory') : tr('Spoils of the raid'), why: w.w ? tr('Your side won: +{p}', { p: `${Math.round(D.bonus * 100)}%` }) : tr('For fighting {boss}', { boss: raidBoss(week) }) }))
export const raidHaul = (f: Crew, rate: number, week: string): Haul => { const { hours, bonus } = spoils(f.g.delve!, week); return haul(f, rate, hours + bonus) }

/** Two devices: no run is lost, and no key is used twice. */
export function joinDelve(a: Delve | null | undefined, b: Delve | null | undefined): Delve | null {
  if (!a || !b) return a ?? b ?? null
  const weeks = { ...b.weeks, ...a.weeks }, runs = [...new Map([...a.runs, ...b.runs].map(r => [r.at, r])).values()].sort((x, y) => x.at - y.at)
  // Of two runs that are not over, the one that got further. One that is over on either device stands among the runs, later than it began.
  const on = [a.on, b.on].filter(x => x && x.n >= Math.max(a.spent, b.spent) - 1 && !runs.some(r => r.at >= x.at)).sort((x, y) => y!.steps.length - x!.steps.length || x!.at - y!.at)[0]
  return { from: Math.min(a.from, b.from), spent: Math.max(a.spent, b.spent), runs, ...(Object.keys(weeks).length && { weeks }), ...(on && { on }) }
}
