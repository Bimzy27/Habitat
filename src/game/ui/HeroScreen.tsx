import { useState } from 'react'
import type { State } from '../../lib/types'
import { Sheet } from '../../components/ui'
import { forgeCost, itemPower, upgrade, wear, wearBest } from '../rules/game'
import { ITEMS, NOUN, REALMS, SLOTS } from '../rules/items'
import { TUNING } from '../rules/tuning'
import type { Item, Look, Reward, Slot, View } from '../rules/types'
import { Bar, Chest, Coin, ItemIcon, PixelButton, Portrait, RARITY, RealmArt, tint } from './bits'
import { Rewards } from './Rewards'
import { play, useArt, useToday } from './useGame'

const FOCUS: Record<Slot, [number, number, number]> = { weapon: [1.45, -30, -76], head: [2.1, -4, -80], body: [2.2, -4, -52], back: [1.7, -28, -60] }

function ItemSheet({ s, item, v, onClose }: { s: State; item: Item; v: View; onClose: () => void }) {
  const g = s.game, has = v.owned.has(item.id), on = g.worn[item.slot] === item.id, n = g.forge[item.id] ?? 0, p = itemPower(item, n), cost = forgeCost(item, n), r = RARITY[item.rarity], art = useArt(), max = n >= TUNING.forgeMax
  return <Sheet title={item.name} onClose={onClose}>
    <div className="game itemview" style={{ ...tint(art, v.realm), ['--r' as string]: r.color }}>
      <Portrait className="big-hero" look={g.look} worn={{ ...g.worn, [item.slot]: item.id }} realm={v.realm} tier={v.tier} shot={FOCUS[item.slot]} motion={s.settings.motion} label={`Your hero with ${item.name}`} />
      <p className="rar">{r.name} {NOUN[item.slot]}{n > 0 ? `, forged +${n}` : ''}</p>
      {has ? <>
        <p>{p} power worn, {Math.round(p * TUNING.power.unworn)} in your bag.{item.realm !== undefined ? ` Part of the ${REALMS[item.realm].set} set: wear all four for ${Math.round(TUNING.power.setBonus * 100)}% more power.` : ''}</p>
        <div className="prow">
          <PixelButton main onClick={() => { play(x => wear(x, item.slot, on ? null : item.id)); onClose() }}>{on ? 'Take off' : 'Wear'}</PixelButton>
          <PixelButton disabled={max || g.gold < cost} onClick={() => play(x => upgrade(x, item.id))}>{max ? 'Fully forged' : <>Forge to {itemPower(item, n + 1)} power<Coin />{cost.toLocaleString()}</>}</PixelButton>
        </div>
        {!max && g.gold < cost && <p className="dim">You have {g.gold.toLocaleString()} gold. He finds about {v.rate} an hour, more on days you keep your habits.</p>}
      </> : <p>Not found yet. {item.realm !== undefined ? `${REALMS[item.realm].boss} guards it in ${REALMS[item.realm].name}.` : 'It is in one of your chests.'}</p>}
    </div>
  </Sheet>
}

function LookSheet({ s, v, onClose }: { s: State; v: View; onClose: () => void }) {
  const art = useArt(), g = s.game, put = (p: Partial<Look>) => play(x => ({ ...x, look: { ...x.look, ...p } }))
  return <Sheet title="Change his look" onClose={onClose}>
    <div className="game itemview" style={tint(art, v.realm)}>
      <Portrait className="big-hero" look={g.look} worn={{ ...g.worn, head: undefined }} realm={v.realm} tier={v.tier} shot={[2.3, 0, -72]} motion={s.settings.motion} label="Your hero without a helmet" />
      {art && <>
        <h3>Hair</h3><div className="prow" role="radiogroup" aria-label="Hair">{art.looks.hair.map(h => <button key={h.id} className="pbtn" role="radio" aria-checked={g.look.hair === h.id} onClick={() => put({ hair: h.id })}>{h.name}</button>)}</div>
        <h3>Hair colour</h3><div className="tones" role="radiogroup" aria-label="Hair colour">{art.looks.locks.map((c, i) => <button key={c} role="radio" aria-checked={g.look.lock === i} aria-label={`Hair colour ${i + 1}`} style={{ background: c }} onClick={() => put({ lock: i })} />)}</div>
        <h3>Skin</h3><div className="tones" role="radiogroup" aria-label="Skin">{art.looks.skins.map((c, i) => <button key={c} role="radio" aria-checked={g.look.skin === i} aria-label={`Skin tone ${i + 1}`} style={{ background: c }} onClick={() => put({ skin: i })} />)}</div>
      </>}
    </div>
  </Sheet>
}

