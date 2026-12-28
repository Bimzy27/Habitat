import { useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { Hint } from '../../components/Hint'
import { HabitIcon } from '../../components/ui'
import { isOpen } from '../rules/chapters'
import { TUNING } from '../rules/tuning'
import { Bar, Chest, Coin, ItemIcon, RealmArt, tint } from './bits'
import { chestAt, ChestTip, type Feature, FEATURES, HowItWorks, LevelTip, PowerTip, RestedTip } from './Features'
import { Stage } from './Stage'
import { useArt, useToday } from './useGame'
import { pct, tr } from '../../lib/words'

/** Something can be opened or bought right now. */
export function GameDot({ s }: { s: State }) { const { v, daily } = useToday(s); return v.rewards.length || daily.length || Object.values(v.ready).some(Boolean) ? <i className="ping" role="img" aria-label={tr('Something is ready')} /> : null }
/** The game's own front page: the fight, what habits brought in, and a tile for every feature. */
export function Camp({ s, go }: { s: State; go: Go }) {
  const { g, v, now, daily } = useToday(s, true), art = useArt(), [help, setHelp] = useState(false), shut = (id: string) => id === 'trades' ? !v.trades.some(t => t.open) : id === 'dungeons' ? !isOpen(g, id) : v.layers.find(l => l.id === id && !l.open), next = v.next, at = next?.days ? tr('{n} full day|{n} full days', { n: next.days }) : tr('Wave {n}', { n: next?.wave ?? 0 })
  const tile = (f: Feature) => { const badge = f.badge?.(g, v, now), ready = f.id === 'daily' ? daily.length > 0 : v.ready[f.id]; return <button key={f.id} onClick={() => go(f.id as 'gear')} aria-label={ready ? tr('{what}, ready', { what: f.name }) : f.name}>{f.icon === 'realm' ? <span className="porthole"><RealmArt i={v.realm} /></span> : f.icon === 'daily' ? <Chest grade="daily" size={52} /> : f.icon.startsWith('tab-') ? <HabitIcon name={f.icon} size={46} /> : <ItemIcon id={f.icon} size={46} />}<b>{f.name}</b>{badge ? <em className={ready ? 'gold' : ''}>{badge}</em> : ready && <i className="ping" />}</button> }
  const group = (id: Feature['group'], title: string, icon: ReactNode, end?: ReactNode) => <section><h2>{icon}{title}</h2><div className="gtiles">{FEATURES.filter(f => f.group === id && !shut(f.id)).map(tile)}{end}</div></section>
  return <div className="game camp" style={tint(art, v.realm)}>
    <Stage s={s} tip={<PowerTip v={v} />} />
    <section><h2><HabitIcon name="tab-habits" size={28} />{tr('Fed by your habits')}<button className="ask" aria-label={tr('How it works')} onClick={() => setHelp(true)}>?</button></h2>
      <div className="fed">
        <Hint say={tr('Level {n}, {into} of {need} XP', { n: v.level, into: v.into, need: v.need })} title={tr('Level {n} brings', { n: v.level + 1 })} tip={<LevelTip v={v} />}><span><HabitIcon name="star" size={26} /><b>{v.into}/{v.need}</b></span><Bar kind="wave" value={v.into} max={v.need} label={tr('XP')} /></Hint>
        <Hint say={tr('Rested, {n} of {max}', { n: v.flame, max: TUNING.flame.max })} title={tr('Rested')} tip={<RestedTip v={v} />}><span><HabitIcon name="tab-today" size={26} /><b>{v.flame}/{TUNING.flame.max}</b></span><i className="dots" aria-hidden>{Array.from({ length: TUNING.flame.max }, (_, i) => <i key={i} className={i < v.flame ? 'on' : ''} />)}</i></Hint>
        <Hint say={tr('Next chest, {p}', { p: pct(chestAt(v) / 100) })} title={tr('Next chest')} tip={<ChestTip v={v} />}><span><Chest grade="chest" size={27} /><b>{pct(chestAt(v) / 100)}</b></span><Bar kind="wave" value={chestAt(v)} max={100} label={tr('Next chest')} /></Hint>
      </div></section>
    {group('upgrade', tr('Upgrade'), <Coin size={24} />)}
    {group('explore', tr('Explore'), <ItemIcon id="relic-tooth" size={28} />, next && <Hint className="shut" say={next.wave ? tr('{what}, opens at wave {n}', { what: next.name, n: next.wave }) : `${next.name}, ${at}`} title={next.name} tip={<div className="opens"><b>{at}</b><Bar kind="wave" value={next.wave ? v.best : v.full} max={next.wave ?? next.days!} label={tr('Way there')} /><small>{next.wave ? tr('You are at wave {n}', { n: v.wave }) : tr('{n} full day so far|{n} full days so far', { n: Math.floor(v.full) })}</small></div>}><ItemIcon id="lock" size={46} /><b>{at}</b></Hint>)}
    {help && <HowItWorks s={s} v={v} onClose={() => setHelp(false)} />}
  </div>
}
