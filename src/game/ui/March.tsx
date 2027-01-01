import { Chase } from './Chase'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { X } from 'lucide-react'
import { toHeading } from '../../lib/access'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives } from '../../components/Hint'
import { burst, isStill, party, punch } from '../../components/juice'
import { HabitIcon, onBack } from '../../components/ui'
import { gather } from '../rules/layers'
import { BOON, type Haul } from '../rules/dungeon'
import { armsOf, besiege, costOf, exits, extra, FORTRESSES, fortNow, haulAt, holderOf, joins, mapOf, marchTo, pathOf, ROWS, siegeLeft, type Stop, type StopKind, storm, strength, towards, wallsOf } from '../rules/march'
import { raceOf } from '../rules/races'
import { TRADE } from '../rules/trades'
import type { Game, TradeId, View } from '../rules/types'
import { Bar, Coin, ItemIcon, PixelButton, realmStill } from './bits'
import { Arena, type Hit } from './Arena'
import { Blade, Loot } from './Dungeons'
import { Crest } from './Nameplate'
import { foe } from './Road'
import { play } from './useGame'
import { num, tr } from '../../lib/words'
import { borrow, sfx, soon } from '../../lib/sound'
import './dungeons.css'
import './march.css'

const KEEPS = import.meta.glob<string>('../../assets/march/*.webp', { eager: true, import: 'default', query: '?url' })
export const keep = (id: string) => KEEPS[`../../assets/march/${id}.webp`]
const NAME: Record<StopKind, string> = { ambush: tr('Ambush'), mine: tr('Ore camp'), wood: tr('Timber camp'), fish: tr('Fishing camp'), shrine: tr('Shrine'), captain: tr('Captain') }
/** What a stop shows of itself. A camp whose profession is not open yet holds gold, so it shows gold. */
const Sign = ({ g, v, s, size }: { g: Game; v: View; s: Stop; size: number }) => s.boon ? <ItemIcon id={BOON[s.boon].icon} size={size} /> : s.kind === 'captain' ? <ItemIcon id="march-captain" size={size} /> : s.kind !== 'ambush' && g.trades && v.trades.find(t => t.id === s.kind)?.open ? <ItemIcon id={TRADE[s.kind as TradeId].icon} size={size} /> : <Coin size={size * .72} />

const TALL = 66, FOOT = 46, HEAD = 210
/** Roads bend a little, always the same way, so it looks like a land and not like a table. */
const place = (s: Pick<Stop, 'row' | 'at' | 'x'>) => ({ x: 17 + s.x * 33 + ((s.row * 7 + s.at * 11) % 5 - 2) * 1.5, y: FOOT + s.row * TALL + (s.row * 5 + s.at * 3) % 4 * 3 })
const HIGH = FOOT + ROWS * TALL + HEAD

