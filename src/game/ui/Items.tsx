import { useState, type ButtonHTMLAttributes } from 'react'
import { lookOf } from '../rules/wardrobe'
import { GLEAM, LiesOver } from './Artifact'
import { inCoins } from '../rules/coin'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Beside, useHover } from '../../components/Hint'
import { Sheet } from '../../components/ui'
import { forgeCost, forgeOf, levelFor, oreCost, takeOff, trying, upgrade, wear } from '../rules/game'
import { itemLevel, bothBusy, itemStats, ripe, weaponLine } from '../rules/gear'
import { type Kit, kitOf, kitsIn, ownGift } from '../rules/kits'
import { gift, says } from '../rules/tree'
import { DOLL, ITEM, ITEMS, itemSlot, NOUN, REALMS, slotsFor, STARTER, SLOTS, TYPE, RARITIES } from '../rules/items'
import { isArm, STANCES, type StanceId } from '../rules/stances'
import { SPELL, TEACHES } from '../rules/spells'
import { add, ATTRS, SCHOOLS, STAT, type StatKey, type Stats } from '../rules/stats'
import { TUNING } from '../rules/tuning'
import type { Game, Item, ItemSlot, Slot, View } from '../rules/types'
import { Coin, ItemIcon, PixelButton, Portrait, PowerPop, RARITY, tint } from './bits'
import { GHOST, ItemLevel, Level, SlotSign } from './Signs'
import { Price } from './Trades'
import { stock, TRADE } from '../rules/trades'
import { equip, play, useArt } from './useGame'
import { locale, num, pct, tr, tx } from '../../lib/words'

const gain = (n: number, k: StatKey) => tr('+{n} {stat}', { n: num(n, n >= 10 ? 0 : 1), stat: STAT[k] }), WHITE: string[] = [...ATTRS, 'armor']
const lines = (x: Stats) => (Object.entries(x) as [StatKey, number][]).filter(([k, v]) => k !== 'dps' && k !== 'armor' && v >= .05)

