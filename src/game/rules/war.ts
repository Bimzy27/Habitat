import type { DateKey } from '../../lib/types'
import type { Entry, Game, Reward } from './types'
import { addDays } from '../../lib/dates'
import { type Flag, readFlag } from './banner'
import { type Armies, type Fighter, FIGHT, ROOM, type Way } from './battle'
import { type Haul, haul } from './dungeon'
import { RACES, type Side } from './races'
import { monday, weekSum } from './rivals'
import { type Crew } from './trades'
import { TUNING as T } from './tuning'
import { clanNameOk } from './clan'
import { tr } from '../../lib/words'

/**
 * Clan battles, asked for by the owner: every week a clan meets one of the other side, and the habits of its members decide how strong they stand there. The server matches the clans, has the fight
 * played (battle.ts) and keeps the ratings (supabase/migrations/*_clan_battles.sql). Here is what a player hands in, how the server's answer is read, and what it brings.
 * Agreed with the owner: a chest of gold and goods for everyone who fought, half as much again for a win. Gems for each new rank in a season and more for the top ranks at its end. A frame
 * around the nameplate. Never Power, an item or a token, and nobody is ever shown whose week went badly. Saved are ledger lines, so two devices get everything once.
 */
const W = T.war
export const RANKS = [tr('Iron@rank'), tr('Bronze@rank'), tr('Silver@rank'), tr('Gold@rank'), tr('Obsidian@rank'), tr('Undying@rank')], FROM = [0, 1000, 1150, 1300, 1450, 1600]
export const rankAt = (rating: number) => FROM.reduce((a, x, i) => rating >= x ? i : a, 0)

/** What the week looks like for the server: full days so far, and how many are usual, going by the three weeks before. A full week by one's own measure is all it takes, five days at most. */
export function weekFor(g: Game, today: DateKey): { week: DateKey; done: number; usual: number } {
  const week = monday(today), usual = [1, 2, 3].reduce((a, i) => a + weekSum(g, addDays(week, -7 * i)), 0) / 3
  return { week, done: Math.round(weekSum(g, week) * 10) / 10, usual: Math.max(1, Math.min(W.usual, Math.round(usual))) }
}

export interface Card { name: string; side: Side; banner: Flag; rating: number; battles: number; bot: boolean }
/** One battle as a member sees it. own: which side is theirs, foes: how many march for the other one so far, came and left: for both sides. won: by the own clan, null until it is fought. */
export interface Battle { id: string; week: DateKey; own: 0 | 1; cards: [Card, Card]; foes: number; won: boolean | null; watch: boolean; came: [number, number]; left: [number, number]; before: number; after: number }
export interface Past { week: DateKey; season: number; won: boolean; rank: number; end: number | null }
export interface Front { week: DateKey; at: number; /** how far this device's clock is behind the server's */ skew: number; season: number; ends: number; due: boolean; march: { clan: string; way: Way; now: boolean } | null; clans: Record<string, { marching: string[]; battles: Battle[] }>; past: Past[] }