/** The land between him and the fortress, from below upwards. Every stop shows what it holds from the first day on. */
function Land({ g, v, side, map, pick, onPick }: { g: Game; v: View; side: 'dawn' | 'maw'; map: Stop[][]; pick: Stop | null; onPick: (s: Stop) => void }) {
  const box = useRef<HTMLDivElement>(null), path = pathOf(g, map), last = path.at(-1), next = exits(g, map), fort = fortNow(g.march!), gate = { x: 50, y: HIGH - HEAD + 42 }
  const open = useMemo(() => { const on = new Set<Stop>(next); map.forEach((row, r) => { if (map[r + 1]) for (const s of row) if (on.has(s)) for (const n of map[r + 1]) if (joins(s, n)) on.add(n) }); return on }, [g.march])
  const at = path.length >= ROWS ? gate : last ? place(last) : { x: 50, y: 8 }
  // Where he stands is in sight, with the road ahead above him.
  useLayoutEffect(() => { const b = box.current; if (b) b.scrollTo({ top: HIGH - at.y - b.clientHeight * .72, behavior: first.current || isStill() ? 'instant' : 'smooth' }); first.current = false }, [g.march?.way.length, g.march?.fort]); const first = useRef(true)
  const road = (a: { x: number; y: number }, b: { x: number; y: number }, k: string, cls: string) => { const y1 = HIGH - a.y, y2 = HIGH - b.y; return <path key={k} className={cls} d={`M${a.x} ${y1}C${a.x} ${(y1 + y2) / 2} ${b.x} ${(y1 + y2) / 2} ${b.x} ${y2}`} /> }
  const roads = [...map[0].map(s => ({ a: null as Stop | null, b: s as Stop | null })), ...map.flatMap((row, r) => map[r + 1] ? row.flatMap(a => map[r + 1].filter(b => joins(a, b)).map(b => ({ a: a as Stop | null, b: b as Stop | null }))) : row.map(a => ({ a: a as Stop | null, b: null as Stop | null })))]
  const been = (a: Stop | null, b: Stop | null) => (!a || path.includes(a)) && (b ? path.includes(b) : path.length >= ROWS), ahead = (a: Stop | null, b: Stop | null) => a ? (a === last || open.has(a)) && (!b || open.has(b)) : !last
  return <div className="land"><img className="far" src={realmStill(fort.realm)} alt="" />
    <div className="trail" ref={box} tabIndex={-1}><div className="ground" style={{ height: HIGH }}>
      <svg viewBox={`0 0 100 ${HIGH}`} preserveAspectRatio="none" aria-hidden>{[0, 1].map(k => roads.map(({ a, b }, i) => road(a ? place(a) : { x: 50, y: 8 }, b ? place(b) : gate, `${k}-${i}`, (k ? 'way' : 'rim') + (been(a, b) ? ' been' : ahead(a, b) ? '' : ' off'))))}</svg>
      <div className="keep"><img src={keep(fort.id)} alt="" /></div>
      {map.flat().map(s => { const p = place(s), done = path[s.row] === s, can = next.includes(s); return <button key={`${s.row}-${s.at}`} className={`stop ${s.kind}${done ? ' done' : can ? ' next' : open.has(s) ? '' : ' off'}`} aria-pressed={pick === s} aria-label={`${NAME[s.kind]}${s.boon ? `, ${BOON[s.boon].name}` : ''}, ${tr('Stop {n} of {max}', { n: s.row + 1, max: ROWS })}`} style={{ left: `${p.x}%`, bottom: p.y }} onClick={() => onPick(s)}><Sign g={g} v={v} s={s} size={s.kind === 'captain' ? 46 : 36} /></button> })}
      <span className="army" style={{ left: `${at.x}%`, bottom: at.y } as CSSProperties} aria-hidden><Crest side={side} size={34} /></span>
    </div></div></div>
}

/** What he has for the gates so far, against what the walls take. */
function Arms({ g, path }: { g: Game; path: Stop[] }) {
  const m = g.march!, { boons, captains, blows } = armsOf(path, m.siege + extra(g)), walls = wallsOf(m.fort), sum = strength(blows)
  return <div className="arms"><h3>{tr('Your blows at the gates')}</h3>
    <Blade list={blows} max={Math.max(3, ...blows)} />
    <div className="held">{boons.map(b => <ItemIcon key={b} id={BOON[b].icon} size={34} />)}{Array.from({ length: captains }, (_, i) => <ItemIcon key={i} id="march-captain" size={34} />)}</div>
    <div className="gauged"><Bar kind="xp" value={Math.min(walls, sum)} max={walls} label={tr('Against the walls')} /><small>{tr('{n} of {max}', { n: num(Math.floor(sum * 10) / 10), max: num(walls) })}</small></div></div>
}

