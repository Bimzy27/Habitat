import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import type { Habit, State } from '../lib/types'
import { addDays, fmt, today } from '../lib/dates'
import { isCalm } from '../lib/extras'
import { isDone, isDue } from '../lib/streaks'
import { patchSettings, saveHabit } from '../lib/store'
import { DEFAULT } from '../lib/call'
import { LAB, labelled } from '../lib/lab'
import { isAndroid, isPhone } from '../lib/native'
import { allowReminders } from '../lib/reminders'
import { sawWidget } from '../lib/steps'
import { ahead, firstDayFrom, firstTime, nextAt, planned, TIMES } from '../lib/when'
import { HabitIcon, Sheet, toast } from '../components/ui'
import { asksNow } from '../components/Avoid'
import { calm } from '../game/ui/news'
import { play } from '../game/ui/useGame'
import { canSmall, doSmall, SMALL } from '../game/rules/small'
import { Widget } from '../widget/HomeWidget'
import { offers } from '../lib/turn'
import { tr } from '../lib/words'
import './first.css'

/* What a first visit adds to the two front pages: when a habit will be done, one small thing for whoever has to wait, and two offers on later days. Each is asked once and can be left. */

const note = (key: string) => { const k = labelled(`streakbound-${key}`); return { read: () => { try { return localStorage.getItem(k) ?? '' } catch { return '' } }, write: (v: string) => { try { localStorage.setItem(k, v) } catch { /* then it is asked again */ } } } }
const SMALLS = note('small'), PIN = note('pin')

/** Whether the question when to do it makes sense: for the first habit ever, due today and ticked by hand, without a time yet. */
export const asksWhen = (h: Habit | undefined): h is Habit => !!h && !calm() && !firstTime.read() && !h.reminder && !h.avoid && h.source.kind === 'manual' && isDue(h, today())
/** When somebody means to do their first habit. On a phone the time becomes its reminder, on the web it stands on the row. */
export function When({ h, onClose }: { h: Habit; onClose: () => void }) {
  const end = (at?: string) => { firstTime.write(at); onClose() }
  const pick = async (at: string) => { end(at); saveHabit({ ...h, reminder: at }); if (isPhone && !LAB && !(await allowReminders())) toast(tr('Reminders need notification access. You can allow it in the settings of your phone.')) }
  return <Sheet title={tr('When will you do it?')} onClose={() => end()}>
    <div className="whenfor"><HabitIcon name={h.icon} size={56} /><b>{h.name}</b></div>
    <div className="when"><button className="btn solid full" onClick={() => end()}>{tr('Right now')}</button>
      {TIMES.map(t => <button key={t.id} className="btn full" onClick={() => pick(t.at)}><HabitIcon name={t.icon} size={34} /><span>{t.name}</span><small>{nextAt(t.at)}</small></button>)}</div>
    <button className="link" onClick={() => end()}>{tr('Skip')}</button></Sheet>
}

const Card = ({ art, title, children, foot }: { art: ReactNode; title: string; children?: ReactNode; foot: ReactNode }) => <div className="care offer-card"><span>{art}</span><div><h2>{title}</h2>{children}</div><div className="row">{foot}</div></div>

/** One small thing to do right away, for whoever chose a later time, or whose habit has not begun. Offered, never added to the habits. */
export function SmallThing({ s, due }: { s: State; due: Habit[] }) {
  const [gone, setGone] = useState(SMALLS.read), [pick, setPick] = useState(''), t = today(), x = SMALL.find(y => y.id === pick)
  if (gone || calm() || !canSmall(s.game) || due.length > 0 && !(due.some(h => h.avoid ? !asksNow(h, t) : h.reminder && planned(h, ahead())) && !due.some(h => isDone(s, h, t)))) return null
  const leave = () => { SMALLS.write('1'); setGone('1') }
  if (x) return <Card art={<HabitIcon name={x.icon} size={60} />} title={x.name} foot={<><button className="btn solid" onClick={() => play(g => doSmall(g, x.id, t, Date.now()))}>{tr('Done')}</button><button className="btn" onClick={() => setPick('')}><ChevronLeft size={18} aria-hidden />{tr('Back')}</button></>} />
  return <section className="small-thing"><h2>{tr('Something small right now?')}</h2><p>{tr('It gives your hero a first push.')}</p>
    <div>{SMALL.map(y => <button key={y.id} onClick={() => setPick(y.id)}><HabitIcon name={y.icon} size={46} /><span>{y.name}</span></button>)}</div>
    <button className="link" onClick={leave}>{tr('Not now')}</button></section>
}

/** Habits whose first day is still to come, with their picture, in place of an empty page. Null when there is none. */
export function Upcoming({ s, all }: { s: State; all: Habit[] }) {
  const list = all.flatMap(h => { const d = Object.values(s.logs).some(l => l[h.id]) ? null : firstDayFrom(x => isDue(h, x)); return d ? [{ h, d }] : [] }).sort((a, b) => a.d.localeCompare(b.d))
  return list.length ? <ul className="habits upcoming">{list.map(({ h, d }) => <li key={h.id} className="habit" style={{ ['--c' as string]: `var(--s-${h.color})` }}><span className="tick"><HabitIcon name={h.icon} size={36} /></span><div className="habit-t"><strong>{h.name}</strong><small><span>{d === addDays(today(), 1) ? tr('Starts tomorrow') : tr('Starts on {day}', { day: fmt(d, { weekday: 'long' }) })}</span></small></div></li>)}</ul> : null
}

/** After the first thing was done: one reminder in the evening for the whole day. On a later day: the widget. Phones only. */
export function Offers({ s }: { s: State }) {
  const did = (s.game.days[today()]?.e ?? 0) > 0, [at, setAt] = useState(DEFAULT), [room, setRoom] = useState(false), call = isPhone && !LAB && !calm() && did && s.settings.call === null
  const pin = isAndroid && !LAB && !calm() && !isCalm(s) && did && !call && !offers.made() && !!s.game.start && s.game.start < today() && !PIN.read(), [gone, setGone] = useState(false)
  useEffect(() => { if (!isAndroid || LAB) return; const look = () => { if (!document.hidden) Widget.info().then(i => { if (i.placed) sawWidget(); setRoom(i.canAdd && !i.placed) }).catch(() => {}) }; look(); document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look) }, [])
  const yes = async () => { offers.answered(); if (await allowReminders()) { patchSettings({ call: at }); toast(tr('You get one only when something is still open')) } else { patchSettings({ call: '' }); toast(tr('Reminders need notification access. You can allow it in the settings of your phone.')) } }
  if (call) return <Card art={<HabitIcon name="moon" size={56} />} title={tr('A reminder in the evening?')} foot={<><button className="btn solid" onClick={yes}>{tr('Remind me')}</button><button className="btn" onClick={() => { offers.answered(); patchSettings({ call: '' }) }}>{tr('No thanks')}</button></>}>
    <p>{tr('One for the whole day, and only when something is still open.')}</p><input type="time" aria-label={tr('Time of the reminder')} value={at} onChange={e => setAt(e.target.value || DEFAULT)} /></Card>
  if (pin && room && !gone) return <Card art={<HabitIcon name="tab-hero" size={56} />} title={tr('Your hero on your home screen?')} foot={<><button className="btn solid" onClick={() => { offers.answered(); PIN.write('1'); setGone(true); Widget.add().catch(() => {}) }}>{tr('Add to home screen')}</button><button className="btn" onClick={() => { offers.answered(); PIN.write('1'); setGone(true) }}>{tr('No thanks')}</button></>}><p>{tr('You can tick habits there too.')}</p></Card>
  return null
}
