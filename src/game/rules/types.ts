import type { DateKey } from '../../lib/types'

/**
 * How the game is put together, so that any one part can change without the others:
 *   signals.ts  habits, meals and steps    ->  Deed[]        the only file that knows about habits
 *   layers.ts   everything earned          ->  Power         one entry per progression system. Add an entry to add a system.
 *   waves.ts    Power + time               ->  waves, gold   knows nothing about where Power came from
 *   game.ts     ties them together         ->  View, rewards and what the person can do
 *   ../ui       View                       ->  screens       never works out a rule itself
 *   ../art      item ids and casts         ->  pixels        knows nothing about habits or rules
 * Numbers live in tuning.ts, lists of things in items.ts. Saved data holds facts (what was done, won or bought),
 * not totals, so new rules can re-read old days.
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
export interface Loot { items: string[]; gold: number; at: number; relic?: string }
export interface Run { wave: number; part: number } // part: 0 to 1 through this wave
export interface Lab { id: string; until: number }

/** Saved and synced. */
export interface Game {
  start: DateKey | null
  gold: number
  at: number // the moment the fight has been worked out up to
  acted: number // when the person last chose something, such as an outfit. Settles which device wins.
  worn: Partial<Record<Slot, string>>
  look: Look
  // e: effort that day, p: average power it was done with, b: effort already turned into a surge, k: effort by kind of habit
  days: Record<DateKey, { e: number; p: number; b?: number; k?: Partial<Record<Kind, number>> }>
  loot: Record<string, Loot> // rewards already opened, by reward id
  forge: Record<string, number> // upgrades by item id
  run: Run
  climb: number // how many times he has set out again
  tops: number[] // the wave reached in each earlier climb
  from: number // total effort when this climb began
  feathers: number
  train: Record<string, number>
  study: Record<string, number>
  lab: Lab | null
}
export interface Reward { id: string; title: string; why: string; grade: 'chest' | 'streak' | 'boss' }
/** One progression system and what it adds to Power right now. */
export interface LayerView { id: string; name: string; open: boolean; opens: number; add: number; mult: number }
export interface View {
  level: number; into: number; need: number // progress inside this level
  power: number; layers: LayerView[]
  gear: number; setBonus: string | null
  flame: number; boost: number // days of momentum, and the XP it adds as a fraction
  effort: number; active: number // today's effort, and days with any effort
  tier: number; nextTier: number | null // size of his own sword, and the active day it next grows
  wave: number; part: number; best: number; boss: boolean; secs: number // seconds this whole wave takes at this power
  realm: number; lap: number; foe: string // where he is, and the next boss
  rewards: Reward[]; toChest: number // effort left until the next chest
  rate: number; away: number; surge: number // gold an hour, hours he fights alone, hours a full day of habits is worth at once
  combos: string[]
  owned: Set<string>
  relics: Record<string, number>
  mastery: Record<Kind, { level: number; into: number; need: number }>
  ascend: number // feathers waiting if he sets out again now
  ready: Record<string, boolean> // layers where the person can do something right now
}
/** What happened while nobody was looking. */
export interface Report { hours: number; waves: number; bosses: number; gold: number }