/** What a set of chased items does at each step, as on a realm's set: green once enough of it is worn. */
export function KitSteps({ g, kit }: { g: Game; kit: Kit }) {
  const n = kitsIn(g.worn, gift(g, 'sets')).find(k => k.kit === kit)?.n ?? 0, steps = [...new Set([...kit.tiers.map(t => t.at), ...TUNING.kits.all.map(([at]) => at)])].filter(at => at <= kit.items.length).sort((a, b) => a - b), all = TUNING.kits.all
  return <div className="set"><p>{kit.name} ({Math.min(n, kit.items.length)}/{kit.items.length})</p>{steps.map(at => { const k = all.findIndex(([x]) => x === at), more = k < 0 ? 0 : all[k][1] - (all[k - 1]?.[1] ?? 0), what = [...kit.tiers.filter(t => t.at === at).map(t => says(t.gift, t.n)), ...(more ? [tr('+{p} all attributes', { p: pct(more) })] : [])]
    return <p key={at} className={n >= at ? 'green' : 'dim'}>{tr('({n}) Set: {what}', { n: at, what: what.join(', ') })}</p> })}</div>
}
/** Everything about one item, laid out the way players of the big games read it. */
export function Tooltip({ item, g, level }: { item: Item; g: Game; level: number }) {
  const i = ripe(g, item), n = forgeOf(g, i.id), st = itemStats(i, n, level), w = isArm(i.slot) || i.type === 'Dagger' ? weaponLine(i, n, level) : null, kit = kitOf(i.id), own = ownGift(i.id), set = i.realm !== undefined ? ITEMS.filter(x => x.realm === i.realm) : [], on = set.filter(x => Object.values(g.worn).includes(x.id)).length, l = lines(st)
  return <div className="itip" style={{ ['--r' as string]: RARITY[i.rarity].color }}>
    <h3>{i.name}{n > 0 ? ` +${n}` : ''}</h3><p className="il"><SlotSign slot={i.slot} /><ItemLevel n={itemLevel(i, n, level)} />{tr('Item level {n}', { n: itemLevel(i, n, level) })}</p>
    <p className="pair"><span>{isArm(i.slot) ? i.two ? tr('Two-hand') : tr('One-hand') : NOUN[i.slot]}</span><span>{TYPE[i.type] === NOUN[i.slot] ? '' : TYPE[i.type]}</span></p>
    {w && <><p className="pair"><span>{tr('{low} to {high} damage', { low: w.low, high: w.high })}</span><span>{tr('Speed {n}', { n: num(w.speed, 2, 2) })}</span></p><p>{tr('({n} damage per second)', { n: num(w.dps, 1, 1) })}</p></>}
    {isArm(i.slot) && TEACHES[i.id] && <p className="fights"><ItemIcon id={`spell-${TEACHES[i.id]}`} size={30} />{tr('Teaches {spell}', { spell: SPELL[TEACHES[i.id]].name })}</p>}{i.slot === 'off' && <p className="dim">{tr('Counts beside a one-handed weapon')}</p>}
    {st.armor ? <p>{tr('{n} armor', { n: st.armor })}</p> : null}
    {l.filter(([k]) => WHITE.includes(k)).map(([k, v]) => <p key={k}>{gain(v, k)}</p>)}{l.filter(([k]) => (SCHOOLS as string[]).includes(k)).map(([k, v]) => <p key={k}>{gain(v, k)}</p>)}
    {l.filter(([k]) => !WHITE.includes(k) && !(SCHOOLS as string[]).includes(k)).map(([k, v]) => <p key={k} className="green">{tr('Equip: {what}', { what: gain(v, k) })}</p>)}
    {i.proc && <p className="green">{i.proc[0]}</p>}
    {own && <p className="green">{tr('Equip: {what}', { what: says(own.gift, own.n) })}</p>}
    {kit && <KitSteps g={g} kit={kit} />}
    {set.length > 0 && <div className="set"><p>{REALMS[i.realm!].set} ({on}/{set.length})</p>{TUNING.sets.map(([k, v]) => <p key={k} className={on >= k ? 'green' : 'dim'}>{tr('({n}) Set: +{p} all attributes', { n: k, p: pct(v, 0) })}</p>)}</div>}
    <p className="qual">{RARITY[i.rarity].name}</p>{i.note && <p className="note2">“{i.note}”</p>}
  </div>
}
/** What changes if this goes on, against what is there now. */
export function Compare({ g, item, pos, level }: { g: Game; item: Item; pos: Slot; level: number }) {
  const day = today(), score = trying(g, day), next = wear(g, item.id, pos), now = score(g.worn), then = score(next.worn), sum = (w: Game['worn']) => Object.values(w).reduce((a, id) => id && ITEM[id] ? add(a, itemStats(ripe(g, ITEM[id]), forgeOf(g, id), level)) : a, {} as Stats), d = add(sum(next.worn), sum(g.worn), -1)
  const l = (Object.entries(d) as [StatKey, number][]).filter(([k, v]) => k !== 'dps' && Math.abs(v) >= .1).sort((a, b) => b[1] - a[1])
  return <div className="compare"><p className={then >= now ? 'green' : 'red'}>{tx('{power} if you equip it', { power: <b key="p">{then >= now ? '+' : '−'}{tr('{n} Power', { n: Math.abs(then - now) })}</b> })}</p><p className="diff">{l.map(([k, v]) => <span key={k} className={v > 0 ? 'green' : 'red'}>{v > 0 ? gain(v, k) : gain(-v, k).replace('+', '−')}</span>)}</p></div>
}
/** A button that stands for an item. With a mouse, resting on it reads the item out, and what would change if it went on. */
export function ItemButton({ g, item, pos, v, ...rest }: { g: Game; item?: Item; pos?: Slot; v: View } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const { at, off, hover } = useHover(!!item), worn = !!item && Object.values(g.worn).includes(item.id)
  return <><button {...rest} {...hover} onClick={e => { off(); rest.onClick?.(e) }} />{at && item && <Beside at={at} className="game reads"><Tooltip item={item} g={g} level={v.level} />{!worn && v.owned.has(item.id) && <Compare g={g} item={item} pos={pos ?? slotsFor(item)[0]} level={v.level} />}</Beside>}</>
}
/** The stance that shows an item: its own for a weapon, one with a free hand for a shield. */
export const stanceFor = (i: Item, worn: Game['worn']) => STANCES.find(x => x.arm === i.slot)?.id ?? (i.slot === 'off' ? STANCES.find(x => !ITEM[worn[x.arm] ?? '']?.two)?.id : undefined)
/** What shows on him, and which part of him to go close to. A weapon, a shield and a cape are as big as he is, so he is shown whole. */
const SHOWN = (i: Item) => !['neck', 'ring', 'trinket'].includes(i.slot)
export const FOCUS: Partial<Record<ItemSlot, [number, number, number]>> = { head: [3, -4, -62], body: [3, -2, -38], shoulder: [3, -2, -44], legs: [3.2, 0, -20], feet: [3.4, 0, -14], waist: [3.4, 0, -30], hands: [3, 0, -32], wrist: [3, 0, -36] }

