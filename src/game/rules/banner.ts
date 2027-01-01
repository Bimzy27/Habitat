import type { Side } from './races'
import { tr } from '../../lib/words'

/**
 * Clan banners. Every part belongs to one side, so a banner always says which side it fights for: whole blue and gold cloth on steel for the Unbroken, torn red and iron hide on bone for the Relentless.
 * Saved are places in the lists below, so only add to the end, and never to one side alone. Some parts are won with battles, whether they were won or lost (OPENS, the same numbers as private.banner_opens).
 * The trim follows from the clan's rank and is not saved. ../art/banner.js draws them.
 */
export interface Flag { shape: number; field: number; second: number; pattern: number; emblem: number }
export type Part = keyof Flag
type Lists = { shape: string[]; field: [string, string][]; pattern: string[]; emblem: [string, string][] }
export const PARTS: Part[] = ['emblem', 'pattern', 'field', 'second', 'shape']
export const OPENS: Record<Part, number[]> = { emblem: [0, 0, 0, 0, 1, 3, 5, 8, 12], pattern: [0, 0, 0, 2, 4, 6], shape: [0, 0, 0, 0], field: [0, 0, 0, 0, 0, 0, 0], second: [0, 0, 0, 0, 0, 0, 0] }
/** What there is to choose from, with its name for a screen reader. An emblem is a painting in assets/emblems, 'crest' the one of the side. */
export const LISTS: Record<Side, Lists> = {
  dawn: {
    shape: [tr('Swallowtail'), tr('Spearpoint'), tr('Standard@banner'), tr('Battlement')],
    field: [[tr('Royal blue'), '#1c50c8'], [tr('Midnight blue'), '#16286e'], [tr('Sky blue'), '#3b9be8'], [tr('Deep sea'), '#0f6590'], [tr('Frost'), '#a8d3f2'], [tr('Silver'), '#dbe3f0'], [tr('Dawn gold'), '#e5a92e']],
    pattern: [tr('Plain@banner'), tr('Halves'), tr('Chevrons'), tr('Cross'), tr('Rays'), tr('Bars')],
    emblem: [['crest', tr('Sword and chain')], ['lion', tr('Lion')], ['eagle', tr('Eagle')], ['keep', tr('Keep@banner')], ['stag', tr('Stag')], ['hammers', tr('Hammers')], ['helm', tr('Winged helm')], ['crown', tr('Crown')], ['sunrise', tr('Sunrise')]]
  },
  maw: {
    shape: [tr('Torn'), tr('Fangs'), tr('Cleaved'), tr('Claw')],
    field: [[tr('Blood red'), '#b8161f'], [tr('Oxblood'), '#6e0f1c'], [tr('Ember@colour'), '#d9531b'], [tr('Black iron'), '#2a2731'], [tr('Ash@colour'), '#625b68'], [tr('Bone@colour'), '#d6c49c'], [tr('Dark plum'), '#45163c']],
    pattern: [tr('Plain@banner'), tr('Halves'), tr('Chevrons'), tr('Slash'), tr('Rays'), tr('Claw marks')],
    emblem: [['crest', tr('War skull')], ['wolf', tr('Wolf')], ['boar', tr('Boar')], ['cleavers', tr('Cleavers')], ['raven', tr('Raven')], ['serpent', tr('Serpent')], ['fist', tr('Iron fist')], ['dragon', tr('Dragon')], ['pyre', tr('Burning skull')]]
  }
}
/** The metal around it, by the rank of the clan (RANKS in war.ts): light and dark. */
export const TRIMS: [string, string][] = [['#8b93a8', '#4e5468'], ['#c9803f', '#7c4520'], ['#dfe6f2', '#8c97b4'], ['#ffc63a', '#b8741a'], ['#7a5cc8', '#2c1c52'], ['#fff0a8', '#e8902a']]
/** What a clan carries until its leader makes one. */
export const FIRST: Record<Side, Flag> = { dawn: { shape: 0, field: 0, second: 6, pattern: 0, emblem: 0 }, maw: { shape: 0, field: 0, second: 3, pattern: 0, emblem: 0 } }
/** It comes from another person's device, so only what exists gets through. */
export const readFlag = (x: unknown, side: Side): Flag => { const b = (x ?? {}) as Partial<Record<Part, unknown>>, out = { ...FIRST[side] }; for (const p of PARTS) { const n = b[p]; if (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < OPENS[p].length) out[p] = n } return out }
/** How many battles are still missing for a part. */
export const missing = (p: Part, n: number, battles: number) => Math.max(0, OPENS[p][n] - battles)
/** What a banner shows, for a screen reader. */
export const saysFlag = (b: Flag, side: Side) => { const l = LISTS[side]; return [l.emblem[b.emblem][1], l.field[b.field][0], l.pattern[b.pattern]].join(', ') }