export function LongMarch({ s, g, v }: { s: State; g: Game; v: View }) {
  const order = useRef<HTMLDivElement>(null), day = today(), f = gather(g, day), m = g.march!, map = useMemo(() => mapOf(g), [g.start, m.fort]), path = pathOf(g, map), next = exits(g, map), [picked, setPick] = useState<Stop | null>(null), [won, setWon] = useState<{ stop: Stop; haul: Haul } | null>(null), [gate, setGate] = useState(false), side = raceOf(s.game.race).side, fort = fortNow(m), there = path.length >= ROWS, left = there ? siegeLeft(g) : 0
  const pick = picked && !path.includes(picked) ? picked : next.find(x => costOf(x) <= v.steps) ?? next[0] ?? null, can = !!pick && next.includes(pick), cost = pick ? costOf(pick) : 1, haul = pick && haulAt(f, v.rate, pick)
  const go = () => {
    if (!pick || !can) return; let out: ReturnType<typeof marchTo> = null; play(x => { out = marchTo(gather(x, day), v.rate, pick.at); return out?.g ?? x }); const r = out as ReturnType<typeof marchTo>
    if (r) { sfx(r.haul.gold ? 'coin' : 'found-1'); punch(order.current); burst(order.current, { n: 18, reach: 90, ring: true }); setWon(r); setPick(null) }
  }
  const wait = () => { play(x => besiege(gather(x, day))); sfx('thump'); punch(order.current) }
  return <>
    <section className="craft marching">
      <h2><ItemIcon id="layer-march" size={30} /><span>{fort.name}</span><Ask say={tr('How the Long March works')} title={tr('Your habits move the army')} tip={<Gives list={[{ art: <HabitIcon name="tab-habits" size={46} />, big: tr('A full day of habits'), small: tr('is one step, and steps never run out') }, { art: <ItemIcon id="march-captain" size={46} />, big: tr('Choose your road'), small: tr('shrines and captains make you stronger at the gates') }, { art: <img className="mini" src={keep(fort.id)} alt="" />, big: tr('Take the fortress'), small: tr('and its trophy is yours for good') }]} />} /></h2>
      <div className="gauge"><span className={v.steps ? 'have' : ''}><HabitIcon name="steps" size={30} />{tr('{n} step|{n} steps', { n: v.steps })}</span><span className="to"><Bar kind="wave" value={Math.round(towards(f) * 100)} max={100} label={tr('Next step')} /></span></div>
      <Land g={g} v={v} side={side} map={map} pick={there ? null : pick} onPick={x => { setPick(x); setWon(null) }} />
    </section>
    <section className="craft orders">
      {won && <p className="says" role="status"><Loot haul={won.haul} />{won.stop.boon && <span className="got"><ItemIcon id={BOON[won.stop.boon].icon} size={26} />{BOON[won.stop.boon].name}</span>}</p>}
      {there ? <div className="order" ref={order}><img className="holder" src={foe(fort.realm)} alt="" /><div><h3>{holderOf(fort)}</h3><p>{left ? tr('{n} day of siege to go|{n} days of siege to go', { n: left }) : tr('The walls will not hold')}</p></div>
        {left ? <PixelButton main disabled={!v.steps} onClick={wait}>{tr('Lay siege')}</PixelButton> : <PixelButton main spark disabled={!v.steps} onClick={() => setGate(true)}>{tr('Storm the gates')}</PixelButton>}</div>
        : pick && haul && <div className="order" ref={order}><Sign g={g} v={v} s={pick} size={58} /><div><h3>{pick.boon ? BOON[pick.boon].name : NAME[pick.kind]}</h3>{pick.boon ? <p>{BOON[pick.boon].says}</p> : <Loot haul={haul} />}{pick.kind === 'captain' && <p className="more">{tr('+1 blow at the gates')}</p>}</div>
          <PixelButton main disabled={!can || v.steps < cost} onClick={go}>{tr('March')}<HabitIcon name="steps" size={24} />{cost}</PixelButton></div>}
      <Arms g={g} path={path} />
      {!v.steps && <p className="says">{tr('Your habits bring the next step')}</p>}
    </section>
    <section className="craft taken"><h2><ItemIcon id="trophy-night" size={28} /><span>{tr('Fortresses')}</span><small>{Math.min(m.fort, FORTRESSES.length)}/{FORTRESSES.length}</small></h2>
      <ol className="forts">{FORTRESSES.map((x, i) => { const has = m.fort > i; return <li key={x.id} className={has ? 'has' : x === fort ? 'now' : ''}><span><img className="keep" src={keep(x.id)} alt="" />{has && <Crest side={side} size={30} />}</span><b>{x.name}</b>{has && <small><ItemIcon id={`trophy-${x.id}`} size={28} />{x.trophy}</small>}</li> })}</ol></section>
    {gate && <Gates s={s} v={v} onClose={() => { setGate(false); setWon(null) }} />}
    <Chase g={g} v={v} set="march" motion={s.settings.motion} />
  </>
}

