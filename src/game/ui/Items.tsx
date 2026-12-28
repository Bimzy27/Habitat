import { useState } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Sheet } from '../../components/ui'
import { capOf, forgeCost, forgeOf, levelFor, oreCost, takeOff, trying, upgrade, wear } from '../rules/game'
import { itemLevel, itemStats, styleWorn, weaponLine } from '../rules/gear'
import { DOLL, ITEM, ITEMS, itemSlot, NOUN, REALMS, slotsFor, STARTER, SLOTS } from '../rules/items'
import { add, ATTRS, SCHOOLS, STAT, type StatKey, type Stats } from '../rules/stats'
import { TUNING } from '../rules/tuning'
import type { Game, Item, ItemSlot, Slot, View } from '../rules/types'
import { ItemIcon, PixelButton, Portrait, PowerPop, RARITY, tint } from './bits'
import { Price } from './Trades'
import { stock, TRADE } from '../rules/trades'
import { a, equip, play, useArt } from './useGame'

const GHOST: Record<ItemSlot, string> = { head: 'visor', neck: 'ne-moon', shoulder: 'sh-iron', back: 'traveller', body: 'squire', wrist: 'wr-iron', hands: 'ha-iron', waist: 'wa-iron', legs: 'le-iron', feet: 'fe-iron', ring: 'ri-rune', trinket: 'tr-orb', weapon: 'knight', off: 'of-kite' }
const pct = (n: number) => `${Math.round(n * 100)}%`, num = (n: number) => n >= 10 ? Math.round(n).toLocaleString() : (Math.round(n * 10) / 10).toString(), WHITE: string[] = [...ATTRS, 'armor']
const lines = (x: Stats) => (Object.entries(x) as [StatKey, number][]).filter(([k, v]) => k !== 'dps' && k !== 'armor' && v >= .05)

/** Everything about one item, laid out the way players of the big games read it. */
export function Tooltip({ item: i, g, level }: { item: Item; g: Game; level: number }) {
  const n = forgeOf(g, i.id), st = itemStats(i, n, level), w = i.slot === 'weapon' || i.type === 'Dagger' ? weaponLine(i, n, level) : null, set = i.realm !== undefined ? ITEMS.filter(x => x.realm === i.realm) : [], on = set.filter(x => Object.values(g.worn).includes(x.id)).length, l = lines(st)
  return <div className="itip" style={{ ['--r' as string]: RARITY[i.rarity].color }}>
    <h3>{i.name}{n > 0 ? ` +${n}` : ''}</h3><p className="il">Item level {itemLevel(i, n, level)}</p>
    <p className="pair"><span>{i.slot === 'weapon' ? i.two ? 'Two-hand' : 'One-hand' : NOUN[i.slot]}</span><span>{i.type === NOUN[i.slot] ? '' : i.type}</span></p>
    {w && <><p className="pair"><span>{w.low.toLocaleString()} to {w.high.toLocaleString()} damage</span><span>Speed {w.speed.toFixed(2)}</span></p><p>({w.dps.toFixed(1)} damage per second)</p></>}
    {(w && i.slot === 'weapon' || i.type === 'Shield') && <p className="fights">Makes you {a(styleWorn(wear(g, i.id).worn).name)}</p>}
    {st.armor ? <p>{st.armor.toLocaleString()} armor</p> : null}
    {l.filter(([k]) => WHITE.includes(k)).map(([k, v]) => <p key={k}>+{num(v)} {STAT[k]}</p>)}{l.filter(([k]) => (SCHOOLS as string[]).includes(k)).map(([k, v]) => <p key={k}>+{num(v)} {STAT[k]}</p>)}
    {l.filter(([k]) => !WHITE.includes(k) && !(SCHOOLS as string[]).includes(k)).map(([k, v]) => <p key={k} className="green">Equip: +{num(v)} {STAT[k]}</p>)}
    {i.proc && <p className="green">{i.proc[0]}</p>}
    {set.length > 0 && <div className="set"><p>{REALMS[i.realm!].set} ({on}/{set.length})</p>{TUNING.sets.map(([k, v]) => <p key={k} className={on >= k ? 'green' : 'dim'}>({k}) Set: +{pct(v)} all attributes</p>)}</div>}
    <p className="qual">{RARITY[i.rarity].name}</p>{i.note && <p className="note2">“{i.note}”</p>}
  </div>
}
/** What changes if this goes on, against what is there now. */
function Compare({ g, item, pos, level }: { g: Game; item: Item; pos: Slot; level: number }) {
  const day = today(), score = trying(g, day), next = wear(g, item.id, pos), now = score(g.worn), then = score(next.worn), sum = (w: Game['worn']) => Object.values(w).reduce((a, id) => id && ITEM[id] ? add(a, itemStats(ITEM[id], forgeOf(g, id), level)) : a, {} as Stats), d = add(sum(next.worn), sum(g.worn), -1)
  const l = (Object.entries(d) as [StatKey, number][]).filter(([k, v]) => k !== 'dps' && Math.abs(v) >= .1).sort((a, b) => b[1] - a[1]), out = (Object.keys(g.worn) as Slot[]).filter(k => k !== pos && g.worn[k] && !Object.values(next.worn).includes(g.worn[k]))
  return <div className="compare"><p className={then >= now ? 'green' : 'red'}><b>{then >= now ? '+' : '−'}{Math.abs(then - now).toLocaleString()} Power</b> if you equip it</p><p className="diff">{l.map(([k, v]) => <span key={k} className={v > 0 ? 'green' : 'red'}>{v > 0 ? '+' : '−'}{num(Math.abs(v))} {STAT[k]}</span>)}</p>{out.map(k => <p key={k} className="dim">{ITEM[g.worn[k]!].name} goes back in the bag: {ITEM[item.id].two ? 'this needs both hands' : 'it needs both hands'}.</p>)}</div>
}
const FOCUS: Partial<Record<ItemSlot, [number, number, number]>> = { weapon: [1.4, -14, -72], head: [2.1, -4, -80], body: [2.1, -4, -56], back: [1.6, -26, -60], shoulder: [2, -8, -66], legs: [2.3, 0, -26], feet: [2.4, 0, -20], waist: [2.4, 0, -36], hands: [2.2, 4, -48], wrist: [2.2, 4, -48], off: [1.8, 8, -56] }

