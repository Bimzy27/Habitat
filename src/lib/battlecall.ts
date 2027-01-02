import type { State } from './types'
import { keyOf } from './dates'
import { labelled } from './lab'
import { tr } from './words'

/**
 * The reminder that the clan's battle is fought, for who marches and asked for it (`settings.battle`). It is booked on the device like every other one, nothing is sent from a server.
 * Battles start at the same moment everywhere, so where that is at night it rings in the morning after, when the battle can be watched.
 */
const KEY = labelled('streakbound-battle-at'), ID = 85_000, FROM = 9, TO = 21
/** When the next battle of somebody who marches starts, by this device's clock. Null when there is none. True when that is new. */
export function noteBattle(at: number | null): boolean {
  const now = at ? String(Math.round(at / 60_000) * 60_000) : ''
  try { if ((localStorage.getItem(KEY) ?? '') === now) return false; if (now) localStorage.setItem(KEY, now); else localStorage.removeItem(KEY); return true } catch { return false }
}
const noted = () => { try { return Number(localStorage.getItem(KEY)) || null } catch { return null } }
export function ringFor(at: number): Date { const d = new Date(at); if (d.getHours() >= TO) d.setDate(d.getDate() + 1); if (d.getHours() < FROM || d.getHours() >= TO) d.setHours(FROM, 0, 0, 0); return d }
export function battleCall(s: Pick<State, 'settings'>, now: number, at = noted()): { id: number; title: string; body: string; at: Date }[] {
  if (!s.settings.battle || !at) return []
  const ring = ringFor(at); return +ring > now ? [{ id: ID, title: tr('Your clan is in battle'), body: tr('Come and watch how it goes.'), at: ring }] : []
}
/** Of everything that is not about a single habit one a day is enough: the first of each day in the list stays. */
export const oneADay = <T extends { at: Date }>(list: T[]): T[] => { const had = new Set<string>(); return list.filter(x => { const d = keyOf(x.at); return had.has(d) ? false : (had.add(d), true) }) }
