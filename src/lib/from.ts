import { useEffect } from 'react'
import { isPhone } from './native'
import { rpc, cloudReady, useAccount } from './cloud'
import { today } from './dates'

/**
 * Which of our links brings players. streakbound.com/tiktok and its like (.github/site/links.mjs) count the click, send Android phones to Google Play
 * and everybody else to /?from=tiktok, with &post= when the link names one.
 * Whoever is new then adds one to a sum at three moments: a hero made, an account made, back on another day. Only sums are kept, never who it was. Web only.
 */
export const SOURCES = ['tiktok', 'instagram', 'youtube', 'x', 'facebook', 'threads', 'reddit', 'discord', 'play'] as const
export type Step = 'hero' | 'account' | 'back'
export interface From { from: (typeof SOURCES)[number]; post: string; day: string; at: number; sent: Step[] }
const KEY = 'streakbound-from', HOUR = 3_600_000

/** Anybody can write an address, so only known names get through. */
export function readFrom(search: string, day: string, at: number): From | null {
  const q = new URLSearchParams(search), from = SOURCES.find(x => x === q.get('from')), post = q.get('post') ?? ''
  return from ? { from, post: /^[a-z0-9-]{1,40}$/.test(post) ? post : '', day, at, sent: [] } : null
}
/** What is still to be counted. Null when somebody signs in who had an account before: they are not new, whichever link they took. */
export function due(f: From, race: string, day: string, born: number | null): Step[] | null {
  if (born !== null && born < f.at - HOUR) return null
  const now: Step[] = [...(race ? ['hero' as const] : []), ...(born !== null ? ['account' as const] : []), ...(race && day > f.day ? ['back' as const] : [])]
  return now.filter(x => !f.sent.includes(x))
}
const load = (): From | null => { try { const f = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return SOURCES.includes(f?.from) && Array.isArray(f.sent) ? f : null } catch { return null } }
const save = (f: From | null) => { try { if (f) localStorage.setItem(KEY, JSON.stringify(f)); else localStorage.removeItem(KEY) } catch { /* then this visit is only a click */ } }

/** Which link it was, in the words Google Play counts by. The links themselves say the same. */
export function campaign(): Record<string, string> {
  const f = typeof location === 'undefined' ? null : load() ?? readFrom(location.search, '', 0)
  return f ? { utm_source: f.from, utm_medium: 'social', utm_campaign: f.post || 'profile' } : { utm_source: 'website', utm_medium: 'web', utm_campaign: 'first-page' }
}
/** The words stay in the address until there is a hero, because the way out of TikTok's own browser takes the address along (inside.ts). */
function tidy() {
  const u = new URL(location.href); if (!u.searchParams.has('from')) return
  u.searchParams.delete('from'); u.searchParams.delete('post'); history.replaceState(history.state, '', u.pathname + u.search + u.hash)
}
export function useFrom(race: string, day: string) {
  const user = useAccount().user, born = user ? user.born : null
  useEffect(() => {
    if (!cloudReady || isPhone) return
    let f = load(); if (!f && !race && (f = readFrom(location.search, today(), Date.now()))) save(f)
    if (race) tidy()
    if (!f) return
    const steps = due(f, race, day, born); if (!steps) return save(null)
    // Written down first, so that nothing is counted twice. What did not get through is tried again the next time.
    if (steps.length) save({ ...f, sent: [...f.sent, ...steps] })
    for (const step of steps) rpc('count_visit', { source: f.from, step, post: f.post }).catch(() => { const l = load(); if (l) save({ ...l, sent: l.sent.filter(x => x !== step) }) })
  }, [race, day, born])
}
