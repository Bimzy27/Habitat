import { useEffect } from 'react'
import type { DateKey, State } from './types'
import { isAndroid, isIOS } from './native'
import { rpc, cloudReady } from './cloud'
import { counted } from './faults'
import { counting } from './opens'
import { toDate } from './dates'
import { TUNING } from '../game/rules/tuning'

/**
 * How far new players come: a dozen sums, one for each step of the first days (supabase/migrations/*_steps.sql). Each device adds one to each of them at most once, on the day it got
 * there. Only the word of the step is sent, never who it was or anything that ties two steps together. Whoever played before this was counted is left out for good.
 */
export const STEPS = ['open', 'hero', 'habit', 'small', 'tick', 'chest', 'boss', 'call', 'widget', 'back2', 'tick2', 'back7', 'tick7'] as const
export type Step = (typeof STEPS)[number]
/** first: the day it was first opened. did: steps reached, wait: those not sent yet. old: a hero from before, or from another device. */
export interface Path { first: DateKey; did: Step[]; wait: Step[]; old?: 1 }
const KEY = 'streakbound-steps', age = (a: DateKey, b: DateKey) => Math.round((+toDate(b) - +toDate(a)) / 864e5)

/** What has been reached by now. widget is told by whoever sees it. */
export function reached(s: State, first: DateKey, day: DateKey, widget = false): Step[] {
  const g = s.game, days = Object.values(g.days).filter(d => d.e > 0).length, n = age(first, day), did = (g.days[day]?.e ?? 0) > 0, back = n >= 6 && n <= 12
  const is: Record<Step, boolean> = { open: true, hero: !!g.race, habit: s.habits.length > 0, small: Object.keys(g.ledger).some(id => id.startsWith('small-')), tick: days > 0 && Object.values(s.logs).some(l => Object.values(l).some(Boolean)), chest: Object.keys(g.loot).length > 0, boss: Math.max(g.run.wave, ...g.tops) > TUNING.wave.perBoss, call: !!s.settings.call, widget, back2: n === 1, tick2: n === 1 && did, back7: back, tick7: back && did }
  return STEPS.filter(x => is[x])
}
/** Where this device stands now, or the same object when nothing is new. */
export function walk(was: Path | null, s: State, day: DateKey, widget = false): Path {
  if (!was) return { first: day, did: [], wait: [], ...((s.onboarded || s.game.race || s.habits.length) && { old: 1 as const }), ...(!(s.onboarded || s.game.race || s.habits.length) && { did: ['open'] as Step[], wait: ['open'] as Step[] }) }
  if (was.old) return was
  if (s.game.start && s.game.start < was.first) return { ...was, wait: [], old: 1 } // an account brought a hero along
  const fresh = reached(s, was.first, day, widget).filter(x => !was.did.includes(x)); return fresh.length ? { ...was, did: [...was.did, ...fresh], wait: [...was.wait, ...fresh] } : was
}
const load = (): Path | null => { try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return /^\d{4}-\d\d-\d\d$/.test(p?.first) && Array.isArray(p.did) && Array.isArray(p.wait) ? p : null } catch { return null } }
const save = (p: Path) => { try { localStorage.setItem(KEY, JSON.stringify(p)); return true } catch { return false } }
let placed = false, rest = false
/** The widget stands on the home screen. */
export const sawWidget = () => { placed = true }

export function useSteps(s: State, day: DateKey) {
  useEffect(() => {
    if (!cloudReady || !counted) return
    const h = setTimeout(() => {
      const was = load(); let p = walk(was, s, day, placed); if (!counting()) p = { ...p, wait: [] } // whoever said no is not counted later either
      if (p !== was && !save(p)) return
      // Written down first, so nothing is counted twice. What did not get through waits for the next time the app opens, also while the server does not know these sums yet.
      if (!p.wait.length || rest || p.old) return
      const out = p.wait; save({ ...p, wait: [] }); rpc('count_steps', { platform: isAndroid ? 'android' : isIOS ? 'ios' : 'web', day, steps: out }).catch(() => { rest = true; const l = load(); if (l) save({ ...l, wait: [...out, ...l.wait] }) })
    }, 1500)
    return () => clearTimeout(h)
  }, [s, day])
}
