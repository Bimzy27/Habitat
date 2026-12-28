import { useState } from 'react'
import { Ask, Gives } from '../../components/Hint'
import { burst, party, punch } from '../../components/juice'
import { today } from '../../lib/dates'
import { gather } from '../rules/layers'
import { canPlant, fell, isRipe, nextPlot, plant, plotsOf, tend, treeView, WOODS, type WoodId } from '../rules/grove'
import { TUNING } from '../rules/tuning'
import type { Game } from '../rules/types'
import { ItemIcon, PixelButton } from './bits'
import { play } from './useGame'

const BLOWS = 3, SIZE = { sapling: 40, young: 54, ripe: 70, ancient: 80 }, days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
/** The trees that stand, and what to plant where nothing does. */
export function GroveField({ g }: { g: Game }) {
  const d = today(), f = gather(g, d), room = plotsOf(f), more = nextPlot(f), [kind, setKind] = useState<WoodId>('birch'), [blow, setBlow] = useState({ i: -1, n: 0 }), [says, setSays] = useState(''); if (!g.grove) return null
  const trees = Array.from({ length: room }, (_, i) => treeView(f, i)), ripe = trees.filter(isRipe).length, empty = trees.filter(t => !t).length
  /** Three blows fell a tree, so nobody loses a tree that should have grown older to one stray tap. */
  const chop = (i: number, el: Element) => {
    const n = blow.i === i ? blow.n + 1 : 1; punch(el, 1.08); burst(el, { n: 6, reach: 40, colors: ['#d8a468', '#7a4626', '#f0c070'], size: 11 }); if (n < BLOWS) return setBlow({ i, n })
    const t = trees[i]!; setBlow({ i: -1, n: 0 }); play(x => fell(gather(x, d), i)); burst(el, { n: 20, reach: 100, ring: true }); if (t.age === 'ancient') party(el); setSays(`${t.age === 'ancient' ? 'An ancient' : 'A ripe'} ${t.kind.name.toLowerCase()} is down, with ${t.heart} heartwood`)
  }
  return <section className="craft">
    <h2><span>Your grove</span><Ask say="How the grove works" title="Let them stand" tip={<Gives list={[{ art: <ItemIcon id="tree-oak-ripe" size={44} />, big: '1 ring', small: 'for each full day of habits' }, { art: <ItemIcon id="tree-oak-ancient" size={48} />, big: `x${TUNING.grove.ancientHeart}`, small: 'heartwood once ancient' }, { art: <span className="pair2"><ItemIcon id="tree-birch-ripe" size={34} /><ItemIcon id="tree-iron-ripe" size={34} /></span>, big: `+${Math.round((TUNING.grove.mixed - 1) * 100)}%`, small: 'timber beside another kind' }]} />} /></h2>
    <div className="plots">{trees.map((t, i) => !t ? <button key={i} className="plot bare" aria-label={`Plant here, plot ${i + 1}`} onClick={e => { burst(e.currentTarget, { n: 8, reach: 44, colors: ['#a4ee6c', '#5a9a34'] }); play(x => plant(gather(x, d), i, kind)); setSays('') }}><span className="stand"><ItemIcon id={`tree-${kind}-sapling`} size={40} hidden /></span><b>Plant</b><small>{WOODS.find(w => w.id === kind)!.name}</small></button>
      : isRipe(t) ? <button key={i} className={`plot ripe ${t.age}`} aria-label={`Fell the ${t.age} ${t.kind.name.toLowerCase()}, plot ${i + 1}, ${BLOWS - (blow.i === i ? blow.n : 0)} blows`} onClick={e => chop(i, e.currentTarget)}>{t.mixed && <em>+{Math.round((TUNING.grove.mixed - 1) * 100)}%</em>}<span className="stand"><ItemIcon id={`tree-${t.kind.id}-${t.age}`} size={SIZE[t.age]} /></span><b>{t.age === 'ancient' ? 'Ancient' : 'Ripe'}</b><small className="blows" aria-hidden>{Array.from({ length: BLOWS }, (_, n) => <i key={n} className={blow.i === i && n < blow.n ? 'on' : ''} />)}</small></button>
        : <div key={i} className="plot" role="img" aria-label={`${t.kind.name}, plot ${i + 1}, ripe in ${days(t.days)}`}>{t.mixed && <em>+{Math.round((TUNING.grove.mixed - 1) * 100)}%</em>}<span className="stand"><ItemIcon id={`tree-${t.kind.id}-${t.age}`} size={SIZE[t.age]} /></span><b>{days(t.days)}</b><small>{Math.floor(t.rings)} of {t.kind.rings} rings</small></div>)}
      {more && <div className="plot shut"><span className="stand"><ItemIcon id="lock" size={34} /></span><b>Level {more}</b><small>new plot</small></div>}</div>
    <p className="says" role="status">{says}</p>
    {ripe + empty > 0 && <div className="prow"><PixelButton onClick={() => { play(x => tend(gather(x, d))); setSays('') }}>{ripe ? 'Fell and plant for me' : 'Plant for me'}</PixelButton></div>}
    <h2>What you plant</h2>
    <div className="woods" role="radiogroup" aria-label="What you plant">{WOODS.map(w => { const can = canPlant(f, w.id); return <button key={w.id} role="radio" aria-checked={kind === w.id} disabled={!can} onClick={() => setKind(w.id)}><ItemIcon id={can ? `tree-${w.id}-ripe` : 'lock'} size={44} /><b>{w.name}</b><small>{can ? days(w.rings) : `Level ${w.opens}`}</small><span><ItemIcon id="heartwood" size={18} />{w.heart}</span></button> })}</div>
  </section>
}
