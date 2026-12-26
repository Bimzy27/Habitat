import { useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import { Sheet } from '../../components/ui'
import { ascend, capOf, forgeCost, itemPower, levelFor, study, studyCost, studyHours, train, trainAll, trainCost, upgrade, wear, wearBest } from '../rules/game'
import { FROM, ITEMS, KINDS, NOUN, REALMS, RELICS, SLOTS, TOPICS, TRACKS } from '../rules/items'
import { TUNING } from '../rules/tuning'
import type { Game, Item, Kind, LayerView, Look, Reward, Slot, View } from '../rules/types'
import { Bar, Chest, Coin, Count, ItemIcon, PixelButton, Portrait, RARITY, RealmArt, span, tint } from './bits'
import { Rewards } from './Rewards'
import { play, useArt, useToday } from './useGame'

const FOCUS: Record<Slot, [number, number, number]> = { weapon: [1.45, -30, -76], head: [2.1, -4, -80], body: [2.2, -4, -52], back: [1.7, -28, -60] }
const pct = (n: number) => `${Math.round(n * 100)}%`

function ItemSheet({ s, g, item, v, onClose }: { s: State; g: Game; item: Item; v: View; onClose: () => void }) {
  const has = v.owned.has(item.id), on = g.worn[item.slot] === item.id, n = g.forge[item.id] ?? 0, p = itemPower(item, n), cost = forgeCost(item, n), r = RARITY[item.rarity], art = useArt(), need = levelFor('forge', n), wait = need !== null && v.level < need
  return <Sheet title={item.name} onClose={onClose}>
    <div className="game itemview" style={{ ...tint(art, v.realm), ['--r' as string]: r.color }}>
      <Portrait className="big-hero" look={g.look} worn={{ ...g.worn, [item.slot]: item.id }} realm={v.realm} tier={v.tier} shot={FOCUS[item.slot]} motion={s.settings.motion} label={`Your hero with ${item.name}`} />
      <p className="rar">{r.name} {NOUN[item.slot]}{n > 0 ? `, forged +${n}` : ''}</p>
      {has ? <>
        <p>{p} power worn, {Math.round(p * TUNING.power.unworn)} in your bag.{item.realm !== undefined ? ` Part of the ${REALMS[item.realm].set} set: wear all four for ${pct(TUNING.power.setBonus)} more power.` : ''}</p>
        <div className="prow">
          <PixelButton main onClick={() => { play(x => wear(x, item.slot, on ? null : item.id)); onClose() }}>{on ? 'Take off' : 'Wear'}</PixelButton>
          <PixelButton disabled={need === null || wait || g.gold < cost} onClick={() => play(x => upgrade(x, item.id))}>{need === null ? 'Fully forged' : <>Forge to {itemPower(item, n + 1)} power<Coin />{cost.toLocaleString()}</>}</PixelButton>
        </div>
        {wait ? <p className="dim">The next forge opens at level {need}. Habits raise his level.</p> : need !== null && g.gold < cost && <p className="dim">You have {Math.floor(g.gold).toLocaleString()} gold. He earns about {v.rate.toLocaleString()} an hour, plus more for every wave.</p>}
      </> : <p>Not found yet. {item.realm !== undefined ? `A boss of ${REALMS[item.realm].name} guards it.` : 'It is in one of your chests.'}</p>}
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

type PanelProps = { s: State; g: Game; v: View; now: number }
const Buy = ({ cost, g, wait, children, onClick }: { cost: number; g: Game; wait?: string | null; children: ReactNode; onClick: () => void }) => wait ? <span className="wait">{wait}</span> : <PixelButton disabled={g.gold < cost} onClick={onClick}>{children}<Coin />{cost.toLocaleString()}</PixelButton>

function Gear({ s, g, v }: PanelProps) {
  const [slot, setSlot] = useState<Slot>('weapon'), [item, setItem] = useState<Item | null>(null)
  const rank = (i: Item) => itemPower(i, g.forge[i.id]), rows = ITEMS.filter(i => i.slot === slot).sort((a, b) => rank(b) - rank(a)), have = rows.filter(i => v.owned.has(i.id)), lost = rows.filter(i => !v.owned.has(i.id)).reverse()
  const better = wearBest(g), improve = (Object.keys(SLOTS) as Slot[]).some(k => better.worn[k] !== g.worn[k])
  return <>
    <p>{v.owned.size} of {ITEMS.length} found. Everything in the bag adds a little, what he wears adds most.{v.setBonus ? ` The ${v.setBonus} set is complete.` : ''}</p>
    {improve && <div className="prow"><PixelButton main onClick={() => play(wearBest)}>Wear strongest</PixelButton></div>}
    <div className="slots" role="tablist" aria-label="Gear slot">{(Object.keys(SLOTS) as Slot[]).map(k => <button key={k} role="tab" aria-selected={slot === k} onClick={() => setSlot(k)}>{SLOTS[k]}</button>)}</div>
    {have.length > 0 && <ul className="bag">{have.map(i => { const r = RARITY[i.rarity], on = g.worn[slot] === i.id; return <li key={i.id}><button className={on ? 'on' : ''} style={{ ['--r' as string]: r.color }} onClick={() => setItem(i)} aria-label={`${i.name}, ${r.name}${on ? ', worn' : ''}`}>
      <ItemIcon id={i.id} size={64} /><span>{i.name}</span><small>{r.name}{g.forge[i.id] ? ` +${g.forge[i.id]}` : ''}</small></button></li> })}</ul>}
    {lost.length > 0 && <><h3>{lost.length} still to find</h3><ul className="lost-bag">{lost.map(i => <li key={i.id}><button onClick={() => setItem(i)} aria-label={`${i.name}, not found yet`}><ItemIcon id={i.id} size={40} hidden /></button></li>)}</ul></>}
    {item && <ItemSheet s={s} g={g} item={item} v={v} onClose={() => setItem(null)} />}
  </>
}
function Level({ g, v }: PanelProps) {
  return <><Bar kind="xp" value={v.into} max={v.need} label="Level progress" /><p>{(v.need - v.into).toLocaleString()} XP to level {v.level + 1}. Only habits give XP: a full day is {TUNING.fullDay}, plus {pct(v.boost)} from momentum.</p>
    <p>His level also sets how far you can go: training to {capOf(g, 'train')}, forging to +{capOf(g, 'forge')} and study to {capOf(g, 'study')} right now.</p></>
}
function Spirit({ v }: PanelProps) {
  const today = Math.min(TUNING.fullDay, v.effort)
  return <><h3>Today</h3><Bar kind="wave" value={today} max={TUNING.fullDay} label="Today's habits" /><p>{today < TUNING.fullDay ? `${today}% of your habits done. A full day gives ${pct(TUNING.spirit.today)} more power until midnight.` : 'A full day. He fights at his best until midnight.'}</p>
    <h3>Momentum {v.flame} of {TUNING.flame.max}</h3><Bar kind="xp" value={v.flame} max={TUNING.flame.max} label="Momentum" /><p>Each active day adds {pct(TUNING.spirit.perFlame)} power and {pct(TUNING.flame.perDay)} XP. A missed day takes {TUNING.flame.lose} steps back, never all of it.</p></>
}
function Train({ g, v }: PanelProps) {
  const cap = capOf(g, 'train'), can = v.ready.train
  return <><p>Four skills that multiply each other, {pct(TUNING.train.each)} a step. Training goes up to {cap} at level {v.level}.</p>
    <ul className="rows">{TRACKS.map(t => { const n = g.train[t.id] ?? 0; return <li key={t.id}><div><b>{t.name} {n}</b><small>+{pct(n * TUNING.train.each)} power</small></div><Buy g={g} cost={trainCost(n)} wait={n >= cap ? `Level ${levelFor('train', n)}` : null} onClick={() => play(x => train(x, t.id))}>Train</Buy></li> })}</ul>
    {can && <div className="prow"><PixelButton main onClick={() => play(trainAll)}>Spend all on training</PixelButton></div>}</>
}
function Relics({ v }: PanelProps) {
  return <><p>Every boss that falls for good leaves one. Finding the same relic again raises its level.</p><ul className="relics">{RELICS.map(r => { const n = v.relics[r.id] ?? 0; return <li key={r.id} className={n ? '' : 'none'}><ItemIcon id={`relic-${r.id}`} size={56} hidden={!n} /><b>{n ? r.name : 'Not found'}</b><small>{n ? `Level ${n}. ${r.effect(n)}` : r.name}</small></li> })}</ul></>
}
function Mastery({ v }: PanelProps) {
  return <><p>Grows with the kinds of habit you keep. Each level adds {pct(TUNING.mastery.each)} power for good.</p>
    <ul className="rows">{(Object.keys(KINDS) as Kind[]).map(k => ({ k, ...v.mastery[k] })).sort((a, b) => b.level - a.level || b.into - a.into).map(m => <li key={m.k}><div className="wide"><b>{KINDS[m.k]} {m.level}</b><small>{FROM[m.k]}</small><Bar kind="wave" value={m.into} max={m.need} label={`${KINDS[m.k]} progress`} /></div></li>)}</ul></>
}
function Study({ g, v, now }: PanelProps) {
  const cap = capOf(g, 'study'), topic = TOPICS.find(t => t.id === g.lab?.id), hours = g.lab ? studyHours(g.study[g.lab.id] ?? 0) : 1, left = g.lab ? Math.max(0, g.lab.until - now) / 1000 : 0
  return <><p>One subject at a time, in real time. A full day of habits takes {TUNING.study.habitHours} hours off the wait.</p>
    {topic && <div className="lab"><b>{topic.name}, ready in {span(left)}</b><Bar kind="wave" value={Math.max(0, 1 - left / 3600 / hours)} max={1} label="Study progress" /></div>}
    <ul className="rows">{TOPICS.map(t => { const n = g.study[t.id] ?? 0; return <li key={t.id}><div><b>{t.name} {n}</b><small>{n ? t.effect(n) : `First level: ${t.effect(1)}`}</small></div><Buy g={g} cost={studyCost(n)} wait={n >= cap ? `Level ${levelFor('study', n)}` : g.lab ? (g.lab.id === t.id ? 'Studying' : span(studyHours(n) * 3600)) : null} onClick={() => play(x => study(x, t.id, Date.now()))}>{span(studyHours(n) * 3600)}</Buy></li> })}</ul></>
}
function Feathers({ g, v }: PanelProps) {
  const [sure, setSure] = useState(false), d = Object.keys(g.days).sort().pop() ?? ''
  return <><p>{g.feathers} feather{g.feathers === 1 ? '' : 's'}, each worth {pct(TUNING.feathers.each)} power for good.</p>
    <p>He can set out again from wave 1 with <b>{v.ascend}</b> new feather{v.ascend === 1 ? '' : 's'}. More habits and higher waves mean more.</p>
    <p>Starts over: the wave and training. Stays: level, gear, forging, relics, mastery, study, gold and chests. Bosses drop relics again on the way back up.</p>
    <div className="prow">{sure ? <><PixelButton main onClick={() => { play(x => ascend(x, d)); setSure(false) }}>Yes, back to wave 1</PixelButton><PixelButton onClick={() => setSure(false)}>Not yet</PixelButton></> : <PixelButton main={v.ready.feathers} disabled={v.ascend < 1} onClick={() => setSure(true)}>Set out again</PixelButton>}</div></>
}
const PANELS: Record<string, (p: PanelProps) => ReactNode> = { level: Level, gear: Gear, spirit: Spirit, train: Train, relics: Relics, mastery: Mastery, study: Study, feathers: Feathers }
const gives = (l: LayerView) => [l.add ? `+${l.add.toLocaleString()}` : '', l.mult > 1 || !l.add ? `×${l.mult < 10 ? l.mult.toFixed(2) : l.mult.toFixed(1)}` : ''].filter(Boolean).join(' ')

export function HeroScreen({ s }: { s: State }) {
  const { g, v, now } = useToday(s, true), art = useArt(), [look, setLook] = useState(false), [list, setList] = useState<Reward[] | null>(null)
  const [tab, setTab] = useState(() => ['feathers', 'train', 'study'].find(k => v.ready[k]) ?? 'gear'), layer = v.layers.find(l => l.id === tab)!, Panel = PANELS[tab], per = TUNING.wave.perFall * TUNING.wave.fallsPerRealm, base = v.lap * per * REALMS.length, next = Math.ceil(v.wave / TUNING.wave.perFall) * TUNING.wave.perFall
  return <div className="game hero" style={tint(art, v.realm)}>
    <header className="top"><div><h1>Your hero</h1><p>Wave {v.wave}{v.best > v.wave ? `, best ${v.best}` : ''} in {REALMS[v.realm].name}</p></div></header>
    <section className="sheet-hero">
      <Portrait className="big-hero" look={g.look} worn={g.worn} realm={v.realm} tier={v.tier} motion={s.settings.motion} label="Your hero in his current gear" />
      <div className="might"><span>Power</span><strong><Count to={v.power} /></strong><small>Clears wave {v.wave} in {span(v.secs)}</small></div>
      <dl>
        <div><dt>Level</dt><dd>{v.level}</dd><Bar kind="xp" value={v.into} max={v.need} label="Level progress" /></div>
        <div><dt>Gold</dt><dd><Coin size={20} /><Count to={Math.floor(g.gold)} /></dd><small>{v.rate.toLocaleString()} an hour</small></div>
      </dl>
      <div className="prow">
        {v.rewards.length > 0 && <PixelButton main onClick={() => setList(v.rewards)}><Chest grade={v.rewards[0].grade} size={26} />{v.rewards.length > 1 ? `Open ${v.rewards.length} chests` : 'Open chest'}</PixelButton>}
        <PixelButton onClick={() => setLook(true)}>Change look</PixelButton>
      </div>
    </section>

    <section><h2>What makes his power</h2>
      <div className="layers" role="tablist" aria-label="Sources of power">{v.layers.map(l => <button key={l.id} role="tab" aria-selected={tab === l.id} className={l.open ? '' : 'shut'} onClick={() => setTab(l.id)} aria-label={l.open ? `${l.name}, ${gives(l)}${v.ready[l.id] ? ', ready to upgrade' : ''}` : `${l.name}, opens at wave ${l.opens}`}>
        <ItemIcon id={l.open ? l.id === 'relics' ? 'relic-heart' : `layer-${l.id}` : 'lock'} size={40} /><b>{l.name}</b><small>{l.open ? gives(l) : `Wave ${l.opens}`}</small>{v.ready[l.id] && <i className="dot" />}</button>)}</div>
      <div className="panel" role="tabpanel" aria-label={layer.name}>{layer.open ? <Panel key={tab} s={s} g={g} v={v} now={now} /> : <p>This opens at wave {layer.opens}. He is at wave {v.wave}.</p>}</div>
    </section>

    <section><h2>Journey</h2>
      <ol className="realms">{REALMS.map((r, i) => <li key={r.name} className={i < v.realm ? 'past' : i === v.realm ? 'here' : 'next'} aria-current={i === v.realm ? 'step' : undefined}>
        <RealmArt i={i} /><div><h3>{r.name}</h3>{i === v.realm ? <><p>{v.boss ? `Fighting ${v.foe}, who falls at wave ${next}` : `${v.foe} makes a last stand at wave ${next}`}</p><Bar kind="wave" value={(v.wave - 1) % per + v.part} max={per} label={`Way through ${r.name}`} /></> : <p>{i < v.realm ? 'All three bosses beaten' : `Waves ${base + i * per + 1} to ${base + (i + 1) * per}. Holds the ${r.set} set.`}</p>}</div></li>)}</ol>
    </section>

    <section><h2>How it works</h2>
      <ul className="how">
        <li><b>Power sets the pace</b>He fights wave after wave, also while the app is closed. The more power he has, the faster a wave falls.</li>
        <li><b>Every tenth wave is a boss</b>It pays extra gold, then comes back stronger. Every fiftieth wave it falls for good and leaves a relic and a piece of the realm's set.</li>
        <li><b>Habits push him ahead</b>A full day is worth {Math.round(v.surge)} hours of fighting at once. Two habits or eight, a full day counts the same. Going past a goal adds nothing.</li>
        <li><b>Chests</b>come about once a day of kept habits. The next is about {Math.ceil(v.toChest / TUNING.fullDay * 10) * 10}% of a full day away. Streaks bring better ones.</li>
        <li><b>Time away</b>counts for up to {v.away} hours. After that he waits for you. Nothing he has earned is ever lost.</li>
        <li><b>His own sword</b>{v.nextTier ? `grows after ${v.nextTier} active days. You are at ${v.active}.` : 'is fully grown.'}</li>
      </ul>
    </section>
    {look && <LookSheet s={s} v={v} onClose={() => setLook(false)} />}
    {list && <Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} />}
  </div>
}
