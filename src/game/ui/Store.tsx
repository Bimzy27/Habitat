import { useMemo, useState } from 'react'
import type { State } from '../../lib/types'
import { addDays, fmt, today } from '../../lib/dates'
import { uid } from '../../lib/store'
import { Ask, Gives } from '../../components/Hint'
import { Pick, Sheet, toast } from '../../components/ui'
import { askedOf, buy, canBuy, lead, pause, pauseDays, pausedTo, restingTo, toBig, tokensOf, type Token } from '../rules/purse'
import { deedsOn } from '../rules/signals'
import { TUNING as T } from '../rules/tuning'
import type { Game, Reward, View } from '../rules/types'
import { Bar, Chest, Gem, ItemIcon, PixelButton } from './bits'
import { Rewards } from './Rewards'
import { Packs, packsHere } from './Patron'
import type { Go } from '../../App'
import { play, useToday } from './useGame'
import './store.css'
import { spell, tr } from '../../lib/words'

export const dayName = (d: string) => d === today() ? tr('today') : d === addDays(today(), 1) ? tr('tomorrow') : d === addDays(today(), -1) ? tr('yesterday') : d > addDays(today(), 6) ? fmt(d, { day: 'numeric', month: 'long' }) : fmt(d, { weekday: 'long' })
/** The pause or the planned rest that is running or comes next, in words. */
export const until = (s: State) => { const p = pausedTo(s.game, today()), r = restingTo(s.game, today()); if (r && (!p || r.from < p.from)) return r.from > today() ? tr('Rest from {from} to {to}', { from: dayName(r.from), to: dayName(r.to) }) : tr('Resting until the end of {day}', { day: dayName(r.to) }); return p && (p.from > today() ? tr('Paused from {from} to {to}', { from: dayName(p.from), to: dayName(p.to) }) : tr('Paused until the end of {day}', { day: dayName(p.to) })) }
/** What a habit's facts are made of. The fight moves every second and has no say in a streak. */
export const habitFacts = (s: State) => [s.habits, s.logs, s.workouts, s.foods, s.daily, s.appUsage, s.game.guards, s.game.start, today()] as const

/** Choosing when a pause starts, and what it does. The one place that spends one. */
function PauseSheet({ s, onClose }: { s: State; onClose: () => void }) {
  const [from, setFrom] = useState<'0' | '1'>('0'), start = addDays(today(), +from), days = pauseDays(start)
  return <Sheet title={tr('Pause your streaks')} onClose={onClose} foot={<div className="game"><PixelButton main onClick={() => { play(g => pause(g, start)); toast(tr('Your streaks are safe until the end of {day}', { day: dayName(days[days.length - 1]) })); onClose() }}><ItemIcon id="pause" size={30} />{tr('Use 1 pause')}</PixelButton></div>}>
    <Pick label={tr('Starts')} value={from} options={[{ v: '0', label: tr('From today') }, { v: '1', label: tr('From tomorrow') }]} onChange={setFrom} />
    <Gives list={days.map(d => ({ art: <ItemIcon id="pause" size={46} />, big: fmt(d, { weekday: 'short' }), small: fmt(d, { day: 'numeric', month: 'short' }) }))} />
    <p className="note">{tr('Nothing you miss on these days breaks a streak, and reminders stay quiet. Habits you do still count.')}</p>
  </Sheet>
}

const GOODS: { t: Token; name: string; says: string }[] = [{ t: 'shield', name: tr('Streak shield'), says: tr('Saves 1 missed day, starts your skill tree over, or changes your hero between male and female') }, { t: 'pause', name: tr('Streak pause'), says: tr('Holds every streak for {n} days, or changes your people or side', { n: T.pause.days }) }]
/** The tab says what is coming, and nothing can be tapped. Supporter packs take that place once someone has been told of them (Patron.tsx). When gems can be spent (TUNING.shop), what they buy goes here too. */
export const Store = ({ g }: { g: Game }) => packsHere(g) ? <Packs g={g} /> : <div className="panel soon"><ItemIcon id="gem" size={132} /><h2>{tr('Coming soon')}</h2></div>

