import type { Game, TradeId } from './types'
import type { PetId } from './pets'
import { gemsOf } from './purse'
import { gift } from './tree'
import { TUNING as T } from './tuning'
import { pct, tr } from '../../lib/words'

/**
 * What gems are for: a collar for each pet, and a jewel for each profession that goes with the way it is played. Set once, a gem stays for good.
 * Gems come from full days of habits and from bosses, and nobody can buy any. That has to stay so for as long as they do something here.
 * Each one is a line in the ledger with a name of its own, so two devices that set the same gem pay for it once.
 */
export type Setting = TradeId | `pet-${PetId}`
export const JEWELS: Record<TradeId, { name: string; effect: (n: number) => string }> = {
  mine: { name: tr('Ruby lamp'), effect: n => tr('Shows {n} find on every floor|Shows {n} finds on every floor', { n }) },
  wood: { name: tr('Ruby spade'), effect: n => tr('+{p} timber beside another kind', { p: pct(n * T.jewels.mixed) }) },
  fish: { name: tr('Ruby lure'), effect: n => tr('Rare fish bite {p} more often', { p: pct(n * T.jewels.rare) }) }
}
const costs = (what: Setting): readonly number[] => what.startsWith('pet-') ? T.jewels.collar : T.jewels.tool
export const line = (what: Setting, n: number) => `set-${what}-${n}`
/** How many gems are set there. */
export function jewelsOf(g: Game, what: Setting) { let n = 0; while (g.ledger[line(what, n + 1)]) n++; return n }
export const roomFor = (what: Setting) => costs(what).length
/** What the next one costs, or null when there is no room left. */
export const nextGem = (g: Game, what: Setting): number | null => costs(what)[jewelsOf(g, what)] ?? null
/** A collar needs its pet, and a jewel its profession. */
const fits = (g: Game, what: Setting) => what === 'mine' ? !!g.dig : what === 'wood' ? !!g.grove : what === 'fish' ? !!g.water : !!g.pets?.own[what.slice(4)]
export const canSet = (g: Game, what: Setting) => { const cost = nextGem(g, what); return cost !== null && fits(g, what) && gemsOf(g) >= cost }
export const setGem = (g: Game, what: Setting, now: number): Game => canSet(g, what) ? { ...g, ledger: { ...g.ledger, [line(what, jewelsOf(g, what) + 1)]: { g: -nextGem(g, what)!, at: now, ...(what === 'mine' && g.dig && { dug: { floor: g.dig.floor, open: g.dig.open } }) } } } : g

/** How much more a pet helps with what is on its collar. */
export const collarBy = (n: number) => 1 + n * T.jewels.help
/** Woodcutting: what a tree of another kind beside it is worth. */
export const mixedBy = (g: Game) => T.grove.mixed + jewelsOf(g, 'wood') * T.jewels.mixed
/** Fishing: how much likelier a rare fish is. */
export const rareBy = (g: Game) => 1 + jewelsOf(g, 'fish') * T.jewels.rare + gift(g, 'lure')
