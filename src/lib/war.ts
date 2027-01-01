import { useSyncExternalStore } from 'react'
import { invoke, rpc } from './cloud'
import { call } from './ranks'
import { labelled } from './lab'
import type { Way } from '../game/rules/battle'
import type { Side } from '../game/rules/races'
import { type Front, type Ranked, readFront, readRanked, readReplay, type Replay } from '../game/rules/war'
import { tr } from './words'

/** Clan battles as the server tells them (supabase/migrations/*_clan_battles.sql). Nothing of it is saved on the device but which battles were watched. */
interface Store { user: string | null; front: Front | null; at: number; ranks: Ranked[] | null; side: Side | null; bad: boolean; seen: string[] }
const SEEN = labelled('streakbound-battles-seen'), had = (): string[] => { try { const x = JSON.parse(localStorage.getItem(SEEN) ?? '[]'); return Array.isArray(x) ? x.filter(i => typeof i === 'string') : [] } catch { return [] } }
const none = (): Store => ({ user: null, front: null, at: 0, ranks: null, side: null, bad: false, seen: had() })
let w = none(), ask = 0, turn = 0
const subs = new Set<() => void>(), put = (p: Partial<Store>) => { w = { ...w, ...p }; subs.forEach(f => f()) }
export const useWar = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => w, () => w)
export const clearWar = () => { ask++; turn++; w = none(); subs.forEach(f => f()) }

const SAYS: Record<string, string> = {
  other_side: tr('Your hero is on the other side, so you cannot march with this clan.'), not_member: tr('You are not in this clan any more.'), no_battle: tr('This battle cannot be watched any more.')
}
/** Asks how things stand, and hands in the week of whoever marches. When a battle is due, the server is asked to fight it first. False when nothing came back. */
export async function loadWar(user: string, numbers: { week: string; done: number; usual: number } | null = null): Promise<boolean> {
  if (w.user !== user) w = { ...none(), user }
  const n = ++ask, get = async () => readFront(await rpc('clan_war', numbers ? { numbers } : {}), Date.now())
  try { let front = await get(); if (front?.due) { await invoke('battles').catch(() => {}); front = await get() } if (n === ask) put({ front, at: Date.now(), bad: !front }); return !!front }
  catch { if (n === ask) put({ bad: true, at: Date.now() }); return false }
}
export const march = async (user: string, clan: string, yes: boolean, way: Way, numbers: Parameters<typeof loadWar>[1]) => { await call('clan_march', { which: clan, yes, way }, SAYS); await loadWar(user, numbers) }
export async function loadReplay(id: string): Promise<Replay> { const r = readReplay(await call('clan_replay', { which: id }, SAYS)); if (!r) throw new Error(SAYS.no_battle); return r }
export async function loadClanRanks(side: Side | null) { const n = ++turn; put({ side }); const ranks = readRanked(await call('clan_ranks', { only_side: side }, SAYS)); if (n === turn) put({ ranks }) }
/** A battle's outcome is kept back until it was watched, or until somebody asks for it. */
export const sawBattle = (id: string) => { if (w.seen.includes(id)) return; const seen = [...w.seen, id].slice(-60); try { localStorage.setItem(SEEN, JSON.stringify(seen)) } catch { /* then it is told again */ } put({ seen }) }
/** A clan as it stood before a battle nobody here has watched yet, so that nothing on the page gives the end away. */
export function untold<C extends { id: string; rating: number; battles: number; wins: number }>(c: C): C { const b = w.front?.clans[c.id]?.battles.find(b => b.won !== null); return !b || !b.came[b.own] || w.seen.includes(b.id) ? c : { ...c, rating: b.before, battles: Math.max(0, c.battles - 1), wins: Math.max(0, c.wins - (b.won ? 1 : 0)) } }
/** Battles that were fought and not looked at yet, for the note on the tile. Only the newest of each clan, and only from the last week or so. */
export const unseen = () => Object.values(w.front?.clans ?? {}).filter(c => { const b = c.battles.find(b => b.won !== null); return b && b.came[b.own] > 0 && !w.seen.includes(b.id) && Date.parse(w.front!.week) - Date.parse(b.week) <= 7 * 86_400_000 }).length
