import type { Game, ItemSlot, Look, Looks, Slot } from './types'
import { HUNTED, ITEM, ITEMS, RARITIES, slotsFor } from './items'
import { chasedOf } from './chase'
import { ownedItems } from './gear'
import { ARTIFACT, effortOf, kindOf, readArtifact, shownAs } from './artifact'
import { formAt, OATHS } from './oath'
import { ARMS, isArm, STANCE } from './stances'
import type { Facts } from './layers'
import { TUNING as T } from './tuning'
import { pct, tr } from '../../lib/words'

/**
 * The wardrobe, asked for by the owner: anything he ever found can be worn as a look over the gear he fights with, and so can every shape of an Oath Weapon he forged.
 * It is free, at once, and never changes his Power: rules read g.worn, and only lookOf() below says what is drawn. How much of everything he has found brings small bonuses for good.
 * An artifact weapon is the weapon he fights with, so it counts as what he wears. Another look may lie over it, and its aura stays around him.
 * Saved are only choices, and the highest mark he reached. What can be chosen follows from what he found.
 */
const W = T.wardrobe
/** The places that can be seen on him, in the order of the page. Rings and trinkets cannot. */
export const SEEN = { left: ['head', 'neck', 'shoulder', 'back', 'body'] as Slot[], right: ['wrist', 'hands', 'waist', 'legs', 'feet'] as Slot[], low: ['weapon', 'ranged', 'magic', 'off'] as Slot[] }
export const PLACES: Slot[] = [...SEEN.left, ...SEEN.right, ...SEEN.low]
/** What may be left away altogether. */
export const HIDES: Slot[] = ['head', 'shoulder', 'back']
/** Two choices that are no item: nothing at all, and the weapon he really holds even where an Oath Weapon would cover it. */
export const BARE = '-', REAL = '='

export const firstLooks = (): Looks => ({ on: {} })
const at = (g: Pick<Game, 'looks'>) => g.looks?.on ?? {}, oathAt = (slot: Slot) => OATHS.find(k => k.arm === slot)
/** How far the Oath Weapon of a stance has grown: 0 to 3. */
const grownTo = (g: Pick<Game, 'oath'>, slot: Slot) => { const k = oathAt(slot), o = g.oath; return !k || !o ? 0 : o.done[k.id] ? 3 : o.kind === k.id ? formAt(o.step) : 0 }
const oathForm = (id: string | undefined) => { const m = /^oa-(blade|bow|staff)-([1-3])$/.exec(id ?? ''); return m ? { kind: m[1], form: +m[2] } : null }
type Seen = Pick<Game, 'looks' | 'oath' | 'worn' | 'artifact' | 'days' | 'start'>
/** His artifact weapon as a picture, in the slot of its stance. */
const mightyAt = (g: Seen, slot: Slot): string | undefined => { const k = kindOf(g); return k && STANCE[ARTIFACT[k].stance].arm === slot ? `aw-${shownAs({ g, effort: effortOf(g) } as Pick<Facts, 'g' | 'effort'>)}` : undefined }
/** What he fights with in a place, before any look. */
export const ownAt = (g: Seen, slot: Slot): string | undefined => mightyAt(g, slot) ?? g.worn[slot]
const shapeOf = (id: string) => id.startsWith('aw-') && readArtifact(id.slice(3)) ? id : undefined, kin = (id: string) => id.slice(0, -1)
const fits = (g: Seen, slot: Slot, id: string): boolean => {
  if (id === BARE) return HIDES.includes(slot); if (id === REAL) return isArm(slot as ItemSlot)
  const own = shapeOf(id) && mightyAt(g, slot); if (shapeOf(id)) return !!own && kin(own) === kin(id) && id.slice(-1) <= own.slice(-1)
  const o = oathForm(id); return o ? oathAt(slot)?.id === o.kind && o.form <= grownTo(g, slot) : !!ITEM[id] && slotsFor(ITEM[id]).includes(slot)
}

