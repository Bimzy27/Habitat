import { useSyncExternalStore } from 'react'
import { rpc, useAccount } from './cloud'
import { readPlayer, type Player, type Standing } from '../game/rules/standing'
import type { Side } from '../game/rules/races'
import { tr } from './words'

export type Sort = 'renown' | 'power' | 'streak'
export interface Board {
  user: string | null; sort: Sort; side: Side | null
  rows: Player[]; me: Player | null; sides: Record<Side, { players: number; renown: number }>
  at: number | null // when it was last loaded
  busy: boolean; error: string
  hidden: string[]
}
/** Players this device does not want to see. Kept here only, so nobody learns they were hidden. */
const HIDE = 'streakbound-hidden'
export const hidden = (): string[] => { try { const x = JSON.parse(localStorage.getItem(HIDE) ?? '[]'); return Array.isArray(x) ? x.filter(n => typeof n === 'string') : [] } catch { return [] } }
const none = (): Board => ({ user: null, sort: 'renown', side: null, rows: [], me: null, sides: { dawn: { players: 0, renown: 0 }, maw: { players: 0, renown: 0 } }, at: null, busy: false, error: '', hidden: hidden() })
let b = none(), ask = 0
const subs = new Set<() => void>(), put = (p: Partial<Board>) => { b = { ...b, ...p }; subs.forEach(f => f()) }
export const useBoard = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => b, () => b)
export { useAccount }

const SAYS: Record<string, string> = {
  name_shape: tr('Use 3 to 16 letters, numbers or underscores, and start with a letter.'), name_barred: tr('That name is not allowed. Try another one.'), name_taken: tr('Someone already has that name. Try another one.'),
  name_wait: tr('You can change your name once a day. Try again tomorrow.'), sign_in: tr('Sign in first.'), too_many: tr('That is enough reports for one day.')
}
const say = (e: unknown, more: Record<string, string> = {}) => { const t = String((e as { message?: string })?.message ?? e); return new Error([...Object.entries(more), ...Object.entries(SAYS)].find(([k]) => t.includes(k))?.[1] ?? (/fetch|network|load failed|timeout/i.test(t) || !navigator.onLine ? tr('You are offline. The leaderboard comes back when you are connected.') : tr('The leaderboard did not answer. Try again in a moment.'))) }
/** Asks the server. Trouble comes back in words for the player, with `more` for what only one page can run into. */
export const call = async (name: string, args: object, more?: Record<string, string>) => { try { return await rpc(name, args) } catch (e) { throw say(e, more) } }
export const nameOk = (n: string) => /^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(n)
export const nameRule = SAYS.name_shape

/** Loads the board for the signed-in player. A slow answer to an older question is dropped. */
export async function loadBoard(user: string, p: { sort?: Sort; side?: Side | null } = {}) {
  if (b.user !== user) b = none()
  const n = ++ask; put({ user, ...p, busy: true, error: '' })
  try {
    const d = await call('leaderboard', { sort: b.sort, only_side: b.side }) as { rows?: Record<string, unknown>[]; me?: Record<string, unknown> | null; sides?: Partial<Record<Side, { players: number; renown: number }>> | null } | null
    if (n === ask) put({ rows: (d?.rows ?? []).map(readPlayer).filter(x => !!x), me: readPlayer(d?.me), sides: { ...none().sides, ...d?.sides }, at: Date.now(), busy: false })
  } catch (e) { if (n === ask) put({ busy: false, error: (e as Error).message }) }
}
export const clearBoard = () => { ask++; sent = ''; b = none(); subs.forEach(f => f()) }
export async function claimName(user: string, name: string, hero: Standing) { await call('claim_name', { wanted: name, hero }); sent = JSON.stringify(hero); sentAt = Date.now(); await loadBoard(user) }
/** For a choice the player expects to see at once, such as another side. */
export async function sendNow(user: string, hero: Standing) { await call('save_player', { hero }); sent = JSON.stringify(hero); sentAt = Date.now(); await loadBoard(user) }
export async function showMe(user: string, shown: boolean) { await call('show_player', { shown }); await loadBoard(user) }
export const report = (name: string) => call('report_player', { player_name: name })

const keep = (names: string[]) => { try { localStorage.setItem(HIDE, JSON.stringify(names.slice(-200))) } catch { /* then they are only hidden until the next start */ } put({ hidden: names }) }
export const hide = (name: string) => keep([...new Set([...b.hidden, name])])
export const unhideAll = () => keep([])

let sent = '', sentAt = 0
const EVERY = 60_000
/** How long until the entry may be sent again. */
export const nextSend = () => Math.max(0, sentAt + EVERY - Date.now())
/** Sends the hero if anything changed. Trouble is left for the next time. */
export async function sendHero(hero: Standing) {
  const now = JSON.stringify(hero); if (!b.me || now === sent) return
  sentAt = Date.now(); try { await rpc('save_player', { hero }); sent = now } catch { /* tried again with the next change */ }
}
