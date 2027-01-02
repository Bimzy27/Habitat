import { useState } from 'react'
import type { State } from '../lib/types'
import { addDays, today } from '../lib/dates'
import { ItemIcon } from '../game/ui/bits'
import { canRest, endRest, rest, restDays, restingTo, restLeft } from '../game/rules/purse'
import { TUNING as T } from '../game/rules/tuning'
import { until } from '../game/ui/Store'
import { play } from '../game/ui/useGame'
import { Field, Sheet, toast } from './ui'
import { tr } from '../lib/words'

/** Planned rest, under Your habits: a holiday or an illness, with a first and a last day. Free, for every habit, and nothing grows meanwhile (purse.ts). */
export function Rest({ s }: { s: State }) {
  const [open, setOpen] = useState(false), t = today(), now = restingTo(s.game, t)
  return <section className="ideas resting"><h2>{tr('Holiday or ill?')}</h2>
    <div className="care"><ItemIcon id="pause" size={46} /><p>{now ? <b>{until(s)}</b> : tr('Plan a rest. Your streaks wait for you.')}</p>
      <div className="row">{now ? <button className="btn" onClick={() => play(g => endRest(g, t))}>{now.from > t ? tr('Cancel the rest') : tr('I am back')}</button> : <button className="btn" onClick={() => setOpen(true)}>{tr('Plan a rest')}</button>}</div></div>
    {open && <RestSheet s={s} onClose={() => setOpen(false)} />}
  </section>
}
function RestSheet({ s, onClose }: { s: State; onClose: () => void }) {
  const t = today(), [from, setFrom] = useState(t), [to, setTo] = useState(addDays(t, 6)), first = addDays(t, -1), last = addDays(t, 365), good = from >= first && to >= from && to <= last, can = good && canRest(s.game, from, to), n = good ? restDays(s.game, from, to).length : 0, year = good ? to.slice(0, 4) : t.slice(0, 4), left = restLeft(s.game, year)
  const move = (d: string) => { if (!d) return; setFrom(d); if (to < d) setTo(d) }
  return <Sheet title={tr('Plan a rest')} onClose={onClose} foot={<button className="btn solid full" disabled={!can} onClick={() => { play(g => rest(g, from, to, t)); toast(tr('Your streaks wait for you')); onClose() }}>{tr('Rest for {n} day|Rest for {n} days', { n })}</button>}>
    <div className="two"><Field label={tr('First day')}><input type="date" value={from} min={first} max={last} onChange={e => move(e.target.value)} /></Field><Field label={tr('Last day')}><input type="date" value={to} min={from} max={last} onChange={e => e.target.value && setTo(e.target.value)} /></Field></div>
    {!good ? <p className="callout" role="status">{tr('The last day cannot be before the first, and a rest starts yesterday at the earliest.')}</p> : !can && n > 0 && <p className="callout" role="status">{tr('You can rest {n} days a year. {left} are left in {year}.', { n: T.rest, left, year })}</p>}
    <p className="note">{tr('Streaks wait and do not grow, for all habits. Reminders stay quiet. Your hero fights on, and habits you do still count.')}</p>
    {can && <p className="note">{tr('{left} of {n} rest days left in {year}.', { left, n: T.rest, year })}</p>}
  </Sheet>
}
