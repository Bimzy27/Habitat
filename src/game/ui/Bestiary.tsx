import { get } from '../../lib/store'
import { Chase } from './Chase'
import { useEffect, useRef, useState } from 'react'
import { Lock } from 'lucide-react'
import { Ask, Gives, Hint } from '../../components/Hint'
import { isStill } from '../../components/juice'
import { HabitIcon } from '../../components/ui'
import { REALMS } from '../rules/items'
import { bestiary, type FoeView, realmOf, SPOILS, TOP, waveOf } from '../rules/spoils'
import { RARITIES } from '../rules/items'
import { stockIn } from '../rules/evolve'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { Bar, Coin, ItemIcon, RARITY, RealmArt } from './bits'
import { useArt } from './useGame'
import { num, pct, tr } from '../../lib/words'
import './bestiary.css'

const H = TUNING.hunt
/** The enemy as it stands in the fight. It is drawn once and then stands still. */
function Beast({ x, realm }: { x: FoeView; realm: number }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt()
  useEffect(() => {
    const c = ref.current; if (!c || !art) return
    const size = new ResizeObserver(() => { const n = Math.round(c.clientWidth * Math.min(3, devicePixelRatio || 1)); if (!n || c.width === n) return; c.width = c.height = n; art.drawFoe(c, x.foe.id, realm).catch(e => console.warn(e)) })
    size.observe(c); return () => { size.disconnect(); c.width = c.height = 0 }
  }, [art, x.foe.id, realm])
  return <span className="beast"><RealmArt i={realm} /><canvas ref={ref} aria-hidden /></span>
}
/** Its rank as a word in the colour of that quality, and as many stones as it has ranks. */
const Stand = ({ rank }: { rank: number }) => { const q = RARITY[RARITIES[rank]]; return <span className="rankof"><i className="stones" aria-hidden>{Array.from({ length: TOP }, (_, i) => <i key={i} style={i < rank ? { background: q.color } : undefined} />)}</i><em style={rank ? { color: q.color } : undefined}>{rank ? q.name : tr('No rank yet')}</em></span> }
/** What a rank does, as signs. A tap says it. */
const Pays = ({ x, spoil }: { x: FoeView; spoil: string }) => { const r = x.rank || 1, gold = `+${pct(r * H.gold)}`, push = `+${pct(r * H.push)}`, more = `+${pct(r * H.more)}`
  return <Hint className="signs pays" say={tr('What its rank does')} title={x.foe.name} what={x.rank ? tr('Bonuses from its rank') : tr('Bonuses at its first rank')} tip={<Gives list={[{ art: <Coin size={42} />, big: gold, small: tr('gold in waves with this enemy') }, { art: <ItemIcon id="skill-road" size={46} />, big: push, small: tr('more progress from habits in its realm') }, { art: <ItemIcon id={spoil} size={46} />, big: more, small: tr('chance of an extra spoil') }]} />}><span className="bonus">{gold}<Coin size={20} /></span><span className="bonus">{push}<ItemIcon id="skill-road" size={24} /></span><span className="bonus">{more}<ItemIcon id={spoil} size={24} /></span></Hint> }

/** The enemies of each realm, what they have left behind and how far each has come. */
export function Bestiary({ g, v }: { g: Game; v: View }) {
  const here = realmOf(v.wave), [pick, setPick] = useState<number | null>(null), realm = pick ?? here, spoil = SPOILS[realm], list = bestiary(g, realm), n = stockIn(g, realm)
  return <>
    <section className="panel hunt" aria-labelledby="hunt-realm">
      <header><ItemIcon id={spoil.id} size={58} /><div><h3 id="hunt-realm">{REALMS[realm].name}</h3><p>{spoil.name} <b>{num(n)}</b></p></div><Ask say={tr('How spoils work')} title={tr('Spoils')} what={tr('Enemies drop spoils. Collect them to rank the enemies up')} tip={<Gives list={[{ art: <HabitIcon name="tab-habits" size={44} />, big: tr('Do your habits'), small: tr('a full day brings {n} spoils from the realm you are in', { n: num(Math.round(TUNING.fullDay / H.effort)) }) }, { art: <ItemIcon id={spoil.id} size={46} />, big: tr('Rank up an enemy'), small: tr('with the spoils it drops') }, { art: <Coin size={42} />, big: tr('Earn more'), small: tr('a higher rank brings more gold and spoils') }]} />} /></header>
      <ul className="beasts">{list.map(x => <li key={x.foe.id}><Beast x={x} realm={realm} /><div><b>{x.foe.name}</b><Stand rank={x.rank} />{x.next ? <span className="to"><Bar kind="xp" value={x.n - x.from} max={x.next - x.from} label={tr('On the way to the next rank')} /><small>{num(x.n)}/{num(x.next)}</small></span> : <small className="most">{tr('Highest rank')}</small>}<Pays x={x} spoil={spoil.id} /></div></li>)}</ul>
    </section>
    <div className="lands" role="radiogroup" aria-label={tr('Realms')}>{REALMS.map((r, i) => { const open = v.best >= waveOf(i), ranks = open ? bestiary(g, i).reduce((a, x) => a + x.rank, 0) : 0
      return <button key={r.name} role="radio" aria-checked={i === realm} disabled={!open} className={i === here ? 'here' : ''} onClick={() => { setPick(i); scrollTo({ top: 0, behavior: isStill() ? 'auto' : 'smooth' }) }}><ItemIcon id={SPOILS[i].id} size={46} hidden={!open} /><b>{r.name}</b>{open ? <small>{num(ranks)}/{num(3 * TOP)}</small> : <small className="shut"><Lock size={14} />{tr('Wave {n}', { n: num(waveOf(i)) })}</small>}{i === here && <small className="you">{tr('You are here')}</small>}</button> })}</div>
    <Chase g={g} v={v} set="hunt" motion={get().settings.motion} />
  </>
}
