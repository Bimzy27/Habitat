import { useEffect, useRef, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { Ask, Gives, Hint } from '../../components/Hint'
import { burst, isStill, party } from '../../components/juice'
import { today } from '../../lib/dates'
import { gather } from '../rules/layers'
import { REALMS } from '../rules/items'
import { baitOf, bite, bookBoost, bookStars, castAll, type Catch, cmOf, FISH, land, starsOf, watersOf } from '../rules/water'
import { chestsUp, pullWorth } from '../rules/chase'
import { CHASED } from '../rules/items'
import { TUNING } from '../rules/tuning'
import { TRADE } from '../rules/trades'
import type { Game } from '../rules/types'
import { ItemIcon, PixelButton, Plain, waterOf } from './bits'
import { play } from './useGame'
import { num, pct, tr } from '../../lib/words'
import { sfx, soon } from '../../lib/sound'
import { touch } from '../../lib/touch'

/** ms: from the bite until the ring lies on the float, how far off still counts for something, and how long the fish stays. */
const RING = { meets: 1000, off: 600, ends: 1300 }, CALM = .7
const hour = () => new Date().getHours(), long = (cm: number) => cm >= 100 ? tr('{n} m@metres', { n: num(cm / 100, 2, 2) }) : tr('{n} cm', { n: cm })
const bites = (x: { when?: 'day' | 'night' }) => x.when === 'day' ? tr('bites by day') : x.when ? tr('bites by night') : tr('bites at any hour')
const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={tr('{n} of {max} stars', { n, max: 3 })}>{[1, 2, 3].map(i => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
const chasedAll = (g: Game) => chestsUp(g.water).n >= CHASED.fish.length
/** Casting a line: wait for the bite, then pull when the ring closes on the float. */
export function WaterSide({ g }: { g: Game }) {
  useEffect(() => soon('cast', 'bite', 'catch', 'found-1', 'found-2'), [])
  const d = today(), f = gather(g, d), bait = baitOf(f), known = watersOf(f), [water, setWater] = useState(known - 1), [at, setAt] = useState<'idle' | 'wait' | 'bite'>('idle'), [got, setGot] = useState<Catch | null>(null), [fine, setFine] = useState(0), since = useRef(0), clock = useRef(0), ref = useRef<HTMLDivElement>(null)
  useEffect(() => () => clearTimeout(clock.current), [])
  const pull = (grade: number) => {
    clearTimeout(clock.current); setAt('idle'); const h = hour(); let c: Catch | null = null
    play(x => { const now = gather(x, d); c = bite(now, water, grade, h); return land(now, water, grade, h) }); setGot(c); const o = c as Catch | null
    sfx('catch'); if (!grade) touch('no'); if (o) { if (o.fresh || o.record || o.stars > 1) sfx(o.fresh || o.stars > 2 ? 'found-2' : 'found-1', { wait: .5 }); burst(ref.current, { n: 10 + o.stars * 6, reach: 60 + o.stars * 25, ring: o.stars > 1, colors: ['#eafaff', '#79c9ff', '#ffd45c'] }); if (o.fresh || o.stars === 3) party(ref.current) } setFine(pullWorth(grade, h))
  }
  const cast = () => {
    setGot(null); setAt('wait'); sfx('cast')
    clock.current = window.setTimeout(() => { if (isStill()) return pull(Math.random() < .3 ? .9 : CALM); since.current = performance.now(); setAt('bite'); sfx('bite'); touch('heavy'); clock.current = window.setTimeout(() => pull(0), RING.ends) }, isStill() ? 600 : 1100 + Math.random() * 2200)
  }
  const now = () => pull(1 - Math.min(1, Math.abs(performance.now() - since.current - RING.meets) / RING.off))
  const stars = bookStars(g)
  return <section className="craft">
    <h2><span>{TRADE.fish.spots[water]}</span><Ask say={tr('How fishing works')} title={tr('How to catch fish')} tip={<Gives list={[{ art: <span className="ringtip"><Plain id="float" size={30} /></span>, big: tr('Pull'), small: tr('when the ring meets the float') }, { art: <Stars n={3} />, big: tr('Bigger fish'), small: tr('the better your timing') }, { art: <ItemIcon id="bait" size={44} />, big: tr('1 bait'), small: tr("for every {p} of a day's habits", { p: pct(TUNING.water.effort / 100) }) }]} />} /></h2>
    <div className="gauge"><span className={bait ? 'have' : ''}><ItemIcon id="bait" size={30} />{tr('{n} bait', { n: bait })}</span><span>{hour() >= TUNING.water.dawn && hour() < TUNING.water.dusk ? <><Sun size={18} />{tr('Day@not night')}</> : <><Moon size={18} />{tr('Night')}</>}</span></div>
    <div className={`waterside ${at}`} ref={ref}><img className="realm-art" src={waterOf(water)} alt="" />
      {at !== 'idle' && <span className="float" aria-hidden><b><Plain id="float" size={46} /></b>{at === 'bite' && <i style={{ animationDuration: `${RING.ends}ms` }} />}</span>}
      {got && at === 'idle' && <div className="catch" key={g.water?.spent}><ItemIcon id={`fish-${got.fish.id}`} size={104} /><div><small>{got.fresh ? tr('New in your book') : got.record ? tr('A new record') : tr('You caught a@fish')}</small><b>{got.fish.name}</b><span>{long(got.cm)}<Stars n={got.stars} /></span>{fine > 0 && !chasedAll(g) && <em className="fine"><ItemIcon id={CHASED.fish[chestsUp(g.water).n].id} size={26} hidden />+{fine}</em>}</div></div>}
      <p className="sr-only" role="status">{at === 'wait' ? tr('Waiting for a bite') : at === 'bite' ? tr('A bite, pull now') : got ? `${got.fish.name}, ${long(got.cm)}, ${tr('{n} of {max} stars', { n: got.stars, max: 3 })}` : ''}</p></div>
    <div className="prow line">{at === 'bite' ? <PixelButton main onClick={now}>{tr('Pull!')}</PixelButton> : at === 'wait' ? <PixelButton disabled onClick={() => {}}>{tr('Wait for a bite')}</PixelButton> : <PixelButton main disabled={!bait} onClick={cast}>{bait ? got ? tr('Cast again') : tr('Cast') : tr('Your habits bring bait')}</PixelButton>}
      {at === 'idle' && bait > 0 && <PixelButton onClick={() => { sfx('cast'); sfx('catch', { wait: .8 }); play(x => castAll(gather(x, d), hour(), water)); setGot(null) }}>{tr('Fish for me')}</PixelButton>}</div>
    {known > 1 && <div className="waters" role="radiogroup" aria-label={tr('Water')}>{Array.from({ length: known }, (_, i) => <button key={i} role="radio" aria-checked={water === i} aria-label={`${TRADE.fish.spots[i]}, ${REALMS[i].name}`} disabled={at !== 'idle'} onClick={() => { setWater(i); setGot(null) }}><img src={waterOf(i)} alt="" /></button>)}</div>}
    <h2><span>{tr('Fish book')}</span><small>{tr('{n} of {max} stars', { n: stars, max: FISH.length * 3 })}, +{pct(bookBoost(g) - 1)}</small></h2>
    <div className="book">{FISH.filter(x => x.water === water).map(x => { const l = g.water?.log[x.id]; return <Hint key={x.id} className={l ? 'has' : ''} say={l ? `${x.name}, ${long(cmOf(x, l.best))}` : `${tr('Not caught yet')}, ${bites(x)}`} title={l ? x.name : tr('Not caught yet')} tip={<Gives list={[{ art: <ItemIcon id={`fish-${x.id}`} size={64} hidden={!l} />, big: l ? tr('{n} caught', { n: l.n }) : '?', small: x.kind === 2 && !x.when ? tr('rare@fish') : bites(x) }, { art: <Stars n={starsOf(l?.best)} />, big: `+${pct(TUNING.water.star)}`, small: tr('all attributes, each star') }, ...(l ? [{ art: <ItemIcon id="tool-fish" size={48} />, big: long(cmOf(x, l.best)), small: tr('your biggest, out of {most}', { most: long(x.cm[1]) }) }] : [])]} />}><ItemIcon id={`fish-${x.id}`} size={64} hidden={!l} /><b>{l ? long(cmOf(x, l.best)) : x.when === 'day' ? <><Sun size={15} />{tr('Day@not night')}</> : x.when === 'night' ? <><Moon size={15} />{tr('Night')}</> : x.kind === 2 ? tr('Rare@fish') : '?'}</b><Stars n={starsOf(l?.best)} /></Hint> })}</div>
  </section>
}
