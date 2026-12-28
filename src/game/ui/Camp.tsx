import { useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { Hint } from '../../components/Hint'
import { HabitIcon } from '../../components/ui'
import { TUNING } from '../rules/tuning'
import { Bar, Chest, Coin, ItemIcon, RealmArt, tint } from './bits'
import { chestAt, ChestTip, type Feature, FEATURES, HowItWorks, LevelTip, PowerTip, RestedTip } from './Features'
import { Stage } from './Stage'
import { useArt, useToday } from './useGame'

/** Something can be opened or bought right now. */
export function GameDot({ s }: { s: State }) { const { v } = useToday(s); return v.rewards.length || Object.values(v.ready).some(Boolean) ? <i className="ping" role="img" aria-label="Something is ready" /> : null }
/** A daily chest waits in the store. */
export function StoreDot({ s }: { s: State }) { return useToday(s).daily.length ? <i className="ping" role="img" aria-label="A chest is ready" /> : null }

/** The game's own front page: the fight, what habits brought in, and a tile for every feature. */
export function Camp({ s, go }: { s: State; go: Go }) {
  const { g, v, now } = useToday(s, true), art = useArt(), [help, setHelp] = useState(false), shut = (id: string) => id === 'trades' ? !v.trades.some(t => t.open) : v.layers.find(l => l.id === id && !l.open), next = v.layers.filter(l => !l.open).sort((a, b) => a.opens - b.opens)[0]
  const tile = (f: Feature) => { const badge = f.badge?.(g, v, now), ready = v.ready[f.id]; return <button key={f.id} onClick={() => go(f.id as 'gear')} aria-label={f.name + (ready ? ', ready' : '')}>{f.icon === 'realm' ? <span className="porthole"><RealmArt i={v.realm} /></span> : f.icon.startsWith('tab-') ? <HabitIcon name={f.icon} size={46} /> : <ItemIcon id={f.icon} size={46} />}<b>{f.name}</b>{badge ? <em className={ready ? 'gold' : ''}>{badge}</em> : ready && <i className="ping" />}</button> }
  const group = (id: Feature['group'], title: string, icon: ReactNode, end?: ReactNode) => <section><h2>{icon}{title}</h2><div className="gtiles">{FEATURES.filter(f => f.group === id && !shut(f.id)).map(tile)}{end}</div></section>
  return <div className="game camp" style={tint(art, v.realm)}>
    <Stage s={s} tip={<PowerTip v={v} />} />
    <section><h2><HabitIcon name="tab-habits" size={28} />Fed by your habits<button className="ask" aria-label="How it works" onClick={() => setHelp(true)}>?</button></h2>
      <div className="fed">
        <Hint say={`Level ${v.level}, ${v.into} of ${v.need} XP`} title={`Level ${v.level + 1} brings`} tip={<LevelTip v={v} />}><span><HabitIcon name="star" size={26} /><b>{v.into}/{v.need}</b></span><Bar kind="wave" value={v.into} max={v.need} label="XP" /></Hint>
        <Hint say={`Rested, ${v.flame} of ${TUNING.flame.max}`} title="Rested" tip={<RestedTip v={v} />}><span><HabitIcon name="tab-today" size={26} /><b>{v.flame} of {TUNING.flame.max}</b></span><i className="dots" aria-hidden>{Array.from({ length: TUNING.flame.max }, (_, i) => <i key={i} className={i < v.flame ? 'on' : ''} />)}</i></Hint>
        <Hint say={`Next chest, ${chestAt(v)}%`} title="Next chest" tip={<ChestTip v={v} />}><span><Chest grade="chest" size={27} /><b>{chestAt(v)}%</b></span><Bar kind="wave" value={chestAt(v)} max={100} label="Next chest" /></Hint>
      </div></section>
    {group('upgrade', 'Upgrade', <Coin size={24} />)}
    {group('explore', 'Explore', <ItemIcon id="relic-tooth" size={28} />, next && <Hint className="shut" say={`${next.name}, opens at wave ${next.opens}`} title={next.name} tip={<div className="opens"><b>Wave {next.opens}</b><Bar kind="wave" value={v.wave} max={next.opens} label="Way there" /><small>You are at wave {v.wave}</small></div>}><ItemIcon id="lock" size={46} /><b>Wave {next.opens}</b></Hint>)}
    {help && <HowItWorks s={s} v={v} onClose={() => setHelp(false)} />}
  </div>
}
