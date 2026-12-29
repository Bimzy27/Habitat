import type { Game } from './types'
import { gift } from './tree'
import { TUNING as T } from './tuning'
import { pct, tr } from '../../lib/words'

/**
 * What a filled Book of Deeds (book.ts) is worth, asked for by the owner: four marks, each with a bonus that stays for good and a seal beside the player's name.
 * Saved is only the highest mark reached (deeds, in percent), so new pages in the book never take one away again. Kept apart from book.ts, because the rules that read it know nothing about pages.
 */
export interface Mark { at: number; gives: { gold?: number; all?: number; work?: number }; says: string }
const says = ({ gold, all, work }: Mark['gives']) => gold ? tr('+{p} gold', { p: pct(gold) }) : work ? tr('Professions work {p} faster', { p: pct(work) }) : tr('+{p} attributes', { p: pct(all ?? 0) })
export const MARKS: Mark[] = T.marks.map(([at, gives]) => ({ at, gives, says: says(gives) }))
/** What all marks he has reached give together, as a fraction. */
export const marked = (g: Pick<Game, 'deeds' | 'tree'>, k: keyof Mark['gives']) => (1 + gift(g, 'seal')) * MARKS.reduce((n, m) => n + ((g.deeds ?? 0) >= m.at ? m.gives[k] ?? 0 : 0), 0)
/** The highest mark at or below a share in percent, or 0. Also cleans what comes from another device. */
export const markAt = (share: number) => MARKS.reduce((n, m) => share >= m.at ? m.at : n, 0)
