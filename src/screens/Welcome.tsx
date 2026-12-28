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
import { LanguagePick } from '../components/Language'
import { locale, tr } from '../lib/words'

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
      <LanguagePick quiet />
      <p>{tr('Keep your habits and your hero fights on. Every one you finish pushes your hero further.')}</p>
      <h1>{tr('What do you want to keep up?')}</h1><p>{tr('Pick a few, or make your own. You can change all of it later.')}</p>
      <ul className="choose">{have.map(h => <li key={h.id}><button aria-pressed="true" aria-label={tr('Change {what}', { what: h.name })} style={{ ['--c' as string]: `var(--s-${h.color})` }} onClick={() => setEdit(h)}><HabitIcon name={h.icon} size={38} />{h.name}<Check size={18} strokeWidth={3} /></button></li>)}{ideas.map((t, i) => <li key={t.name}><button role="checkbox" aria-checked={on.includes(t.name)} style={{ ['--c' as string]: `var(--s-${i + 1})` }} onClick={() => setOn(on.includes(t.name) ? on.filter(n => n !== t.name) : [...on, t.name])}><HabitIcon name={t.icon} size={38} />{t.name}{on.includes(t.name) && <Check size={18} strokeWidth={3} />}</button></li>)}</ul>
      <button className="btn full" onClick={() => setEdit(blankHabit(s))}><Plus size={18} />{tr('Make your own')}</button>
      {edit && <HabitEditor s={s} habit={edit} onClose={() => setEdit(null)} />}
      <button className="btn solid full" onClick={next}>{tr('Continue')}</button>
      {cloudReady && !account.user && <button className="link" onClick={() => setEnter(true)}>{tr('I already have an account')}</button>}
      {account.user && <p className="note" role="status">{account.phase === 'syncing' ? tr('Getting your profile…') : account.phase === 'offline' ? tr('Signed in, but offline. Your profile will load once you reconnect.') : tr('Signed in as {email}', { email: account.user.email ?? '' })}</p>}
      {enter && <SignIn first="in" onClose={() => setEnter(false)} />}
    </> : <>
      <h1>{tr('Want a calorie target?')}</h1><p>{tr('These details are only used to work out your target. Skip it if you only want to track habits.')}</p>
      <Field label={tr('Weight now (kg)')}><Num value={kg} max={400} onChange={weigh} /></Field>
      <GoalForm s={s} />
      {p.target && <p className="big">{p.target.toLocaleString(locale)}<span> {p.weeks ? tr('kcal a day, about {n} week to your goal|kcal a day, about {n} weeks to your goal', { n: p.weeks }) : tr('kcal a day')}</span></p>}
      {p.notes.map(n => <p className="callout" key={n}>{n}</p>)}
      <button className="btn solid full" onClick={finish}>{p.target ? tr('Use this target') : tr('Finish')}</button>{!p.target && <button className="link" onClick={finish}>{tr('Skip for now')}</button>}
    </>}
  </main>
}
