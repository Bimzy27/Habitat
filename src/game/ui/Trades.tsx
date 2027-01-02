import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronsRight } from 'lucide-react'
import { labelled } from '../../lib/lab'
import { Ask, Gives, Hint, Steps } from '../../components/Hint'
import { burst, party } from '../../components/juice'
import { HabitIcon } from '../../components/ui'
import { capOf, dishCost, hallCost, levelFor, tradeAll, toolCost } from '../rules/game'
import { inCoins } from '../rules/coin'
import { REALMS } from '../rules/items'
import { carve, TOTEMS, totemCost } from '../rules/grove'
import { DISHES, dishOf, focusOf, HALLS, raise, season, sharpen, spotName, TRADE, TRADES, type TradeView } from '../rules/trades'
import { TUNING } from '../rules/tuning'
import type { Game, TradeId, View } from '../rules/types'
import { gemsOf } from '../rules/purse'
import { JEWELS, jewelsOf } from '../rules/jewels'
import { SetGem, Sockets } from './Jewels'
import { Bar, Coin, Count, ItemIcon, PixelButton, RealmArt } from './bits'
import { MineFace } from './Mine'
import { GroveField } from './Grove'
import { WaterSide } from './Water'
import { Found as ItemFound } from './Chase'
import { spot } from './spot'
import { play } from './useGame'
import './trades.css'
import { sfx } from '../../lib/sound'
import { locale, low, num, pct, tr } from '../../lib/words'

const big = (n: number) => n < 1e5 ? Math.floor(n).toLocaleString(locale) : new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
/** A price in gold (as the rules count it), ore, timber or fish. */
export const Price = ({ n, icon }: { n: number; icon?: string }) => <span className="price">{icon ? <ItemIcon id={icon} size={22} /> : <Coin />}{icon ? big(n) : inCoins(n)}</span>
const Buy = ({ cost, have, icon, wait, label, onClick }: { cost: number; have: number; icon?: string; wait: string | null; label: string; onClick: () => void }) => wait ? <span className="wait">{wait}</span> : <PixelButton spark label={`${label}, ${icon ? cost.toLocaleString(locale) : inCoins(cost)}`} disabled={have < cost} onClick={onClick}><Price n={cost} icon={icon} /></PixelButton>

// ---- keepsakes this device has shown already, so that a new one gets its moment. Only costs the moment if it is lost.
const KEY = labelled('streakbound-finds')
const shown = (): Partial<Record<TradeId, number>> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {} } catch { return {} } }
export const newFinds = (v: View) => { const was = shown(); return v.trades.reduce((a, t) => a + (t.open ? Math.max(0, t.found - (was[t.id] ?? 0)) : 0), 0) }
function Found({ t }: { t: TradeView }) {
  const ref = useRef<HTMLDivElement>(null), [find, setFind] = useState<number | null>(null)
  useEffect(() => { const was = shown(); if (t.found <= (was[t.id] ?? 0)) return; setFind(t.found - 1); try { localStorage.setItem(KEY, JSON.stringify({ ...was, [t.id]: t.found })) } catch { /* shows again next time */ } }, [t.id, t.found])
  useEffect(() => { if (find === null) return; sfx('found-3'); burst(ref.current, { n: 26, reach: 130, size: 20, ring: true }); party(ref.current) }, [find])
  return find === null ? null : <div className="panel found" ref={ref} role="status"><ItemIcon id={`find-${t.id}-${find}`} size={92} /><div><small>{tr('You found a keepsake')}</small><b>{TRADE[t.id].finds[find]}</b><p className="green">{tr('+{p} all attributes, for good', { p: pct(TUNING.trades.find) })}</p></div></div>
}

const Row = ({ id, name, says, children, on, pick }: { id: string; name: string; says: string; children: ReactNode; on?: boolean; pick?: () => void }) => {
  const words = <><ItemIcon id={id} size={44} /><span><b>{name}</b><small>{says}</small></span></>
  return <li className={on ? 'on' : ''} role={pick ? 'none' : undefined}>{pick ? <button className="pick" role="radio" aria-checked={!!on} onClick={pick}>{words}</button> : <div className="pick">{words}</div>}{children}</li>
}

