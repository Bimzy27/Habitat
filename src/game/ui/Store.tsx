import { useMemo, useState } from 'react'
import type { State } from '../../lib/types'
import { addDays, fmt, today } from '../../lib/dates'
import { labelled } from '../../lib/lab'
import { uid } from '../../lib/store'
import { Ask, Gives } from '../../components/Hint'
import { Pick, Sheet, toast } from '../../components/ui'
import { buy, canBuy, lead, pause, pauseDays, pausedTo, rescue, toBig, tokensOf, type Token, useShields } from '../rules/purse'
import { deedsOn } from '../rules/signals'
import { TUNING as T } from '../rules/tuning'
import type { Game, Reward } from '../rules/types'
import { Bar, Chest, Gem, ItemIcon, PixelButton } from './bits'
import { Rewards } from './Rewards'
import { play, useToday } from './useGame'
import './store.css'

const name = (d: string) => d === today() ? 'today' : d === addDays(today(), 1) ? 'tomorrow' : d === addDays(today(), -1) ? 'yesterday' : fmt(d, { weekday: 'long' })
const until = (s: State) => { const p = pausedTo(s.game, today()); return p && (p.from > today() ? `Paused from ${name(p.from)} to ${name(p.to)}` : `Paused until the end of ${name(p.to)}`) }
/** What a habit's facts are made of. The fight moves every second and has no say in a streak. */
const facts = (s: State) => [s.habits, s.logs, s.workouts, s.foods, s.daily, s.appUsage, s.game.guards, s.game.start, today()]

/** Choosing when a pause starts, and what it does. The one place that spends one. */
function PauseSheet({ s, onClose }: { s: State; onClose: () => void }) {
  const [from, setFrom] = useState<'0' | '1'>('0'), start = addDays(today(), +from), days = pauseDays(start)
  return <Sheet title="Pause your streaks" onClose={onClose} foot={<div className="game"><PixelButton main onClick={() => { play(g => pause(g, start)); toast(`Your streaks are safe until the end of ${name(days[days.length - 1])}`); onClose() }}><ItemIcon id="pause" size={30} />Use 1 pause</PixelButton></div>}>
    <Pick label="Starts" value={from} options={[{ v: '0', label: 'From today' }, { v: '1', label: 'From tomorrow' }]} onChange={setFrom} />
    <Gives list={days.map(d => ({ art: <ItemIcon id="pause" size={46} />, big: fmt(d, { weekday: 'short' }), small: fmt(d, { day: 'numeric', month: 'short' }) }))} />
    <p className="note">Nothing you miss on these days breaks a streak, and reminders stay quiet. Habits you do still count.</p>
  </Sheet>
}

const GOODS: { t: Token; name: string; says: string }[] = [{ t: 'shield', name: 'Streak shield', says: 'Saves 1 missed day' }, { t: 'pause', name: 'Streak pause', says: `Holds every streak for ${T.pause.days} days` }]
/** The tab says what is coming, and nothing can be tapped. When it opens (TUNING.shop), what is for sale goes here. */
export const Store = () => <div className="panel soon"><ItemIcon id="gem" size={132} /><h2>Coming soon</h2><p>Your gems are safe until it opens. A daily chest for finishing every habit brings more.</p></div>

