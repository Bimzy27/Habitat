import { useEffect, useState } from 'react'
import { Ask, Gives } from '../../components/Hint'
import { burst, party, punch } from '../../components/juice'
import { today } from '../../lib/dates'
import { gather } from '../rules/layers'
import { canPlant, fell, isRipe, nextPlot, plant, plotsOf, tend, treeView, WOODS, type WoodId } from '../rules/grove'
import { mixedBy } from '../rules/jewels'
import { TUNING } from '../rules/tuning'
import type { Game } from '../rules/types'
import { ItemIcon, PixelButton, plain } from './bits'
import { play } from './useGame'
import { low, pct, spell, tr } from '../../lib/words'
import { sfx, soon } from '../../lib/sound'

const BLOWS = 3, SIZE = { sapling: 40, young: 54, ripe: 70, ancient: 80 }, days = (n: number) => spell(n, 'day')
/** The trees that stand, and what to plant where nothing does. */
export function GroveField({ g }: { g: Game }) {
  useEffect(() => soon('axe', 'timber', 'plant', 'found-3'), [])
  const d = today(), f = gather(g, d), room = plotsOf(f), more = nextPlot(f), [kind, setKind] = useState<WoodId>('birch'), [blow, setBlow] = useState({ i: -1, n: 0 }), [says, setSays] = useState(''), MIXED = pct(mixedBy(g) - 1, 0); if (!g.grove) return null
  const trees = Array.from({ length: room }, (_, i) => treeView(f, i)), ripe = trees.filter(isRipe).length, empty = trees.filter(t => !t).length
  /** Three blows fell a tree, so nobody loses a tree that should have grown older to one stray tap. */
  const chop = (i: number, el: Element) => {
    const n = blow.i === i ? blow.n + 1 : 1; punch(el, 1.08); sfx('axe'); burst(el, { n: 6, reach: 40, colors: ['#d8a468', '#7a4626', '#f0c070'], size: 11 }); if (n < BLOWS) return setBlow({ i, n })
    const t = trees[i]!; setBlow({ i: -1, n: 0 }); play(x => fell(gather(x, d), i)); sfx('timber', { wait: .08 }); burst(el, { n: 20, reach: 100, ring: true }); if (t.age === 'ancient') { party(el); sfx('found-3', { wait: 1 }) } setSays(t.age === 'ancient' ? tr('An ancient {tree} is down, with {n} heartwood', { tree: low(t.kind.name), n: t.heart }) : tr('A ripe {tree} is down, with {n} heartwood', { tree: low(t.kind.name), n: t.heart }))
  }
  return <section className="craft">
    <h2><span>{tr('Your grove')}</span><Ask say={tr('How the grove works')} title={tr('How trees grow')} tip={<Gives list={[{ art: <ItemIcon id="tree-oak-ripe" size={44} />, big: tr('1 ring'), small: tr('for each full day of habits') }, { art: <ItemIcon id="tree-oak-ancient" size={48} />, big: `x${TUNING.grove.ancientHeart}`, small: tr('heartwood from ancient trees') }, { art: <span className="pair2"><ItemIcon id="tree-birch-ripe" size={34} /><ItemIcon id="tree-iron-ripe" size={34} /></span>, big: `+${MIXED}`, small: tr('timber next to a different kind of tree') }]} />} /></h2>
    <div className="plots">{trees.map((t, i) => !t ? <button key={i} className="plot bare" aria-label={tr('Plant here, plot {n}', { n: i + 1 })} onClick={e => { sfx('plant'); burst(e.currentTarget, { n: 8, reach: 44, colors: ['#a4ee6c', '#5a9a34'] }); play(x => plant(gather(x, d), i, kind)); setSays('') }}><span className="stand"><img className="soil" src={plain('soil')} alt="" /><ItemIcon id={`tree-${kind}-sapling`} size={40} hidden /></span><b>{tr('Plant')}</b><small>{WOODS.find(w => w.id === kind)!.name}</small></button>
      : isRipe(t) ? <button key={i} className={`plot ripe ${t.age}`} aria-label={t.age === 'ancient' ? tr('Fell the ancient {tree}, plot {n}, {k} blows', { tree: low(t.kind.name), n: i + 1, k: BLOWS - (blow.i === i ? blow.n : 0) }) : tr('Fell the ripe {tree}, plot {n}, {k} blows', { tree: low(t.kind.name), n: i + 1, k: BLOWS - (blow.i === i ? blow.n : 0) })} onClick={e => chop(i, e.currentTarget)}>{t.mixed && <em>+{MIXED}</em>}<span className="stand"><img className="soil" src={plain('soil')} alt="" /><ItemIcon id={`tree-${t.kind.id}-${t.age}`} size={SIZE[t.age]} /></span><b>{t.age === 'ancient' ? tr('Ancient') : tr('Ripe')}</b><small className="blows" aria-hidden>{Array.from({ length: BLOWS }, (_, n) => <i key={n} className={blow.i === i && n < blow.n ? 'on' : ''} />)}</small></button>
        : <div key={i} className="plot" role="img" aria-label={tr('{tree}, plot {n}, ripe in {days}', { tree: t.kind.name, n: i + 1, days: days(t.days) })}>{t.mixed && <em>+{MIXED}</em>}<span className="stand"><img className="soil" src={plain('soil')} alt="" /><ItemIcon id={`tree-${t.kind.id}-${t.age}`} size={SIZE[t.age]} /></span><b>{days(t.days)}</b><small>{tr('{n} of {max} rings', { n: Math.floor(t.rings), max: t.kind.rings })}</small></div>)}
      {more && <div className="plot shut"><span className="stand"><ItemIcon id="lock" size={34} /></span><b>{tr('Level {n}', { n: more })}</b><small>{tr('new plot')}</small></div>}</div>
    <p className="says" role="status">{says}</p>
    {ripe + empty > 0 && <div className="prow"><PixelButton onClick={() => { if (ripe) { sfx('axe'); sfx('timber', { wait: .2 }) } sfx('plant', { wait: ripe ? 1.4 : 0 }); play(x => tend(gather(x, d))); setSays('') }}>{ripe ? tr('Fell and plant for me') : tr('Plant for me')}</PixelButton></div>}
    <h2>{tr('What you plant')}</h2>
    <div className="woods" role="radiogroup" aria-label={tr('What you plant')}>{WOODS.map(w => { const can = canPlant(f, w.id); return <button key={w.id} role="radio" aria-checked={kind === w.id} disabled={!can} onClick={() => setKind(w.id)}><ItemIcon id={can ? `tree-${w.id}-ripe` : 'lock'} size={44} /><b>{w.name}</b><small>{can ? days(w.rings) : tr('Level {n}', { n: w.opens })}</small><span><ItemIcon id="heartwood" size={18} />{w.heart}</span></button> })}</div>
  </section>
}
