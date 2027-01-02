import { useSyncExternalStore } from 'react'
import { clearBonds, loadBonds } from './bonds'
import { rpc } from './cloud'
import { get } from './store'
import { today } from './dates'
import { readPlayer, type Player } from '../game/rules/standing'
import { readHabits, readWeek, shownBy, type Theirs } from './together'
import { tr } from './words'

/** The friends of the signed-in player, as the server tells them (supabase/migrations/*_friends.sql). Both sides have to agree before either sees more than the leaderboard shows. */
export interface Friend extends Player { week: ReturnType<typeof readWeek>; habits: Theirs[] }
export interface Friends {
  user: string | null; at: number | null; busy: boolean; error: string
  friends: Friend[]; asking: Player[] // who waits for an answer
  asked: string[]; blocked: string[]; shares: boolean // whether the server holds anything this player shows
}
const none = (): Friends => ({ user: null, at: null, busy: false, error: '', friends: [], asking: [], asked: [], blocked: [], shares: false })
let f = none(), ask = 0
const subs = new Set<() => void>(), put = (p: Partial<Friends>) => { f = { ...f, ...p }; subs.forEach(x => x()) }
export const useFriends = () => useSyncExternalStore(x => { subs.add(x); return () => subs.delete(x) }, () => f, () => f)

const SAYS: Record<string, string> = { no_player: tr('Nobody has that name. Check how it is written.'), no_name: tr('Choose a player name first.'), too_many_friends: tr('That is as many friends as fit.'), sign_in: tr('Sign in first.') }
export const sayFriends = (e: unknown, more: Record<string, string> = {}) => { const t = String((e as { message?: string })?.message ?? e); return new Error(Object.entries({ ...SAYS, ...more }).find(([k]) => t.includes(k))?.[1] ?? (/fetch|network|load failed|timeout/i.test(t) || !navigator.onLine ? tr('You are offline. Your friends come back when you are connected.') : tr('That did not work. Try again in a moment.'))) }
const call = async (name: string, args: object = {}) => { try { return await rpc(name, args) } catch (e) { throw sayFriends(e) } }
const names = (x: unknown) => (Array.isArray(x) ? x : []).filter((n): n is string => typeof n === 'string' && /^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(n)), cards = (x: unknown) => (Array.isArray(x) ? x : []) as Record<string, unknown>[]

export async function loadFriends(user: string) {
  if (f.user !== user) { f = none(); sent = '' }
  const n = ++ask; put({ user, busy: true, error: '' }); loadBonds()
  try {
    const d = await call('friends') as Record<string, unknown> | null, t = today(); if (n !== ask) return
    put({ friends: cards(d?.friends).flatMap(c => { const p = readPlayer(c); return p ? [{ ...p, week: readWeek(c.week, t), habits: readHabits(c.habits, t) }] : [] }), asking: cards(d?.asking).map(readPlayer).filter(p => !!p), asked: names(d?.asked), blocked: names(d?.blocked), shares: d?.shares === true, at: Date.now(), busy: false })
  } catch (e) { if (n === ask) put({ busy: false, error: (e as Error).message }) }
}
export const clearFriends = () => { ask++; clearBonds(); sent = ''; f = none(); subs.forEach(x => x()) }
const then = async <T,>(p: Promise<T>) => { const r = await p; if (f.user) await loadFriends(f.user); return r }

export const findPlayers = async (wanted: string) => cards(await call('find_players', { wanted })).map(readPlayer).filter(p => !!p)
/** 'friends' when the other one had asked already. */
export const askFriend = (name: string) => then(call('ask_friend', { player_name: name })) as Promise<'asked' | 'friends'>
export const answerFriend = (name: string, yes: boolean) => then(call('answer_friend', { player_name: name, yes }))
/** Ends a friendship or takes a question back. */
export const dropFriend = (name: string) => then(call('drop_friend', { player_name: name }))
export const blockPlayer = (name: string, blocked: boolean) => then(call('block_player', { player_name: name, blocked }))

// ---- what this player shows
const wants = new Set<string>()
/** The week is only sent while somebody may see it. Friends count by themselves, anything else (a clan) says so here. */
export const needWeek = (who: string, on: boolean) => { if (wants.has(who) === on) return; if (on) wants.add(who); else wants.delete(who); put({}) }
let sent = '', sentAt = 0
const EVERY = 60_000
export const nextTell = () => Math.max(0, sentAt + EVERY - Date.now())
/** Sends what this player shows, if it changed. Throws when it did not arrive, for a choice that has to hold at once. */
export async function tellNow() {
  if (!f.at) return
  const { week, habits } = shownBy(get(), today()), what = { week: f.friends.length || wants.size ? week : null, habits }, now = JSON.stringify(what)
  if (now === sent || (!what.week && !habits.length && !f.shares)) return
  sentAt = Date.now(); await call('share_progress', what); sent = now; f = { ...f, shares: !!what.week || habits.length > 0 }
}
/** The same in the background: trouble is left for the next time. */
export const tell = () => tellNow().catch(() => {})
