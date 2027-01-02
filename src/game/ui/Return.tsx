import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { get } from '../../lib/store'
import { labelled } from '../../lib/lab'
import { HabitIcon, Sheet } from '../../components/ui'
import { TOPIC } from '../rules/workshop'
import { coins, inPurse } from '../rules/coin'
import { LAYERS } from '../rules/layers'
import { TRACK } from '../rules/drills'
import { PET, type PetId } from '../rules/pets'
import { cameBack, oneHabit, proud } from '../rules/back'
import { lookOf } from '../rules/wardrobe'
import { AWAY, glimpse, type Glimpse, since } from '../rules/since'
import { TRADE } from '../rules/trades'
import { Chest, Coin, Count, ItemIcon, PixelButton, Portrait, realmStill, span, tint } from './bits'
import { ART } from './Features'
import { useArt, useToday } from './useGame'
import type { Go } from '../../App'
import { locale, num, spell, tr } from '../../lib/words'

// The hero as this device last showed him. It never leaves the device.
const SEEN = labelled('streakbound-last')
const read = (): Glimpse | null => { try { return JSON.parse(localStorage.getItem(SEEN) ?? 'null') } catch { return null } }
const write = () => { try { const g = glimpse(get(), Date.now()); if (g) localStorage.setItem(SEEN, JSON.stringify(g)) } catch { /* only costs the report */ } }
// The page is built anew when the day changes, often in the very moment he comes back, so the open report outlives it here.
let open: Glimpse | null = null
/** For the test lab: a hero that was swapped has no "last time". */
export const forgetLast = () => { open = null; try { localStorage.removeItem(SEEN) } catch { /* nothing to forget */ } }