type Raw = Record<string, unknown>
const DATE = /^\d{4}-\d\d-\d\d$/, ID = /^[0-9a-f-]{36}$/, NAME = /^[A-Za-z][A-Za-z0-9_]{2,15}$/, SIDE: Side[] = ['dawn', 'maw'], WAYS: Way[] = ['melee', 'ranged', 'magic']
const num = (x: unknown, or = 0) => { const n = Number(x); return Number.isFinite(n) ? n : or }, whole = (x: unknown, or = 0) => Math.max(0, Math.floor(num(x, or))), list = (x: unknown): Raw[] => Array.isArray(x) ? x.filter(e => !!e && typeof e === 'object') : [], rank = (x: unknown) => Math.min(RANKS.length - 1, whole(x)), two = (x: unknown): [number, number] => Array.isArray(x) ? [whole(x[0]), whole(x[1])] : [0, 0]
const isWay = (x: unknown): x is Way => WAYS.includes(x as Way)
export const readCard = (x: unknown, side: Side): Card => { const c = (x ?? {}) as Raw; return { name: typeof c.name === 'string' && clanNameOk(c.name) ? c.name : '?', side, banner: readFlag(c.banner, side), rating: whole(c.rating, 1000), battles: whole(c.battles), bot: c.bot === true } }
function readBattle(x: Raw): Battle | null {
  if (typeof x.id !== 'string' || !ID.test(x.id) || !DATE.test(String(x.week))) return null
  const own = x.side === 1 ? 1 : 0, c = Array.isArray(x.cards) ? x.cards : [], s = (x.sizes ?? {}) as Raw, cards: [Card, Card] = [readCard(c[0], 'dawn'), readCard(c[1], 'maw')], after = Array.isArray(x.after) ? whole(x.after[own]) : 0
  return { id: x.id, week: String(x.week), own, cards, foes: whole(x.marching), won: x.won === 0 || x.won === 1 ? x.won === own : null, watch: x.fight === FIGHT, came: two(s.came), left: two(s.left), before: cards[own].rating, after: after || cards[own].rating }
}
/** Nothing from outside is taken as it is. */
export function readFront(x: unknown, now: number): Front | null {
  const d = x as Raw | null; if (!d || !DATE.test(String(d.week))) return null
  const m = d.march as Raw | null, clans: Front['clans'] = {}
  for (const [id, c] of Object.entries((d.clans ?? {}) as Record<string, Raw>)) if (ID.test(id) && c) clans[id] = { marching: (Array.isArray(c.marching) ? c.marching : []).filter((n): n is string => typeof n === 'string' && NAME.test(n)), battles: list(c.battles).map(readBattle).filter(b => !!b) }
  return { week: String(d.week), at: num(d.at), skew: num(d.now, now) - now, season: whole(d.season), ends: num(d.ends), due: d.due === true, march: m && typeof m.clan === 'string' && isWay(m.way) ? { clan: m.clan, way: m.way, now: m.now === true } : null, clans,
    past: list(d.past).filter(p => DATE.test(String(p.week))).map(p => ({ week: String(p.week), season: whole(p.season), won: p.won === true, rank: rank(p.rank), end: p.end === null || p.end === undefined ? null : rank(p.end) })) }
}
/** One fighter for the picture. me: the player themself. */
export type Seen = Fighter & { me?: boolean }
export interface Replay { seed: number; armies: [Seen[], Seen[]]; won: 0 | 1 }
/** The numbers have to stay as they are, or the fight would go another way than on the server. Only names and people are checked here, and gear where it is drawn. */
export function readReplay(x: unknown): Replay | null {
  const d = x as Raw | null; if (!d || d.fight !== FIGHT || !Array.isArray(d.armies) || d.armies.length !== 2) return null
  const armies = d.armies.map((a, s) => list(a).filter(f => isWay(f.s) && num(f.m) > 0).map((f): Seen => ({ n: typeof f.n === 'string' && NAME.test(f.n) ? f.n : '', r: RACES.find(r => r.id === f.r)?.id ?? RACES.find(r => r.side === SIDE[s])!.id, s: f.s as Way, m: num(f.m), w: (f.w && typeof f.w === 'object' ? f.w : {}) as Record<string, string>, ...(f.b === true && { b: true }), ...(f.me === true && { me: true }) }))) as [Seen[], Seen[]]
  return armies.every(a => a.length) && armies.every(a => a.length <= 60 + ROOM) ? { seed: num(d.seed), armies: armies satisfies Armies, won: d.won === 1 ? 1 : 0 } : null
}
export interface Ranked extends Card { id: string; place: number; wins: number; members: number; mine: boolean }
export const readRanked = (x: unknown): Ranked[] => list(x).flatMap(c => typeof c.id === 'string' && ID.test(c.id) && SIDE.includes(c.side as Side) && typeof c.name === 'string' && clanNameOk(c.name) ? [{ ...readCard(c, c.side as Side), id: c.id, place: whole(c.place, 1), wins: whole(c.wins), members: whole(c.members), mine: c.mine === true }] : [])