/** Before the gates and through them, over the whole screen. The fight is there unseen from the start, so it is ready when he storms. What it brings is safe before the first blow. */
function Gates({ s, v, onClose }: { s: State; v: View; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), pit = useRef<HTMLDivElement>(null), close = useRef(onClose), was = useRef(s.game).current, fort = fortNow(was.march!), side = raceOf(was.race).side, blows = useRef(armsOf(pathOf(was), was.march!.siege + extra(was)).blows).current, [end, setEnd] = useState<ReturnType<typeof storm>>(null), [at, setAt] = useState(0), [over, setOver] = useState(false), [top, setTop] = useState(0), done = !!end && over; close.current = onClose
  useLayoutEffect(() => { soon('swing', 'hit', 'thump', 'crit', 'parry', 'slam', 'land', 'bow', 'block', 'bolt', 'fell', 'victory', 'roar-' + fort.realm); const d = box.current!; if (!d.open) d.showModal(); return onBack(() => close.current()) }, [])
  const go = () => { let out: ReturnType<typeof storm> = null; play(g => { out = storm(gather(g, today()), v.rate, Date.now()); return out?.g ?? g }); if (!out) return onClose(); setAt(isStill() ? blows.length : 0); setOver(isStill()); setEnd(out) }
  const hit = (b: number) => Math.max(1, Math.round(v.power * b)), hits = useMemo<Hit[] | null>(() => end && blows.map(b => ({ text: num(hit(b)), top: b >= Math.max(...blows) * .99 })), [end]), max = blows.reduce((a, b) => a + hit(b), 0), left = done ? 0 : max - blows.slice(0, at).reduce((a, b) => a + hit(b), 0)
  useEffect(() => { if (done) { toHeading(box.current); sfx('victory'); if (!isStill()) party(box.current) } }, [done])
  useLayoutEffect(() => { const p = pit.current, a = box.current?.querySelector<HTMLElement>('.bout'); if (!p || !a) return; const fit = () => setTop(p.offsetTop + p.offsetHeight - a.offsetHeight), eye = new ResizeObserver(fit); fit(); eye.observe(p); eye.observe(a); eye.observe(box.current!); return () => eye.disconnect() }, [end, done])
  const fighting = !!end && !done; useEffect(() => { if (fighting) return borrow('boss') }, [fighting])
  return <dialog ref={box} className={`game delve gates ${end ? done ? 'is-over' : 'is-fight' : 'is-choose'}`} aria-label={fort.name} onCancel={e => { e.preventDefault(); onClose() }}>
    <img className="far" src={realmStill(fort.realm)} alt="" />
    <div className="in">
      <Arena s={s} v={v} realm={fort.realm} label={holderOf(fort)} hits={hits} over={over} at={at} top={top} onHit={n => setAt(a => Math.max(a, n))} onOver={() => { setAt(blows.length); setOver(true) }} />
      <header><div><h2>{done ? tr('{place} has fallen', { place: fort.name }) : end ? holderOf(fort) : fort.name}</h2></div><button className="icon-btn" onClick={onClose} aria-label={tr('Close')}><X size={22} /></button></header>
      {!end ? <><div className="before"><img src={keep(fort.id)} alt="" /></div>
        <div className="tally"><p>{tr('Your blows at the gates')}</p><Blade list={blows} max={Math.max(3, ...blows)} /></div>
        <footer><PixelButton main spark onClick={go}>{tr('Storm the gates')}</PixelButton></footer></>
        : <><div className="bosslife"><Bar kind="boss" value={left} max={max} label={tr('Health of the boss')} /><p><b>{num(left)}</b></p></div>
          <div className="pit" ref={pit} />
          {!done ? <><div className="tally"><Blade list={blows} now={at} /></div><button className="tap" aria-label={tr('Skip the fight')} onClick={() => { setAt(blows.length); setOver(true) }} /></>
            : <div className="outcome" aria-live="polite"><div className="prize"><ItemIcon id={`trophy-${fort.id}`} size={92} /><span><b>{fort.trophy}</b><small><Crest side={side} size={24} />{tr('Your banner flies over the walls')}</small></span></div><Loot haul={end.haul} />
              <div className="prow"><PixelButton main onClick={onClose}>{tr('March on')}</PixelButton></div></div>}</>}
    </div>
  </dialog>
}
