import { Chase } from './Chase'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { toHeading } from '../../lib/access'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives } from '../../components/Hint'
import { isStill, party } from '../../components/juice'
import { HabitIcon, onBack } from '../../components/ui'
import { gather } from '../rules/layers'
import { lookOf } from '../rules/wardrobe'
import { raceOf } from '../rules/races'
import { duel, duelOf, type Rival, rivalsOf, TROPHIES, weekDays } from '../rules/rivals'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { Bar, ItemIcon, PixelButton, Portrait, realmStill } from './bits'
import { Arena, type Hit } from './Arena'
import { Blade, Loot } from './Dungeons'
import { Crest } from './Nameplate'
import { play } from './useGame'
import { num, tr } from '../../lib/words'
import { borrow, sfx, soon } from '../../lib/sound'
import './dungeons.css'
import './march.css'
import './rivals.css'

const WINS = TUNING.rivals.wins
const Wins = ({ n }: { n: number }) => <div className="bouts" role="img" aria-label={tr('{n} of {max} duels won', { n, max: WINS })}>{Array.from({ length: WINS }, (_, i) => <i key={i} className={i < n ? 'on' : ''}><ItemIcon id="layer-rivals" size={34} /></i>)}</div>

export function Rivals({ s, g, v }: { s: State; g: Game; v: View }) {
  const day = today(), d = duelOf(g, day)!, r = d.rival, beat = g.rivals!.beat, [on, setOn] = useState(false), mine = raceOf(g.race).side, theirs = raceOf(r.race).side
  const says = d.ready ? '' : d.over ? tr('The next duel is on Sunday') : d.enough ? tr('The duel is yours. Fight it on Sunday.') : d.days ? tr('{n} day until the duel|{n} days until the duel', { n: d.days }) : tr('The duel is today')
  return <>
    <section className="craft rivalry"><h2><Crest side={theirs} size={28} /><span>{r.name}</span><Ask say={tr('How a duel is won')} title={tr('How duels work')} what={tr('Every Sunday you duel an enemy champion')} tip={<Gives list={[{ art: <HabitIcon name="tab-today" size={46} />, big: tr('Do your habits'), small: tr('one full day less than usual still wins') }, { art: <ItemIcon id="layer-rivals" size={46} />, big: tr('Win {n} times', { n: WINS }), small: tr('to beat the rival. Losing a week takes no win away') }, { art: <ItemIcon id={r.id} size={46} />, big: tr('Get a trophy'), small: tr('from every rival you beat') }]} />} /></h2>
      <div className="face-off"><img className="far" src={realmStill(r.at)} alt="" />
        <Portrait worn={lookOf(g)} race={g.race} realm={r.at} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} /><Portrait key={r.id} className="other" worn={r.worn} race={r.race} realm={r.at} tier={1} motion={s.settings.motion} label={r.name} />
        <p className="taunt">{r.says}</p><Crest side={mine} size={34} /><Crest side={theirs} size={34} /></div>
      <Wins n={d.wins} /></section>
    <section className="craft orders"><div className="order"><HabitIcon name="tab-today" size={46} /><div><h3>{tr('Full days this week')}</h3><div className="tolls"><span className="steps10 teal" role="img" aria-label={tr('{n} of {max}', { n: Math.floor(d.sum), max: d.need })}>{Array.from({ length: d.need }, (_, i) => <i key={i} className={i < Math.floor(d.sum) ? 'on' : ''} />)}</span><b aria-hidden>{Math.floor(d.sum)}/{d.need}</b></div></div>
      <PixelButton main spark disabled={!d.ready} onClick={() => setOn(true)}>{tr('Fight the duel')}</PixelButton></div>
      {says && <p className="says" role="status">{says}</p>}</section>
    <section className="craft taken"><h2><ItemIcon id="layer-rivals" size={28} /><span>{tr('Trophies@rivals')}</span><small>{Math.min(beat, TROPHIES.length)}/{TROPHIES.length}</small></h2>
      <ol className="beaten">{rivalsOf(g.race).map((x, i) => <li key={x.id} className={beat > i ? 'has' : ''}><ItemIcon id={x.id} size={78} /><b>{x.name}</b>{beat > i && <small>{TROPHIES[i]}</small>}</li>)}</ol></section>
    <Chase g={g} v={v} set="rivals" motion={s.settings.motion} />
    {on && <Bout s={s} v={v} onClose={() => setOn(false)} />}
  </>
}

