import type { State } from '../../lib/types'
import { keyOf } from '../../lib/dates'
import { bank, view } from './game'
import { teaches, TRACKS } from './drills'
import { TOPICS } from './workshop'
import { deedsOn, streaksOf } from './signals'
import { TRADES } from './trades'
import { bossesBefore } from './waves'
import type { TradeId } from './types'

/** What the hero looked like at one moment. Kept on this device only (ui/Return.tsx), to tell what happened since. Nothing here is a rule or a reward. */
export interface Glimpse { at: number; start: string; climb: number; wave: number; gold: number; level: number; power: number; trades: Partial<Record<TradeId, number>>; stock: Partial<Record<TradeId, number>>; study: Record<string, number>; open: string[]; day: string; done: string[]; pets?: Record<string, number> }
export function glimpse(s: State, now: number): Glimpse | null {
  if (!s.game.start) return null
  const day = keyOf(new Date(now)), g = bank(s.game, now).game, v = view(g, streaksOf(s), day)
  return { at: now, start: s.game.start, climb: g.climb, wave: g.run.wave, gold: Math.floor(g.gold), level: v.level, power: v.power, trades: Object.fromEntries(v.trades.filter(t => t.open).map(t => [t.id, t.level])), stock: Object.fromEntries(v.trades.filter(t => t.open).map(t => [t.id, t.stock])), study: g.study, open: [...v.layers.filter(l => l.open).map(l => l.id), ...TRACKS.filter(t => teaches(g, t)).map(t => `drill-${t.id}`)], day, done: deedsOn(s, day).filter(d => d.part >= 1).map(d => d.id), pets: Object.fromEntries(v.pets.filter(p => p.found).map(p => [p.pet.id, p.level])) }
}
/** Only what went up. A number that stayed the same or fell is not news, and never worth a reproach. */
export interface News { hours: number; wave?: [number, number]; bosses: number; gold: number; level?: [number, number]; power?: [number, number]; trades: { id: TradeId; level?: [number, number]; stock: number }[]; study: string[]; opened: string[]; habits: number; pets: { id: string; level: [number, number] }[] }
export const AWAY = 60 * 60_000 // shorter breaks are not worth a report
export function since(was: Glimpse, now: Glimpse): News | null {
  if (was.start !== now.start || now.at - was.at < AWAY) return null
  const up = (a: number, b: number): [number, number] | undefined => b > a ? [a, b] : undefined, same = was.climb === now.climb
  const news: News = {
    hours: (now.at - was.at) / 3600_000, wave: same ? up(was.wave, now.wave) : undefined, bosses: same ? Math.max(0, bossesBefore(now.wave) - bossesBefore(was.wave)) : 0, gold: Math.max(0, now.gold - was.gold), level: up(was.level, now.level), power: up(was.power, now.power),
    trades: TRADES.flatMap(({ id }) => { const stock = Math.max(0, (now.stock[id] ?? 0) - (was.stock[id] ?? 0)), level = up(was.trades[id] ?? now.trades[id] ?? 0, now.trades[id] ?? 0); return stock || level ? [{ id, level, stock }] : [] }),
    study: TOPICS.filter(t => (now.study[t.id] ?? 0) > (was.study[t.id] ?? 0)).map(t => t.id), opened: now.open.filter(id => !was.open.includes(id) && (!id.startsWith('drill-') || was.open.includes('drill-might'))), habits: now.done.filter(id => was.day !== now.day || !was.done.includes(id)).length,
    pets: Object.entries(now.pets ?? {}).flatMap(([id, n]) => { const level = up(was.pets?.[id] ?? n, n); return level ? [{ id, level }] : [] })
  }
  return news.wave || news.gold || news.level || news.power || news.trades.length || news.study.length || news.opened.length || news.habits || news.pets.length ? news : null
}
