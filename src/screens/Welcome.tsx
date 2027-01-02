import { useEffect, useRef, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import type { Habit, State } from '../lib/types'
import { set } from '../lib/store'
import { today } from '../lib/dates'
import { tracks } from '../lib/extras'
import { latestWeight, plan } from '../lib/nutrition'
import { Back, Field, HabitIcon, Num, onBack } from '../components/ui'
import { cloudReady, useAccount } from '../lib/cloud'
import { blankHabit, describe, Extras, HabitEditor, Ideas } from './HabitEditor'
import { asksWhen, When } from './First'
import { GoalForm } from './Body'
import { SignIn } from './Account'
import key from '../assets/brand/key.webp'
import { Elsewhere } from '../components/Elsewhere'
import { inside } from '../lib/inside'
import { campaign } from '../lib/from'
import { playStore } from '../lib/invite'
import { LAB } from '../lib/lab'
import { isPhone } from '../lib/native'
import { LanguagePick } from '../components/Language'
import { locale, tr } from '../lib/words'
import { Invited } from '../game/ui/Invite'
import { warm } from '../game/ui/Nameplate'
import { Portrait, Safe } from '../game/ui/bits'
import { lookOf } from '../game/rules/wardrobe'
import { STARTER } from '../game/rules/items'
import { useDesk } from '../lib/desk'

/** The first visit: hello, the hero, the person's own habits, and a calorie target only for those who want to log food. Nothing is ever picked for them.
 *  The hero comes before the habits, asked for by the owner: it makes people want to play, and habits take some thought. onHero: the way there, for who has none yet. */
export function Welcome({ s, onHero }: { s: State; onHero?: () => void }) {
  const have = s.habits.filter(h => !h.archived), [step, setStep] = useState<'hello' | 'habits' | 'target'>(have.length || !onHero ? 'habits' : 'hello')
  const finish = () => { set(x => ({ ...x, onboarded: true })); requestAnimationFrame(() => scrollTo(0, 0)) /* or Today begins further down, where the fight is out of sight */ }, to = (x: typeof step) => { setStep(x); scrollTo(0, 0) }, back = () => to(step === 'target' ? 'habits' : 'hello')
  useEffect(() => step === 'hello' ? undefined : onBack(back), [step])
  // While the first page is read, the pictures of the next one are fetched, or creating a hero would begin with an empty frame.
  useEffect(() => { if (!onHero) return; const t = setTimeout(() => warm().catch(() => {}), 600); return () => clearTimeout(t) }, [!onHero])
  if (step === 'hello') return <Hello hero={!!onHero} onNext={onHero ?? (() => to('habits'))} />
  if (step === 'target') return <Target s={s} onBack={back} onNext={finish} />
  return <Choose s={s} have={have} onBack={back} onNext={() => tracks(s, 'food') ? to('target') : finish()} />
}

/** Whether Google Play is any use here: on the website, and not on an iPhone or iPad, which calls itself a Mac. */
const toPlay = () => !isPhone && !LAB && !/iPhone|iPad|iPod/.test(navigator.userAgent) && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
function Hello({ hero, onNext }: { hero: boolean; onNext: () => void }) {
  const account = useAccount(), [enter, setEnter] = useState(false), [away, setAway] = useState(false)
  return <main className="welcome hello">
    <div className="key"><img src="./logo.png" alt="Streakbound" /><img src={key} alt="" /><LanguagePick quiet /></div>
    <div className="say"><h1>{tr('Your habits power your hero')}</h1><p>{tr('Keep your habits and your hero fights on. Every one you finish pushes your hero further.')}</p>
      <Invited />
      <button className="btn solid full" onClick={() => inside() ? setAway(true) : onNext()}>{hero ? tr('Create your hero') : tr('Set up my habits')}</button>
      {toPlay() && <a className="btn full" href={playStore(undefined, campaign())} target="_blank" rel="noopener">{tr('Get it on Google Play')}</a>}
      {cloudReady && !account.user && <button className="link" onClick={() => setEnter(true)}>{tr('I already have an account')}</button>}
      {account.user && <p className="note" role="status">{account.phase === 'syncing' ? tr('Getting your profile…') : account.phase === 'offline' ? tr('Signed in, but offline. Your profile will load once you reconnect.') : tr('Signed in as {email}', { email: account.user.email ?? '' })}</p>}</div>
    {away && <Elsewhere onClose={() => setAway(false)} onStay={onNext} />}
    {enter && <SignIn known onClose={() => setEnter(false)} />}
  </main>
}

function Choose({ s, have, onBack, onNext }: { s: State; have: Habit[]; onBack: () => void; onNext: () => void }) {
  const [edit, setEdit] = useState<Habit | null>(null), [name, setName] = useState(''), had = useRef(have.length), [when, setWhen] = useState<Habit | null>(null), desk = useDesk(), g = s.game
  // Only the very first habit is asked about.
  useEffect(() => { if (!had.current && have.length === 1 && asksWhen(have[0])) setWhen(have[0]); had.current = have.length }, [have.length])
  return <main className="welcome picking">
    <header><Back onClick={onBack} /><h1>{tr('What do you want to keep up?')}</h1></header>
    <section className="mine">
      <form className="own" onSubmit={e => { e.preventDefault(); setEdit(blankHabit(s, name.trim())); setName('') }}>
        <Field label={tr('Make your own')}><input value={name} maxLength={40} enterKeyHint="next" placeholder={tr('Such as Practise guitar')} onChange={e => setName(e.target.value)} /></Field>
        <button className="btn solid" aria-label={tr('New habit')}><Plus size={22} strokeWidth={2.8} /></button>
      </form>
      {have.length > 0 && <ul className="made" aria-label={tr('Your habits')}>{have.map(h => <li key={h.id}><button aria-label={tr('Change {what}', { what: h.name })} style={{ ['--c' as string]: `var(--s-${h.color})` }} onClick={() => setEdit(h)}><span className="blob"><HabitIcon name={h.icon} size={36} /></span><span><b>{h.name}</b><small>{describe(h)}</small></span><Pencil size={17} aria-hidden /></button></li>)}</ul>}
      {desk && g.race && <Safe quiet><Portrait className="waiting" worn={Object.keys(g.worn).length ? lookOf(g) : { ...STARTER, as: g.as }} race={g.race} realm={0} tier={1} motion={s.settings.motion} label={tr('Your hero')} cheer={have.length} /></Safe>}
    </section>
    <div className="more"><Ideas s={s} onPick={setEdit} /><Extras s={s} /></div>
    <div className="onward">{have.length ? <button className="btn solid full" onClick={onNext}>{tr('Continue')}</button> : <button className="btn full" onClick={onNext}>{tr('Skip for now')}</button>}</div>
    {edit && <HabitEditor key={edit.id} s={s} habit={edit} onClose={() => setEdit(null)} />}
    {when && <When h={when} onClose={() => setWhen(null)} />}
  </main>
}

function Target({ s, onBack, onNext }: { s: State; onBack: () => void; onNext: () => void }) {
  const [kg, setKg] = useState<number | null>(latestWeight(s)), p = plan(s.profile, kg)
  const weigh = (n: number | null) => { setKg(n); set(x => ({ ...x, weights: [...x.weights.filter(w => w.date !== today()), ...(n && n >= 20 ? [{ date: today(), kg: n, from: 'manual' as const }] : [])] })) }
  return <main className="welcome">
    <header><Back onClick={onBack} /><h1>{tr('Want a calorie target?')}</h1></header><p>{tr('These details are only used to work out your target. Skip it if you only want to track habits.')}</p>
    <Field label={tr('Weight now (kg)')}><Num value={kg} max={400} onChange={weigh} /></Field>
    <GoalForm s={s} />
    {p.target && <p className="big">{p.target.toLocaleString(locale)}<span> {p.weeks ? tr('kcal a day, about {n} week to your goal|kcal a day, about {n} weeks to your goal', { n: p.weeks }) : tr('kcal a day')}</span></p>}
    {p.notes.map(n => <p className="callout" key={n}>{n}</p>)}
    <button className="btn solid full" onClick={onNext}>{p.target ? tr('Use this target') : tr('Finish')}</button>{!p.target && <button className="link" onClick={onNext}>{tr('Skip for now')}</button>}
  </main>
}