/** The duel over the whole screen: each day of that week is a blow. It is won before it begins, so what it brings is safe. */
function Bout({ s, v, onClose }: { s: State; v: View; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), pit = useRef<HTMLDivElement>(null), close = useRef(onClose), was = useRef(s.game).current, d = useRef(duelOf(was, today())).current!, r: Rival = d.rival, blows = useRef(d.ready ? weekDays(was, d.ready).filter(x => x > .05) : []).current, [end, setEnd] = useState<ReturnType<typeof duel>>(null), [at, setAt] = useState(0), [over, setOver] = useState(false), [top, setTop] = useState(0), done = !!end && over; close.current = onClose
  useLayoutEffect(() => { soon('swing', 'hit', 'thump', 'crit', 'parry', 'slam', 'land', 'bow', 'block', 'bolt', 'fell', 'equip', 'victory'); const x = box.current!; if (!x.open) x.showModal(); return onBack(() => close.current()) }, [])
  const go = () => { let out: ReturnType<typeof duel> = null; play(g => { out = duel(gather(g, today()), v.rate, today(), Date.now()); return out?.g ?? g }); if (!out) return onClose(); setAt(isStill() ? blows.length : 0); setOver(isStill()); setEnd(out) }
  const hit = (b: number) => Math.max(1, Math.round(v.power * b)), hits = useMemo<Hit[] | null>(() => end && blows.map((b, i) => ({ text: num(hit(b)), top: i === blows.length - 1 })), [end]), max = blows.reduce((a, b) => a + hit(b), 0), left = done ? 0 : max - blows.slice(0, at).reduce((a, b) => a + hit(b), 0)
  useEffect(() => { if (done) { toHeading(box.current); sfx('victory'); if (!isStill()) party(box.current) } }, [done])
  useLayoutEffect(() => { const p = pit.current, a = box.current?.querySelector<HTMLElement>('.bout'); if (!p || !a) return; const fit = () => setTop(p.offsetTop + p.offsetHeight - a.offsetHeight), eye = new ResizeObserver(fit); fit(); eye.observe(p); eye.observe(a); eye.observe(box.current!); return () => eye.disconnect() }, [end, done])
  const fighting = !!end && !done; useEffect(() => { if (fighting) return borrow('boss') }, [fighting])
  return <dialog ref={box} className={`game delve challenge ${end ? done ? 'is-over' : 'is-fight' : 'is-choose'}`} aria-label={r.name} onCancel={e => { e.preventDefault(); onClose() }}>
    <img className="far" src={realmStill(r.at)} alt="" />
    <div className="in">
      <Arena s={s} v={v} realm={r.at} rival={r} label={r.name} hits={hits} over={over} at={at} top={top} onHit={n => setAt(a => Math.max(a, n))} onOver={() => { setAt(blows.length); setOver(true) }} />
      <header><div><h2>{!done ? r.name : end.beaten ? tr('{name} is beaten', { name: r.name }) : tr('You won the duel')}</h2></div><button className="icon-btn" onClick={onClose} aria-label={tr('Close')}><X size={22} /></button></header>
      {!end ? <><div className="before"><Portrait className="other" worn={r.worn} race={r.race} realm={r.at} tier={1} motion={s.settings.motion} label={r.name} /></div>
        <div className="tally"><p>{tr('A blow for each day of your week')}</p><Blade list={blows} max={Math.max(1, ...blows)} /></div>
        <footer><PixelButton main spark onClick={go}>{tr('Fight the duel')}</PixelButton></footer></>
        : <><div className="bosslife"><Bar kind="boss" value={left} max={max} label={r.name} /><p><b>{num(left)}</b></p></div>
          <div className="pit" ref={pit} />
          {!done ? <><div className="tally"><Blade list={blows} now={at} max={1} /></div><button className="tap" aria-label={tr('Skip the fight')} onClick={() => { setAt(blows.length); setOver(true) }} /></>
            : <div className="outcome" aria-live="polite">{end.beaten ? <div className="prize"><ItemIcon id={r.id} size={92} /><span><b>{TROPHIES[end.trophy]}</b></span></div> : <Wins n={end.wins} />}<Loot haul={end.haul} />
              <div className="prow"><PixelButton main onClick={onClose}>{tr('Carry on')}</PixelButton></div></div>}</>}
    </div>
  </dialog>
}