export function ItemSheet({ s, g, item, pos, v, onClose }: { s: State; g: Game; item: Item; pos: Slot; v: View; onClose: () => void }) {
  const has = v.owned.has(item.id), at = slotsFor(item).find(k => g.worn[k] === item.id), n = forgeOf(g, item.id), cost = forgeCost(item, n), ore = oreCost(item, n), dug = stock(g, 'mine'), art = useArt(), need = levelFor('forge', n), wait = need !== null && v.level < need, show = wear(g, item.id, pos)
  const foot = has && <div className="game prow" style={tint(art, v.realm)}>
    {!(at && STARTER[at] === item.id) && <PixelButton main onClick={() => { equip(x => at ? takeOff(x, at) : wear(x, item.id, pos)); onClose() }}>{at ? 'Take off' : 'Equip'}</PixelButton>}
    <PixelButton spark disabled={need === null || wait || g.gold < cost || dug < ore} onClick={() => play(x => upgrade(x, item.id))}>{need === null ? 'Fully upgraded' : <>Upgrade to +{n + 1}<Price n={cost} />{ore > 0 && <Price n={ore} icon="mat-ore" />}</>}</PixelButton>
  </div>
  return <Sheet title={item.name} onClose={onClose} foot={foot}>
    <div className="game itemview" style={{ ...tint(art, v.realm), ['--r' as string]: RARITY[item.rarity].color }}>
      {FOCUS[item.slot] ? <Portrait className="big-hero" worn={show.worn} race={g.race} realm={v.realm} tier={v.tier} shot={FOCUS[item.slot]} motion={s.settings.motion} label={`Your hero with ${item.name}`} cheer={n} /> : <div className="lone"><ItemIcon id={item.id} size={132} /></div>}
      <PowerPop power={v.power} inside /><Tooltip item={item} g={g} level={v.level} />
      {has ? <>
        {!at && <Compare g={g} item={item} pos={pos} level={v.level} />}
        {wait ? <p className="dim">The next upgrade opens at level {need}. Habits raise your level. Right now everything goes up to +{capOf(g, 'forge')}.</p> : need !== null && g.gold < cost && <p className="dim">You have {Math.floor(g.gold).toLocaleString()} gold. Your hero earns about {v.rate.toLocaleString()} an hour, plus more for every wave.</p>}
        {!wait && need !== null && dug < ore && <p className="dim">{v.best < TRADE.mine.opens ? `Ore comes from mining, which opens at wave ${TRADE.mine.opens}.` : `You have ${dug.toLocaleString()} ore. Mining brings more, and a full day of habits brings the most.`}</p>}
      </> : <p className="dim">Not found yet. {item.realm !== undefined ? `A boss of ${REALMS[item.realm].name} guards it.` : 'It is in one of your chests.'}</p>}
    </div>
  </Sheet>
}

