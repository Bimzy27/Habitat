import type { ReactNode } from 'react'
import { Gives, Hint } from '../../components/Hint'
import { HabitIcon } from '../../components/ui'
import { NOUN, RELICS } from '../rules/items'
import { isArm, STANCES } from '../rules/stances'
import type { Gift, Item, ItemSlot } from '../rules/types'
import { Chest, Coin, ItemIcon, RARITY } from './bits'
import { num, tr } from '../../lib/words'
import './signs.css'

/* The picture language of the app: one sign for each word that would otherwise be said all over the place. A sign means the same wherever it stands,
   so use these and never a picture of your own for a level, an item level, a slot, a relic or what a bonus is good for. Whoever cannot see it hears the
   word, and a tap on a row of them (`Told`) shows each with its word. */

/** An item that stands for its slot, also where the slot is still empty. */
export const GHOST: Record<ItemSlot, string> = { head: 'visor', neck: 'ne-moon', shoulder: 'sh-iron', back: 'traveller', body: 'squire', wrist: 'wr-iron', hands: 'ha-iron', waist: 'wa-iron', legs: 'le-iron', feet: 'fe-iron', ring: 'ri-rune', trinket: 'tr-orb', weapon: 'knight', ranged: 'bo-short', magic: 'st-oak', off: 'of-kite' }
const Numbered = ({ id, n, label, size }: { id: string; n: number; label: string; size: number }) => <span className={`sign ${id}`} role="img" aria-label={label} style={{ width: size, height: size, fontSize: size * (n > 999 ? .3 : n > 99 ? .37 : .47) }}><ItemIcon id={id} size={size} /><b>{n}</b></span>
/** The level of anything that has one: a relic, a pet, a spell. A star with the number in it. */
export const Level = ({ n, size = 32 }: { n: number; size?: number }) => <Numbered id="sign-level" n={n} size={size} label={tr('Level {n}', { n })} />
/** How strong an item is. A shield with the number in it, so it is never taken for a level. */
export const ItemLevel = ({ n, size = 32 }: { n: number; size?: number }) => <Numbered id="sign-ilvl" n={n} size={size} label={tr('Item level {n}', { n })} />
/** Where an item is worn. A weapon shows its stance. */
export const SlotSign = ({ slot, size = 28 }: { slot: ItemSlot; size?: number }) => <span className="sign" role="img" aria-label={NOUN[slot]}><ItemIcon id={isArm(slot) ? `stance-${STANCES.find(x => x.arm === slot)!.id}` : GHOST[slot]} size={size} /></span>
export const RelicSign = ({ size = 28 }: { size?: number }) => <span className="sign" role="img" aria-label={tr('Relic')}><ItemIcon id="sign-relic" size={size} /></span>

/** What a bonus is good for. */
const GIFTS: Record<Gift, (size: number) => ReactNode> = {
  attrs: n => <ItemIcon id="sign-attrs" size={n} />, gear: n => <ItemIcon id="layer-gear" size={n} />, boss: n => <ItemIcon id="sign-boss" size={n} />, fullday: n => <HabitIcon name="tab-habits" size={n} />, habits: n => <HabitIcon name="tab-habits" size={n} />,
  push: n => <ItemIcon id="skill-road" size={n} />, xp: n => <HabitIcon name="star" size={n} />, gold: n => <Coin size={n * .84} />, off: n => <ItemIcon id="ax-doom" size={n} />, tough: n => <ItemIcon id="sh-iron" size={n} />, works: n => <ItemIcon id="layer-study" size={n} />, away: n => <HabitIcon name="moon" size={n} />, odds: n => <Chest grade="chest" size={n} />
}
type Short = { by: string; to: Gift[] }
const Bonus = ({ short, size = 24 }: { short: Short; size?: number }) => <span className="bonus">{short.by}{short.to.map(k => <span key={k} className="sign">{GIFTS[k](size)}</span>)}</span>

/** A row of signs. Once it is open to a tap, that shows what each of them says. */
const Told = ({ say, title, tip, open, children }: { say: string; title: string; tip: ReactNode; open?: boolean; children: ReactNode }) => open ? <Hint className="signs" say={say} title={title} tip={tip}>{children}</Hint> : <span className="signs" role="img" aria-label={say}>{children}</span>

export function ItemSigns({ item: i, n, open }: { item: Item; n: number; open?: boolean }) {
  const q = RARITY[i.rarity].name
  return <Told open={open} title={i.name} say={`${q}, ${NOUN[i.slot]}, ${tr('Item level {n}', { n })}`} tip={<Gives list={[{ art: <SlotSign slot={i.slot} size={46} />, big: NOUN[i.slot], small: tr('where it is worn') }, { art: <ItemLevel n={n} size={46} />, big: tr('Item level {n}', { n }), small: tr('higher is stronger') }]} />}><SlotSign slot={i.slot} /><em>{q}</em><ItemLevel n={n} /></Told>
}
/** A relic: that it is one, its level and what it does. as: what its level counts for, when something makes it stronger. */
export function RelicSigns({ r, n, as = n, open }: { r: typeof RELICS[number]; n: number; as?: number; open?: boolean }) {
  const short = r.short(as)
  return <Told open={open} title={r.name} say={`${tr('Relic, level {n}', { n: num(n) })}. ${r.effect(as)}`} tip={<Gives list={[{ art: <RelicSign size={46} />, big: tr('Relic'), small: tr('a boss drops a relic') }, { art: <Level n={n} size={46} />, big: tr('Level {n}', { n }), small: tr('one more of it raises it') }, { art: <Big short={short} />, big: short.by, small: r.effect(as) }]} />}><RelicSign /><Level n={n} /><Bonus short={short} /></Told>
}
const Big = ({ short }: { short: Short }) => <span className="bonus">{short.to.map(k => <span key={k} className="sign">{GIFTS[k](short.to.length > 1 ? 36 : 46)}</span>)}</span>
/** A bonus on its own, with its level in front if that is not said beside it. */
export const GiftSigns = ({ name, n, level, effect, short }: { name: string; n: number; level?: boolean; effect: string; short: Short }) => <Told open title={name} say={level ? tr('{what} at level 1', { what: effect }) : effect} tip={<Gives list={[...(level ? [{ art: <Level n={n} size={46} />, big: tr('Level {n}', { n }), small: tr('not learned yet') }] : []), { art: <Big short={short} />, big: short.by, small: effect }]} />}>{level && <Level n={n} />}<Bonus short={short} /></Told>
