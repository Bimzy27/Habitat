import type { Entry, Game } from './types'
import type { Gift } from './tree'
import { addDays } from '../../lib/dates'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * Supporter packs and tiers, idea of the owner: an optional way to support the developer, thanked with small bonuses for systems that are there already.
 * Every pack brings points, points bring tiers, and each tier helps a few more systems. The bonuses use the same names as the nodes of the skill tree, so gift() in tree.ts
 * adds them where each rule lives. None is an attribute, damage or anything else on the character sheet, and what they save is bounded by the level, which only habits raise (tested).
 * Saved is only which pack was bought, one line in the ledger for each order. Points and tiers are worked out, so whatever was bought earlier counts as well, also under later numbers.
 */
export type PackId = 'fire' | 'banner' | 'keep'
export const PACKS: { id: PackId; name: string; points: number }[] = [
  { id: 'fire', name: tr('Campfire pack'), points: T.patron.packs.fire }, { id: 'banner', name: tr('Banner pack'), points: T.patron.packs.banner }, { id: 'keep', name: tr('Stronghold pack'), points: T.patron.packs.keep }
]
export interface Tier { n: number; at: number; gives: Partial<Record<Gift, number>> }
export const TIERS: Tier[] = T.patron.tiers.map(([at, gives], i) => ({ n: i + 1, at, gives }))

type Has = { ledger?: Game['ledger'] }
/** An order is paid for once, but a pack that was somehow bought twice counts twice: nobody pays for nothing. */
const bought = (g: Has) => Object.values(g.ledger ?? {}).flatMap(e => PACKS.find(p => p.id === e.pack) ?? [])
export const pointsOf = (g: Has) => bought(g).reduce((n, p) => n + p.points, 0)
export const hasPack = (g: Has, id: PackId) => bought(g).some(p => p.id === id)
export const tierAt = (points: number) => TIERS.filter(t => points >= t.at).length
export const tierOf = (g: Has) => tierAt(pointsOf(g))

const sums = new WeakMap<object, Partial<Record<Gift, number>>>()
/** Everything the tiers reached give of one kind, added up. */
export function perk(g: Has, k: Gift): number {
  if (!g.ledger) return 0
  let s = sums.get(g.ledger); if (!s) { s = {}; for (const t of TIERS.slice(0, tierOf(g))) for (const [q, v] of Object.entries(t.gives) as [Gift, number][]) s[q] = (s[q] ?? 0) + v; sums.set(g.ledger, s) }
  return s[k] ?? 0
}

/** Writes down orders that were paid for, new ones and old ones alike. Each counts once, however often the shop reports it. Returns the same object when there is nothing new. */
export function deliver(g: Game, orders: { order: string; pack: string }[], now: number): Game {
  const news = orders.filter(o => PACKS.some(p => p.id === o.pack) && !g.ledger[`pack-${o.order}`])
  return news.length ? { ...g, ledger: { ...g.ledger, ...Object.fromEntries(news.map(o => [`pack-${o.order}`, { pack: o.pack, at: now } as Entry])) } } : g
}

// ---- when it is shown. Nobody hears of it in their first week, and then they are told once, openly.
const TOLD = 'packs-told'
/** A week since the first day, and a week's worth of full days of habits in it. */
export const invested = (g: Game, today: string) => !!g.start && addDays(g.start, T.patron.days) <= today && Object.values(g.days).reduce((n, d) => n + d.e, 0) >= T.patron.days * T.fullDay
export const toTell = (g: Game, today: string) => !g.ledger[TOLD] && invested(g, today)
export const tell = (g: Game, now: number): Game => g.ledger[TOLD] ? g : { ...g, ledger: { ...g.ledger, [TOLD]: { at: now } } }
/** Whether the store shows the packs. Whoever has bought one always sees it. */
export const showsPacks = (g: Game) => !!g.ledger[TOLD] || pointsOf(g) > 0
/** For the test lab: as if none of it had happened. */
export const forgetPacks = (g: Game): Game => ({ ...g, ledger: Object.fromEntries(Object.entries(g.ledger).filter(([k, e]) => k !== TOLD && !e.pack)) })
