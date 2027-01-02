import { useSyncExternalStore } from 'react'
import { rpc } from './cloud'
import type { DateKey } from './types'
import { today } from './dates'
import { sayFriends, type Friend } from './friends'
import { labelled } from './lab'
import { tr } from './words'

/**
 * What friends do for each other (supabase/migrations/*_bonds.sql): cheers and shared oaths. Cheers are pictures, never words, so nobody has to read along. Nothing here ever says who missed a day.
 * A server that does not know it yet answers with an error: then `on` stays false and none of it shows.
 */
/** Saved on the server by place, so only add to the end, and raise the check there. */
export const CHEERS = [{ art: 'spell-roar', name: tr('A roar') }, { art: 'layer-spirit', name: tr('A raised fist') }, { art: 'relic-horn', name: tr('A horn call') }, { art: 'tr-drum', name: tr('A drum roll') }, { art: 'dish-roast', name: tr('A feast') }, { art: 'crown', name: tr('A crown') }]
export interface Oath { name: string; links: number; last: DateKey | null; cool: boolean; ended: boolean }
export interface Bonds { on: boolean; cheers: { name: string; kind: number }[]; cheered: Record<string, number>; oaths: Oath[]; asking: string[]; asked: string[] }
const none = (): Bonds => ({ on: false, cheers: [], cheered: {}, oaths: [], asking: [], asked: [] })
let b = none(), ask = 0
const subs = new Set<() => void>(), put = (p: Partial<Bonds>) => { b = { ...b, ...p }; subs.forEach(f => f()) }
export const bondsNow = () => b
export const useBonds = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => b, () => b)

const isName = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(x), isKind = (x: unknown): x is number => Number.isInteger(x) && !!CHEERS[x as number], isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x)
const list = (x: unknown) => (Array.isArray(x) ? x : []) as unknown[], cheersIn = (x: unknown) => (list(x) as ({ name?: unknown; kind?: unknown } | null)[]).flatMap(c => isName(c?.name) && isKind(c.kind) ? [{ name: c.name, kind: c.kind }] : [])
/** The server's answer. Null when it is none. */
export function readBonds(x: unknown): Bonds | null {
  const d = x as Record<string, unknown> | null; if (!d || typeof d !== 'object' || !Array.isArray(d.oaths)) return null
  return { on: true, cheers: cheersIn(d.cheers), cheered: Object.fromEntries(cheersIn(d.cheered).map(c => [c.name, c.kind])), asking: list(d.asking).filter(isName), asked: list(d.asked).filter(isName),
    oaths: (d.oaths as Partial<Record<keyof Oath, unknown>>[]).flatMap(o => isName(o?.name) ? [{ name: o.name, links: Math.max(0, Math.floor(Number(o.links)) || 0), last: isDay(o.last) ? o.last : null, cool: o.cool === true, ended: !!o.ended }] : []) }
}
export async function loadBonds() { const n = ++ask; try { const r = readBonds(await rpc('bonds', {})); if (n === ask) put(r ?? none()) } catch (e) { if (n === ask && navigator.onLine && /PGRST202|could not find|does not exist/i.test(`${(e as { code?: string })?.code} ${(e as Error)?.message}`)) put(none()) } }
export const clearBonds = () => { ask++; put(none()) }

const SAYS = { no_cheer: tr('Too late for a cheer. They can get the next one.'), too_many_oaths: tr('Five shared oaths at a time are enough. End one first.'), oaths_full: tr('Your friend has five shared oaths already.'), no_oath: tr('This question was taken back.'), no_friend: tr('You are no longer friends') }
const call = async (name: string, args: object) => { try { return await rpc(name, args) } catch (e) { loadBonds(); throw sayFriends(e, SAYS) } }
const then = async (name: string, args: object) => { const r = await call(name, args); await loadBonds(); return r }
export async function cheer(name: string, kind: number) { put({ cheered: { ...b.cheered, [name]: kind } }); await call('cheer', { player_name: name, kind }) }
/** 'sworn' when the other one had asked already. */
export const askOath = (name: string) => then('ask_oath', { player_name: name, day: today() }) as Promise<'asked' | 'sworn'>
export const answerOath = (name: string, yes: boolean) => then('answer_oath', { player_name: name, yes, day: today() })
/** Ends an oath or takes a question back. */
export const endOath = (name: string) => then('end_oath', { player_name: name })

/** Kept a habit today, as far as anybody knows here. */
export const keptToday = (p: Pick<Friend, 'week'>) => !!p.week?.[6]?.[0]
/** Whether somebody can be cheered: for today, or for yesterday while nothing is known of today. The same two days as private.cheer_day. */
export const canCheer = (p: Pick<Friend, 'week'>) => keptToday(p) || !!p.week?.[5]?.[0]
/** Whether today's link is there already. Where the other one lives it may be yesterday still. */
export const forgedToday = (o: Oath, t = today()) => !!o.last && o.last >= t

// One card for everything that came in, and no second one on the same day.
const SHOWN = labelled('streakbound-cheers')
export const shownToday = () => { try { return localStorage.getItem(SHOWN) === today() } catch { return false } }
export function seenCheers() { try { localStorage.setItem(SHOWN, today()) } catch { /* then it is shown again */ } put({ cheers: [] }); rpc('cheers_seen', {}).catch(() => {}) }