/** What is seen in a place: an item, a shape of an Oath Weapon (oa-blade-3), or nothing. Without a choice it is what he wears, and an Oath Weapon covers the weapon of its stance. */
export function seenAt(g: Seen, slot: Slot): string | undefined {
  const own = at(g)[slot], id = own && fits(g, slot, own) ? own : undefined, real = mightyAt(g, slot); if (id === BARE) return undefined; if (id && id !== REAL) return id
  if (real) return real
  const n = id === REAL || g.oath?.hide ? 0 : grownTo(g, slot); return n ? `oa-${oathAt(slot)!.id}-${n}` : g.worn[slot]
}
/** His outfit as everyone sees it, others too, and whether a man or a woman wears it. An Oath Weapon goes along as "blade-3-7 bow-1": the kind, its shape, and its name once it has one. */
export const lookOf = (g: Game): Look => g.as ? { ...clad(g), as: g.as } : clad(g)
function clad(g: Game): Look {
  const look: Look = { ...g.worn }, oath: string[] = [], artifact = kindOf(g) && shownAs({ g, effort: effortOf(g) } as Pick<Facts, 'g' | 'effort'>); let same = true, mighty = artifact && `${artifact}-x`
  for (const slot of PLACES) {
    const id = seenAt(g, slot), o = oathForm(id); if (id && shapeOf(id)) { mighty = id.slice(3); continue } if (id === g.worn[slot]) continue
    same = false; if (!id) delete look[slot]; else if (o) { const done = g.oath!.done[o.kind as 'blade']; oath.push(`${o.kind}-${o.form}${o.form === 3 && done ? `-${done.name}` : ''}`) } else look[slot] = id
  }
  return same && !mighty ? g.worn : { ...look, ...(oath.length && { oath: oath.join(' ') }), ...(mighty && { artifact: mighty }) }
}

// ---- choosing
/** Every item there is, those no chest holds too, and the ones he can show: what he owns and what he chased. */
const ALL = [...ITEMS, ...HUNTED]
export const looksOf = (g: Game, owned: Set<string>) => new Set([...owned, ...chasedOf(g)])
/** One look he could put on. has: it was found, or forged. */
export interface LookView { id: string; name: string; has: boolean; rank: number }
/** Everything there is for a place, the finest first. What is still out there comes along, so there is something to look for. */
export const looksFor = (g: Game, owned: Set<string>, slot: Slot): LookView[] => {
  const all = looksOf(g, owned), k = oathAt(slot), n = grownTo(g, slot), forged: LookView[] = k && n ? [3, 2, 1].filter(f => f <= n).map(f => ({ id: `oa-${k.id}-${f}`, name: tr('{name}, shape {n}', { name: k.name, n: f }), has: true, rank: RARITIES.length })) : []
  const own = mightyAt(g, slot), shapes: LookView[] = own ? Array.from({ length: +own.slice(-1) }, (_, i) => +own.slice(-1) - i).map(f => ({ id: kin(own) + f, name: tr('{name}, shape {n}', { name: ARTIFACT[kindOf(g)!].name, n: f }), has: true, rank: RARITIES.length + 1 })) : []
  return [...shapes, ...forged, ...ALL.filter(i => slotsFor(i).includes(slot)).map(i => ({ id: i.id, name: i.name, has: all.has(i.id), rank: RARITIES.indexOf(i.rarity) })).sort((a, b) => b.rank - a.rank)]
}
/** The switch that hid all Oath Weapons at once, from before there was a wardrobe, becomes a choice for each stance the first time he picks anything. */
const unhide = (g: Game): Game => g.oath?.hide ? { ...g, oath: { ...g.oath, hide: undefined }, looks: { ...g.looks, on: { ...Object.fromEntries(ARMS.map(a => [a, REAL])), ...at(g) } } } : g
/** Puts a look on a place. Without one he shows what he wears there. */
export function dress(g: Game, slot: Slot, id?: string): Game {
  if (!PLACES.includes(slot)) return g; const was = unhide(g), { [slot]: _, ...rest } = at(was), own = mightyAt(was, slot), want = id ?? (grownTo(was, slot) && !own ? REAL : undefined)
  if (want && (!fits(was, slot, want) || ITEM[want] && !looksOf(g, ownedItems(g)).has(want))) return g
  // The newest shape is what shows anyway. Left unsaid, it grows along with him.
  const plain = want && own ? want === own : want && oathForm(want)?.form === grownTo(was, slot) && want.startsWith('oa-'); return at(g)[slot] === want && was === g ? g : { ...was, looks: { ...was.looks, on: want && !plain ? { ...rest, [slot]: want } : rest } }
}
/** What a place has been told to show, for the page: BARE, an id, or nothing when it is simply what he wears. */
export const chosen = (g: Game, slot: Slot): string | undefined => { const id = seenAt(g, slot); return !id && HIDES.includes(slot) && at(g)[slot] === BARE ? BARE : id === undefined || id === ownAt(g, slot) && (shapeOf(id) || at(g)[slot] !== id) ? undefined : id }
/** Whether anything he shows is not what he wears. */
export const disguised = (g: Game) => PLACES.some(p => seenAt(g, p) !== ownAt(g, p))
/** Everything as it is worn again. */
export const plain = (g: Game): Game => disguised(g) || Object.keys(at(g)).length ? { ...g, ...(g.oath?.hide && { oath: { ...g.oath, hide: undefined } }), looks: { ...g.looks, on: Object.fromEntries(ARMS.flatMap(a => grownTo(g, a) && !mightyAt(g, a) ? [[a, REAL]] : [])) } } : g

