import { useState } from 'react'
import { Check, ChevronLeft, ChevronRight, FastForward, Moon, Pencil, Shield, X, type LucideIcon } from 'lucide-react'
import type { DateKey, Habit, State } from '../lib/types'
import { addDays, DAY_NAMES, fmt, friendly, range, today, weekStart } from '../lib/dates'
import { isDone, streak, valueOn } from '../lib/streaks'
import { began, bestWeekday, ever, lately, markOf, pctOf, type Mark, type Rate } from '../lib/history'
import { isGoal, monthEnd } from '../lib/rhythm'
import { setNote } from '../lib/store'
import { way } from '../lib/trail'
import { HabitRow } from '../components/HabitRow'
import { Back, HabitIcon, Sheet } from '../components/ui'
import { Safe } from '../game/ui/bits'
import { LateGain } from '../game/ui/Late'
import { describe, HabitEditor, linkOf } from './HabitEditor'
import { num, spell, tr } from '../lib/words'


/** What a day can be, each with a shape of its own, so that colour never has to say it alone. */
const LOOK: Record<Exclude<Mark, 'off'>, { Icon?: LucideIcon; name: string }> = {
  kept: { Icon: Check, name: tr('Kept') }, missed: { Icon: X, name: tr('Missed') }, slip: { Icon: X, name: tr('Slipped@label') }, skip: { Icon: FastForward, name: tr('Skipped') }, rest: { Icon: Moon, name: tr('Rest@day') }, shield: { Icon: Shield, name: tr('Missed, held by a shield') }, open: { name: tr('Still open') }
}
const Sign = ({ m }: { m: Mark }) => { const Icon = m === 'off' ? undefined : LOOK[m].Icon; return <i className={'daysign ' + m} aria-hidden>{Icon && <Icon size={15} strokeWidth={m === 'kept' || m === 'missed' || m === 'slip' ? 4 : 2.6} />}</i> }

function Months({ s, h, onDay }: { s: State; h: Habit; onDay: (d: DateKey) => void }) {
  const t = today(), first = began(s, h), [month, setMonth] = useState(t.slice(0, 7)), from = month + '-01', to = monthEnd(from), next = addDays(to, 1).slice(0, 7)
  const days = range(weekStart(from), addDays(weekStart(to), 6)).map(d => ({ d, out: d < from || d > to, m: markOf(s, h, d, first, t), note: s.notes[d]?.[h.id] })), seen = (Object.keys(LOOK) as (keyof typeof LOOK)[]).filter(k => days.some(x => !x.out && x.m === k)), notes = days.filter(x => !x.out && x.note).reverse()
  return <>
    <section className="cal months" aria-label={tr('Calendar')}>
      <header><h2>{fmt(from, { month: 'long', year: 'numeric' })}</h2><div>
        <button className="icon-btn" aria-label={tr('Previous month')} onClick={() => setMonth(addDays(from, -1).slice(0, 7))}><ChevronLeft size={20} /></button>
        <button className="icon-btn" aria-label={tr('Next month')} disabled={next > t.slice(0, 7)} onClick={() => setMonth(next)}><ChevronRight size={20} /></button></div></header>
      <div className="cal-names" aria-hidden>{DAY_NAMES.map(d => <span key={d}>{d}</span>)}</div>
      <div className="cal-grid">{days.map(({ d, out, m, note }) => out ? <span key={d} /> : <button key={d} className={'cell' + (d === t ? ' now' : '')} aria-current={d === t ? 'date' : undefined} disabled={d > t} onClick={() => onDay(d)}
        aria-label={[fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }), m === 'off' ? tr('Nothing planned') : LOOK[m].name, note].filter(Boolean).join('. ')}><span className="num">{+d.slice(8)}</span><Sign m={m} />{note && <i className="noted" aria-hidden />}</button>)}</div>
      {seen.length > 0 && <ul className="daysigns">{seen.map(k => <li key={k}><Sign m={k} />{LOOK[k].name}</li>)}</ul>}
    </section>
    {notes.length > 0 && <section className="card daynotes"><header><h2>{tr('Notes')}</h2></header><ul>{notes.map(({ d, note }) => <li key={d}><button onClick={() => onDay(d)}><b>{friendly(d)}</b><span>{note}</span></button></li>)}</ul></section>}
  </>
}

