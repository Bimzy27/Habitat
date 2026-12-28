import { useEffect, useMemo, useState } from 'react'
import type { State } from '../../lib/types'
import { get, set } from '../../lib/store'
import { today } from '../../lib/dates'
import { labelled } from '../../lib/lab'
import { isStill } from '../../components/juice'
import { toast } from '../../components/ui'
import { styleWorn } from '../rules/gear'
import { bank, begin, settle, view, worth } from '../rules/game'
import { TUNING } from '../rules/tuning'
import { deedsOn, streaksOf } from '../rules/signals'
import { credit, dailyChests, tokensOf } from '../rules/purse'
import type { Game, Report, Reward, View } from '../rules/types'

/** A name with its article: an Orc, a Ranger. */
export const a = (name: string) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`
export type Art = typeof import('../art/index.js')
let loaded: Art | null = null, loading: Promise<Art> | null = null
export const loadArt = (): Promise<Art> => loaded ? Promise.resolve(loaded) : (loading ??= Promise.all([import('../art/index.js'), document.fonts?.load('20px "Lilita One"').catch(() => {})]).then(([m]) => (loaded = m)).catch(e => { loading = null; throw e }))
/** The art engine arrives on its own, after the rest of the app. */
export function useArt(): Art | null {
  const [a, setA] = useState(loaded)
  useEffect(() => { if (!a) loadArt().then(setA, () => {}) }, [a])
  return a
}
/** Something the person chose. The fight is worked out up to now first, so it is never re-fought with the new strength. */
export const play = (f: (g: Game) => Game) => { const now = Date.now(), g = bank(get().game, now).game, n = f(g); if (n !== g) set(s => ({ ...s, game: { ...n, acted: now } })) }
/** The same for a change of gear. It says so when the new gear makes him fight another way. */
export const equip = (f: (g: Game) => Game) => {
  const was = styleWorn(get().game.worn); play(f); const { worn } = get().game, st = styleWorn(worn)
  if (worn.weapon && st.id !== was.id) toast(`You fight as ${a(st.name)} now`)
}

/** What one finished habit brings: experience, hours of fighting at once, and how much of a chest. */
export interface Worth { xp: number; hours: number; chest: number }
/** daily: full days whose chest is still waiting in the store. */
export interface Today { g: Game; v: View; now: number; daily: Reward[]; deeds: ({ id: string; name: string; kind: import('../rules/types').Kind; done: boolean; extra: boolean } & Worth)[] }
/** The hero as he is right now. With live on, it follows the fight every second, or every five for someone who asked for less motion.
 *  The check on a simulated phone relies on that: Android can only read a screen that has been quiet for a second. */
export function useToday(s: State, live = false): Today {
  const [tick, setTick] = useState(Date.now), d = today(), now = Math.max(tick, s.game.at), streaks = useMemo(() => streaksOf(s), [s]), daily = useMemo(() => dailyChests(s.game, k => deedsOn(s, k), d), [s, d])
  useEffect(() => { if (!live) return; const next = () => { if (!document.hidden) setTick(Date.now()) }, h = setInterval(next, isStill() ? 5000 : 1000); document.addEventListener('visibilitychange', next); return () => { clearInterval(h); document.removeEventListener('visibilitychange', next) } }, [live])
  return useMemo(() => {
    const g = bank(s.game, now).game, deeds = deedsOn(s, d), v = view(g, streaks, d), w = worth(deeds)
    return { g, v, now, daily, deeds: deeds.map(x => ({ id: x.id, name: x.name, kind: x.kind, extra: x.extra, done: x.part >= 1, xp: Math.round(w.get(x.id)! * (1 + v.boost)), hours: v.surge * w.get(x.id)! / TUNING.fullDay, chest: Math.round(w.get(x.id)! / TUNING.effortPerChest * 100) })) }
  }, [s, d, now, daily])
}

// When this device last showed the fight. Only used to tell what happened since.
const SEEN = labelled('streakbound-seen')
export const markSeen = () => { try { localStorage.setItem(SEEN, String(Date.now())) } catch { /* only costs the report */ } }
export function whileAway(g: Game): Report | null {
  let last = 0; try { last = Number(localStorage.getItem(SEEN)) } catch { /* no report */ }
  const now = Date.now(); if (!g.start || !last || now - last < 30 * 60_000) return null
  const r = bank(last > g.at ? bank(g, last).game : g, now).report; return r.hours >= .5 && (r.waves || r.gold) ? r : null
}

/** Writes each day's effort down as it happens, and saves the fight now and then. The only place where habits flow into the game. */
export function Keeper({ s }: { s: State }) {
  useEffect(() => {
    if (!s.onboarded) return
    const d = today(), now = Date.now(), n = settle(begin(s.game, d, now), k => deedsOn(s, k), d, now)
    if (n !== s.game) set(x => x.game === s.game ? { ...x, game: n } : x) // not onto a hero that was just reset
  }, [s])
  // A streak that passed another two weeks or month has earned a token. Only looked for when a habit changed, not with every step of the fight.
  const day = today()
  useEffect(() => {
    if (!s.onboarded || !s.game.start) return
    const h = setTimeout(() => { const x = get(), n = credit(x, day, Date.now()); if (n === x.game) return; set(y => y.game === x.game ? { ...y, game: n } : y); for (const [t, says] of [['shield', 'a streak shield'], ['pause', 'a streak pause']] as const) if (tokensOf(n, t) > tokensOf(x.game, t)) toast(`Your streak earned you ${says}`) }, 400)
    return () => clearTimeout(h)
  }, [s.onboarded, s.game.start, s.habits, s.logs, s.workouts, s.foods, s.daily, s.appUsage, s.game.guards, day])
  useEffect(() => { document.documentElement.toggleAttribute('data-still', !s.settings.motion) }, [s.settings.motion])
  useEffect(() => {
    // Time away is only paid for a day at a go, so every visit has to be noted, but not every second.
    const save = () => { const g = get().game, now = Date.now(); if (g.start && now - g.at > 10 * 60_000) set(s => ({ ...s, game: bank(g, now).game })) }
    let soon = setTimeout(save, 3000); const each = setInterval(save, 60_000), flip = () => { clearTimeout(soon); if (document.hidden) save(); else soon = setTimeout(save, 3000) }
    document.addEventListener('visibilitychange', flip); return () => { clearTimeout(soon); clearInterval(each); document.removeEventListener('visibilitychange', flip) }
  }, [])
  return null
}