// ---- outfits he keeps
/** Keeps the whole outfit as it is seen now, so it looks the same later, whatever he wears by then. */
export const keep = (g: Game, n: number): Game => n < 0 || n >= W.outfits ? g : { ...g, looks: { ...g.looks, on: at(g), kits: Array.from({ length: W.outfits }, (_, i) => i === n ? Object.fromEntries(PLACES.flatMap(p => { const id = seenAt(g, p); return id ? [[p, id]] : HIDES.includes(p) ? [[p, BARE]] : [] })) : g.looks?.kits?.[i] ?? null) } }
export const kitOf = (g: Game, n: number) => g.looks?.kits?.[n] ?? null
/** The hero as he would look in an outfit. */
export const wearKit = (g: Game, n: number): Game => { const k = kitOf(g, n); return k ? { ...g, ...(g.oath?.hide && { oath: { ...g.oath, hide: undefined } }), looks: { ...g.looks, on: { ...k } } } : g }
/** Whether an outfit is what is seen now. */
export const inKit = (g: Game, n: number) => { const k = kitOf(g, n); return !!k && PLACES.every(p => (seenAt(g, p) ?? BARE) === (k[p] ?? BARE)) }

// ---- how full it is
export interface WardrobeMark { at: number; gives: { chest?: number; push?: number; all?: number }; says: string }
const says = ({ chest, push, all }: WardrobeMark['gives']) => chest ? tr('Chests hold {p} more gold', { p: pct(chest) }) : push ? tr('Habits push you {p} further', { p: pct(push) }) : tr('+{p} attributes', { p: pct(all ?? 0) })
export const LOOK_MARKS: WardrobeMark[] = W.marks.map(([at, gives]) => ({ at, gives, says: says(gives) }))
/** What all marks he has reached give together, as a fraction. */
export const looked = (g: Pick<Game, 'looks'>, k: keyof WardrobeMark['gives']) => LOOK_MARKS.reduce((n, m) => n + ((g.looks?.mark ?? 0) >= m.at ? m.gives[k] ?? 0 : 0), 0)
export const collected = (g: Game, owned: Set<string>) => { const all = looksOf(g, owned); return { n: ALL.filter(i => all.has(i.id)).length, of: ALL.length } }
/** Writes down a mark he has reached, so that new items never take one away. Returns the same object when there is no new one. */
export function noteLooks(f: Pick<Facts, 'g' | 'owned'>): Game { const { n, of } = collected(f.g, f.owned), top = LOOK_MARKS.reduce((a, m) => n / of * 100 >= m.at ? m.at : a, 0); return top > (f.g.looks?.mark ?? 0) ? { ...f.g, looks: { ...f.g.looks, on: at(f.g), mark: top } } : f.g }

/** Two devices: the choices of the one used last, and no outfit or mark is lost. */
export function joinLooks(own: Looks | null | undefined, other: Looks | null | undefined): Looks | null {
  if (!own || !other) return own ?? other ?? null
  const mark = Math.max(own.mark ?? 0, other.mark ?? 0), kits = own.kits || other.kits ? Array.from({ length: W.outfits }, (_, i) => own.kits?.[i] ?? other.kits?.[i] ?? null) : undefined
  return { on: own.on, ...(kits && { kits }), ...(mark && { mark }) }
}
