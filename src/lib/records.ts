import type { Habit, State, Weight, Workout } from './types'
import type { Game } from '../game/rules/types'
import { noPicks } from '../game/rules/game'
import { allWidgets } from './store'

/** Splits the app's data into small records, so that two devices can change different things at once. */
export function flatten(s: State): Map<string, unknown> {
  const m = new Map<string, unknown>()
  // First, so it is in the first batch sent: another device has to know why everything after it is disappearing.
  if (s.game.reset) m.set('reset', s.game.reset)
  for (const h of s.habits) m.set(`habit/${h.id}`, h)
  if (s.habits.length) m.set('order', s.habits.map(h => h.id))
  for (const d in s.logs) for (const id in s.logs[d]) m.set(`log/${d}/${id}`, s.logs[d][id])
  for (const d in s.skips) for (const id in s.skips[d]) m.set(`skip/${d}/${id}`, 1)
  for (const d in s.notes) for (const id in s.notes[d]) m.set(`note/${d}/${id}`, s.notes[d][id])
  for (const f of s.foods) m.set(`food/${f.id}`, f)
  for (const x of s.scans) m.set(`scan/${x.id}`, x)
  for (const w of s.weights) m.set(`weight/${w.date}`, w)
  for (const w of s.workouts) m.set(`workout/${w.id}`, w)
  for (const d in s.daily) m.set(`daily/${d}`, s.daily[d])
  for (const p in s.appUsage) for (const d in s.appUsage[p]) m.set(`usage/${p}/${d}`, s.appUsage[p][d])
  if (s.onboarded) { m.set('profile', s.profile); m.set('widgets', s.widgets); m.set('onboarded', true) }
  const { days, loot, forge, ledger, guards, ...hero } = s.game
  if (hero.start) m.set('hero', hero)
  for (const d in days) m.set(`gday/${d}`, days[d])
  for (const r in loot) m.set(`loot/${r}`, loot[r])
  for (const i in forge) m.set(`forge/${i}`, forge[i])
  for (const l in ledger) m.set(`ledger/${l}`, ledger[l])
  for (const d in guards) m.set(`guard/${d}`, guards[d])
  return m
}
export const KNOWN = /^(habit|log|skip|note|food|scan|weight|workout|daily|usage|gday|loot|forge|ledger|guard)\/|^(order|profile|widgets|onboarded|hero|reset)$/

/** Puts records back. A null value removes the record. */
export function apply(s: State, changes: Map<string, unknown>): State {
  if (!changes.size) return s
  const n: State = { ...s, logs: { ...s.logs }, skips: { ...s.skips }, notes: { ...s.notes }, daily: { ...s.daily }, appUsage: { ...s.appUsage }, game: { ...s.game, days: { ...s.game.days }, loot: { ...s.game.loot }, forge: { ...s.game.forge }, ledger: { ...s.game.ledger }, guards: { ...s.game.guards } } }
  const slot = <T,>(m: Record<string, T>, k: string, v: unknown) => { if (v === null) delete m[k]; else m[k] = v as T }
  const habits = new Map(s.habits.map(h => [h.id, h])), foods = new Map(s.foods.map(f => [f.id, f])), scans = new Map(s.scans.map(x => [x.id, x]))
  const weights = new Map(s.weights.map(w => [w.date, w])), workouts = new Map(s.workouts.map(w => [w.id, w]))
  let order: string[] | null = null
  const put = <T,>(m: Map<string, T>, k: string, v: unknown) => { if (v === null) m.delete(k); else m.set(k, v as T) }
  for (const [key, v] of changes) {
    const [kind, a, b] = key.split('/')
    switch (kind) {
      case 'habit': put(habits, a, v); break
      case 'food': put(foods, a, v); break
      case 'scan': put(scans, a, v); break
      case 'weight': put<Weight>(weights, a, v); break
      case 'workout': put<Workout>(workouts, key.slice(8), v); break
      case 'log': { const day = { ...n.logs[a] }; if (v === null) delete day[b]; else day[b] = v as number; if (Object.keys(day).length) n.logs[a] = day; else delete n.logs[a]; break }
      case 'skip': { const day = { ...n.skips[a] }; if (v === null) delete day[b]; else day[b] = 1; if (Object.keys(day).length) n.skips[a] = day; else delete n.skips[a]; break }
      case 'note': { const day = { ...n.notes[a] }; if (v === null) delete day[b]; else day[b] = String(v); if (Object.keys(day).length) n.notes[a] = day; else delete n.notes[a]; break }
      case 'daily': if (v === null) delete n.daily[a]; else n.daily[a] = v as State['daily'][string]; break
      case 'usage': { const use = { ...n.appUsage[a] }; if (v === null) delete use[b]; else use[b] = v as number; n.appUsage[a] = use; break }
      case 'order': order = v as string[] | null; break
      case 'profile': if (v) n.profile = { ...s.profile, ...(v as State['profile']) }; break
      case 'widgets': if (v) n.widgets = allWidgets(v as State['widgets'], s.widgets); break
      case 'hero': if (v) { const h: Partial<Game> = noPicks(v as Partial<Game>), mine = s.game.start; n.game = { ...n.game, ...h, start: mine && h.start && mine < h.start ? mine : h.start ?? mine } } break
      case 'reset': if (v) n.game = { ...n.game, reset: v as number }; break
      case 'gday': slot(n.game.days, a, v); break
      case 'loot': slot(n.game.loot, a, v); break
      case 'forge': slot(n.game.forge, a, v); break
      case 'ledger': slot(n.game.ledger, a, v); break
      case 'guard': slot(n.game.guards, a, v); break
      case 'onboarded': if (v) n.onboarded = true; break
    }
  }
  const at = (h: Habit) => { const i = order!.indexOf(h.id); return i < 0 ? Infinity : i }
  n.habits = [...habits.values()]
  if (order) n.habits.sort((x, y) => { const a = at(x), b = at(y); return a === b ? 0 : a - b })
  n.foods = [...foods.values()]
  n.scans = [...scans.values()]
  n.weights = [...weights.values()].sort((a, b) => a.date.localeCompare(b.date))
  n.workouts = [...workouts.values()]
  return n
}

const canon = (v: unknown): string => Array.isArray(v) ? `[${v.map(canon).join()}]`
  : v && typeof v === 'object' ? `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => JSON.stringify(k) + ':' + canon(x)).join()}}`
    : JSON.stringify(v ?? null)
/** Short fingerprint that ignores key order, because the database does not keep it. */
export function print(v: unknown): string {
  const t = canon(v)
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