/** One day of the habit: put it right, or write a line about it. */
function Day({ s, h, d, onClose }: { s: State; h: Habit; d: DateKey; onClose: () => void }) {
  const was = s.notes[d]?.[h.id] ?? '', [text, setText] = useState(was), close = () => { if (text.trim() !== was) setNote(d, h.id, text); onClose() }
  return <Sheet title={friendly(d)} onClose={close} foot={<button className="btn solid full" onClick={close}>{tr('Done')}</button>}>
    <ul className="habits"><HabitRow s={s} h={h} d={d} plain /></ul>
    {d < today() && <Safe quiet><LateGain s={s} /></Safe>}
    <label className="field"><span>{tr('Note')}</span><textarea rows={2} maxLength={280} value={text} placeholder={tr('Friends never see this')} onChange={e => setText(e.target.value)} /></label></Sheet>
}

const Share = ({ name, r, goal }: { name: string; r: Rate; goal: boolean }) => <div className="hstat"><dt>{name}</dt><dd><b>{r.n ? pctOf(r) : '–'}</b>{r.n > 0 && <small>{goal ? tr('{k} of {n} times', { k: r.k, n: r.n }) : tr('{k} of {n} days', { k: r.k, n: r.n })}</small>}<i className="pctbar" aria-hidden><i style={{ width: `${r.n ? r.k / r.n * 100 : 0}%` }} /></i></dd></div>

/** A page for one habit: its months, how much of what was planned was kept, and its streaks. Opened from its row and from Your habits. */
export function HabitPage({ s, id }: { s: State; id?: string }) {
  const h = s.habits.find(x => x.id === id), [day, setDay] = useState<DateKey | null>(null), [edit, setEdit] = useState(false)
  if (!h) return <header className="top"><Back onClick={way.back} /><div><h1>{tr('Your habits')}</h1></div></header>
  const k = streak(s, h), goal = isGoal(h.schedule), did = range(began(s, h), today()).filter(d => isDone(s, h, d)), best = bestWeekday(s, h), sum = h.target > 1 ? did.reduce((a, d) => a + valueOn(s, h, d), 0) : 0
  return <>
    <header className="top"><Back onClick={way.back} /><span className="blob" style={{ ['--c' as string]: `var(--s-${h.color})` }}><HabitIcon name={h.icon} size={44} /></span><div><h1>{h.name}</h1><p>{[describe(h), linkOf(h)].filter(Boolean).join(' · ')}</p></div><button className="icon-btn" aria-label={tr('Edit {what}', { what: h.name })} onClick={() => setEdit(true)}><Pencil size={20} /></button></header>
    <div className="habit-page" style={{ ['--c' as string]: `var(--deep-${h.color})`, ['--ink-c' as string]: `var(--s-${h.color})` }}>
      <div><Months s={s} h={h} onDay={setDay} /></div>
      <dl className="hstats">
        <Share name={tr('Last 30 days')} r={lately(s, h)} goal={goal} /><Share name={tr('Since the start')} r={ever(s, h)} goal={goal} />
        <div className="hstat"><dt>{tr('Streak now')}</dt><dd><b>{spell(k.current, k.unit)}</b></dd></div><div className="hstat"><dt>{tr('Longest streak')}</dt><dd><b>{spell(k.best, k.unit)}</b></dd></div>
        <div className="hstat"><dt>{tr('In total')}</dt><dd><b>{spell(did.length, 'day')}</b>{sum > 0 && <small>{`${num(sum)} ${h.unit ?? ''}`.trimEnd()}</small>}</dd></div>
        {best !== null && <div className="hstat"><dt>{tr('Best day')}</dt><dd><b>{fmt(`2024-01-0${best + 1}`, { weekday: 'long' })}</b></dd></div>}
      </dl>
    </div>
    {day && <Day key={day} s={s} h={h} d={day} onClose={() => setDay(null)} />}
    {edit && <HabitEditor s={s} habit={h} onClose={() => { setEdit(false); if (!s.habits.some(x => x.id === h.id)) way.back() }} />}
  </>
}
