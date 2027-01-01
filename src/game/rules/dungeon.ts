import type { Delve, Game, Mats, Reward } from './types'
import { REALMS } from './items'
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
 * A run is three rooms with a choice each, and then the boss. What he does to it is taken from the bar his whole side shares (supabase/migrations/*_raid.sql).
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
const total = (n: number, picks: BoonId[]) => blowsOf(n, picks).reduce((a, b) => a + b, 0)
/** The rooms of the next run behind a door: two boons in each, one to take. They wait for him, so leaving and coming back changes nothing. */
export function roomsOf(g: Game, door: Door): [BoonId, BoonId][] {
  const rnd = seed(`${g.start}/delve/${g.delve?.spent ?? 0}/${door.days}`), left = BOONS.map(b => b.id), take = () => left.splice(Math.floor(rnd() * left.length), 1)[0]
  return Array.from({ length: ROOMS }, () => [take(), take()])
}
const paths = (rooms: [BoonId, BoonId][]) => rooms.reduce<BoonId[][]>((l, r) => l.flatMap(p => r.map(b => [...p, b])), [[]])
/** 0 to 100: against the best that could be done there with all the blows there are. */
export const scoreOf = (rooms: [BoonId, BoonId][], n: number, picks: BoonId[]) => Math.round(100 * total(n, picks) / Math.max(...paths(rooms).map(p => total(D.blows[1], p))))
/** The same sum as raid_strike in the database. */
export const damageOf = (door: Door, power: number, score: number) => Math.max(1, Math.round(100 * Math.cbrt(power / 100) * door.worth * part(score)))
/** Half for being there, half for how well it went. */
const part = (score: number) => .5 + score / 200

// ---- keys and runs
export const keysOf = ({ g, effort }: Crew) => g.delve ? Math.max(0, Math.floor((effort - g.delve.from) / D.effort) - g.delve.spent) : 0
export const firstDelve = (effort: number): Delve => ({ from: effort - D.start * D.effort, spent: 0, runs: [] })
export const doorsFor = (streak: number) => DOORS.filter(d => streak >= d.days)
export interface Haul { gold: number; mats?: Mats }
/** What so many hours of work and gold come to right now. rate: his gold an hour. */
export const haul = (f: Crew, rate: number, hours: number): Haul => ({ gold: Math.round(rate * hours), mats: goods(f, hours) })
export const hoursOf = (r: { door: number; score: number }) => (DOORS.find(d => d.days === r.door)?.hours ?? 0) * part(r.score)
export interface Hero { streak: number; power: number; rate: number }
/** Whether the next run is the first of its day, which a talent of the artifact axe doubles. */
export const paysDouble = (g: Game, now: number) => (g.delve?.runs.filter(r => keyOf(new Date(r.at)) === keyOf(new Date(now))).length ?? 0) < gift(g, 'share')
/** One run, from the door to the boss. Null when he cannot go in. */
export function enter(f: Crew, { streak, power, rate }: Hero, door: Door, picks: BoonId[], now: number): { g: Game; score: number; damage: number; blows: number[]; haul: Haul } | null {
  const { g } = f, rooms = roomsOf(g, door); if (!g.delve || streak < door.days || keysOf(f) < 1 || picks.length !== ROOMS || !picks.every((p, i) => rooms[i].includes(p))) return null
  const n = blowsAt(door, power), score = scoreOf(rooms, n, picks), won = haul(f, rate, hoursOf({ door: door.days, score }) * (1 + gift(g, 'delve')) * haulBy(f) * (paysDouble(g, now) ? 2 : 1)), at = Math.max(now, ...g.delve.runs.map(r => r.at + 1)), old = now - D.weeks * WEEK
  return { score, damage: damageOf(door, power, score), blows: blowsOf(n, picks), haul: won, g: { ...g, gold: g.gold + won.gold, trades: store(g, won.mats), delve: { ...g.delve, spent: g.delve.spent + 1, runs: [...g.delve.runs.filter(r => r.at > old), { at, door: door.days, score }] } } }
}
/** Takes a passage without much thought, for whoever would rather not choose. */
export const plainPicks = (g: Game, door: Door): BoonId[] => { const rnd = seed(`${g.start}/blind/${g.delve?.spent ?? 0}/${door.days}`); return roomsOf(g, door).map(r => r[rnd() < .5 ? 0 : 1]) }
/** Uses every key behind the hardest door that is open. */
export function delveAll(f: Crew, h: Hero, now: number): Game {
  const door = doorsFor(h.streak).pop(); let g = f.g; if (!door) return g
  for (let n = keysOf(f); n > 0; n--) g = enter({ ...f, g }, h, door, plainPicks(g, door), now)?.g ?? g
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
  return { from: Math.min(a.from, b.from), spent: Math.max(a.spent, b.spent), runs, ...(Object.keys(weeks).length && { weeks }) }
}
