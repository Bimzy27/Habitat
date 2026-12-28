import { useSyncExternalStore } from 'react'
import { rpc } from './cloud'
import type { Bar } from '../game/rules/dungeon'
import type { Side } from '../game/rules/races'
import type { Standing } from '../game/rules/standing'
import type { Game } from '../game/rules/types'

/** The fight both sides share, as the server tells it (supabase/migrations/*_raid.sql). It adds up the damage itself: from here it only gets which door, how well it went and when. */
export interface Raid { week: string; ends: number; sides: Record<Side, Bar>; named: boolean; mine: { damage: number; runs: number }; past: { week: string; share: number; won: boolean; damage: number }[] }
interface Store { user: string | null; raid: Raid | null; at: number; busy: boolean; bad: boolean }
const none = (): Store => ({ user: null, raid: null, at: 0, busy: false, bad: false })
let r = none(), ask = 0
const subs = new Set<() => void>(), put = (p: Partial<Store>) => { r = { ...r, ...p }; subs.forEach(f => f()) }
export const useRaid = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => r, () => r)

const count = (x: unknown) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : 0 }, DATE = /^\d{4}-\d\d-\d\d$/
/** Nothing from outside is taken as it is. */
export function readRaid(x: unknown): Raid | null {
  const d = x as Partial<Record<keyof Raid, unknown>> | null; if (!d || typeof d.week !== 'string' || !DATE.test(d.week)) return null
  const s = (d.sides ?? {}) as Partial<Record<Side, Partial<Bar>>>, bar = (b?: Partial<Bar>): Bar => ({ health: Math.max(1, Math.floor(count(b?.health))), damage: Math.floor(count(b?.damage)), fighters: Math.floor(count(b?.fighters)) }), mine = (d.mine ?? {}) as Partial<Raid['mine']>
  return { week: d.week, ends: count(d.ends), sides: { dawn: bar(s.dawn), maw: bar(s.maw) }, named: d.named === true, mine: { damage: Math.floor(count(mine.damage)), runs: Math.floor(count(mine.runs)) },
    past: (Array.isArray(d.past) ? d.past : []).filter(p => p && DATE.test(String(p.week))).slice(0, 20).map(p => ({ week: String(p.week), share: count(p.share), won: p.won === true, damage: Math.floor(count(p.damage)) })) }
}
/** Asks how the fight stands, or hands in runs, which brings the same answer. Runs may be sent twice: each counts once. False when nothing came back. */
export async function loadRaid(user: string, send?: { hero: Standing & { held: number }; runs: { at: number; door: number; score: number }[] }): Promise<boolean> {
  if (r.user !== user) r = { ...none(), user }
  const n = ++ask; put({ busy: true })
  try { const raid = readRaid(await rpc(send ? 'raid_strike' : 'raid', send ?? {})); if (n === ask) put({ raid, at: Date.now(), busy: false, bad: !raid }); return !!raid }
  catch { if (n === ask) put({ busy: false, bad: true, at: Date.now() }); return false }
}
export const clearRaid = () => { ask++; r = none(); subs.forEach(f => f()) }
/** This week's runs, the newest hundred, which is as many as count. */
export const runsOf = (g: Game, week: string) => (g.delve?.runs ?? []).filter(x => x.at >= Date.parse(week) && x.at < Date.parse(week) + 7 * 86_400_000).slice(-100)
