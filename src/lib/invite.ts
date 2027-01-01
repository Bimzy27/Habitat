import { useSyncExternalStore } from 'react'
import { Share } from '@capacitor/share'
import { isAndroid, isPhone, onOpened, Referrer } from './native'
import { LAB } from './lab'
import { SITE } from './links'
import { PLAY } from './update'

/**
 * Links that bring somebody along: https://streakbound.com/join?invite=<code>&clan=<code>&friend=<name>. This is the one place that reads and makes them.
 * On Android /join opens the app that is installed (MainActivity's filter, and the keys in .github/site/links.mjs). Everybody else is led from there to /?invite=…, the game in the browser.
 * Whoever follows one may need a while: they leave TikTok for their own browser, install the app from Google Play, make habits, sign in with Google and come back.
 * So each word is kept on the device until it was used (letGo). On the way through Google Play it travels as the "install referrer", which the store hands to the app.
 */
const SHAPE = { invite: /^[a-z2-9]{8}$/, clan: /^[0-9a-f]{10}$/, friend: /^[A-Za-z][A-Za-z0-9_]{2,15}$/ }
export type Word = keyof typeof SHAPE
export type Words = Partial<Record<Word, string>>
const KEY = 'streakbound-carried', MINE = 'streakbound-invite', ASKED = 'streakbound-referrer', PACKAGE = 'com.bimzy27.streakbound'
const note = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const keep = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* then it lasts as long as this page */ } }

/** The words in the part of an address after the "?". Anybody can write a link, so only what has the right shape gets through. */
export function readWords(search: string): Words {
  const q = new URLSearchParams(search), w: Words = {}
  for (const k of Object.keys(SHAPE) as Word[]) { const v = q.get(k)?.trim(); if (v && SHAPE[k].test(v)) w[k] = v }
  return w
}
const saved = (): Words => { try { return readWords(new URLSearchParams(JSON.parse(note(KEY) ?? '{}')).toString()) } catch { return {} } }
// The words also stay in the address until they are used, because the way out of TikTok takes the address along (inside.ts).
let words: Words = LAB || typeof location === 'undefined' ? {} : { ...saved(), ...readWords(location.search) }
const subs = new Set<() => void>(), put = (w: Words) => { words = w; keep(KEY, Object.keys(w).length ? JSON.stringify(w) : null); subs.forEach(f => f()) }
if (Object.keys(words).length) put(words)

/** The words of a link that opened the app, or null when it is another address, such as the way back from signing in. */
export const readLink = (url: string): Words | null => { try { const u = new URL(url), w = u.origin === new URL(SITE).origin ? readWords(u.search) : {}; return Object.keys(w).length ? w : null } catch { return null } }
let links = 0
if (!LAB) onOpened(url => { const w = readLink(url); if (w) { links++; put({ ...words, ...w }) } })
/** How many links have opened the app since it started. A link that is tapped once more is a new one, also with the same words in it. */
export const useLinks = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => links, () => 0)

/** What somebody arrived with, or null. */
export const carried = (k: Word): string | null => words[k] ?? null
export const useCarried = (k: Word) => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => carried(k), () => null)
/** Once it was used, or turned down. */
export function letGo(k: Word) {
  if (words[k] !== undefined) { const { [k]: _, ...rest } = words; put(rest) }
  if (typeof location === 'undefined') return
  const u = new URL(location.href); if (u.searchParams.has(k)) { u.searchParams.delete(k); history.replaceState(history.state, '', u.pathname + u.search + u.hash) }
}

/** Google Play knows which link led to this copy of the app. Asked once, the first time it runs: the answer never changes. */
export async function askStore() {
  if (!isAndroid || !PLAY || LAB || note(ASKED)) return
  try { const { referrer } = await Referrer.read(); keep(ASKED, '1'); const w = readWords(referrer); if (Object.keys(w).length) put({ ...w, ...words }) } catch { /* no Play Store, or it is busy. Asked again next time */ }
}
/** The app's page on Google Play, with the words for the copy that is installed from there. utm: which link brought them, for Play Console (campaign in from.ts). */
export const playStore = (w: Words = words, utm: Record<string, string> = {}) => { const r = new URLSearchParams({ ...w, ...utm } as Record<string, string>).toString(); return `https://play.google.com/store/apps/details?id=${PACKAGE}${r ? `&referrer=${encodeURIComponent(r)}` : ''}` }

// ---- one's own link
/** Whether this is surely a code and no name: names begin with a letter, and hardly any has small letters and numbers in just this shape. */
export const isCode = (t: string) => SHAPE.invite.test(t.toLowerCase()) && /\d/.test(t)
/** This player's own code, once the server has said it. Kept, so a link can be made offline too. */
export const myCode = (): string | null => { const c = note(MINE); return c && SHAPE.invite.test(c) ? c : null }
export const setMyCode = (c: string | null) => keep(MINE, c && SHAPE.invite.test(c) ? c : null)
/** A link to the game with these words, and always with one's own invite code when it is known, so whoever is new counts for the inviter. */
export const linkWith = (w: Omit<Words, 'invite'> = {}) => { const code = myCode(), all = { ...w, ...(code && { invite: code }) } as Record<string, string>, q = new URLSearchParams(all).toString(); return q ? SITE + 'join?' + q : SITE }
/** Opens the phone's own list of apps, or copies the link where there is none. Says which. Closing that list is fine. */
export async function shareLink(url: string, text: string): Promise<'shared' | 'copied' | 'closed'> {
  const closed = (e: unknown) => (e as Error)?.name === 'AbortError' || /cancel/i.test(String(e))
  try {
    if (isPhone) { await Share.share({ text, url }); return 'shared' }
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text, url }); return 'shared' }
  } catch (e) { if (closed(e)) return 'closed' }
  await navigator.clipboard.writeText(url); return 'copied'
}