export function ItemSheet({ s, g, item, pos, v, onClose }: { s: State; g: Game; item: Item; pos: Slot; v: View; onClose: () => void }) {
  const has = v.owned.has(item.id), at = slotsFor(item).find(k => g.worn[k] === item.id), n = forgeOf(g, item.id), cost = forgeCost(item, n, g), ore = oreCost(item, n, g), dug = stock(g, 'mine'), art = useArt(), need = levelFor('forge', n), wait = need !== null && v.level < need, show = wear(g, item.id, pos)
  const foot = has && <div className="game prow" style={tint(art, v.realm)}>
    {!(at && STARTER[at] === item.id) && <PixelButton main onClick={() => { equip(x => at ? takeOff(x, at) : wear(x, item.id, pos)); onClose() }}>{at ? tr('Take off') : tr('Equip')}</PixelButton>}
    <PixelButton spark disabled={need === null || wait || g.gold < cost || dug < ore} onClick={() => play(x => upgrade(x, item.id))}>{need === null ? tr('Fully upgraded') : <>{tr('Upgrade to +{n}', { n: n + 1 })}<Price n={cost} />{ore > 0 && <Price n={ore} icon="mat-ore" />}</>}</PixelButton>
  </div>
  return <Sheet title={item.name} onClose={onClose} foot={foot}>
    <div className="game itemview" style={{ ...tint(art, v.realm), ['--r' as string]: RARITY[item.rarity].color }}>
      {SHOWN(item) ? <Portrait className="big-hero" worn={{ ...show.worn, as: g.as }} stance={stanceFor(item, show.worn)} race={g.race} realm={v.realm} tier={v.tier} part={FOCUS[item.slot]} motion={s.settings.motion} label={tr('Your hero with {what}', { what: item.name })} cheer={n} /> : <div className="lone"><ItemIcon id={item.id} size={132} /></div>}
      <PowerPop power={v.power} inside /><Tooltip item={item} g={g} level={v.level} />
      {has ? <>
        {!at && <Compare g={g} item={item} pos={pos} level={v.level} />}
        {wait ? <p className="dim signs"><ItemIcon id="lock" size={28} /><Level n={need!} /></p> : need !== null && (g.gold < cost || dug < ore) && <p className="dim signs short">{g.gold < cost && <span className="bonus"><Coin size={22} />{inCoins(g.gold)}/{inCoins(cost)}</span>}{dug < ore && (v.trades[0].open ? <span className="bonus"><ItemIcon id="mat-ore" size={26} />{num(dug)}/{num(ore)}</span> : tr('Ore comes from mining, which opens at wave {n}.', { n: TRADE.mine.opens }))}</p>}
      </> : <p className="dim">{item.realm !== undefined ? tr('Not found yet. A boss of {realm} guards it.', { realm: REALMS[item.realm].name }) : tr('Not found yet. It is in one of your chests.')}</p>}
    </div>
  </Sheet>
}

