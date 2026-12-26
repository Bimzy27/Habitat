import type { DateKey } from './types'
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
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k)
  return out
}
export const lastDays = (n: number, end = today()) => range(addDays(end, 1 - n), end)
export const midnight = (k: DateKey) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const fmt = (k: DateKey, o: Intl.DateTimeFormatOptions) => toDate(k).toLocaleDateString(undefined, o)
export const friendly = (k: DateKey) => {
  const t = today()
  if (k === t) return 'Today'
  if (k === addDays(t, -1)) return 'Yesterday'
  return fmt(k, { weekday: 'short', day: 'numeric', month: 'short' })
}
