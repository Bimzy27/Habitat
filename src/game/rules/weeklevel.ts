import type { Game } from './types'
import type { Gift } from './tree'
import { TUNING as T } from './tuning'

/**
 * The weekly level, asked for by the owner so that the weekly challenge leads somewhere: every sigil goes up in four steps (won, bronze, silver, gold), each step is one level, and levels bring bonuses that stay for good.
 * The bonuses use the same names as the nodes of the skill tree, so gift() in tree.ts adds them where each rule lives. None is an attribute: no Power at once, only more from what is played already (tested).
 * Nothing is saved but the weeks that were won. Kept apart from weekly.ts, because the rules that read it know nothing about themes.
 */
export const STEPS = 4
export interface Rung { at: number; gift: Gift; n: number }
export const RUNGS: Rung[] = (T.weekly.rungs as unknown as [number, Gift, number][]).map(([at, gift, n]) => ({ at, gift, n }))
type Has = Partial<Pick<Game, 'weekly'>>
/** How far one sigil is: 0 not won yet, 1 won, 2 bronze, 3 silver, 4 gold. */
export const stepOf = (g: Has, id: string) => Math.min(STEPS, g.weekly?.won[id]?.length ?? 0)
export const weekLevel = (g: Has) => g.weekly ? Object.keys(g.weekly.won).reduce((n, id) => n + stepOf(g, id), 0) : 0
/** What the level gives of one kind, for gift() in tree.ts. */
export const weekly = (g: Has, k: string) => { if (!g.weekly) return 0; const l = weekLevel(g); return RUNGS.reduce((n, r) => r.at <= l && r.gift === k ? n + r.n : n, 0) }
export const nextRung = (level: number) => RUNGS.find(r => r.at > level)
