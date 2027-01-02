import { gather } from './layers'
import { TUNING as T } from './tuning'
import type { Game } from './types'

/** What one day's effort brought, piece by piece. Everything here is worked out from the effort of that day, so it is the same however often it is asked. */
export interface Brought { chest: number; keys: number; steps: number; strikes: number; bait: number }
export function brought(g: Game, day: string): Brought {
  const { effort } = gather(g, day), e = g.days[day]?.e ?? 0
  const grew = (from: number | undefined, per: number) => from === undefined ? 0 : Math.max(0, Math.floor((effort - from) / per) - Math.max(0, Math.floor((effort - e - from) / per)))
  return { chest: Math.round(e / T.effortPerChest * 100), keys: grew(g.delve?.from, T.delve.effort), steps: grew(g.march?.from, T.fullDay), strikes: grew(g.dig?.from, T.dig.effort), bait: grew(g.water?.from, T.water.effort) }
}
