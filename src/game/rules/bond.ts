import type { Entry, Game } from './types'

/**
 * Shared oaths, asked for by the owner on 2 Jan 2027: two friends, and a link in their chain for each day both kept a habit. The server counts the links (supabase/migrations/*_bonds.sql).
 * At each mark the sign of two joined links beside the name gets a better metal, for good and for everyone to see. It is a look and nothing else: never Power, gems, tokens or an item.
 * Saved is one ledger line for each mark, `bond-<mark>`, so it stays when an oath ends, and two devices that hear of it get it once.
 */
export const BONDS = [7, 30, 100] as const
const line = (mark: number) => `bond-${mark}`
/** The mark a chain is on its way to, or null past the last. */
export const nextBond = (links: number) => BONDS.find(m => m > links) ?? null
/** Writes down the marks that were reached. Null when nothing is new. `mark`: the highest new one. */
export function settleBond(g: Game, links: number, now: number): { g: Game; mark: number } | null {
  const fresh = BONDS.filter(m => m <= links && !g.ledger[line(m)]); if (!fresh.length) return null
  return { g: { ...g, ledger: { ...g.ledger, ...Object.fromEntries(fresh.map(m => [line(m), { at: now } as Entry])) } }, mark: fresh[fresh.length - 1] }
}
/** The sign beside his name, as others get it. */
export const bondOf = (g: Pick<Game, 'ledger'>) => String([...BONDS].reverse().find(m => g.ledger[line(m)]) ?? '')
/** Other people's come from their devices, so only what exists gets through. */
export const readBond = (x: unknown) => typeof x === 'string' && BONDS.some(m => String(m) === x) ? x : ''
/** For the test lab. */
export const forgetBonds = (g: Game): Game => ({ ...g, ledger: Object.fromEntries(Object.entries(g.ledger).filter(([k]) => !k.startsWith('bond-'))) })
