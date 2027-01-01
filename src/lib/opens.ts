import { useEffect } from 'react'
import { isAndroid, isIOS } from './native'
import { rpc, cloudReady } from './cloud'
import { counted } from './faults'
import { toDate } from './dates'
import type { DateKey } from './types'

/**
 * How many people play and how many come back, with or without an account (the page Players of the Hub, supabase/migrations/*_opens.sql). Once a day this device adds one to two sums:
 * how many days since it was last opened, and how many since its hero was made. Both are worked out here, so nothing is sent that would let anybody recognise it.
 */
export interface Opens { first: DateKey; last: DateKey }
const KEY = 'streakbound-opens', OFF = 'streakbound-no-count', between = (a: DateKey, b: DateKey) => Math.round((+toDate(b) - +toDate(a)) / 864e5)

/** What to add today, or null when today is counted already. A gap of 0 is a new hero, 32 one from before this device counted. */
export function tally(was: Opens | null, start: DateKey | null, day: DateKey): { gap: number; age: number; now: Opens } | null {
  const first = was?.first ?? (start && start < day ? start : day), age = Math.min(between(first, day), 91)
  if (was && day <= was.last) return null
  return { gap: was ? Math.min(between(was.last, day), 31) : age ? 32 : 0, age, now: { first, last: day } }
}
const load = (): Opens | null => { try { const o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return /^\d{4}-\d\d-\d\d$/.test(o?.first) && /^\d{4}-\d\d-\d\d$/.test(o?.last) ? o : null } catch { return null } }
/** False when nothing can be written down here: then it is not counted either, or it would be counted at every opening. */
const save = (o: Opens | null) => { try { if (o) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); return true } catch { return false } }

/** Everyone can stop being counted, with or without an account: Google Play asks for that, or the numbers would have to be called required. The switch is in Settings, under About. */
export const counting = () => { try { return localStorage.getItem(OFF) !== '1' } catch { return true } }
export const setCounting = (on: boolean) => { try { if (on) localStorage.removeItem(OFF); else localStorage.setItem(OFF, '1') } catch { /* then nothing is counted either, see save */ } }

export function useOpens(race: string, start: DateKey | null, day: DateKey) {
  useEffect(() => {
    if (!race || !cloudReady || !counted) return
    const count = () => {
      if (document.visibilityState !== 'visible' || !counting()) return
      const was = load(), t = tally(was, start, day)
      // Written down first, so that nothing is counted twice. Without a connection it is tried again the next time.
      if (t && save(t.now)) rpc('count_open', { platform: isAndroid ? 'android' : isIOS ? 'ios' : 'web', day, gap: t.gap, age: t.age }).catch(() => { save(was) })
    }
    count(); document.addEventListener('visibilitychange', count); return () => document.removeEventListener('visibilitychange', count)
  }, [race, start, day])
}
