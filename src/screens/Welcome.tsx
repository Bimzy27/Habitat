import { useState } from 'react'
import { Check } from 'lucide-react'
import type { State } from '../lib/types'
import { fromTemplate, nextColor, set, TEMPLATES } from '../lib/store'
import { today } from '../lib/dates'
import { latestWeight, plan } from '../lib/nutrition'
import { Field, HabitIcon, Num } from '../components/ui'
import { cloudReady, useAccount } from '../lib/cloud'
import { GoalForm } from './Body'
import { SignIn } from './Account'

export function Welcome({ s }: { s: State }) {
  const account = useAccount(), [enter, setEnter] = useState(false)
  const have = s.habits.filter(h => !h.archived)
  const [step, setStep] = useState(0), [on, setOn] = useState<string[]>(have.length ? have.map(h => h.name) : TEMPLATES.slice(0, 3).map(t => t.name)), [kg, setKg] = useState<number | null>(latestWeight(s))
  const weigh = (n: number | null) => { setKg(n); set(x => ({ ...x, weights: [...x.weights.filter(w => w.date !== today()), ...(n && n >= 20 ? [{ date: today(), kg: n, from: 'manual' as const }] : [])] })) }
  const next = () => {
    set(x => { let hs = x.habits; for (const t of TEMPLATES) if (on.includes(t.name) && !hs.some(h => h.name === t.name && !h.archived)) hs = [...hs, fromTemplate(t, nextColor(hs))]; return { ...x, habits: hs } })
    setStep(1)
  }
  const p = plan(s.profile, kg), finish = () => set(x => ({ ...x, onboarded: true }))
  return <main className="welcome">
    {step === 0 ? <>
      <div className="demo" aria-hidden>{([[1, 'stretch', 84], [2, 'gym', 60], [3, 'food', 36]] as const).map(([c, a, w]) => <i key={c} style={{ ['--c' as string]: `var(--deep-${c})`, width: `${w}%` }}><HabitIcon name={a} size={46} /></i>)}</div>
      <h1>What do you want to keep up?</h1><p>Pick a few to start. You can add your own and change these later.</p>
      <ul className="choose">{TEMPLATES.map((t, i) => <li key={t.name}><button role="checkbox" aria-checked={on.includes(t.name)} style={{ ['--c' as string]: `var(--s-${i + 1})` }} onClick={() => setOn(on.includes(t.name) ? on.filter(n => n !== t.name) : [...on, t.name])}><HabitIcon name={t.icon} size={38} />{t.name}{on.includes(t.name) && <Check size={18} strokeWidth={3} />}</button></li>)}</ul>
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