/** What fits one place on the sheet: the best first, then what is still out there. */
function SlotSheet({ s, g, pos, v, onClose }: { s: State; g: Game; pos: Slot; v: View; onClose: () => void }) {
  const [item, setItem] = useState<Item | null>(null), art = useArt(), kind = itemSlot(pos), score = trying(g, today()), now = v.power, all = ITEMS.filter(i => i.slot === kind), rows = all.filter(i => v.owned.has(i.id)).map(i => ({ i, on: g.worn[pos] === i.id, by: score(wear(g, i.id, pos).worn) - now })).sort((a, b) => +b.on - +a.on || b.by - a.by), lost = all.filter(i => !v.owned.has(i.id))
  return <Sheet title={SLOTS[pos]} onClose={onClose}><div className="game itemview" style={tint(art, v.realm)}>
    {rows.length ? <ul className="fits">{rows.map(({ i, on, by }) => <li key={i.id}><button className={on ? 'on' : ''} style={{ ['--r' as string]: RARITY[i.rarity].color }} onClick={() => setItem(i)}><ItemIcon id={i.id} size={50} /><span><b>{i.name}{forgeOf(g, i.id) ? ` +${forgeOf(g, i.id)}` : ''}</b><small>Item level {itemLevel(i, forgeOf(g, i.id), v.level)}, {i.type}</small></span><em className={on ? '' : by >= 0 ? 'green' : 'red'}>{on ? 'Worn' : `${by >= 0 ? '+' : '−'}${Math.abs(by).toLocaleString()}`}</em></button></li>)}</ul> : <p>Nothing for this slot yet. Chests fill empty slots first.</p>}
    {lost.length > 0 && <><h3>{lost.length} still to find</h3><ul className="lost-bag">{lost.map(i => <li key={i.id}><button onClick={() => setItem(i)} aria-label={`${i.name}, not found yet`}><ItemIcon id={i.id} size={40} hidden /></button></li>)}</ul></>}
    {item && <ItemSheet s={s} g={g} item={item} pos={pos} v={v} onClose={() => setItem(null)} />}
  </div></Sheet>
}

/** The figure with every slot around it. */
export function PaperDoll({ s, g, v, cheer }: { s: State; g: Game; v: View; cheer: number }) {
  const [pos, setPos] = useState<Slot | null>(null)
  const cell = (k: Slot) => { const i = ITEM[g.worn[k] ?? ''], busy = k === 'off' && ITEM[g.worn.weapon ?? '']?.two; return <button key={k} className={i ? 'has' : ''} style={{ ['--r' as string]: i ? RARITY[i.rarity].color : undefined }} onClick={() => setPos(k)} aria-label={`${SLOTS[k]}: ${i ? `${i.name}, ${RARITY[i.rarity].name}` : busy ? 'both hands are on the weapon' : 'empty'}`}><ItemIcon id={i?.id ?? (busy ? g.worn.weapon! : GHOST[itemSlot(k)])} size={40} hidden={!i} /></button> }
  return <><div className="doll"><div className="col">{DOLL.left.map(cell)}</div><Portrait className="big-hero" worn={g.worn} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label="Your hero in current gear" cheer={cheer} shot={[1.12, -10, -76]} /><div className="col">{DOLL.right.map(cell)}</div><div className="low">{DOLL.low.map(cell)}</div></div>
    {pos && <SlotSheet s={s} g={g} pos={pos} v={v} onClose={() => setPos(null)} />}</>
}
