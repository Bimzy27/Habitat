import type { Game } from './types'
import type { Gift } from './tree'
import { CHASED, type ChaseId } from './items'
import { SETS } from './chase'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * What the chased items do while they are worn, asked for by the owner: every set gives an edge that fits the part of the game it comes from, so there is a reason to go for one and not for another.
 *   3 pieces   more of what that part of the game brings
 *   6 pieces   stronger in the fight, each set in its own way, all of them about the same (tested)
 *   9 pieces   something no other set does
 * Gifts, duel prizes, cloaks and secrets are single pieces: they fill the places a set leaves free, so each has something small of its own.
 * Everything is a gift by the same name as a node of the skill tree. Those in FIGHT go into the character sheet and are worked out with the outfit (reader in gear.ts), so an outfit can be
 * judged before it is worn. All others change a rule elsewhere and never Power: gift() in tree.ts asks for them by what is worn now.
 * Another thing altogether is what a set gives for good once all of it was found (GIFTS in chase.ts).
 */
export type KitId = Exclude<ChaseId, 'hunt' | 'delve' | 'weekly' | 'secret'> | 'fang' | 'shell' | 'jail' | 'king'
export interface Tier { at: number; gift: Gift; n: number }
export interface Kit { id: KitId; set: ChaseId; name: string; items: string[]; tiers: Tier[] }
const K = T.kits
const part = (set: ChaseId, is: (id: string) => boolean = () => true) => CHASED[set].map(i => i.id).filter(is)
const kit = (id: KitId, set: ChaseId, name: string, items: string[]): Kit => ({ id, set, name, items, tiers: K.sets[id].map(([at, gift, n]) => ({ at, gift: gift as Gift, n })) })
export const KITS: Kit[] = [
  kit('mine', 'mine', SETS.mine.name, part('mine')), kit('wood', 'wood', SETS.wood.name, part('wood')), kit('fish', 'fish', SETS.fish.name, part('fish')),
  kit('fang', 'hunt', tr('Fangsworn'), part('hunt', x => x.endsWith('-fang'))), kit('shell', 'hunt', tr('Hivewrought'), part('hunt', x => !x.endsWith('-fang'))),
  kit('jail', 'delve', tr('Jailbreaker'), part('delve', x => x.endsWith('-jail'))), kit('king', 'delve', tr('Kingsfall'), part('delve', x => x.endsWith('-king'))),
  kit('streak', 'streak', SETS.streak.name, part('streak')), kit('march', 'march', SETS.march.name, part('march')), kit('feathers', 'feathers', SETS.feathers.name, part('feathers')),
  kit('pets', 'pets', SETS.pets.name, part('pets')), kit('rivals', 'rivals', SETS.rivals.name, part('rivals'))
]
const OF: Record<string, Kit> = Object.fromEntries(KITS.flatMap(k => k.items.map(id => [id, k])))
/** The set an item counts for, if it does. */
export const kitOf = (id: string): Kit | undefined => OF[id]
/** What a cloak or a secret does all by itself. */
export const ownGift = (id: string): { gift: Gift; n: number } | undefined => { const x = K.own[id]; return x && { gift: x[0] as Gift, n: x[1] } }

/** What so many pieces of any of them add to all attributes, as a realm's set does. In even steps, so bits of many sets are never worth more than one whole. */
export const evenAt = (n: number) => K.all.reduce((a, [at, v]) => n >= at ? v : a, 0)
/** What goes into the character sheet. */
const FIGHT = ['all', 'off', 'tough', 'rec', 'boss', 'crit', 'dodge', 'guard', 'surge', 'gold'] as const
export type Fight = typeof FIGHT[number]
export const inFight = (k: string): k is Fight => (FIGHT as readonly string[]).includes(k)

export interface KitWorn { kit: Kit; n: number }
/** The part of it that goes into the character sheet. */
export function fightGifts(worn: Game['worn'], extra = 0): Partial<Record<Fight, number>> { const all = wornGifts(worn, extra), of: Partial<Record<Fight, number>> = {}; if (all !== NONE) for (const k in all) if (inFight(k)) of[k] = all[k]; return of }
/** The sets he has begun in an outfit. extra: pieces that count on top of the largest one from three pieces on (a node of the skill tree). Never on top of each, or pairs out of many sets beat every whole one. */
export function kitsIn(worn: Game['worn'], extra = 0): KitWorn[] {
  const n = new Map<Kit, number>(); for (const p in worn) { const id = worn[p as 'head']; const k = id && OF[id]; if (k) n.set(k, (n.get(k) ?? 0) + 1) }
  const all = [...n].map(([kit, n]) => ({ kit, n })).sort((a, b) => b.n - a.n || KITS.indexOf(a.kit) - KITS.indexOf(b.kit)); if (all[0]?.n > 2) all[0].n += extra
  return all
}
const sums = new WeakMap<Game['worn'], { extra: number; of: Partial<Record<Gift, number>> }>()
/** Everything an outfit gives through its chased items, added up. */
const NONE: Partial<Record<Gift, number>> = {}, special = (id: string | undefined) => !!id && (id in OF || id in K.own)
export function wornGifts(worn: Game['worn'], extra = 0): Partial<Record<Gift, number>> {
  const had = sums.get(worn); if (had?.extra === extra) return had.of; let any = false; for (const p in worn) if (special(worn[p as 'head'])) { any = true; break } if (!any) { sums.set(worn, { extra, of: NONE }); return NONE }
  const of: Partial<Record<Gift, number>> = {}, add = (k: Gift, n: number) => { of[k] = (of[k] ?? 0) + n }
  for (const { kit, n } of kitsIn(worn, extra)) { add('all', evenAt(n)); for (const t of kit.tiers) if (n >= t.at) add(t.gift, t.n) }
  for (const id of Object.values(worn)) { const x = id && ownGift(id); if (x) add(x.gift, x.n) }
  sums.set(worn, { extra, of }); return of
}
/** The part of it that changes a rule elsewhere, for gift() in tree.ts. */
export const fromWorn = (worn: Game['worn'] | undefined, k: Gift, extra: number) => !worn || inFight(k) ? 0 : wornGifts(worn, extra)[k] ?? 0