/** The daily chest, and what a streak earns to protect itself. Nothing here gives Power, and a chest is never for sale. */
export function Daily({ s, g }: { s: State; g: Game }) {
  const { daily, v } = useToday(s), [list, setList] = useState<Reward[] | null>(null), [ask, setAsk] = useState(false), long = useMemo(() => lead(s, today()), facts(s)), paused = until(s)
  const asked = deedsOn(s, today()).filter(d => d.part >= 1 || !d.free), did = asked.filter(d => d.part >= 1).length, step = T.gems.every - toBig(g), got = !!g.loot[`daily-${today()}`]
  return <>
    <div className="panel daily">
      <Chest grade="daily" size={118} />
      <div><h2>Daily chest</h2>
        {daily.length > 0 ? <PixelButton main spark onClick={() => setList(daily)}>{daily.length > 1 ? `Open ${daily.length} chests` : 'Open'}</PixelButton>
          : got ? <p>Opened. The next one is for tomorrow’s habits.</p> : <><p>{asked.length ? 'Finish every habit of today' : 'No habits are planned today'}</p>{asked.length > 0 && <div className="barnum"><Bar kind="wave" value={did} max={asked.length} label={`${did} of ${asked.length} habits done`} /><small>{did}/{asked.length}</small></div>}</>}</div>
      <ol className="seven" aria-label={`Big chest in ${toBig(g)}`}>{Array.from({ length: T.gems.every }, (_, i) => <li key={i} className={(i < step ? 'on' : '') + (i === T.gems.every - 1 ? ' big' : '')}><Gem size={i === T.gems.every - 1 ? 26 : 18} /><small>{i === T.gems.every - 1 ? T.gems.big : T.gems.daily}</small></li>)}</ol>
    </div>
    <h2>Keep your streak<Ask say="What tokens do" title="They save streaks, nothing else" tip={<><Gives list={[{ art: <ItemIcon id="shield" size={46} />, big: `${T.shield.every} days`, small: 'in a row earn a shield' }, { art: <ItemIcon id="pause" size={46} />, big: `${T.pause.every} days`, small: 'in a row earn a pause' }]} /><p className="tag"><ItemIcon id="lock" size={24} /><span>No Power, no chests, no rank</span></p></>} /></h2>
    <ul className="goods">{GOODS.map(({ t, name, says }) => { const n = tokensOf(g, t), can = canBuy(g, t), every = T[t].every, into = long % every; return <li key={t} className="panel">
      <span className="own"><ItemIcon id={t} size={64} /><b aria-label={`You have ${n}`}>{n}</b></span>
      <div className="wide"><h3>{name}</h3><p>{says}</p><div className="barnum"><Bar kind="wave" value={into} max={every} label={`${into} of ${every} days to the next one`} /><small>{into}/{every} days</small></div></div>
      <div className="prow">{t === 'pause' && (paused ? <span className="wait">{paused}</span> : n > 0 && <PixelButton main onClick={() => setAsk(true)}>Use</PixelButton>)}
        {!T.shop ? null : can === 'full' ? <span className="wait">You carry enough</span> : <PixelButton spark label={`Buy a ${name.toLowerCase()} for ${T[t].price} gems`} disabled={can === 'poor'} onClick={() => play(x => buy(x, t, uid(), Date.now()))}>Buy<Gem />{T[t].price}</PixelButton>}</div>
    </li> })}</ul>
    {ask && <PauseSheet s={s} onClose={() => setAsk(false)} />}
    {list && <Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} />}
  </>
}

const LET = labelled('streakbound-let-go')
const letGo = (): string => { try { return localStorage.getItem(LET) ?? '' } catch { return '' } }
/** Over the habits of today: a daily chest to open, a streak that can still be saved, or the pause that is running. Shows nothing on any other day. */
export function StreakCare({ s }: { s: State }) {
  const { daily, v } = useToday(s), [list, setList] = useState<Reward[] | null>(null)
  return <>{daily.length > 0 && !list && <div className="care" role="status"><Chest grade="daily" size={64} /><div><h2>{daily.length > 1 ? `${daily.length} daily chests` : 'Daily chest'}</h2><p>For finishing every habit</p></div><div className="row"><button className="btn solid" onClick={() => setList(daily)}>Open the daily chest</button></div></div>}
    <Saver s={s} />{list && <div className="game"><Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} /></div>}</>
}
function Saver({ s }: { s: State }) {
  const [gone, setGone] = useState(letGo), r = useMemo(() => rescue(s, today()), facts(s)), n = tokensOf(s.game, 'shield'), key = r?.days.join() ?? '', paused = until(s)
  if (r && key !== gone && n >= r.days.length) {
    const need = r.days.length, when = need === 1 ? name(r.days[0]) : `${need} days`
    return <div className="care" role="status"><ItemIcon id="shield" size={52} />
      <div><h2>Save your {r.streak} {r.unit} streak</h2><p>{r.name} was missed {need === 1 && r.days[0] < addDays(today(), -1) ? 'on ' : ''}{need === 1 ? when : `on ${when}`}. {`This uses ${need} of your ${n} shield${n === 1 ? '' : 's'}.`}</p></div>
      <div className="row"><button className="btn solid" onClick={() => { play(g => useShields(g, r.days)); toast(`Your ${r.streak} ${r.unit} streak goes on`) }}>{`Use ${need === 1 ? 'a shield' : `${need} shields`}`}</button>
        <button className="btn" onClick={() => { try { localStorage.setItem(LET, key) } catch { /* asks again */ } setGone(key) }}>Let it go</button></div></div>
  }
  return paused ? <p className="care calm"><ItemIcon id="pause" size={34} /><b>{paused}</b></p> : null
}
