import { useEffect, useRef, useState } from 'react'
import { ChevronsDown } from 'lucide-react'
import { Ask, Gives, Hint } from '../../components/Hint'
import { burst, flash, party, punch } from '../../components/juice'
import { today } from '../../lib/dates'
import { gather } from '../rules/layers'
import { descend, digAll, digView, SIDE, stoneLevel, STONES, stonesFor, strike } from '../rules/mine'
import { TUNING } from '../rules/tuning'
import type { Game } from '../rules/types'
import { ItemIcon, PixelButton, rockOf } from './bits'
import { play } from './useGame'
import { pieceOf } from '../rules/chase'
import { STAT } from '../rules/stats'
import { pct, tr } from '../../lib/words'
import { sfx, soon } from '../../lib/sound'

const FOUND = { rock: tr('Bare rock'), vein: tr('A vein of ore'), geode: tr('A geode'), down: tr('The way down'), piece: tr('A piece of something old') }

/** The floor he is digging, block by block. */
export function MineFace({ g, spot }: { g: Game; spot: number }) {
  useEffect(() => soon('pick', 'crumble', 'gem', 'coin', 'gate', 'found-1', 'found-2'), [])
  const d = today(), v = digView(gather(g, d)), ref = useRef<HTMLDivElement>(null), [says, setSays] = useState(''); if (!v) return null
  const hit = (i: number, el: Element) => {
    const f = gather(g, d), n = strike(f, i); if (n === g) return
    const s = digView({ ...f, g: n })!.spots[i]; play(x => strike(gather(x, d), i)); punch(el); sfx('pick'); sfx('crumble', { wait: .1, vol: .7 })
    const stone = STONES.find(x => x.attr === s.stone); setSays(stone ? tr('You found a {stone}', { stone: stone.name }) : FOUND[s.block!])
    if (stone) { sfx('gem', { wait: .2 }); party(el); burst(el, { n: 22, reach: 110, size: 18, ring: true }) } else if (s.block === 'piece') { sfx('found-2', { wait: .2 }); party(el); burst(el, { n: 20, reach: 100, size: 16, ring: true }); setSays(tr('A piece: {what}', { what: pieceOf(n.dig!.pieces!, true)!.name })) } else if (s.block === 'vein') { sfx('coin', { wait: .18 }); burst(el, { n: 12, reach: 60 }) } else if (s.block === 'down') sfx('found-1', { wait: .2 }), burst(el, { n: 12, reach: 60, colors: ['#79c9ff', '#eafaff'], ring: true })
  }
  const next = () => { sfx('gate', { rate: .8 }); play(descend); flash(ref.current); setSays('') }
  return <section className="craft" ref={ref}>
    <h2><span>{v.vault ? tr('Vault, floor {n}', { n: v.floor }) : tr('Floor {n}', { n: v.floor })}</span><Ask say={tr('How digging works')} title={tr('What the signs mean')} tip={<Gives list={[{ art: <span className="around">{Array.from({ length: 9 }, (_, i) => <i key={i} className={i === 4 ? 'mid' : i === 2 || i === 3 ? 'hit' : ''}>{i === 4 && 2}</i>)}</span>, big: tr('Two finds'), small: tr('are hidden in the blocks around it') }, { art: <ItemIcon id="draft" size={44} />, big: tr('A breeze'), small: tr('the way down is in a block next to it') }, { art: <ItemIcon id="mat-ore" size={44} />, big: `+${pct(TUNING.dig.deeper)}`, small: tr('more ore on each deeper floor') }]} />} /></h2>
    <div className="gauge"><span className={v.strikes ? 'have' : ''}><ItemIcon id="tool-mine" size={30} />{tr('{n} strike|{n} strikes', { n: v.strikes })}</span><span>{v.left ? tr('{n} find hidden|{n} finds hidden', { n: v.left }) : tr('Nothing left here')}</span></div>
    <div className="rockface" role="group" aria-label={tr('Floor {n}', { n: v.floor })} style={{ gridTemplateColumns: `repeat(${SIDE}, minmax(0, 1fr))`, '--rock': `url(${rockOf(spot)})` } as React.CSSProperties}>{v.spots.map((s, i) => {
      const where = tr('row {n}, block {k}', { n: Math.floor(i / SIDE) + 1, k: i % SIDE + 1 })
      return s.broken ? <div key={i} className={`dug ${s.block}`} role="img" aria-label={[FOUND[s.block!], where, tr('{n} find near|{n} finds near', { n: s.near }), s.draft && tr('a draft')].filter(Boolean).join(', ')}>
        {s.block === 'vein' && <ItemIcon id="mat-ore" size={38} />}{s.block === 'geode' && <ItemIcon id={`stone-${s.stone}`} size={42} />}{s.block === 'down' && <ItemIcon id="way" size={44} />}{s.block === 'piece' && <ItemIcon id={pieceOf(g.dig?.pieces ?? 1, true)?.id ?? 'geode'} size={46} />}
        {s.near > 0 && <b className="clue">{s.near}</b>}{s.draft && <i><ItemIcon id="draft" size={20} /></i>}</div>
        : <button key={i} className={`block b${(i * 7 + v.floor) % 4}${s.lit ? ' lit' : ''}`} aria-label={tr('Break {where}', { where }) + (s.lit ? `, ${tr('something glimmers')}` : '')} disabled={!v.strikes} onClick={e => hit(i, e.currentTarget)} />
    })}</div>
    <p className="says" role="status">{says || (v.strikes ? '' : tr('Your habits bring new strikes'))}</p>
    <div className="prow">{v.way && <PixelButton main onClick={next}><ChevronsDown size={20} />{tr('Go down')}</PixelButton>}{v.strikes > 0 && <PixelButton onClick={() => { for (let i = 0; i < 3; i++) sfx('pick', { wait: i * .16 }); sfx('crumble', { wait: .5 }); play(x => digAll(gather(x, d))); setSays('') }}>{tr('Dig for me')}</PixelButton>}</div>
    <h2><ItemIcon id="geode" size={28} />{tr('Stones')}</h2>
    <div className="finds five">{STONES.map(s => { const n = g.dig?.stones[s.attr] ?? 0, l = stoneLevel(n), left = stonesFor(l + 1) - n; return <Hint key={s.attr} className={n ? 'has' : ''} say={tr('{what}, level {n}', { what: s.name, n: l })} title={s.name} tip={<Gives list={[{ art: <ItemIcon id={`stone-${s.attr}`} size={56} hidden={!n} />, big: `+${pct(l * TUNING.dig.stone)}`, small: STAT[s.attr] }, { art: <ItemIcon id="geode" size={48} />, big: tr('{n} more', { n: left }), small: tr('for +{p}', { p: pct((l + 1) * TUNING.dig.stone) }) }]} />}><ItemIcon id={`stone-${s.attr}`} size={42} hidden={!n} /><small>{l ? `+${pct(l * TUNING.dig.stone)}` : '–'}</small></Hint> })}</div>
  </section>
}
