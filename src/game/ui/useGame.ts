import { useEffect, useMemo, useState } from 'react'
import type { State } from '../../lib/types'
import { get, set } from '../../lib/store'
import { today } from '../../lib/dates'
import { begin, settle, view, worth } from '../rules/game'
import { deedsOn, streaksOf } from '../rules/signals'
import type { Game, View } from '../rules/types'

export type Art = typeof import('../art/index.js')
let loaded: Art | null = null, loading: Promise<Art> | null = null
/** The art engine arrives on its own, after the rest of the app. */
export function useArt(): Art | null {
  const [a, setA] = useState(loaded)
  useEffect(() => { if (!a) (loading ??= Promise.all([import('../art/index.js'), document.fonts?.load('20px "Jersey 15"').catch(() => {})]).then(([m]) => (loaded = m))).then(setA, () => { loading = null }) }, [a])
  return a
}
export const play = (f: (g: Game) => Game) => { const game = f(get().game); if (game !== get().game) set(s => ({ ...s, game })) }

export interface Today { v: View; deeds: { id: string; name: string; kind: import('../rules/types').Kind; done: boolean; extra: boolean; xp: number }[] }
export function useToday(s: State): Today {
  const d = today()
  return useMemo(() => {
    const deeds = deedsOn(s, d), v = view(s.game, streaksOf(s), d), w = worth(deeds)
    return { v, deeds: deeds.map(x => ({ id: x.id, name: x.name, kind: x.kind, extra: x.extra, done: x.part >= 1, xp: Math.round(w.get(x.id)! * (1 + v.boost)) })) }
  }, [s, d])
}
/** Writes each day's effort down as it happens. The only place where habits flow into the game. */
export function Keeper({ s }: { s: State }) {
  useEffect(() => {
    if (!s.onboarded) return
    const d = today(), g = begin(s.game, d, Date.now())
    play(() => settle(g, k => deedsOn(s, k), d, view(g, streaksOf(s), d).power))
  }, [s])
  return null
}
