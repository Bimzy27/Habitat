import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import type { Habit, State } from '../lib/types'
import { fromTemplate, hasLike, nextColor, set, TEMPLATES } from '../lib/store'
import { today } from '../lib/dates'
import { latestWeight, plan } from '../lib/nutrition'
import { Field, HabitIcon, Num } from '../components/ui'
import { cloudReady, useAccount } from '../lib/cloud'
import { blankHabit, HabitEditor } from './Habits'
import { GoalForm } from './Body'
import { SignIn } from './Account'
import key from '../assets/brand/key.webp'

export function Welcome({ s }: { s: State }) {
  const account = useAccount(), [enter, setEnter] = useState(false)
  const have = s.habits.filter(h => !h.archived), ideas = TEMPLATES.slice(0, 8).filter(t => !hasLike(have, t)), [edit, setEdit] = useState<Habit | null>(null)
  const [step, setStep] = useState(0), [on, setOn] = useState<string[]>(have.length ? [] : TEMPLATES.slice(0, 3).map(t => t.name)), [kg, setKg] = useState<number | null>(latestWeight(s))
  const weigh = (n: number | null) => { setKg(n); set(x => ({ ...x, weights: [...x.weights.filter(w => w.date !== today()), ...(n && n >= 20 ? [{ date: today(), kg: n, from: 'manual' as const }] : [])] })) }
  const next = () => {
    set(x => { let hs = x.habits; for (const t of ideas) if (on.includes(t.name)) hs = [...hs, fromTemplate(t, nextColor(hs))]; return { ...x, habits: hs } })
    setStep(1)
  }
  const p = plan(s.profile, kg), finish = () => set(x => ({ ...x, onboarded: true }))
  return <main className="welcome">
    {step === 0 ? <>
      <div className="key"><img src={key} alt="" /><img src="./logo.png" alt="Streakbound" /></div>
      <p>Keep your habits and your hero fights on. Every one you finish pushes your hero further.</p>
      <h1>What do you want to keep up?</h1><p>Pick a few, or make your own. You can change all of it later.</p>
      <ul className="choose">{have.map(h => <li key={h.id}><button aria-pressed="true" aria-label={`Change ${h.name}`} style={{ ['--c' as string]: `var(--s-${h.color})` }} onClick={() => setEdit(h)}><HabitIcon name={h.icon} size={38} />{h.name}<Check size={18} strokeWidth={3} /></button></li>)}{ideas.map((t, i) => <li key={t.name}><button role="checkbox" aria-checked={on.includes(t.name)} style={{ ['--c' as string]: `var(--s-${i + 1})` }} onClick={() => setOn(on.includes(t.name) ? on.filter(n => n !== t.name) : [...on, t.name])}><HabitIcon name={t.icon} size={38} />{t.name}{on.includes(t.name) && <Check size={18} strokeWidth={3} />}</button></li>)}</ul>
      <button className="btn full" onClick={() => setEdit(blankHabit(s))}><Plus size={18} />Make your own</button>
      {edit && <HabitEditor s={s} habit={edit} onClose={() => setEdit(null)} />}
      <button className="btn solid full" onClick={next}>Continue</button>
      {cloudReady && !account.user && <button className="link" onClick={() => setEnter(true)}>I already have an account</button>}
      {account.user && <p className="note" role="status">{account.phase === 'syncing' ? 'Getting your profile…' : account.phase === 'offline' ? 'Signed in, but offline. Your profile will load once you reconnect.' : `Signed in as ${account.user.email}`}</p>}
      {enter && <SignIn first="in" onClose={() => setEnter(false)} />}
    </> : <>
      <h1>Want a calorie target?</h1><p>These details are only used to work out your target. Skip it if you only want to track habits.</p>
      <Field label="Weight now (kg)"><Num value={kg} max={400} onChange={weigh} /></Field>
      <GoalForm s={s} />
      {p.target && <p className="big">{p.target.toLocaleString()}<span> kcal a day{p.weeks ? `, about ${p.weeks} weeks to your goal` : ''}</span></p>}
      {p.notes.map(n => <p className="callout" key={n}>{n}</p>)}
      <button className="btn solid full" onClick={finish}>{p.target ? 'Use this target' : 'Finish'}</button>{!p.target && <button className="link" onClick={finish}>Skip for now</button>}
    </>}
  </main>
}
