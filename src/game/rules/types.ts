import type { DateKey } from '../../lib/types'

/**
 * How the game is put together, so that any one part can change without the others:
 *   signals.ts  habits, meals and steps  ->  Deed[]          the only file that knows about habits
 *   game.ts     Deed[] + Game            ->  View, rewards   the rules. Numbers live in tuning.ts, items in items.ts
 *   ../ui       View                     ->  screens         never works out a rule itself
 *   ../art      item ids and casts       ->  pixels          knows nothing about habits or rules
 * Saved data holds facts (what was done, what was won), not totals. New rules can therefore re-read old days.
 */
export type Kind = 'stretch' | 'gym' | 'move' | 'food' | 'water' | 'rest' | 'focus'
/** One thing the person did, or could do, on a day. */
export interface Deed {
  id: string
  name: string
  kind: Kind
  part: number // 0 to 1, never more. Going past the goal earns nothing extra.
  extra: boolean // done on a day it was not asked for, such as one of three gym days a week
}
export interface Streak { id: string; name: string; best: number; unit: 'day' | 'week' }

export type Slot = 'weapon' | 'head' | 'body' | 'back'
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export interface Item { id: string; slot: Slot; name: string; rarity: Rarity; realm?: number }
export interface Look { hair: string; skin: number; lock: number }
export interface Loot { items: string[]; gold: number; at: number }

/** Saved and synced. */
export interface Game {
  start: DateKey | null
  gold: number
  at: number // when gold was last collected
  worn: Partial<Record<Slot, string>>
  look: Look
  days: Record<DateKey, { e: number; p: number }> // effort that day, and the average power it was done with
  loot: Record<string, Loot> // rewards already opened, by reward id
  forge: Record<string, number> // upgrades by item id
}
export interface Reward { id: string; title: string; why: string; grade: 'chest' | 'streak' | 'boss' }
export interface View {
  level: number; into: number; need: number // progress inside this level
  power: number; gear: number; setBonus: string | null
  flame: number; boost: number // days of momentum, and the XP it adds as a fraction
  effort: number; active: number // today's effort, and days with any effort
  tier: number; nextTier: number | null // size of his own sword, and the active day it next grows
  realm: number; round: number
  boss: { hp: number; max: number; ready: boolean }
  rewards: Reward[]; toChest: number // effort left until the next chest
  rate: number // gold an hour
  combos: string[]
  owned: Set<string>
}
