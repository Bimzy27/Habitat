import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import { burst, flash, punch } from '../../components/juice'
import { ascend, capOf, levelFor, study, studyCost, studyHours, train, trainAll, trainCost, wearBest } from '../rules/game'
import { feathered, habitBoost } from '../rules/layers'
import { BUILDS_UP, FROM, ITEMS, KINDS, REALMS, RELICS, TOPICS, TRACKS } from '../rules/items'
import { raceOf, SIDES } from '../rules/races'
import { STAT } from '../rules/stats'
import { canLearn, forget, inPath, learn, learnAll, PATHS, ROW, spent, TALENT } from '../rules/talents'
import { TUNING } from '../rules/tuning'
import type { Game, Kind, LayerView, Reward, View } from '../rules/types'
import { today } from '../../lib/dates'
import { useBoard } from '../../lib/ranks'
import { Allegiance } from './Allegiance'
import { Bar, Chest, Coin, Count, ItemIcon, PixelButton, PowerPop, RealmArt, span, tint } from './bits'
import { Character } from './Character'
import { PaperDoll } from './Items'
import { Rewards } from './Rewards'
import { play, useArt, useToday } from './useGame'

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`

type PanelProps = { s: State; g: Game; v: View; now: number }
const Buy = ({ cost, g, wait, children, onClick }: { cost: number; g: Game; wait?: string | null; children: ReactNode; onClick: () => void }) => wait ? <span className="wait">{wait}</span> : <PixelButton spark disabled={g.gold < cost} onClick={onClick}>{children}<Coin />{cost.toLocaleString()}</PixelButton>

function Gear({ g, v }: PanelProps) {
  const better = wearBest(g, today()) !== g
  return <><p>{v.owned.size} of {ITEMS.length} items found. Tap a slot around your hero to change what they wear. Everything left in the bag still adds a little.</p>
    {better && <div className="prow"><PixelButton main spark onClick={() => play(x => wearBest(x, today()))}>Wear strongest</PixelButton></div>}
    {v.sets.length > 0 ? <ul className="rows">{v.sets.map(x => <li key={x.name}><div><b>{x.name} set, {x.worn} of 10</b><small>+{pct(x.bonus)} all attributes</small></div></li>)}</ul> : <p>Wear two or more pieces of a realm's set for a bonus to every attribute.</p>}
    <p>Gear grows with your level, and gold upgrades single pieces. A {v.style.name} gets the most out of {v.style.loves}.</p></>
}
const TICON: Record<string, string> = { heavy: 'ha-giant', keen: 'da-shiv', nimble: 'fe-road', sure: 'ha-hide', giant: 'relic-tooth', whirl: 'ax-doom', iron: 'ne-heart', hide: 'sh-hide', side: 'fe-hide', stead: 'of-kite', breath: 'relic-horn', unbroken: 'sh-iron', mind: 'of-tome', calm: 'of-lamp', rune: 'runeblade', echo: 'relic-glass', gold: 'relic-coin', kindle: 'tr-phoenix' }
function Talents({ g, v }: PanelProps) {
  const [id, setId] = useState('heavy'), t = TALENT[id], n = g.talents[id] ?? 0, ok = canLearn(g, id, v.level), short = t.row * ROW - inPath(g, t.path)
  return <><p><b>{v.points}</b> point{v.points === 1 ? '' : 's'} to spend. Every level gives one, and taking them back is free.</p>
    <div className="talents">{PATHS.map(p => <div key={p.id}><h3>{p.name} {inPath(g, p)}</h3><small>{p.about}</small><div>{p.talents.map(x => { const k = g.talents[x.id] ?? 0, can = canLearn(g, x.id, v.level); return <button key={x.id} className={(k ? 'has' : '') + (can ? ' can' : '') + (k >= x.max ? ' full' : '')} aria-pressed={id === x.id} onClick={() => setId(x.id)} aria-label={`${x.name}, ${k} of ${x.max}`}><ItemIcon id={TICON[x.id]} size={36} hidden={!k && !can} /><i>{k}/{x.max}</i></button> })}</div></div>)}</div>
    <div className="lab"><b>{t.name}, {n} of {t.max}</b><p>{n ? t.says(n) : 'Not learned yet'}{n < t.max ? `. Next: ${t.says(n + 1)}` : ''}</p>{short > 0 && <p className="dim">Opens after {short} more point{short === 1 ? '' : 's'} in {t.path.name}.</p>}
      <div className="prow"><PixelButton main spark disabled={!ok} onClick={() => play(x => learn(x, id, v.level))}>Learn</PixelButton>{v.points > 1 && <PixelButton spark onClick={() => play(x => learnAll(x, v.level))}>Spend all for me</PixelButton>}{spent(g) > 0 && <PixelButton onClick={() => play(forget)}>Start over</PixelButton>}</div></div></>
}
function Level({ g, v }: PanelProps) {
  return <><Bar kind="xp" value={v.into} max={v.need} label="Level progress" /><p>{(v.need - v.into).toLocaleString()} XP to level {v.level + 1}. Only habits give XP: a full day is {TUNING.fullDay}, plus {pct(v.boost)} from being rested.</p>
    <p>Your level also sets how far you can go: training to {capOf(g, 'train')}, upgrades to +{capOf(g, 'forge')} and professions to {capOf(g, 'study')} right now. Each level adds {TUNING.power.perLevel} to every attribute, one talent point, and makes all gear stronger.</p></>
}
function Spirit({ v }: PanelProps) {
  const today = Math.min(TUNING.fullDay, v.effort)
  return <><h3>Today</h3><Bar kind="wave" value={today} max={TUNING.fullDay} label="Today's habits" /><p>{today < TUNING.fullDay ? `${today}% of your habits done. A full day gives ${pct(TUNING.spirit.today)} more of every attribute until midnight.` : 'A full day. Your hero fights at full strength until midnight.'}</p>
    <h3>Rested, step {v.flame} of {TUNING.flame.max}</h3><Bar kind="xp" value={v.flame} max={TUNING.flame.max} label="Momentum" /><p>Each active day in a row adds {pct(TUNING.spirit.perFlame)} to every attribute and {pct(TUNING.flame.perDay)} XP. A missed day takes {TUNING.flame.lose} steps back, never all of it.</p></>
}
function Train({ g, v }: PanelProps) {
  const cap = capOf(g, 'train'), can = v.ready.train
  return <><p>Each lesson raises an attribute by {pct(TUNING.train.each)}. Lessons go up to {cap} at level {v.level}.</p>
    <ul className="rows">{TRACKS.map(t => { const n = g.train[t.id] ?? 0; return <li key={t.id}><div><b>{t.name} {n}</b><small>+{pct(n * TUNING.train.each)} {t.attrs.map(a => STAT[a]).join(' and ')}</small></div><Buy g={g} cost={trainCost(n)} wait={n >= cap ? `Level ${levelFor('train', n)}` : null} onClick={() => play(x => train(x, t.id))}>Train</Buy></li> })}</ul>
    {can && <div className="prow"><PixelButton main spark onClick={() => play(trainAll)}>Spend all on training</PixelButton></div>}</>
}
function Relics({ v }: PanelProps) {
  return <><p>Every boss that falls for good leaves one. Finding the same relic again raises its level.</p><ul className="relics">{RELICS.map(r => { const n = v.relics[r.id] ?? 0; return <li key={r.id} className={n ? '' : 'none'}><ItemIcon id={`relic-${r.id}`} size={56} hidden={!n} /><b>{n ? r.name : 'Not found'}</b><small>{n ? `Level ${n}. ${r.effect(n)}` : r.name}</small></li> })}</ul></>
}
function Mastery({ v }: PanelProps) {
  return <><p>What you do is what your hero becomes. Each level adds {pct(TUNING.mastery.each)} to an attribute, for good.</p>
    <ul className="builds">{(['str', 'agi', 'sta', 'int', 'spi'] as const).map(a => <li key={a}><b>+{pct(habitBoost(v, a) - 1)}</b><small>{STAT[a]}</small></li>)}</ul>
    <ul className="rows">{(Object.keys(KINDS) as Kind[]).map(k => ({ k, ...v.mastery[k] })).sort((a, b) => b.level - a.level || b.into - a.into).map(m => <li key={m.k}><div className="wide"><b>{KINDS[m.k]} {m.level}</b><small>{FROM[m.k]}, builds {STAT[BUILDS_UP[m.k]]}</small><Bar kind="wave" value={m.into} max={m.need} label={`${KINDS[m.k]} progress`} /></div></li>)}</ul></>
}
function Study({ g, v, now }: PanelProps) {
  const cap = capOf(g, 'study'), topic = TOPICS.find(t => t.id === g.lab?.id), hours = g.lab ? studyHours(g.study[g.lab.id] ?? 0) : 1, left = g.lab ? Math.max(0, g.lab.until - now) / 1000 : 0
  return <><p>One profession at a time, in real time. A full day of habits takes {TUNING.study.habitHours} hours off the wait.</p>
    {topic && <div className="lab"><b>{topic.name}, ready in {span(left)}</b><Bar kind="wave" value={Math.max(0, 1 - left / 3600 / hours)} max={1} label="Work progress" /></div>}
    <ul className="rows">{TOPICS.map(t => { const n = g.study[t.id] ?? 0; return <li key={t.id}><div><b>{t.name} {n}</b><small>{n ? t.effect(n) : `First level: ${t.effect(1)}`}</small></div><Buy g={g} cost={studyCost(n)} wait={n >= cap ? `Level ${levelFor('study', n)}` : g.lab ? (g.lab.id === t.id ? 'Working' : span(studyHours(n) * 3600)) : null} onClick={() => play(x => study(x, t.id, Date.now()))}>{span(studyHours(n) * 3600)}</Buy></li> })}</ul></>
}
function Feathers({ g, v }: PanelProps) {
  const [sure, setSure] = useState(false), d = Object.keys(g.days).sort().pop() ?? ''
  return <><p>{g.feathers} feather{g.feathers === 1 ? '' : 's'}, together worth +{pct(feathered(g.feathers) - 1)} to every attribute for good.</p>
    <p>Your hero can set out again from wave 1 with <b>{v.ascend}</b> new feather{v.ascend === 1 ? '' : 's'}. More habits and higher waves mean more.</p>
    <p>Starts over: the wave and training. Stays: level, gear, upgrades, talents, relics, habits, professions, gold and chests. Bosses drop relics again on the way back up.</p>
    <div className="prow">{sure ? <><PixelButton main onClick={() => { play(x => ascend(x, d)); setSure(false) }}>Yes, back to wave 1</PixelButton><PixelButton onClick={() => setSure(false)}>Not yet</PixelButton></> : <PixelButton main={v.ready.feathers} disabled={v.ascend < 1} onClick={() => setSure(true)}>Set out again</PixelButton>}</div></>
}
const PANELS: Record<string, (p: PanelProps) => ReactNode> = { level: Level, gear: Gear, talents: Talents, spirit: Spirit, train: Train, relics: Relics, mastery: Mastery, study: Study, feathers: Feathers }
const gives = (l: LayerView, v: View) => l.id === 'level' ? `Level ${v.level}` : l.id === 'talents' && v.points ? `${v.points} to spend` : `×${l.mult < 10 ? l.mult.toFixed(2) : l.mult.toFixed(1)}`

/** One system on the board. It hops and sparkles when it becomes worth more. */
function LayerTile({ l, v, on, ready, onClick }: { l: LayerView; v: View; on: boolean; ready: boolean; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null), worth = l.open ? l.id === 'level' ? v.level : l.mult : 0, was = useRef(worth)
  useEffect(() => { if (worth > was.current * 1.0001) { punch(ref.current, 1.1); flash(ref.current); burst(ref.current, { n: 9, reach: 40, size: 12 }) } was.current = worth }, [worth])
  return <button ref={ref} role="tab" aria-selected={on} className={l.open ? '' : 'shut'} onClick={onClick} aria-label={l.open ? `${l.name}, ${gives(l, v)}${ready ? ', ready to upgrade' : ''}` : `${l.name}, opens at wave ${l.opens}`}>
    <ItemIcon id={!l.open ? 'lock' : l.id === 'relics' ? 'relic-heart' : l.id === 'talents' ? 'of-tome' : l.id === 'train' ? 'layer-train' : `layer-${l.id}`} size={40} /><b>{l.name}</b><small>{l.open ? gives(l, v) : `Wave ${l.opens}`}</small>{ready && <i className="dot" />}</button>
}
/** The big number. When it grows it glows, throws sparks and shows by how much. */
function Might({ power, onSeen, children }: { power: number; onSeen: (seen: boolean) => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null), was = useRef(power), [by, setBy] = useState<{ n: number; id: number } | null>(null)
  useEffect(() => { const n = power - was.current; was.current = power; if (n <= 0) return; setBy({ n, id: Date.now() }); punch(ref.current, 1.22, 560); burst(ref.current, { n: 16, reach: 80, ring: false, size: 17 }); const h = setTimeout(() => setBy(null), 1300); return () => clearTimeout(h) }, [power])
  useEffect(() => { const o = new IntersectionObserver(e => onSeen(e[e.length - 1].isIntersecting)); if (ref.current) o.observe(ref.current); return () => o.disconnect() }, [])
  return <div className={'might' + (by ? ' up' : '')}><span>Power</span><strong ref={ref}><Count to={power} /></strong>{by && <b className="gain" key={by.id} aria-hidden>+{by.n.toLocaleString()} power</b>}{children}</div>
}

export function HeroScreen({ s }: { s: State }) {
  const { g, v, now } = useToday(s, true), art = useArt(), [list, setList] = useState<Reward[] | null>(null), [shown, setShown] = useState(true), [pick, setPick] = useState(false), race = raceOf(g.race), name = useBoard().me?.name
  // He celebrates what the person chose, or a new level, not the small steps the fight makes by itself.
  const joy = `${g.acted}/${v.level}`, cheer = useRef({ joy, n: 0, power: v.power }); if (cheer.current.joy !== joy) cheer.current = { joy, power: v.power, n: cheer.current.n + (v.power > cheer.current.power ? 1 : 0) }; else cheer.current.power = v.power
  const [tab, setTab] = useState(() => ['feathers', 'talents', 'train', 'study'].find(k => v.ready[k]) ?? 'gear'), layer = v.layers.find(l => l.id === tab)!, Panel = PANELS[tab], per = TUNING.wave.perFall * TUNING.wave.fallsPerRealm, base = v.lap * per * REALMS.length, next = Math.ceil(v.wave / TUNING.wave.perFall) * TUNING.wave.perFall
  return <div className="game hero" style={tint(art, v.realm)}>
    <header className="top"><div><h1>Your hero</h1><p>Wave {v.wave}{v.best > v.wave ? `, best ${v.best}` : ''} in {REALMS[v.realm].name}</p></div></header>
    <section className="sheet-hero">
      <div className={'plate ' + race.side}><div><b>{name ? `${name}, ` : ''}{race.name} {v.style.name}</b><small>{SIDES[race.side].name}. {v.style.about}</small></div><PixelButton main={!g.race} onClick={() => setPick(true)}>{g.race ? 'Change' : 'Choose'}</PixelButton></div>
      <PaperDoll s={s} g={g} v={v} cheer={cheer.current.n} />
      <Might power={v.power} onSeen={setShown}><small>Clears wave {v.wave} in {span(v.secs)}</small></Might>
      <dl>
        <div><dt>Level</dt><dd>{v.level}</dd><Bar kind="xp" value={v.into} max={v.need} label="Level progress" /></div>
        <div><dt>Gold</dt><dd><Coin size={20} /><Count to={Math.floor(g.gold)} bump /></dd><small>{v.rate.toLocaleString()} an hour</small></div>
      </dl>
      <div className="prow">
        {v.rewards.length > 0 && <PixelButton main onClick={() => setList(v.rewards)}><Chest grade={v.rewards[0].grade} size={26} />{v.rewards.length > 1 ? `Open ${v.rewards.length} chests` : 'Open chest'}</PixelButton>}
      </div>
    </section>

    <section><h2>Character</h2><Character v={v} /></section>

    <section><h2>What makes your power</h2>
      <div className="layers" role="tablist" aria-label="Sources of power">{v.layers.map(l => <LayerTile key={l.id} l={l} v={v} on={tab === l.id} ready={!!v.ready[l.id]} onClick={() => setTab(l.id)} />)}</div>
      <div className="panel" role="tabpanel" aria-label={layer.name}>{layer.open ? <Panel key={tab} s={s} g={g} v={v} now={now} /> : <p>This opens at wave {layer.opens}. You are at wave {v.wave}.</p>}</div>
    </section>

    <section><h2>Journey</h2>
      <ol className="realms">{REALMS.map((r, i) => <li key={r.name} className={i < v.realm ? 'past' : i === v.realm ? 'here' : 'next'} aria-current={i === v.realm ? 'step' : undefined}>
        <RealmArt i={i} /><div><h3>{r.name}</h3>{i === v.realm ? <><p>{v.boss ? `Fighting ${v.foe}, who falls at wave ${next}` : `${v.foe} makes a last stand at wave ${next}`}</p><Bar kind="wave" value={(v.wave - 1) % per + v.part} max={per} label={`Way through ${r.name}`} /></> : <p>{i < v.realm ? 'All three bosses beaten' : `Waves ${base + i * per + 1} to ${base + (i + 1) * per}. Holds the ${r.set} set.`}</p>}</div></li>)}</ol>
    </section>

    <section><h2>How it works</h2>
      <ul className="how">
        <li><b>Power sets the pace</b>Every stat on the sheet feeds one number. The more Power you have, the faster a wave falls, also while the app is closed.</li>
        <li><b>Your weapon is your class</b>Two hands make a Vanguard, a shield a Sentinel, light blades a Duelist, a bow a Ranger, a staff an Arcanist. Each leans on other attributes.</li>
        <li><b>Every tenth wave is a boss</b>It pays extra gold, then comes back stronger. Every fiftieth wave it falls for good and leaves a relic and part of the realm's set.</li>
        <li><b>Habits push you ahead</b>A full day is worth {Math.round(v.surge)} hours of fighting at once. Two habits or eight, a full day counts the same. Going past a goal adds nothing.</li>
        <li><b>Chests</b>come about once a day of kept habits. The next is about {Math.ceil(v.toChest / TUNING.fullDay * 10) * 10}% of a full day away. Streaks bring better ones.</li>
        <li><b>Time away</b>counts for up to {v.away} hours. After that your hero waits for you. Nothing earned is ever lost.</li>
        <li><b>Your own sword</b>{v.nextTier ? `grows after ${v.nextTier} active days. You are at ${v.active}.` : 'is fully grown.'}</li>
      </ul>
    </section>
    <PowerPop power={v.power} hidden={shown || !!list} />
    {pick && <Allegiance s={s} onClose={() => setPick(false)} />}
    {list && <Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} />}
  </div>
}
