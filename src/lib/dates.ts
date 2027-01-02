import type { DateKey } from './types'
import { locale, tr } from './words'
const pad = (n: number) => String(n).padStart(2, '0')
export const keyOf = (d: Date): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** Noon, so that adding days never trips over daylight saving. */
export const toDate = (k: DateKey) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const today = () => keyOf(new Date())
export const addDays = (k: DateKey, n: number) => { const d = toDate(k); d.setDate(d.getDate() + n); return keyOf(d) }
export const weekday = (k: DateKey) => (toDate(k).getDay() + 6) % 7 // Monday = 0
export const weekStart = (k: DateKey) => addDays(k, -weekday(k))
export const range = (from: DateKey, to: DateKey) => {
  const out: DateKey[] = []
  for (let k = from; k <= to; k = after(k)) out.push(k)
  return out
}
// The game walks over every day of a hero many times a second, so the day after each one is looked up and not worked out again.
const NEXT = new Map<DateKey, DateKey>()
const after = (k: DateKey) => { let n = NEXT.get(k); if (!n) { if (NEXT.size > 5000) NEXT.clear(); NEXT.set(k, n = addDays(k, 1)) } return n }
export const lastDays = (n: number, end = today()) => range(addDays(end, 1 - n), end)
export const midnight = (k: DateKey) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
export const fmt = (k: DateKey, o: Intl.DateTimeFormatOptions) => toDate(k).toLocaleDateString(locale, o)
/** Monday first, the way the language shortens them. */
export const DAY_NAMES = Array.from({ length: 7 }, (_, i) => fmt(`2024-01-0${i + 1}`, { weekday: 'short' }))
export const friendly = (k: DateKey) => {
  const t = today()
  if (k === t) return tr('Today')
  if (k === addDays(t, -1)) return tr('Yesterday')
  return fmt(k, { weekday: 'short', day: 'numeric', month: 'short' })
}
