import { useRef, useState } from 'react'
import { ChevronsDown } from 'lucide-react'
import { Ask, Gives, Hint } from '../../components/Hint'
import { burst, flash, party, punch } from '../../components/juice'
import { today } from '../../lib/dates'
import { gather } from '../rules/layers'
import { descend, digAll, digView, SIDE, stoneLevel, STONES, stonesFor, strike } from '../rules/mine'
import { TUNING } from '../rules/tuning'
import type { Game } from '../rules/types'
import { ItemIcon, PixelButton } from './bits'
import { play } from './useGame'

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`, ATTR = { str: 'Strength', agi: 'Agility', sta: 'Stamina', int: 'Intellect', spi: 'Spirit' }
const FOUND = { rock: 'Bare rock', vein: 'A vein of ore', geode: 'A geode', down: 'The way down' }

/** The floor he is digging, block by block. */
export function MineFace({ g }: { g: Game }) {
  const d = today(), v = digView(gather(g, d)), ref = useRef<HTMLDivElement>(null), [says, setSays] = useState(''); if (!v) return null
  const hit = (i: number, el: Element) => {
    const f = gather(g, d), n = strike(f, i); if (n === g) return
    const s = digView({ ...f, g: n })!.spots[i]; play(x => strike(gather(x, d), i)); punch(el)
    const stone = STONES.find(x => x.attr === s.stone); setSays(stone ? `You found a ${stone.name}` : FOUND[s.block!])
    if (stone) { party(el); burst(el, { n: 22, reach: 110, size: 18, ring: true }) } else if (s.block === 'vein') burst(el, { n: 12, reach: 60 }); else if (s.block === 'down') burst(el, { n: 12, reach: 60, colors: ['#79c9ff', '#eafaff'], ring: true })
  }
  const next = () => { play(descend); flash(ref.current); setSays('') }
  return <section className="craft" ref={ref}>
    <h2><span>{v.vault ? 'Vault, floor' : 'Floor'} {v.floor}</span><Ask say="How digging works" title="Read the rock" tip={<Gives list={[{ art: <span className="clue">2</span>, big: 'Two finds', small: 'hidden right around it' }, { art: <ItemIcon id="draft" size={44} />, big: 'A draft', small: 'the way down is next to it' }, { art: <ItemIcon id="mat-ore" size={44} />, big: `+${pct(TUNING.dig.deeper)}`, small: 'ore with each floor' }]} />} /></h2>
    <div className="gauge"><span className={v.strikes ? 'have' : ''}><ItemIcon id="tool-mine" size={30} />{v.strikes} {v.strikes === 1 ? 'strike' : 'strikes'}</span><span>{v.left ? `${v.left} finds hidden` : 'Nothing left here'}</span></div>
    <div className="rockface" role="group" aria-label={`Floor ${v.floor}`} style={{ gridTemplateColumns: `repeat(${SIDE}, minmax(0, 1fr))` }}>{v.spots.map((s, i) => {
      const where = `row ${Math.floor(i / SIDE) + 1}, block ${i % SIDE + 1}`
      return s.broken ? <div key={i} className={`dug ${s.block}`} role="img" aria-label={`${FOUND[s.block!]}, ${where}, ${s.near} finds near${s.draft ? ', a draft' : ''}`}>
        {s.block === 'vein' && <ItemIcon id="mat-ore" size={38} />}{s.block === 'geode' && <ItemIcon id={`stone-${s.stone}`} size={42} />}{s.block === 'down' && <ItemIcon id="way" size={44} />}
        {s.near > 0 && <b className="clue">{s.near}</b>}{s.draft && <i><ItemIcon id="draft" size={20} /></i>}</div>
        : <button key={i} className={`block b${(i * 7 + v.floor) % 4}`} aria-label={`Break ${where}`} disabled={!v.strikes} onClick={e => hit(i, e.currentTarget)} />
    })}</div>
    <p className="says" role="status">{says || (v.strikes ? '' : 'Your habits bring new strikes')}</p>
    <div className="prow">{v.way && <PixelButton main onClick={next}><ChevronsDown size={20} />Go down</PixelButton>}{v.strikes > 0 && <PixelButton onClick={() => { play(x => digAll(gather(x, d))); setSays('') }}>Dig for me</PixelButton>}</div>
    <h2><ItemIcon id="geode" size={28} />Stones</h2>
    <div className="finds five">{STONES.map(s => { const n = g.dig?.stones[s.attr] ?? 0, l = stoneLevel(n), left = stonesFor(l + 1) - n; return <Hint key={s.attr} className={n ? 'has' : ''} say={`${s.name}, level ${l}`} title={s.name} tip={<Gives list={[{ art: <ItemIcon id={`stone-${s.attr}`} size={56} hidden={!n} />, big: `+${pct(l * TUNING.dig.stone)}`, small: ATTR[s.attr] }, { art: <ItemIcon id="geode" size={48} />, big: `${left} more`, small: `for +${pct((l + 1) * TUNING.dig.stone)}` }]} />}><ItemIcon id={`stone-${s.attr}`} size={42} hidden={!n} /><small>{l ? `+${pct(l * TUNING.dig.stone)}` : '–'}</small></Hint> })}</div>
  </section>
}