/** The daily chest, and what a streak earns to protect itself. What is on this page gives no Power, and a chest is never for sale. */
export function Daily({ s, g, v, go }: { s: State; g: Game; v: View; go: Go }) {
  const { daily } = useToday(s), [list, setList] = useState<Reward[] | null>(null), [ask, setAsk] = useState(false), long = useMemo(() => lead(s, today()), habitFacts(s)), paused = until(s)
  const asked = askedOf(deedsOn(s, today())), did = asked.filter(d => d.part >= 1).length, step = T.gems.every - toBig(g), got = !!g.loot[`daily-${today()}`]
  return <>
    <div className="panel daily">
      <Chest grade="daily" size={118} />
      <div><h2>{tr('Daily chest')}</h2>
        {daily.length > 0 ? <PixelButton main spark onClick={() => setList(daily)}>{daily.length > 1 ? tr('Open {n} chest|Open {n} chests', { n: daily.length }) : tr('Open@chest')}</PixelButton>
          : got ? <p>{tr('Opened. The next one is for tomorrow’s habits.')}</p> : <><p>{asked.length ? tr('Finish every habit of today') : tr('No habits are planned today')}</p>{asked.length > 0 && <div className="barnum"><Bar kind="wave" value={did} max={asked.length} label={tr('{k} of {n} habits done', { k: did, n: asked.length })} /><small>{did}/{asked.length}</small></div>}</>}</div>
      <ol className="seven" aria-label={tr('Big chest in {n}', { n: toBig(g) })}>{Array.from({ length: T.gems.every }, (_, i) => <li key={i} className={(i < step ? 'on' : '') + (i === T.gems.every - 1 ? ' big' : '')}><Gem size={i === T.gems.every - 1 ? 26 : 18} /><small>{i === T.gems.every - 1 ? T.gems.big : T.gems.daily}</small></li>)}</ol>
    </div>
    <h2>{tr('Keep your streak')}<Ask say={tr('What tokens do')} title={tr('Shields and pauses')} tip={<><Gives list={[{ art: <ItemIcon id="shield" size={46} />, big: spell(T.shield.every, 'day'), small: tr('in a row earn a shield. It saves a missed day') }, { art: <ItemIcon id="pause" size={46} />, big: spell(T.pause.every, 'day'), small: tr('in a row earn a pause. It holds all streaks for {n} days', { n: T.pause.days }) }]} /><p className="tag"><ItemIcon id="lock" size={24} /><span>{tr('They never give Power, chests or rank')}</span></p></>} /></h2>
    <ul className="goods">{GOODS.map(({ t, name, says }) => { const n = tokensOf(g, t), can = canBuy(g, t), every = T[t].every, into = long % every; return <li key={t} className="panel">
      <span className="own"><ItemIcon id={t} size={64} /><b aria-label={tr('You have {n}', { n })}>{n}</b></span>
      <div className="wide"><h3>{name}</h3><p>{says}</p><div className="barnum"><Bar kind="wave" value={into} max={every} label={tr('{k} of {n} days to the next one', { k: into, n: every })} /><small>{tr('{k}/{n} days', { k: into, n: every })}</small></div></div>
      <div className="prow">{t === 'pause' && (paused ? <span className="wait">{paused}</span> : n > 0 && <PixelButton main onClick={() => setAsk(true)}>{tr('Use')}</PixelButton>)}
        {!T.shop ? null : can === 'full' ? <span className="wait">{tr('You carry enough')}</span> : <PixelButton spark label={`${name}, ${tr('{n} gem|{n} gems', { n: T[t].price })}`} disabled={can === 'poor'} onClick={() => play(x => buy(x, t, uid(), Date.now()))}>{tr('Buy')}<Gem />{T[t].price}</PixelButton>}</div>
    </li> })}</ul>
    {ask && <PauseSheet s={s} onClose={() => setAsk(false)} />}
    {list && <Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} />}
  </>
}

/** Under the habits of today: a daily chest to open. It comes up as a habit is ticked, so it must not push the list away from under a finger. */
export function DailyReady({ s }: { s: State }) {
  const { daily, v } = useToday(s), [list, setList] = useState<Reward[] | null>(null)
  if (list) return <div className="game"><Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} /></div>
  return daily.length > 0 ? <div className="care dailychest" role="status"><Chest grade="daily" size={64} /><div><h2>{daily.length > 1 ? tr('{n} daily chest|{n} daily chests', { n: daily.length }) : tr('Daily chest')}</h2></div><div className="row"><button className="btn solid" onClick={() => setList(daily)}>{tr('Open the daily chest')}</button></div></div> : null
}
