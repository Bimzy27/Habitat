import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { State, Workout } from '../lib/types'
import { friendly, today } from '../lib/dates'
import { ACTIVITY, latestWeight, plan, WORKOUTS, workoutKcal } from '../lib/nutrition'
import { set, uid } from '../lib/store'
import { Back, Field, Num, Pick, Sheet, toast } from '../components/ui'
import { Card, WeightChart } from './Trends'
import type { Go } from '../App'

export function GoalForm({ s }: { s: State }) {
  const p = s.profile, up = (x: Partial<typeof p>) => set(y => ({ ...y, profile: { ...y.profile, ...x } })), kg = latestWeight(s)
  return <>
    <div className="two">
      <Field label="Height (cm)"><Num value={p.heightCm} min={0} max={250} onChange={heightCm => up({ heightCm })} /></Field>
      <Field label="Age"><Num value={p.age} min={0} max={110} onChange={age => up({ age })} /></Field>
    </div>
    <div className="field"><span>Body type for the energy formula</span><Pick label="Body type" value={p.sex ?? ''} options={[{ v: 'female', label: 'Female' }, { v: 'male', label: 'Male' }]} onChange={v => up({ sex: v as 'male' | 'female' })} /></div>
    <Field label="A usual week"><select value={p.activity} onChange={e => up({ activity: +e.target.value })}>{ACTIVITY.map(a => <option key={a.v} value={a.v}>{a.label}</option>)}</select></Field>
    <Field label="Goal weight (kg)" hint="Leave empty to stay where you are."><Num value={p.goalKg} min={0} max={400} onChange={goalKg => up({ goalKg })} /></Field>
    {p.goalKg !== null && kg !== null && Math.abs(p.goalKg - kg) >= 0.5 && <div className="field"><span>Pace per week</span><Pick label="Pace" value={p.pace} options={[{ v: 0.25, label: '0.25 kg' }, { v: 0.5, label: '0.5 kg' }, { v: 0.75, label: '0.75 kg' }]} onChange={pace => up({ pace })} /></div>}
  </>
}

export function LogWeight({ s, onClose }: { s: State; onClose: () => void }) {
  const [kg, setKg] = useState<number | null>(latestWeight(s)), [date, setDate] = useState(today())
  return <Sheet title="Log weight" onClose={onClose} foot={<button className="btn solid full" onClick={() => {
    if (!kg || kg < 20) return toast('Type your weight in kilograms.')
    set(x => ({ ...x, weights: [...x.weights.filter(w => w.date !== date), { date, kg: Math.round(kg * 10) / 10, from: 'manual' as const }].sort((a, b) => a.date.localeCompare(b.date)) })); onClose()
  }}>Save weight</button>}>
    <div className="two"><Field label="Weight (kg)"><Num value={kg} max={400} onChange={setKg} /></Field><Field label="Day"><input type="date" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)} /></Field></div>
  </Sheet>
}
function LogWorkout({ s, onClose }: { s: State; onClose: () => void }) {
  const kg = latestWeight(s), [type, setType] = useState<string>('gym'), [minutes, setMinutes] = useState<number | null>(45), [own, setOwn] = useState<number | null>(null), [date, setDate] = useState(today())
  const w = WORKOUTS.find(x => x.type === type)!, guess = workoutKcal(w.met, minutes ?? 0, kg)
  return <Sheet title="Log workout" onClose={onClose} foot={<button className="btn solid full" onClick={() => {
    if (!minutes) return toast('How many minutes was it?')
    const row: Workout = { id: uid(), date, type, group: w.group, label: w.label, minutes, kcal: Math.round(own ?? guess), from: 'manual' }
    set(x => ({ ...x, workouts: [...x.workouts, row] })); toast(`${w.label} logged`); onClose()
  }}>Save workout</button>}>
    <Field label="Workout"><select value={type} onChange={e => setType(e.target.value)}>{WORKOUTS.map(x => <option key={x.type} value={x.type}>{x.label}</option>)}</select></Field>
    <div className="two"><Field label="Minutes"><Num value={minutes} max={1000} onChange={setMinutes} /></Field><Field label="Day"><input type="date" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)} /></Field></div>
    <Field label="Calories burned" hint={`About ${guess} for ${kg ? `${kg} kg` : 'an average adult'}. Change it if your watch says otherwise.`}><Num value={own} max={10000} placeholder={String(guess)} onChange={setOwn} /></Field>
  </Sheet>
}

export function Body({ s, go, start }: { s: State; go: Go; start?: string }) {
  const [sheet, setSheet] = useState<'weight' | 'workout' | null>(start === 'weight' || start === 'workout' ? start : null)
  const kg = latestWeight(s), p = plan(s.profile, kg), recent = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12)
  return <>
    <header className="top"><Back onClick={() => go('home')} /><div><h1>Body</h1><p>{kg ? `${kg} kg` : 'Weight and goals'}</p></div><button className="btn solid" onClick={() => setSheet('workout')}><Plus size={18} />Workout</button></header>
    <div className="board plain">
      <div className="w"><Card title="Daily target" big={p.target ? <>{p.target.toLocaleString()}<span> kcal a day</span></> : undefined}>
        {p.target === null && !p.notes.length && <p className="note">{kg ? 'Fill in the goal details and your target appears here.' : 'Log your weight and fill in the goal details to get a target.'}</p>}
        {p.maintain && <dl className="facts"><div><dt>At rest</dt><dd>{p.resting!.toLocaleString()}</dd></div><div><dt>To stay the same</dt><dd>{p.maintain.toLocaleString()}</dd></div>{p.weeks && <div><dt>To reach goal</dt><dd>{p.weeks} weeks</dd></div>}</dl>}
        {p.notes.map(n => <p className="callout" key={n}>{n}</p>)}
        <Field label="Use my own target (kcal)" hint="Leave empty to use the worked-out one."><Num value={s.profile.manualTarget} max={8000} onChange={n => set(x => ({ ...x, profile: { ...x.profile, manualTarget: n || null } }))} /></Field>
        <p className="note">Worked out with the Mifflin–St Jeor formula. It is a starting point, not medical advice.</p>
      </Card></div>
      <div className="w"><Card title="Goal"><GoalForm s={s} /></Card></div>
      <div className="w"><Card title="Weight" action={<button className="btn small" onClick={() => setSheet('weight')}>Log weight</button>}><WeightChart s={s} days={90} /></Card></div>
      <div className="w"><Card title="Workouts">{recent.length ? <ul className="plainlist">{recent.map(w => <li key={w.id}><span><strong>{w.label}</strong><small>{friendly(w.date)}, {w.minutes} min{w.km ? `, ${w.km} km` : ''}{w.app ? `, ${w.app}` : ''}</small></span><b>{w.kcal ? `${w.kcal} kcal` : ''}</b>
        {w.from === 'manual' && <button className="icon-btn" aria-label={`Remove ${w.label}`} onClick={() => { set(x => ({ ...x, workouts: x.workouts.filter(y => y.id !== w.id) })); toast('Workout removed', () => set(x => ({ ...x, workouts: [...x.workouts, w] }))) }}><Trash2 size={16} /></button>}</li>)}</ul> : <div className="empty">Log a gym session and it ticks off your gym habit too.</div>}</Card></div>
    </div>
    {sheet === 'weight' && <LogWeight s={s} onClose={() => setSheet(null)} />}
    {sheet === 'workout' && <LogWorkout s={s} onClose={() => setSheet(null)} />}
  </>
}
