import type { State } from '../lib/types'
import { addDays, DAY_NAMES, fmt, today, weekStart } from '../lib/dates'
import { byWeek, byWeekday, lastMonth, lately, pctOf, type Rate, shareOf, thisMonth } from '../lib/history'
import { way } from '../lib/trail'
import { Bars } from '../components/Charts'
import { HabitIcon } from '../components/ui'
import { Card } from './Trends'
import { tr } from '../lib/words'


/* How the habits are going, all of them together: the first cards of Trends. */

const live = (s: State) => s.habits.filter(h => !h.archived), SOON = () => tr('Keep ticking for a few days, and it shows here.'), whole = (r: Rate) => { const x = shareOf(r); return x === null ? null : Math.round(x * 100) }
const Meter = ({ name, r, past }: { name: string; r: Rate; past?: boolean }) => <div className={'meter-row' + (past ? ' past' : '')}><span>{name}</span><b>{r.n ? pctOf(r) : '–'}</b><i className="pctbar" aria-hidden><i style={{ width: `${r.n ? r.k / r.n * 100 : 0}%` }} /></i></div>

export function Kept({ s }: { s: State }) {
  const hs = live(s), now = thisMonth(s, hs), was = lastMonth(s, hs)
  return <Card title={tr('This month')} big={now.n ? <>{pctOf(now)}<span> {tr('kept, {k} of {n}', { k: now.k, n: now.n })}</span></> : undefined}>
    {now.n + was.n ? <div className="meters"><Meter name={tr('This month')} r={now} />{was.n > 0 && <Meter name={tr('Last month')} r={was} past />}</div> : <div className="empty">{SOON()}</div>}</Card>
}
export function Weeks({ s }: { s: State }) {
  const t = today(), w0 = weekStart(t), points = byWeek(s, live(s), 12).map(({ w, r }) => ({ key: w, label: w === w0 ? tr('This week') : tr('Week of {date}', { date: fmt(w, { day: 'numeric', month: 'short' }) }), short: fmt(w, { day: 'numeric', month: 'numeric' }), value: whole(r) })), from = points.findIndex(p => p.value !== null)
  return <Card title={tr('Week by week')}><Bars title={tr('Planned habits kept, week by week')} points={points.slice(Math.max(0, Math.min(from, 6)))} unit="%" top={100} color="var(--accent)" height={140} empty={SOON()} /></Card>
}
/** The steadiest first. A tap opens the page of the habit. */
export function Holds({ s }: { s: State }) {
  const rows = live(s).map(h => ({ h, r: lately(s, h) })).sort((a, b) => (shareOf(b.r) ?? -1) - (shareOf(a.r) ?? -1) || b.r.n - a.r.n); if (!rows.length) return <Card title={tr('Habit by habit')}><div className="empty">{SOON()}</div></Card>
  return <Card title={tr('Habit by habit')}><p className="note">{tr('The last 30 days')}</p><ul className="going">{rows.map(({ h, r }) => <li key={h.id}><button style={{ ['--ink-c' as string]: `var(--s-${h.color})` }} onClick={() => way.go('habit', h.id)}><HabitIcon name={h.icon} size={30} /><span>{h.name}</span><b>{r.n ? pctOf(r) : '–'}</b><i className="pctbar" aria-hidden><i style={{ width: `${r.n ? r.k / r.n * 100 : 0}%` }} /></i></button></li>)}</ul></Card>
}
export function Weekdays({ s }: { s: State }) {
  const l = byWeekday(s, live(s), addDays(weekStart(today()), -77)), many = l.filter(r => r.n).length > 1
  return <Card title={tr('Your week')}><Bars title={tr('Planned habits kept on each day of the week, over twelve weeks')} points={many ? l.map((r, i) => ({ key: String(i), label: fmt(`2024-01-0${i + 1}`, { weekday: 'long' }), short: DAY_NAMES[i], value: whole(r) })) : []} unit="%" top={100} color="var(--accent)" height={140} empty={SOON()} /></Card>
}