/** What fits one place on the sheet: the best first, then what is still out there. */
export function Fits({ s, g, pos, v, onArtifact }: { s: State; g: Game; pos: Slot; v: View; onArtifact?: () => void }) {
  const [item, setItem] = useState<Item | null>(null), kind = itemSlot(pos), score = trying(g, today()), now = v.power, all = ITEMS.filter(i => i.slot === kind), rows = [...v.owned].map(id => ITEM[id]).filter(i => i?.slot === kind).map(i => ({ i, on: g.worn[pos] === i.id, by: score(wear(g, i.id, pos).worn) - now })).sort((a, b) => +b.on - +a.on || b.by - a.by), lost = all.filter(i => !v.owned.has(i.id))
  return <>
    {overlaid(v, pos) && <LiesOver v={v} onOpen={onArtifact} />}
    {rows.length ? <ul className="fits">{rows.map(({ i, on, by }) => <li key={i.id}><ItemButton g={g} item={i} pos={pos} v={v} className={on ? 'on' : ''} style={{ ['--r' as string]: RARITY[i.rarity].color }} onClick={() => setItem(i)}><ItemIcon id={i.id} size={50} /><span><b>{i.name}{forgeOf(g, i.id) ? ` +${forgeOf(g, i.id)}` : ''}</b><small className="signs"><ItemLevel n={itemLevel(ripe(g, i), forgeOf(g, i.id), v.level)} />{TYPE[i.type]}</small></span><em className={on ? '' : by >= 0 ? 'green' : 'red'}>{on ? tr('Worn') : `${by >= 0 ? '+' : '−'}${Math.abs(by).toLocaleString(locale)}`}</em></ItemButton></li>)}</ul> : <p>{tr('Nothing for this slot yet. Chests fill empty slots first.')}</p>}
    {lost.length > 0 && <><h3>{tr('{n} still to find', { n: lost.length })}</h3><ul className="lost-bag">{lost.map(i => <li key={i.id}><ItemButton g={g} item={i} pos={pos} v={v} onClick={() => setItem(i)} aria-label={tr('{what}, not found yet', { what: i.name })}><ItemIcon id={i.id} size={40} hidden /></ItemButton></li>)}</ul></>}
    {item && <ItemSheet s={s} g={g} item={item} pos={pos} v={v} onClose={() => setItem(null)} />}
  </>
}
function SlotSheet({ s, g, pos, v, onClose, onArtifact }: { s: State; g: Game; pos: Slot; v: View; onClose: () => void; onArtifact?: () => void }) {
  const art = useArt()
  return <Sheet title={SLOTS[pos]} onClose={onClose}><div className="game itemview" style={tint(art, v.realm)}><Fits s={s} g={g} pos={pos} v={v} onArtifact={onArtifact && (() => { onClose(); onArtifact() })} /></div></Sheet>
}
/** The artifact weapon, if it lies over this slot. */
const overlaid = (v: View, k: Slot) => v.artifact && STANCES.find(x => x.id === v.artifact!.weapon.stance)!.arm === k ? v.artifact : null
/** Everything found so far. */
export function BagList({ s, g, v }: { s: State; g: Game; v: View }) {
  const [item, setItem] = useState<Item | null>(null), have = [...v.owned].map(id => ITEM[id]).filter(Boolean).sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity)), on = new Set(Object.values(g.worn))
  return <><ul className="bag">{have.map(i => <li key={i.id}><ItemButton g={g} item={i} v={v} className={on.has(i.id) ? 'on' : ''} style={{ ['--r' as string]: RARITY[i.rarity].color }} onClick={() => setItem(i)}><ItemIcon id={i.id} size={52} />{i.name}<small>{on.has(i.id) ? tr('Worn') : RARITY[i.rarity].name}</small></ItemButton></li>)}</ul>
    {item && <ItemSheet s={s} g={g} item={item} pos={slotsFor(item)[0]} v={v} onClose={() => setItem(null)} />}</>
}

/** The figure with every slot around it. On a desktop what fits a slot is listed beside him (onPick), elsewhere it opens over the page. */
export function PaperDoll({ s, g, v, stance, cheer, picked, onPick, onArtifact }: { s: State; g: Game; v: View; stance: StanceId; cheer: number; picked?: Slot | null; onPick?: (k: Slot) => void; onArtifact?: () => void }) {
  const [pos, setPos] = useState<Slot | null>(null)
  const cell = (k: Slot) => { const over = overlaid(v, k), i = ITEM[g.worn[k] ?? ''], busy = k === 'off' && bothBusy(g.worn), st = STANCES.find(x => x.arm === k); return <ItemButton g={g} item={over ? undefined : i} pos={k} v={v} key={k} aria-pressed={onPick && picked === k} className={i ? 'has' : ''} style={{ ['--r' as string]: over ? GLEAM : i ? RARITY[i.rarity].color : undefined }} onClick={() => (onPick ?? setPos)(k)} aria-label={`${SLOTS[k]}: ${over ? `${over.weapon.name}, ${tr('Artifact weapon')}` : i ? `${i.name}, ${RARITY[i.rarity].name}` : tr('empty')}${busy ? `, ${tr('both hands are on the weapon')}` : ''}`}><ItemIcon id={over ? `aw-${over.kind}-${over.form}` : i?.id ?? GHOST[itemSlot(k)]} size={40} hidden={!over && (!i || busy)} />{st && <span className="badge"><ItemIcon id={`stance-${st.id}`} size={20} /></span>}</ItemButton> }
  return <><div className="doll"><div className="col">{DOLL.left.map(cell)}</div><Portrait className="big-hero" worn={lookOf(g)} stance={stance} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero in current gear')} cheer={cheer} /><div className="col">{DOLL.right.map(cell)}</div><div className="low">{DOLL.low.map(cell)}</div></div>
    {pos && <SlotSheet s={s} g={g} pos={pos} v={v} onClose={() => setPos(null)} onArtifact={onArtifact} />}</>
}