// ---- what it brings
const chest = (week: DateKey) => `war-${week}`, CHEST = /^war-(\d{4}-\d\d-\d\d)$/, FRAME = /^war-frame-(\d)$/
export interface Won { gems: number; /** a rank that is new this season */ rank: number | null; /** the season that ended among the best */ end: number | null; frame: number | null }
/** Writes down what the battles he fought in bring: one chest each, gems for every rank the clan had not reached yet this season, more at the end of one for the top ranks, and the frame. */
export function settleWar(g: Game, past: Past[], now: number): { g: Game; won: Won } | null {
  const add: Record<string, Entry> = {}, won: Won = { gems: 0, rank: null, end: null, frame: null }, put = (k: string, e: Omit<Entry, 'at'>) => { if (g.ledger[k] || add[k]) return false; add[k] = { ...e, at: now }; won.gems += e.g ?? 0; return true }
  for (const p of past) put(chest(p.week), p.won ? { w: 1 } : {})
  for (const season of new Set(past.map(p => p.season))) {
    const l = past.filter(p => p.season === season), best = Math.max(...l.map(p => p.rank)), end = l.at(-1)!.end
    for (let r = 0; r <= best; r++) if (W.ranks[r] && put(`war-rank-${season}-${r}`, { g: W.ranks[r] })) won.rank = r
    if (l.length < W.faithful) continue
    if (best && put(`war-frame-${best}`, {})) won.frame = best
    if (end !== null && W.ends[end] && put(`war-end-${season}`, { g: W.ends[end] })) won.end = end
  }
  return Object.keys(add).length ? { g: { ...g, ledger: { ...g.ledger, ...add } }, won } : null
}
export const warChests = (g: Game): Reward[] => Object.entries(g.ledger).flatMap(([k, e]) => CHEST.test(k) ? [{ id: k, grade: 'raid' as const, title: e.w ? tr('Spoils of victory') : tr('War chest'), why: e.w ? tr('Your clan won its battle') : tr('For fighting beside your clan') }] : [])

// ---- the goal of the week
const GOAL = /^clan-(\d{4}-\d\d-\d\d)$/
/** One chest for each week in which a clan reached its goal with the player's help, however many clans did. Gold and goods only, less than a battle brings. */
export function settleGoal(g: Game, won: DateKey[], now: number): Game | null {
  const add = won.filter(w => !g.ledger[`clan-${w}`]); return add.length ? { ...g, ledger: { ...g.ledger, ...Object.fromEntries(add.map(w => [`clan-${w}`, { at: now }])) } } : null
}
export const goalChests = (g: Game): Reward[] => Object.keys(g.ledger).filter(k => GOAL.test(k)).map(id => ({ id, grade: 'raid' as const, title: tr('Clan chest'), why: tr('Your clan reached its weekly goal') }))
export const isGoal = (id: string) => GOAL.test(id)
export const goalHaul = (f: Crew, rate: number): Haul => haul(f, rate, T.clan.hours)

export const isWar = (id: string) => CHEST.test(id)
export const warHaul = (f: Crew, rate: number, id: string): Haul => haul(f, rate, W.hours * (f.g.ledger[id]?.w ? 1 + W.win : 1))
/** The frame around the nameplate: the best rank held in a season he fought at least half of. */
export const frameOf = (g: Pick<Game, 'ledger'>) => Math.max(0, ...Object.keys(g.ledger).map(k => +(FRAME.exec(k)?.[1] ?? 0)))
/** Other people's come from their devices, so only what exists gets through. */
export const readFrame = (x: unknown) => typeof x === 'string' && /^[1-5]$/.test(x) ? x : ''
export const frameName = (x?: string) => readFrame(x) && RANKS[+x!]
