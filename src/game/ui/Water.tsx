import { useEffect, useRef, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { Ask, Gives, Hint } from '../../components/Hint'
import { burst, isStill, party } from '../../components/juice'
import { today } from '../../lib/dates'
import { gather } from '../rules/layers'
import { REALMS } from '../rules/items'
import { baitOf, bite, bookBoost, bookStars, castAll, type Catch, cmOf, FISH, land, starsOf, watersOf } from '../rules/water'
import { TUNING } from '../rules/tuning'
import { TRADE } from '../rules/trades'
import type { Game } from '../rules/types'
import { ItemIcon, PixelButton, RealmArt } from './bits'
import { play } from './useGame'

/** ms: from the bite until the ring lies on the float, how far off still counts for something, and how long the fish stays. */
const RING = { meets: 1000, off: 600, ends: 1300 }, CALM = .7
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`, hour = () => new Date().getHours(), long = (cm: number) => cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${cm} cm`
const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map(i => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
/** Casting a line: wait for the bite, then pull when the ring closes on the float. */
export function WaterSide({ g }: { g: Game }) {
  const d = today(), f = gather(g, d), bait = baitOf(f), known = watersOf(f), [water, setWater] = useState(known - 1), [at, setAt] = useState<'idle' | 'wait' | 'bite'>('idle'), [got, setGot] = useState<Catch | null>(null), since = useRef(0), clock = useRef(0), ref = useRef<HTMLDivElement>(null)
  useEffect(() => () => clearTimeout(clock.current), [])
  const pull = (grade: number) => {
    clearTimeout(clock.current); setAt('idle'); const h = hour(); let c: Catch | null = null
    play(x => { const now = gather(x, d); c = bite(now, water, grade, h); return land(now, water, grade, h) }); setGot(c); const o = c as Catch | null
    if (o) { burst(ref.current, { n: 10 + o.stars * 6, reach: 60 + o.stars * 25, ring: o.stars > 1, colors: ['#eafaff', '#79c9ff', '#ffd45c'] }); if (o.fresh || o.stars === 3) party(ref.current) }
  }
  const cast = () => {
    setGot(null); setAt('wait')
    clock.current = window.setTimeout(() => { if (isStill()) return pull(CALM); since.current = performance.now(); setAt('bite'); try { navigator.vibrate?.(30) } catch { /* not every phone */ } clock.current = window.setTimeout(() => pull(0), RING.ends) }, isStill() ? 600 : 1100 + Math.random() * 2200)
  }
  const now = () => pull(1 - Math.min(1, Math.abs(performance.now() - since.current - RING.meets) / RING.off))
  const stars = bookStars(g)
  return <section className="craft">
    <h2><span>{TRADE.fish.spots[water]}</span><Ask say="How fishing works" title="Wait for it" tip={<Gives list={[{ art: <span className="ringtip"><i /></span>, big: 'Pull', small: 'when the ring meets the float' }, { art: <Stars n={3} />, big: 'Bigger fish', small: 'for a better moment' }, { art: <ItemIcon id="bait" size={44} />, big: '1 bait', small: `for every ${TUNING.water.effort}% of a day's habits` }]} />} /></h2>
    <div className="gauge"><span className={bait ? 'have' : ''}><ItemIcon id="bait" size={30} />{bait} bait</span><span>{hour() >= TUNING.water.dawn && hour() < TUNING.water.dusk ? <><Sun size={18} />Day</> : <><Moon size={18} />Night</>}</span></div>
    <div className={`waterside ${at}`} ref={ref}><RealmArt i={water} /><div className="lake" />
      {at !== 'idle' && <span className="float" aria-hidden><b />{at === 'bite' && <i style={{ animationDuration: `${RING.ends}ms` }} />}</span>}
      {got && at === 'idle' && <div className="catch" key={g.water?.spent}><ItemIcon id={`fish-${got.fish.id}`} size={104} /><div><small>{got.fresh ? 'New in your book' : got.record ? 'A new record' : 'You caught a'}</small><b>{got.fish.name}</b><span>{long(got.cm)}<Stars n={got.stars} /></span></div></div>}
      <p className="sr-only" role="status">{at === 'wait' ? 'Waiting for a bite' : at === 'bite' ? 'A bite, pull now' : got ? `${got.fish.name}, ${long(got.cm)}, ${got.stars} of 3 stars` : ''}</p></div>
    <div className="prow line">{at === 'bite' ? <PixelButton main onClick={now}>Pull!</PixelButton> : at === 'wait' ? <PixelButton disabled onClick={() => {}}>Wait for a bite</PixelButton> : <PixelButton main disabled={!bait} onClick={cast}>{bait ? got ? 'Cast again' : 'Cast' : 'Your habits bring bait'}</PixelButton>}
      {at === 'idle' && bait > 0 && <PixelButton onClick={() => { play(x => castAll(gather(x, d), hour(), water)); setGot(null) }}>Fish for me</PixelButton>}</div>
    {known > 1 && <div className="waters" role="radiogroup" aria-label="Water">{Array.from({ length: known }, (_, i) => <button key={i} role="radio" aria-checked={water === i} aria-label={`${TRADE.fish.spots[i]}, ${REALMS[i].name}`} disabled={at !== 'idle'} onClick={() => { setWater(i); setGot(null) }}><RealmArt i={i} /></button>)}</div>}
    <h2><span>Fish book</span><small>{stars} of {FISH.length * 3} stars, +{pct(bookBoost(g) - 1)}</small></h2>
    <div className="book">{FISH.filter(x => x.water === water).map(x => { const l = g.water?.log[x.id]; return <Hint key={x.id} className={l ? 'has' : ''} say={l ? `${x.name}, ${long(cmOf(x, l.best))}` : `Not caught yet, ${x.when ? `bites by ${x.when}` : 'bites at any hour'}`} title={l ? x.name : 'Not caught yet'} tip={<Gives list={[{ art: <ItemIcon id={`fish-${x.id}`} size={64} hidden={!l} />, big: l ? `${l.n} caught` : '?', small: x.when ? `bites by ${x.when}` : x.kind === 2 ? 'rare' : 'bites at any hour' }, { art: <Stars n={starsOf(l?.best)} />, big: `+${pct(TUNING.water.star)}`, small: 'all attributes, each star' }, ...(l ? [{ art: <ItemIcon id="tool-fish" size={48} />, big: long(cmOf(x, l.best)), small: `of ${long(x.cm[1])}` }] : [])]} />}><ItemIcon id={`fish-${x.id}`} size={64} hidden={!l} /><b>{l ? long(cmOf(x, l.best)) : x.when === 'day' ? <><Sun size={15} />Day</> : x.when === 'night' ? <><Moon size={15} />Night</> : x.kind === 2 ? 'Rare' : '?'}</b><Stars n={starsOf(l?.best)} /></Hint> })}</div>
  </section>
}
