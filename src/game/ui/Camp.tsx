import { packsFor } from '../rules/invite'
import { useNews } from '../../lib/news'
import { Waiting } from './Invite'
import { useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { Gives, Hint } from '../../components/Hint'
import { HabitIcon } from '../../components/ui'
import { Glyph } from '../../components/Glyph'
import { isOpen } from '../rules/chapters'
import { monday } from '../rules/rivals'
import { themeOf } from '../rules/weekly'
import { today } from '../../lib/dates'
import { TUNING } from '../rules/tuning'
import type { View } from '../rules/types'
import { Bar, Chest, Coin, ItemIcon, RealmArt, tint } from './bits'
import { chestAt, ChestTip, type Feature, FEATURES, HowItWorks, LevelTip, RestedTip } from './Features'
import { Stage } from './Stage'
import { useArt, useToday } from './useGame'
import { pct, tr } from '../../lib/words'

/** Something can be opened or bought right now. */
export function GameDot({ s }: { s: State }) { const { g, v, daily } = useToday(s), { friends } = useNews(); return packsFor(g, friends).length || v.rewards.length || daily.length || Object.values(v.ready).some(Boolean) ? <i className="ping" role="img" aria-label={tr('Something is ready')} /> : null }
export const face = (f: Feature, v: View) => f.icon === 'realm' ? <span className="porthole"><RealmArt i={v.realm} /></span> : f.icon === 'sigil' ? <ItemIcon id={`sigil-${themeOf(monday(today())).id}`} size={46} /> : f.icon === 'daily' ? <Chest grade="daily" size={52} /> : f.icon.startsWith('tab-') ? <HabitIcon name={f.icon} size={46} /> : <ItemIcon id={f.icon} size={46} />
type Later = { name: string; wave?: number; days?: number }
/** What a feature waits for: a wave, or full days of habits. */
export const opening = (f: Feature) => f.opens ? { wave: TUNING.opens[f.opens] } : { days: f.days }
export const opensAt = (o: Omit<Later, 'name'>) => o.wave ? tr('Wave {n}', { n: o.wave }) : tr('{n} full day|{n} full days', { n: o.days! })
/** Something still to come: what it is, the wave or the day that opens it, and how far that is. */
export function Locked({ v, what: o, brings, className, children }: { v: View; what: Later; brings?: Feature['brings']; className: string; children: ReactNode }) {
  const at = opensAt(o)
  return <Hint className={className} say={o.wave ? tr('{what}, opens at wave {n}', { what: o.name, n: o.wave }) : `${o.name}, ${at}`} title={o.name} tip={<div className="opens"><b>{at}</b><Bar kind="wave" value={o.wave ? v.best : v.full} max={o.wave ?? o.days!} label={tr('Way there')} /><small>{o.wave ? tr('You are at wave {n}', { n: v.wave }) : tr('{n} full day so far|{n} full days so far', { n: Math.floor(v.full) })}</small>{brings && <Gives list={brings()} />}</div>}>{children}</Hint>
}
/** The game's own front page: the fight, what habits brought in, and a tile for every feature. */
export function Camp({ s, go }: { s: State; go: Go }) {
  const { g, v, now, daily } = useToday(s, true), art = useArt(), [help, setHelp] = useState(false), packs = packsFor(g, useNews().friends), next = v.next && !FEATURES.some(f => f.opens === v.next!.id) ? v.next : null
  const locked = (o: { id: string; name: string; wave?: number; days?: number }, art?: ReactNode, brings?: Feature['brings']) => <Locked key={o.id} v={v} what={o} brings={brings} className="shut">{art ? <span className="behind">{art}<ItemIcon id="lock" size={28} /></span> : <ItemIcon id="lock" size={46} />}<b>{o.name}</b><small>{opensAt(o)}</small></Locked>
  const tile = (f: Feature) => { if (!isOpen(g, f.opens ?? f.id)) return locked({ id: f.id, name: f.name, ...opening(f) }, face(f, v), f.brings); const badge = f.badge?.(g, v, now), ready = f.id === 'daily' ? daily.length > 0 : f.id === 'invite' ? packs.length > 0 : v.ready[f.id]; return <button key={f.id} onClick={() => go(f.id as 'gear')} aria-label={ready ? tr('{what}, ready', { what: f.name }) : f.name}>{face(f, v)}<b>{f.name}</b>{badge ? <em className={ready ? 'gold' : ''}>{badge}</em> : ready && <i className="ping" />}</button> }
  const group = (id: Feature['group'], title: string, icon: ReactNode, end?: ReactNode) => <section><h2>{icon}{title}</h2><div className="gtiles">{FEATURES.filter(f => f.group === id).map(tile)}{end}</div></section>
  return <div className="game camp" style={tint(art, v.realm)}>
    <header className="top only-phone"><div><h1>{tr('Game')}</h1></div><button className="icon-btn" aria-label={tr('Settings')} onClick={() => go('settings', 'hero')}><Glyph name="settings" /></button></header>
    <Stage s={s} camp onHero={() => go('stats')} />
    {v.pets.some(p => p.fresh) && <button className="follows" onClick={() => go('pets')}><ItemIcon id="layer-pets" size={46} />{tr('Something has followed you home')}</button>}
    <Waiting go={go} />
    <section><h2><HabitIcon name="tab-habits" size={28} />{tr('Fed by your habits')}<button className="ask" aria-label={tr('How it works')} onClick={() => setHelp(true)}>?</button></h2>
      <div className="fed">
        <Hint say={tr('Level {n}, {into} of {need} XP', { n: v.level, into: v.into, need: v.need })} title={tr('Level {n} brings', { n: v.level + 1 })} tip={<LevelTip v={v} />}><span><HabitIcon name="star" size={26} /><b>{v.into}/{v.need}</b></span><Bar kind="wave" value={v.into} max={v.need} label={tr('XP')} /></Hint>
        <Hint say={tr('Rested, {n} of {max}', { n: v.flame, max: TUNING.flame.max })} title={tr('Rested')} tip={<RestedTip v={v} />}><span><HabitIcon name="tab-today" size={26} /><b>{v.flame}/{TUNING.flame.max}</b></span><i className="dots" aria-hidden>{Array.from({ length: TUNING.flame.max }, (_, i) => <i key={i} className={i < v.flame ? 'on' : ''} />)}</i></Hint>
        <Hint say={tr('Next chest, {p}', { p: pct(chestAt(v) / 100) })} title={tr('Next chest')} tip={<ChestTip v={v} />}><span><Chest grade="chest" size={27} /><b>{pct(chestAt(v) / 100)}</b></span><Bar kind="wave" value={chestAt(v)} max={100} label={tr('Next chest')} /></Hint>
      </div></section>
    {group('upgrade', tr('Upgrade'), <Coin size={24} />)}
    {group('explore', tr('Explore'), <ItemIcon id="relic-tooth" size={28} />, next && locked(next))}
    {help && <HowItWorks s={s} v={v} onClose={() => setHelp(false)} />}
  </div>
}
