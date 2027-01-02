import { way } from '../lib/trail'
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { State, Workout } from '../lib/types'
import { friendly, today } from '../lib/dates'
import { ACTIVITY, latestWeight, nameOfWorkout, plan, WORKOUTS, workoutKcal } from '../lib/nutrition'
import { set, uid } from '../lib/store'
import { tracks } from '../lib/extras'
import { Back, Field, Num, Pick, Sheet, toast } from '../components/ui'
import { Card, WeightChart } from './Trends'
import type { Go } from '../App'
import { locale, tr } from '../lib/words'

export function GoalForm({ s }: { s: State }) {
  const p = s.profile, up = (x: Partial<typeof p>) => set(y => ({ ...y, profile: { ...y.profile, ...x } })), kg = latestWeight(s)
  return <>
    <div className="two">
      <Field label={tr('Height (cm)')}><Num value={p.heightCm} min={0} max={250} onChange={heightCm => up({ heightCm })} /></Field>
      <Field label={tr('Age')}><Num value={p.age} min={0} max={110} onChange={age => up({ age })} /></Field>
    </div>
    <div className="field"><span>{tr('Body type for the energy formula')}</span><Pick label={tr('Body type')} value={p.sex ?? ''} options={[{ v: 'female', label: tr('Female') }, { v: 'male', label: tr('Male') }]} onChange={v => up({ sex: v as 'male' | 'female' })} /></div>
    <Field label={tr('A usual week')}><select value={p.activity} onChange={e => up({ activity: +e.target.value })}>{ACTIVITY.map(a => <option key={a.v} value={a.v}>{a.label}</option>)}</select></Field>
    <Field label={tr('Goal weight (kg)')} hint={tr('Leave empty to stay where you are.')}><Num value={p.goalKg} min={0} max={400} onChange={goalKg => up({ goalKg })} /></Field>
    {p.goalKg !== null && kg !== null && Math.abs(p.goalKg - kg) >= 0.5 && <div className="field"><span>{tr('Pace per week')}</span><Pick label={tr('Pace')} value={p.pace} options={[{ v: 0.25, label: tr('{n} kg', { n: .25 }) }, { v: 0.5, label: tr('{n} kg', { n: .5 }) }, { v: 0.75, label: tr('{n} kg', { n: .75 }) }]} onChange={pace => up({ pace })} /></div>}
  </>
}

export function LogWeight({ s, onClose }: { s: State; onClose: () => void }) {
  const [kg, setKg] = useState<number | null>(latestWeight(s)), [date, setDate] = useState(today())
  return <Sheet title={tr('Log weight')} onClose={onClose} foot={<button className="btn solid full" onClick={() => {
    if (!kg || kg < 20) return toast(tr('Type your weight in kilograms.'))
    set(x => ({ ...x, weights: [...x.weights.filter(w => w.date !== date), { date, kg: Math.round(kg * 10) / 10, from: 'manual' as const }].sort((a, b) => a.date.localeCompare(b.date)) })); onClose()
  }}>{tr('Save weight')}</button>}>
    <div className="two"><Field label={tr('Weight (kg)')}><Num value={kg} max={400} onChange={setKg} /></Field><Field label={tr('Day')}><input type="date" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)} /></Field></div>
  </Sheet>
}
function LogWorkout({ s, onClose }: { s: State; onClose: () => void }) {
  const kg = latestWeight(s), [type, setType] = useState<string>('gym'), [minutes, setMinutes] = useState<number | null>(45), [own, setOwn] = useState<number | null>(null), [date, setDate] = useState(today())
  const w = WORKOUTS.find(x => x.type === type)!, guess = workoutKcal(w.met, minutes ?? 0, kg)
  return <Sheet title={tr('Log workout')} onClose={onClose} foot={<button className="btn solid full" onClick={() => {
    if (!minutes) return toast(tr('How many minutes was it?'))
    const row: Workout = { id: uid(), date, type, group: w.group, label: w.label, minutes, kcal: Math.round(own ?? guess), from: 'manual' }
    set(x => ({ ...x, workouts: [...x.workouts, row] })); toast(tr('{what} logged', { what: w.label })); onClose()
  }}>{tr('Save workout')}</button>}>
    <Field label={tr('Workout')}><select value={type} onChange={e => setType(e.target.value)}>{WORKOUTS.map(x => <option key={x.type} value={x.type}>{x.label}</option>)}</select></Field>
    <div className="two"><Field label={tr('Minutes')}><Num value={minutes} max={1000} onChange={setMinutes} /></Field><Field label={tr('Day')}><input type="date" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)} /></Field></div>
    <Field label={tr('Calories burned')} hint={kg ? tr('About {n} for {kg} kg. Change it if your watch says otherwise.', { n: guess, kg }) : tr('About {n} for an average adult. Change it if your watch says otherwise.', { n: guess })}><Num value={own} max={10000} placeholder={String(guess)} onChange={setOwn} /></Field>
  </Sheet>
}

