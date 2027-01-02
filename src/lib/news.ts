import { useSyncExternalStore } from 'react'
import { type Guest, readGuests } from '../game/rules/invite'
import { rpc } from './cloud'
import { fault } from './faults'
import { letGo, setMyCode } from './invite'
import { LAB } from './lab'
import { tr } from './words'

/** What the server says about invites (supabase/migrations/*_invites.sql): one's own code, who invited this player, and the friends who came. */
interface News { user: string | null; code: string | null; by: { name: string; reached: number } | null; open: boolean; friends: Guest[]; at: number; bad: boolean }
const none = (): News => ({ user: null, code: null, by: null, open: false, friends: [], at: 0, bad: false })
let n = none(), ask = 0
const subs = new Set<() => void>(), put = (p: Partial<News>) => { n = { ...n, ...p }; subs.forEach(f => f()) }
export const useNews = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => n, () => n)
export const clearNews = () => { ask++; n = none(); subs.forEach(f => f()) }
export const labNews = (friends: Guest[]) => { if (LAB) put({ friends }) }

const plainName = (x: unknown) => typeof x === 'string' && /^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(x) ? x : ''
/** Says how long the streak is, which is what counts for whoever invited this player, and brings what is new. */
export async function loadNews(user: string, streak: number) {
  if (n.user !== user) n = { ...none(), user }
  const mine = ++ask
  try {
    const d = await rpc('invite_news', { streak }) as { code?: unknown; by?: { name?: unknown; reached?: unknown } | null; open?: unknown; friends?: unknown } | null; if (mine !== ask) return
    const code = typeof d?.code === 'string' ? d.code : null; setMyCode(code)
    put({ code, by: d?.by ? { name: plainName(d.by.name), reached: Number(d.by.reached) || 0 } : null, open: d?.open === true, friends: readGuests(d?.friends), at: Date.now(), bad: false })
  } catch { if (mine === ask) put({ bad: true }) }
}
const SAYS: Record<string, string> = { invite_unknown: tr('Nobody has that code. Look at it once more.'), invite_self: tr('That is your own code.'), invite_taken: tr('A friend has invited you already.'), invite_old: tr('A code only works in the first week of a new account.') }
/** Takes an invite. Answers with the inviter's name, empty when it is not public. A code the server turned down is let go, one it never saw is kept. */
export async function takeInvite(code: string): Promise<string> {
  try { const name = plainName(await rpc('take_invite', { invite: code })); letGo('invite'); return name } catch (e) {
    const why = Object.keys(SAYS).find(k => String((e as { message?: string })?.message ?? e).includes(k)); if (why) letGo('invite')
    else if (navigator.onLine && !/fetch|network|load failed|timeout/i.test(String((e as { message?: string })?.message ?? e))) fault('invite', e)
    throw new Error(why ? SAYS[why] : tr('That did not work. Check your connection.'), { cause: why })
  }
}
/** Who sent the link somebody arrived with, also before they have an account. */
export const inviterOf = async (code: string) => { try { return plainName(await rpc('invite_from', { invite: code })) } catch { return '' } }