/** What a full day of habits brings to do in each. */
const GIVEN: Record<TradeId, { icon: string; says: string }> = { mine: { icon: 'tool-mine', says: tr('{n} strike|{n} strikes', { n: TUNING.fullDay / TUNING.dig.effort }) }, wood: { icon: 'tree-oak-ripe', says: tr('1 ring on every tree') }, fish: { icon: 'bait', says: tr('{n} bait', { n: TUNING.fullDay / TUNING.water.effort }) } }
/** Each profession from the habit to its use, in three steps. Opens by itself on the first visit, then behind the line that says what a full day brings. */
const HABITS = { art: <HabitIcon name="tab-habits" size={40} />, big: tr('Do your habits') }
const HOW: Record<TradeId, { art: ReactNode; big: string; small: string }[]> = {
  mine: [{ ...HABITS, small: tr('A full day brings {n} strikes', { n: TUNING.fullDay / TUNING.dig.effort }) }, { art: <ItemIcon id="tool-mine" size={42} />, big: tr('Break the rock'), small: tr('Find ore, stones and the way down') }, { art: <ItemIcon id="layer-gear" size={42} />, big: tr('Harden your gear'), small: tr('Spend ore to upgrade it') }],
  wood: [{ ...HABITS, small: tr('A full day adds a ring to every tree') }, { art: <ItemIcon id="tool-wood" size={42} />, big: tr('Fell ripe trees'), small: tr('Three taps each, then plant again') }, { art: <ItemIcon id="hall-hall" size={42} />, big: tr('Build and carve'), small: tr('Timber for your stronghold, heartwood for totems') }],
  fish: [{ ...HABITS, small: tr('A full day brings {n} bait', { n: TUNING.fullDay / TUNING.water.effort }) }, { art: <ItemIcon id="tool-fish" size={42} />, big: tr('Cast, then pull'), small: tr('Tap when the ring meets the float') }, { art: <ItemIcon id="dish-stew" size={42} />, big: tr('Improve your feast'), small: tr('Fish make your daily meal stronger') }],
}
/** Mining, woodcutting and fishing: one tab each, with the place, what is played there (Mine, Grove, Water), what comes in and what it is for. */
export function Trades({ g, v, gear, motion }: { g: Game; v: View; gear: () => void; motion: boolean }) {
  const [id, setId] = useState<TradeId>(spot.trade ?? focusOf(g)), t = v.trades.find(x => x.id === id)!, d = TRADE[id], busy = focusOf(g) === id, tools = capOf(g, 'tool'), cap = capOf(g, 'hall'), know = { level: v.level, best: v.best }, next = TUNING.trades.spots[t.spot + 1], jewels = jewelsOf(g, id)
  useEffect(() => { spot.trade = undefined }, [])
  const late = (what: 'tool' | 'hall', n: number, top: number) => n >= top ? tr('Lv {n}', { n: levelFor(what, n)! }) : null
  return <>
    <div className="slots trade-tabs" role="tablist" aria-label={tr('Professions')}>{TRADES.map(x => { const w = v.trades.find(y => y.id === x.id)!; return <button key={x.id} role="tab" aria-selected={id === x.id} disabled={!w.open} aria-label={w.open ? tr('{what}, level {n}', { what: x.name, n: w.level }) + (v.crafts[x.id] ? `, ${tr('{n} to do', { n: v.crafts[x.id] })}` : '') : tr('{what}, opens at wave {n}', { what: x.name, n: x.opens })} onClick={() => setId(x.id)}><ItemIcon id={w.open ? `tool-${x.id}` : 'lock'} size={34} /><span>{w.open ? x.name : tr('Wave {n}', { n: x.opens })}</span>{w.open && v.crafts[x.id] > 0 && <em aria-hidden>{Math.min(99, v.crafts[x.id])}</em>}</button> })}</div>
    <Found key={'f' + id} t={t} />
    <div className="bench"><div className="bench-spot"><section className="spot"><RealmArt i={t.spot} /><div className="over">
      <h2>{d.spots[t.spot]}</h2>
      <div className="level"><b>{t.level}</b><Bar kind="xp" value={t.into} max={t.need} label={tr('{what}, level {n}', { what: d.name, n: t.level })} /></div>
      <p className="stock"><ItemIcon id={d.icon} size={40} /><strong><Count to={t.stock} /></strong><small>{tr('+{n} an hour', { n: t.rate < 10 ? num(t.rate, 1) : big(t.rate) })}</small></p>
    </div></section>
    <Hint key={id} first={`trade-${id}`} className="cap" say={[t.capped ? tr('Level {n}', { n: v.level + 1 }) : tr('Full day'), t.capped ? `${d.name} ${t.level + 1}` : GIVEN[id].says, tr('How it works')].join(', ')} title={d.name} tip={<Steps list={HOW[id]} />}><span className="teal"><HabitIcon name={t.capped ? 'star' : 'tab-habits'} size={24} />{t.capped ? tr('Level {n}', { n: v.level + 1 }) : tr('Full day')}</span><ChevronsRight size={20} />{t.capped ? <span>{d.name} {t.level + 1}</span> : <span className="brings"><ItemIcon id={GIVEN[id].icon} size={26} />{GIVEN[id].says}</span>}<i className="ask" aria-hidden>?</i></Hint></div>
    {id === 'mine' ? <MineFace g={g} spot={t.spot} /> : id === 'wood' ? <GroveField g={g} /> : <WaterSide g={g} />}
    <div className="bench-rest">
    {id !== 'wood' && <ItemFound key={'c' + id} g={g} v={v} set={id} motion={motion} />}
    <h2><ItemIcon id={d.icon} size={28} />{tr('While you are away')}<Ask say={`${tr('While you are away')}, ${tr('How it works')}`} title={tr('While you are away')} tip={<Gives list={[{ art: <ItemIcon id={`tool-${id}`} size={44} />, big: tr('All three work'), small: tr('even with the app closed') }, { art: <ItemIcon id={d.icon} size={44} />, big: `x${TUNING.trades.focus}`, small: tr('speed for the one you choose') }, { art: <HabitIcon name="tab-habits" size={44} />, big: tr('+{n} h', { n: TUNING.trades.habit }), small: tr('of work for a full day of habits') }]} />} /></h2>
    <div className="prow two">{busy ? <span className="infocus">{tr('Twice as fast')}</span> : <PixelButton onClick={() => play(x => ({ ...x, focus: id }))}>{tr('Work here twice as fast')}</PixelButton>}
      <Hint className="perk" say={tr('{what} gives {p} {bonus}', { what: d.name, p: pct(t.level * TUNING.trades.skill), bonus: d.bonus })} title={`${d.name} ${t.level}`} tip={<Gives list={[{ art: <ItemIcon id={`tool-${id}`} size={44} />, big: `+${pct(TUNING.trades.skill)}`, small: tr('{bonus} each level', { bonus: d.bonus }) }, ...(next ? [{ art: <ItemIcon id={d.icon} size={44} />, big: tr('Level {n}', { n: next }), small: tr('opens a richer spot') }] : []), { art: <HabitIcon name="star" size={44} />, big: tr('Up to {n}', { n: v.level + TUNING.trades.ahead }), small: tr('raise your own level to go higher') }]} />}>{tr('+{p} {bonus}', { p: pct(t.level * TUNING.trades.skill), bonus: d.bonus })}</Hint></div>

    <ul className="rows work-list"><Row id={`tool-${id}`} name={`${d.tool}${t.tool ? ` +${t.tool}` : ''}`} says={t.tool ? tr('{p} faster', { p: pct(t.tool * TUNING.trades.tool) }) : tr('+{p} speed each', { p: pct(TUNING.trades.tool) })}><Buy label={tr('Improve your {tool}', { tool: low(d.tool) })} cost={toolCost(t.tool, g)} have={g.gold} wait={late('tool', t.tool, tools)} onClick={() => play(x => sharpen(x, id, capOf(x, 'tool')))} /></Row></ul>
    <section className="jewel"><h2><ItemIcon id="gem" size={28} />{JEWELS[id].name}<span className="purse" aria-label={tr('{n} gem|{n} gems', { n: gemsOf(g) })}><ItemIcon id="gem" size={20} />{gemsOf(g)}</span></h2><ul className="rows work-list"><li><div className="pick"><ItemIcon id={`jewel-${id}`} size={56} /><span><small>{jewels ? JEWELS[id].effect(jewels) : tr('Each gem: {what}', { what: JEWELS[id].effect(1) })}</small><Sockets what={id} n={jewels} /></span></div><SetGem g={g} what={id} name={JEWELS[id].name} /></li></ul></section>
    {id === 'mine' && <section><h2><ItemIcon id="layer-gear" size={28} />{tr('Ore hardens your gear')}</h2><div className="panel use"><div className="prow"><PixelButton main onClick={gear}>{tr('Go to Gear')}</PixelButton></div></div></section>}
    {id === 'wood' && g.grove && <section><h2><ItemIcon id="heartwood" size={28} />{tr('Carve totems')}<span className="purse" aria-label={tr('{n} heartwood', { n: g.grove.heart })}><ItemIcon id="heartwood" size={20} />{g.grove.heart}</span><Ask say={`${tr('Carve totems')}, ${tr('How it works')}`} title={tr('Carve totems')} tip={<Gives list={[{ art: <ItemIcon id="tree-oak-ripe" size={44} />, big: tr('Fell ripe trees'), small: tr('they give heartwood') }, { art: <ItemIcon id="tree-oak-ancient" size={48} />, big: `x${num(TUNING.grove.ancientHeart, 1)}`, small: tr('heartwood from ancient trees') }, { art: <ItemIcon id="totem-bear" size={44} />, big: tr('Carve a totem'), small: tr('it makes you stronger for good') }]} />} /></h2><ul className="rows work-list">{TOTEMS.map(x => { const n = g.grove!.totems[x.id] ?? 0; return <Row key={x.id} id={`totem-${x.id}`} name={`${x.name}${n ? ` ${n}` : ''}`} says={n ? x.effect(n) : tr('{what} each', { what: x.effect(1) })}><Buy label={tr('Carve the {totem}', { totem: low(x.name) })} icon="heartwood" cost={totemCost(n)} have={g.grove!.heart} wait={late('hall', n, cap)} onClick={() => play(y => carve(y, x.id, capOf(y, 'hall')))} /></Row> })}</ul></section>}
    {id === 'wood' && <section><h2><ItemIcon id="hall-hall" size={28} />{tr('Build your stronghold')}</h2><ul className="rows work-list">{HALLS.map(h => { const n = g.halls[h.id] ?? 0; return <Row key={h.id} id={h.icon} name={`${h.name}${n ? ` ${n}` : ''}`} says={n ? h.effect(n) : tr('{what} each', { what: h.effect(1) })}><Buy label={tr('Build {what}', { what: h.name })} icon={d.icon} cost={hallCost(n)} have={t.stock} wait={late('hall', n, cap)} onClick={() => play(x => raise(x, h.id, capOf(x, 'hall')))} /></Row> })}</ul></section>}
    {id === 'fish' && <section><h2><ItemIcon id="dish-stew" size={28} />{tr('Pick your feast')}</h2><p className={'cap served' + (v.feast ? ' now' : '')}><span className="teal"><HabitIcon name="tab-habits" size={24} />{tr('First habit')}</span><ChevronsRight size={20} /><span>{v.feast ? tr('Served today') : tr('Served all day')}</span></p>
      <ul className="rows work-list" role="radiogroup" aria-label={tr('Feast')}>{DISHES.map(x => { const n = g.dishes[x.id] ?? 0; return <Row key={x.id} id={x.icon} name={`${x.name}${n ? ` ${n}` : ''}`} says={x.effect(n)} on={dishOf(g) === x.id} pick={() => play(y => ({ ...y, feast: x.id }))}><Buy label={tr('Improve {what}', { what: x.name })} icon={d.icon} cost={dishCost(n)} have={t.stock} wait={late('hall', n, cap)} onClick={() => play(y => season(y, x.id, capOf(y, 'hall')))} /></Row> })}</ul></section>}
    {tradeAll(g, know, id) !== g && <div className="prow"><PixelButton main={id !== 'mine'} spark onClick={() => play(x => tradeAll(x, know, id))}>{tr('Buy all I can')}</PixelButton></div>}

    <section><h2><ItemIcon id={`find-${id}-0`} size={28} />{tr('Keepsakes {n} of {max}', { n: t.found, max: d.finds.length })}</h2><div className="finds">{d.finds.map((name, i) => { const has = i < t.found, at = TUNING.trades.spots[i] + TUNING.trades.findAfter; return <Hint key={name} className={has ? 'has' : ''} say={has ? name : tr('Keepsake of {realm}, not found yet', { realm: REALMS[i].name })} title={has ? name : tr('Not found yet')} tip={<Gives list={[{ art: <ItemIcon id={`find-${id}-${i}`} size={56} hidden={!has} />, big: `+${pct(TUNING.trades.find)}`, small: tr('all attributes, for good') }, { art: <ItemIcon id={`tool-${id}`} size={48} />, big: `${d.name} ${at}`, small: spotName(d, i) }]} />}><ItemIcon id={`find-${id}-${i}`} size={38} hidden={!has} /></Hint> })}</div></section></div></div>
  </>
}
