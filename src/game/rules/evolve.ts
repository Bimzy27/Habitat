import type { Game } from './types'
import type { PetId } from './pets'
import { foundIn } from './spoils'
import { TUNING as T } from './tuning'

/**
 * What spoils are spent on. A pet that has grown takes on a greater form with the spoils of its own realm, and its last one with those of the Last Eclipse too. Spells learn an element with them (runes.ts).
 * No balance is saved: what is left is what was found (spoils.ts) less what the forms and the elements he has have cost. So nothing can be spent twice, and two devices never disagree for long.
 */
/** Where the spoils for each pet come from: the realm that suits it. */
export const HOME: Record<PetId, number> = { boar: 0, tortoise: 1, mimic: 2, mole: 3, raven: 4, phoenix: 5 }
export const LAST = 6, FORMS = T.pets.forms.length
export type Cost = { realm: number; n: number }
/** What it takes to reach this form (1 or 2) from the one before. */
export const formCost = (id: PetId, form: number): Cost[] => { const f = T.pets.forms[form - 1]; return [{ realm: HOME[id], n: f.own }, ...(f.last ? [{ realm: LAST, n: f.last }] : [])] }
const formsPaid = (g: Pick<Game, 'pets'>): Cost[] => Object.entries(g.pets?.own ?? {}).flatMap(([id, x]) => Array.from({ length: Math.min(FORMS, x.form ?? 0) }, (_, i) => id in HOME ? formCost(id as PetId, i + 1) : []).flat())
/** Each element a spell learned (runes.ts) has cost its share of the realm it came from. */
const runesPaid = (g: Pick<Game, 'runes'>): Cost[] => Object.values(g.runes ?? {}).flatMap(x => x.all.map(realm => ({ realm, n: T.runes.cost })))
/** Spoils of a realm that are still to be spent. */
type Purse = Pick<Game, 'start' | 'hunt' | 'pets' | 'runes'>
export const stockIn = (g: Purse, realm: number) => Math.max(0, foundIn(g, realm) - [...formsPaid(g), ...runesPaid(g)].reduce((a, c) => a + (c.realm === realm ? c.n : 0), 0))
export const canPay = (g: Purse, cost: Cost[]) => !!g.hunt && cost.every(c => stockIn(g, c.realm) >= c.n)
