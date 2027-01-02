import { way } from '../lib/trail'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react'
import type { Habit, State } from '../lib/types'
import { lastDays } from '../lib/dates'
import { isDone, isDue, streak } from '../lib/streaks'
import { set } from '../lib/store'
import { isCalm } from '../lib/extras'
import type { Go } from '../App'
import { Rest } from '../components/Rest'
import { Back, HabitIcon } from '../components/ui'
import { blankHabit, describe, Extras, HabitEditor, Ideas, linkOf } from './HabitEditor'
import { tr } from '../lib/words'

export function Habits({ s, go, start }: { s: State; go: Go; start?: string }) {
  const live = s.habits.filter(h => !h.archived), old = s.habits.filter(h => h.archived)
    const [edit, setEdit] = useState<Habit | null>(() => start === 'new' ? blankHabit(s) : null)
  const move = (i: number, by: number) => set(x => { const a = x.habits.indexOf(live[i]), b = x.habits.indexOf(live[i + by]), hs = [...x.habits]; [hs[a], hs[b]] = [hs[b], hs[a]]; return { ...x, habits: hs } })
  return <>
    <header className="top"><Back onClick={way.back} /><div><h1>{tr('Your habits')}</h1><p>{live.length ? tr('{n} on the go', { n: live.length }) : tr('Pick one to begin')}</p></div><button className="btn solid" onClick={() => setEdit(blankHabit(s))}><Plus size={18} />{tr('New')}</button></header>
    <div className="list">{live.map((h, i) => {
      const k = streak(s, h), days = lastDays(28).filter(d => d >= h.created || isDone(s, h, d)), due = days.filter(d => isDue(h, d)), hit = due.filter(d => isDone(s, h, d)).length
      return <article key={h.id} className="hcard" style={{ ['--c' as string]: `var(--s-${h.color})` }}>
        <span className="blob"><HabitIcon name={h.icon} size={42} /></span>
        <div className="hinfo"><h2>{h.name}</h2><p>{describe(h)}{linkOf(h) && <><br />{linkOf(h)}</>}</p>
          <div className="strip" role="img" aria-label={tr('Done on {k} of the last {n} planned days', { k: hit, n: due.length })}>{lastDays(28).map(d => <i key={d} className={isDone(s, h, d) ? 'on' : ''} />)}</div></div>
        <div className="runs"><dl><div><dt>{tr('Now')}</dt><dd>{k.current}</dd></div><div><dt>{tr('Best')}</dt><dd>{k.best}</dd></div></dl><small>{k.unit === 'week' ? tr('weeks') : tr('days')}</small></div>
        <div className="hacts">
          <button className="icon-btn" aria-label={tr('Move {what} up', { what: h.name })} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={17} /></button>
          <button className="icon-btn" aria-label={tr('Move {what} down', { what: h.name })} disabled={i === live.length - 1} onClick={() => move(i, 1)}><ArrowDown size={17} /></button>
          <button className="icon-btn" aria-label={tr('Edit {what}', { what: h.name })} onClick={() => setEdit(h)}><Pencil size={17} /></button>
        </div>
      </article>
    })}</div>
    <Ideas s={s} onPick={setEdit} />
    {live.length > 0 && <Rest s={s} />}
    <Extras s={s} />
    {!isCalm(s) && <p className="note plainer">{tr('Prefer a plain list?')} <button className="link" onClick={() => go('settings')}>{tr('Turn the fight on Today off')}</button></p>}
    {old.length > 0 && <section className="ideas"><h2>{tr('Archived')}</h2><div>{old.map(h => <button key={h.id} className="btn" onClick={() => setEdit(h)}><HabitIcon name={h.icon} size={28} />{h.name}</button>)}</div></section>}
    {edit && <HabitEditor key={edit.id} s={s} habit={edit} onClose={() => setEdit(null)} />}
  </>
}