/** Weight and goals, and workouts, each only for who keeps track of it. A calorie target needs a weight, so whoever logs food finds both here. */
export function Body({ s, go, start }: { s: State; go: Go; start?: string }) {
  const [sheet, setSheet] = useState<'weight' | 'workout' | null>(start === 'weight' || start === 'workout' ? start : null)
  const kg = latestWeight(s), p = plan(s.profile, kg), recent = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12), trains = tracks(s, 'workouts'), goals = !trains || tracks(s, 'weight') || tracks(s, 'food')
  return <>
    <header className="top"><Back onClick={way.back} /><div><h1>{tr('Body')}</h1><p>{!goals ? tr('Workouts') : kg ? tr('{n} kg', { n: kg }) : tr('Weight and goals')}</p></div>{trains && <button className="btn solid" onClick={() => setSheet('workout')}><Plus size={18} />{tr('Workout')}</button>}</header>
    <div className="board plain">
      {goals && <><div className="w"><Card title={tr('Daily target')} big={p.target ? <>{p.target.toLocaleString(locale)}<span> {tr('kcal a day')}</span></> : undefined}>
        {p.target === null && !p.notes.length && <p className="note">{kg ? tr('Fill in the goal details and your target appears here.') : tr('Log your weight and fill in the goal details to get a target.')}</p>}
        {p.maintain && <dl className="facts"><div><dt>{tr('At rest')}</dt><dd>{p.resting!.toLocaleString(locale)}</dd></div><div><dt>{tr('To stay the same')}</dt><dd>{p.maintain.toLocaleString(locale)}</dd></div>{p.weeks && <div><dt>{tr('To reach goal')}</dt><dd>{tr('{n} week|{n} weeks', { n: p.weeks })}</dd></div>}</dl>}
        {p.notes.map(n => <p className="callout" key={n}>{n}</p>)}
        <Field label={tr('Use my own target (kcal)')} hint={tr('Leave empty to use the worked-out one.')}><Num value={s.profile.manualTarget} max={8000} onChange={n => set(x => ({ ...x, profile: { ...x.profile, manualTarget: n || null } }))} /></Field>
        <p className="note">{tr('Worked out with the Mifflin–St Jeor formula. It is a starting point, not medical advice.')}</p>
      </Card></div>
      <div className="w"><Card title={tr('Goal')}><GoalForm s={s} /></Card></div>
      <div className="w"><Card title={tr('Weight')} action={<button className="btn small" onClick={() => setSheet('weight')}>{tr('Log weight')}</button>}><WeightChart s={s} days={90} /></Card></div></>}
      {trains && <div className="w"><Card title={tr('Workouts')}>{recent.length ? <ul className="plainlist">{recent.map(w => <li key={w.id}><span><strong>{nameOfWorkout(w)}</strong><small>{[friendly(w.date), tr('{n} min', { n: w.minutes }), w.km && tr('{n} km', { n: w.km }), w.app].filter(Boolean).join(', ')}</small></span><b>{w.kcal ? tr('{n} kcal', { n: w.kcal }) : ''}</b>
        {w.from === 'manual' && <button className="icon-btn" aria-label={tr('Remove {what}', { what: nameOfWorkout(w) })} onClick={() => { set(x => ({ ...x, workouts: x.workouts.filter(y => y.id !== w.id) })); toast(tr('Workout removed'), () => set(x => ({ ...x, workouts: [...x.workouts, w] }))) }}><Trash2 size={16} /></button>}</li>)}</ul> : <div className="empty">{s.habits.some(h => !h.archived && h.source.kind === 'workout' && h.source.group === 'gym') ? tr('Log a gym session and it ticks off your gym habit too.') : tr('Log a workout to see what you burn.')}</div>}</Card></div>}
    </div>
    {sheet === 'weight' && <LogWeight s={s} onClose={() => setSheet(null)} />}
    {sheet === 'workout' && <LogWorkout s={s} onClose={() => setSheet(null)} />}
  </>
}
