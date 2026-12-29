import { LAB } from './lab'
import type { PackId } from '../game/rules/patron'

/**
 * Where packs are paid for. There is no real one yet: Google Play billing has to be connected here before the store opens, with the server checking each order.
 * Until then nobody outside the test lab sees, hears of or gets a pack, whatever lib/flags.ts says. In the lab paying is only pretended.
 * owned: every order this person ever paid for, so that a new phone, or a hero who started over, gets back what was bought (deliver in patron.ts).
 */
export interface Order { order: string; pack: PackId }
export interface Till { prices: () => Promise<Partial<Record<PackId, string>>>; pay: (pack: PackId) => Promise<Order | null>; owned: () => Promise<Order[]> }
const PRETEND: Till = { prices: async () => ({ fire: 'A$4.99', banner: 'A$14.99', keep: 'A$29.99' }), pay: async pack => ({ order: `lab-${pack}`, pack }), owned: async () => [] }
export const till: Till | null = LAB ? PRETEND : null