/** What happened since the app was last open, once per return. quiet: the person came for something else, such as a photo from the widget. */
export function Return({ s, quiet, go }: { s: State; quiet: boolean; go: Go }) {
  const [was, setWas] = useState(open), hush = useRef(quiet); hush.current = quiet
  useEffect(() => {
    const look = () => { const last = read(); if (last && Date.now() - last.at >= AWAY && !hush.current) setWas(open = last); write() }
    look(); const h = setInterval(() => { if (!document.hidden) write() }, 10_000), flip = () => { if (document.hidden) write(); else look() }
    document.addEventListener('visibilitychange', flip); return () => { clearInterval(h); document.removeEventListener('visibilitychange', flip) }
  }, [])
  return was && !quiet ? <Report key={was.at} s={s} was={was} onClose={() => setWas(open = null)} go={go} /> : null
}
const Row = ({ art, name, children }: { art: ReactNode; name: string; children: ReactNode }) => <li><span className="art">{art}</span><b className="wide">{name}</b><em>{children}</em></li>
const Step = ({ by: [a, b] }: { by: [number, number] }) => <><s>{a.toLocaleString(locale)}</s><Count from={a} to={b} /></>
/** For whoever was gone for two days or more: the hero waves, what was reached stays, and one habit is enough. What went down is not held against anybody. */
function Welcome({ s, hours, away }: { s: State; hours: number; away: number }) {
  const { g, v } = useToday(s), art = useArt(), [joy, setJoy] = useState(0), best = proud(s, today()), one = useMemo(() => oneHabit(s, Date.now()), [s.habits, s.logs])
  useEffect(() => { const h = setTimeout(() => setJoy(1), 900); return () => clearTimeout(h) }, [])
  return <div className="game itemview welcome-back" style={tint(art, v.realm)}>
    <Portrait className="big-hero" worn={lookOf(g)} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} cheer={joy} />
    <ul className="rows">
      {best.map(({ h, k }) => <Row key={h.id} art={<HabitIcon name={h.icon} size={34} />} name={h.name}>{k.current > 2 ? spell(k.current, k.unit) : tr('Best {n}', { n: k.best })}</Row>)}
      {one && <Row art={<HabitIcon name="star" size={34} />} name={tr('One habit today')}><i className="teal">{one.times >= 1.05 ? tr('Power x{n}', { n: num(one.times, 1) }) : tr('+{n} wave|+{n} waves', { n: one.waves })}</i></Row>}
    </ul>
    {hours > away && <p>{tr('Your hero fought for {n} hours, then waited for you.', { n: Math.round(away) })}</p>}
  </div>
}
function Report({ s, was, onClose, go }: { s: State; was: Glimpse; onClose: () => void; go: Go }) {
  // It keeps up with what the phone hands in a moment later, such as steps.
  const { v } = useToday(s), art = useArt(), now = glimpse(s, Date.now()), news = now && since(was, now)
  // It stays a welcome while it is open, also when something from those days comes in late.
  const [back] = useState(() => cameBack(s, was, today())), none = !news && !back
  useEffect(() => { if (none) onClose() }, [none]); if (none) return null
  return <Sheet title={back ? tr('Welcome back') : tr('While you were away')} onClose={onClose} foot={<div className="game prow">{back ? <PixelButton main onClick={() => { onClose(); go('home') }}>{tr("Today's habits")}</PixelButton> : <PixelButton main onClick={onClose}>{tr('Carry on')}</PixelButton>}</div>}>
    {back && <Welcome s={s} hours={(Date.now() - was.at) / 3600_000} away={v.away} />}
    {news && <div className="game itemview back" style={tint(art, v.realm)}>
      <header><img src={realmStill(v.realm)} alt="" /><div><small>{span(news.hours * 3600)}</small>{news.wave ? <strong>{tr('+{n} wave|+{n} waves', { n: news.wave[1] - news.wave[0] })}</strong> : <strong>{tr('Wave {n}', { n: now!.wave })}</strong>}{news.wave && <span><Step by={news.wave} /></span>}</div></header>
      <ul className="rows">
        {news.opened.map(id => { const d = TRACK[id.replace(/^drill-/, '')], l = id.startsWith('drill-') ? d : LAYERS.find(x => x.id === id)!; return <Row key={id} art={<ItemIcon id={l === d ? d.icon : ART[id] ?? 'layer-gear'} size={34} />} name={l.name}><i className="new">{tr('New@found')}</i></Row> })}
        {news.level && <Row art={<HabitIcon name="star" size={34} />} name={tr('Level')}><Step by={news.level} /></Row>}
        {news.habits > 0 && <Row art={<HabitIcon name="tab-habits" size={34} />} name={tr('Habits done')}><i className="teal">+{news.habits}</i></Row>}
        {news.power && <Row art={<ItemIcon id="runeblade" size={34} />} name={tr('Power')}><Step by={news.power} /></Row>}
        {news.bosses > 0 && <Row art={<ItemIcon id="relic-tooth" size={34} />} name={tr('Bosses beaten')}>+{news.bosses}</Row>}
        {news.gold > 0 && <Row art={<Coin size={30} />} name={tr('Gold')}>+<Count from={0} to={coins(news.gold)} show={inPurse} /></Row>}
        {news.trades.map(t => <Row key={t.id} art={<ItemIcon id={TRADE[t.id].icon} size={34} />} name={TRADE[t.id].name}>{t.level ? <Step by={t.level} /> : null}{t.stock > 0 && <small>+{t.stock.toLocaleString(locale)} {TRADE[t.id].stuff}</small>}</Row>)}
        {news.study.map(id => <Row key={id} art={<ItemIcon id={TOPIC[id].icon} size={34} />} name={TOPIC[id].name}><Step by={[was.study[id] ?? 0, s.game.study[id] ?? now!.study[id]]} /></Row>)}
        {news.pets.map(p => <Row key={p.id} art={<ItemIcon id={`pet-${p.id}`} size={34} />} name={PET[p.id as PetId].name}><Step by={p.level} /></Row>)}
        {v.rewards.length > 0 && <Row art={<Chest grade={v.rewards[0].grade} size={34} />} name={tr('Chests to open')}>{v.rewards.length}</Row>}
      </ul>
    </div>}</Sheet>
}
