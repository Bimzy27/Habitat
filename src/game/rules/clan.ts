import type { Player } from './standing'
import { type Flag, readFlag } from './banner'
import type { Side } from './races'
import type { Sort } from '../../lib/ranks'

/** A group of players with a leaderboard of its own (supabase/migrations/*_clans.sql). Everyone may lead one and be in several. */
export interface Clan extends Known { code: string; leads: boolean; leader: string; /** battles fought and won, and the highest rank it ever held */ wins: number; best: number; /** the side it goes to once this week's battle is fought */ turn: Side | null }
/** What everybody hears of a clan. side: whose banner it carries and who it meets in battle (its members may be of either), rating: how strong it is in battle (war.ts). */
export interface Known { id: string; name: string; members: number; side: Side; banner: Flag; rating: number; battles: number }
/** A clan that asks for the player, by the name of whoever asked. */
export interface Call extends Known { by: string }
/** What a link leads to. */
export interface Found extends Known { leader: string; in: boolean }
/** The same limits as in the database. */
export const CLAN = { members: 50, each: 10 }

const NAME = /^[A-Za-z0-9]+([ '-][A-Za-z0-9]+)*$/, PLAYER = /^[A-Za-z][A-Za-z0-9_]{2,15}$/, ID = /^[0-9a-f-]{36}$/, CODE = /^[0-9a-f]{10}$/
export const clanNameOk = (n: string) => n.length >= 3 && n.length <= 24 && NAME.test(n) && /[A-Za-z]/.test(n)
/** The code in whatever somebody pasted: the code alone, or a whole link. */
export const codeIn = (t: string): string | null => { const x = t.trim().toLowerCase(), c = /[?&]clan=([0-9a-f]{10})(?![0-9a-f])/.exec(x)?.[1] ?? x.replace(/[\s-]/g, ''); return CODE.test(c) ? c : null }

type Raw = Record<string, unknown>
const count = (x: unknown) => { const n = Math.floor(Number(x)); return Number.isFinite(n) && n > 0 ? n : 0 }, list = (x: unknown): Raw[] => Array.isArray(x) ? x.filter(e => !!e && typeof e === 'object') : []
const player = (x: unknown) => typeof x === 'string' && PLAYER.test(x) ? x : ''
/** Names come from other people, so nothing is taken as it is. */
const base = (x: Raw): Known | null => { const side: Side = x.side === 'maw' ? 'maw' : 'dawn'; return typeof x.id === 'string' && ID.test(x.id) && typeof x.name === 'string' && clanNameOk(x.name) ? { id: x.id, name: x.name, members: count(x.members), side, banner: readFlag(x.banner, side), rating: count(x.rating) || 1000, battles: count(x.battles) } : null }
export const readClan = (x: Raw): Clan | null => { const b = base(x); return b && { ...b, code: typeof x.code === 'string' && CODE.test(x.code) ? x.code : '', leads: x.leads === true, leader: player(x.leader), wins: count(x.wins), best: Math.min(5, count(x.best)), turn: x.turn === 'dawn' || x.turn === 'maw' ? x.turn : null } }
export const readCall = (x: Raw): Call | null => { const b = base(x), by = player(x.by); return b && by ? { ...b, by } : null }
export const readFound = (x: unknown): Found | null => { const r = x as Raw | null, b = r && base(r); return b && { ...b, leader: player(r!.leader), in: r!.in === true } }
export const readClans = (x: unknown): { mine: Clan[]; calls: Call[] } => { const d = (x ?? {}) as Raw; return { mine: list(d.mine).map(readClan).filter(c => !!c), calls: list(d.calls).map(readCall).filter(c => !!c) } }

/** Only one side of a clan, with places of its own, as the big leaderboard has them. Whoever is level shares a place. */
export function placed<P extends Player>(rows: P[], side: Side | null, sort: Sort): P[] {
  const left = side ? rows.filter(p => p.side === side) : rows, same = (a: P, b: P) => a[sort] === b[sort] && a.renown === b.renown; let place = 0
  return side ? left.map((p, i) => { if (!i || !same(p, left[i - 1])) place = i + 1; return { ...p, place } }) : left
}
/** People who come from a list without an order, such as friends, ranked among each other the way the server does it. */
export function rankAmong<P extends Player>(people: P[], sort: Sort): P[] {
  const l = [...people].sort((a, b) => b[sort] - a[sort] || b.renown - a.renown); let place = 0
  return l.map((p, i) => { if (!i || p[sort] !== l[i - 1][sort] || p.renown !== l[i - 1].renown) place = i + 1; return { ...p, place } })
}
