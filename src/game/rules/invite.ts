import type { Entry, Game } from './types'
import { RACES, type RaceId } from './races'
import { TUNING as T } from './tuning'

/**
 * Inviting friends, asked for by the owner: somebody comes through a player's link, makes an account, and each time their streak passes a mark the inviter gets a pack of gems.
 * With enough friends who kept a week in a row comes the Herald's nameplate, for all to see. The reward is always for habits that were kept, never for an install or a sign-up.
 * Which friends count and how far they are is decided by the server (supabase/migrations/*_invites.sql), so an account made only for gems has to be used for days on end.
 * Saved is one line in the ledger for each pack, named after friend and mark: two devices that collect the same one get it once, and nothing goes when a friend leaves.
 */
export const MARKS = Object.keys(T.invite.packs).map(Number).sort((a, b) => a - b)
/** A friend as the inviter sees them. id: a random one, reached: the highest mark, name: empty for who is not on the leaderboard. */
export interface Guest { id: string; reached: number; name: string; race: RaceId | null }
export interface Pack { id: string; mark: number; gems: number }

const line = (id: string, mark: number) => `friend-${id}-${mark}`, LINE = /^friend-(.+)-(\d+)$/
/** The friends whose packs were collected, with the highest mark of each. */
export function befriended(g: Pick<Game, 'ledger'>): Map<string, number> {
  const m = new Map<string, number>()
  for (const k in g.ledger) { const x = LINE.exec(k); if (x) m.set(x[1], Math.max(m.get(x[1]) ?? 0, +x[2])) }
  return m
}
export const hasPackOf = (g: Pick<Game, 'ledger'>, id: string, mark: number) => !!g.ledger[line(id, mark)]
/** Packs that are ready and not collected yet. Only so many friends ever bring any. */
export function packsFor(g: Pick<Game, 'ledger'>, guests: Guest[]): Pack[] {
  const had = befriended(g), out: Pack[] = []
  for (const f of guests) {
    if (!had.has(f.id) && had.size >= T.invite.friends) continue
    const news = MARKS.filter(m => m <= f.reached && !hasPackOf(g, f.id, m)); if (!news.length) continue
    had.set(f.id, f.reached); out.push(...news.map(mark => ({ id: f.id, mark, gems: T.invite.packs[mark] })))
  }
  return out
}
/** Who stands on the page, no more than bring gems: friends whose packs were collected, also when the server knows them no longer, then the rest with a streak first. */
export function rowsOf(g: Pick<Game, 'ledger'>, guests: Guest[]): Guest[] {
  const had = befriended(g), by = new Map(guests.map(f => [f.id, f])), old = [...had].map(([id, reached]) => by.get(id) ?? { id, reached, name: '', race: null })
  return [...old, ...guests.filter(f => !had.has(f.id)).sort((a, b) => +(b.reached > 0) - +(a.reached > 0))].slice(0, T.invite.friends)
}
export const gemsOfPacks = (l: Pack[]) => l.reduce((a, p) => a + p.gems, 0)
/** Takes everything that is ready. */
export const collectPacks = (g: Game, guests: Guest[], now: number): Game => { const l = packsFor(g, guests); return l.length ? { ...g, ledger: { ...g.ledger, ...Object.fromEntries(l.map(p => [line(p.id, p.mark), { g: p.gems, at: now } as Entry])) } } : g }

/** Who was invited gets something too, once, for the first streak of their own. Whether it was reached is the server's word, like the marks of the others. */
const GUEST = 'welcome-gift'
export const hasGift = (g: Pick<Game, 'ledger'>) => !!g.ledger[GUEST]
export const giftDue = (g: Pick<Game, 'ledger'>, reached: number) => reached >= T.invite.guest.mark && !hasGift(g)
export const takeGift = (g: Game, now: number): Game => hasGift(g) ? g : { ...g, ledger: { ...g.ledger, [GUEST]: { g: T.invite.guest.gems, at: now } } }

const WEEK = 7
/** Friends who kept a week in a row, up to as many as the nameplate takes. */
export const heralds = (g: Pick<Game, 'ledger'>) => Math.min(T.invite.plate, [...befriended(g).values()].filter(m => m >= WEEK).length)
/** The nameplate he has earned, as others get it. */
export const plateOf = (g: Pick<Game, 'ledger'>) => heralds(g) >= T.invite.plate ? 'herald' : ''
/** Other people's come from their devices, so only what exists gets through. */
export const readPlate = (x: unknown) => x === 'herald' ? 'herald' : ''

const ID = /^[0-9a-f-]{8,40}$/
/** The server's list. Names were typed by other people, so nothing is taken as it is. */
export const readGuests = (x: unknown): Guest[] => (Array.isArray(x) ? x : []).filter(f => f && typeof f.id === 'string' && ID.test(f.id)).slice(0, 50)
  .map(f => ({ id: f.id, reached: Math.max(0, ...MARKS.filter(m => m <= Number(f.reached))), name: typeof f.name === 'string' && /^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(f.name) ? f.name : '', race: RACES.find(r => r.id === f.race)?.id ?? null }))
/** For the test lab: as if nobody had come. */
export const forgetFriends = (g: Game): Game => ({ ...g, ledger: Object.fromEntries(Object.entries(g.ledger).filter(([k]) => !LINE.test(k))) })