export function HeroScreen({ s }: { s: State }) {
  const { v } = useToday(s), g = s.game, art = useArt(), [slot, setSlot] = useState<Slot>('weapon'), [item, setItem] = useState<Item | null>(null), [look, setLook] = useState(false), [list, setList] = useState<Reward[] | null>(null)
  const rank = (i: Item) => itemPower(i, g.forge[i.id]), rows = ITEMS.filter(i => i.slot === slot).sort((a, b) => rank(b) - rank(a)), have = rows.filter(i => v.owned.has(i.id)), lost = rows.filter(i => !v.owned.has(i.id)).reverse(), found = ITEMS.filter(i => v.owned.has(i.id)).length
  const better = wearBest(g), improve = (Object.keys(SLOTS) as Slot[]).some(k => better.worn[k] !== g.worn[k]), flame = Math.round(v.boost * 100)
  return <div className="game hero" style={tint(art, v.realm)}>
    <header className="top"><div><h1>Your hero</h1><p>{found} of {ITEMS.length} items found</p></div></header>
    <section className="sheet-hero">
      <Portrait className="big-hero" look={g.look} worn={g.worn} realm={v.realm} tier={v.tier} motion={s.settings.motion} label="Your hero in his current gear" />
      <dl>
        <div><dt>Level</dt><dd>{v.level}</dd><Bar kind="xp" value={v.into} max={v.need} label="Level progress" /><small>{(v.need - v.into).toLocaleString()} XP to go</small></div>
        <div><dt>Power</dt><dd>{v.power.toLocaleString()}</dd>{v.setBonus && <small>{v.setBonus} set bonus</small>}</div>
        <div><dt>Momentum</dt><dd>{v.flame}<i>/{TUNING.flame.max}</i></dd><small>{flame ? `+${flame}% XP` : 'Grows each active day'}</small></div>
        <div><dt>Gold</dt><dd><Coin size={20} />{g.gold.toLocaleString()}</dd><small>{v.rate} an hour</small></div>
      </dl>
      <div className="prow">
        {v.rewards.length > 0 && <PixelButton main onClick={() => setList(v.rewards)}><Chest grade={v.rewards[0].grade} size={26} />{v.rewards.length > 1 ? `Open ${v.rewards.length} chests` : 'Open chest'}</PixelButton>}
        {improve && <PixelButton main={!v.rewards.length} onClick={() => play(wearBest)}>Wear strongest</PixelButton>}
        <PixelButton onClick={() => setLook(true)}>Change look</PixelButton>
      </div>
    </section>

    <section><h2>Gear</h2>
      <div className="slots" role="tablist" aria-label="Gear slot">{(Object.keys(SLOTS) as Slot[]).map(k => <button key={k} role="tab" aria-selected={slot === k} onClick={() => setSlot(k)}>{SLOTS[k]}</button>)}</div>
      {have.length > 0 && <ul className="bag">{have.map(i => { const r = RARITY[i.rarity], on = g.worn[slot] === i.id; return <li key={i.id}><button className={on ? 'on' : ''} style={{ ['--r' as string]: r.color }} onClick={() => setItem(i)} aria-label={`${i.name}, ${r.name}${on ? ', worn' : ''}`}>
        <ItemIcon id={i.id} size={64} /><span>{i.name}</span><small>{r.name}{g.forge[i.id] ? ` +${g.forge[i.id]}` : ''}</small></button></li> })}</ul>}
      {lost.length > 0 && <><h3 className="find">{lost.length} still to find</h3><ul className="lost-bag">{lost.map(i => <li key={i.id}><button onClick={() => setItem(i)} aria-label={`${i.name}, not found yet`}><ItemIcon id={i.id} size={40} hidden /></button></li>)}</ul></>}
    </section>

    <section><h2>Journey</h2>
      <ol className="realms">{REALMS.map((r, i) => <li key={r.name} className={i < v.realm || v.round >= REALMS.length ? 'past' : i === v.realm ? 'here' : 'next'} aria-current={i === v.realm ? 'step' : undefined}>
        <RealmArt i={i} /><div><h3>{r.name}</h3>{i === v.realm ? <><p>{v.boss.ready ? `${r.boss} is ready to fall. Fight it on Today.` : `${r.boss}: ${v.boss.hp.toLocaleString()} of ${v.boss.max.toLocaleString()} strength left`}</p><Bar kind="boss" value={v.boss.hp} max={v.boss.max} label={`Strength left in ${r.boss}`} /></> : <p>{i < v.realm ? `${r.boss} beaten` : `${r.boss} guards the ${r.set} set`}</p>}</div></li>)}</ol>
    </section>

    <section><h2>How he grows</h2>
      <ul className="how">
        <li><b>Every habit is XP</b>and weakens the boss of the realm. Part of a habit counts too, such as four of eight glasses.</li>
        <li><b>A full day is a full day</b>Two habits or eight, finishing them is worth the same. Going past a goal adds nothing.</li>
        <li><b>Chests</b>arrive about once a day of kept habits. The next is about {Math.ceil(v.toChest / TUNING.fullDay * 10) * 10}% of a full day away. Streaks bring better ones.</li>
        <li><b>Momentum</b>adds up to {TUNING.flame.max * TUNING.flame.perDay * 100}% XP. A missed day slows it. Levels, gear and gold are never lost.</li>
        <li><b>Gold</b>comes in while you are away, for up to {TUNING.gold.away} hours. A full day of habits doubles the pace.</li>
        <li><b>His own sword</b>{v.nextTier ? `grows after ${v.nextTier} active days. You are at ${v.active}.` : 'is fully grown.'}</li>
      </ul>
    </section>
    {item && <ItemSheet s={s} item={item} v={v} onClose={() => setItem(null)} />}
    {look && <LookSheet s={s} v={v} onClose={() => setLook(false)} />}
    {list && <Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} />}
  </div>
}
