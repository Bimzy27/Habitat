import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react'
import type { Habit, Schedule, Source, State } from '../lib/types'
import { DAY_NAMES, lastDays, today } from '../lib/dates'
import { isDone, isDue, streak } from '../lib/streaks'
import { dropHabit, fromTemplate, get, hasLike, nextColor, saveHabit, set, TEMPLATES, uid } from '../lib/store'
import { AppUsage, isAndroid, type PhoneApp } from '../lib/native'
import { HEALTH } from '../lib/update'
import { allowReminders } from '../lib/reminders'
import { syncAll } from '../lib/sync'
import { TOKENS } from '../components/tokens'
import type { Go } from '../App'
import { Consent, useAppAccess } from '../components/Consent'
import { Back, Field, HabitIcon, Num, Pick, Sheet, toast } from '../components/ui'
import { tr } from '../lib/words'

const describe = (x: Schedule) => x.type === 'daily' ? tr('Every day') : x.type === 'weekly' ? tr('{n} time a week|{n} times a week', { n: x.times }) : x.days.length === 7 ? tr('Every day') : x.days.map(d => DAY_NAMES[d]).join(', ')
const from = (h: Habit) => h.source.kind === 'app' ? h.source.watch ? tr('Shows your time in {app}', { app: h.source.appName }) : tr('Ticks itself after {n} min in {app}', { n: h.source.minMinutes, app: h.source.appName }) : h.source.kind === 'workout' ? tr('Ticks itself from workouts') : h.source.kind === 'steps' ? tr('Counts your steps') : h.source.kind === 'food' ? tr('Ticks itself when you log food') : ''

/** An empty habit for the editor. */
export const blankHabit = (s: State): Habit => ({ id: uid(), name: '', icon: 'star', color: nextColor(s.habits), schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: today() })

export function HabitEditor({ s, habit, onClose }: { s: State; habit: Habit; onClose: () => void }) {
  const [h, setH] = useState(habit), [apps, setApps] = useState<PhoneApp[]>([]), isNew = !s.habits.some(x => x.id === habit.id)
  const [sure, setSure] = useState(false), access = useAppAccess(), [ask, setAsk] = useState(false)
  const up = (p: Partial<Habit>) => setH(x => ({ ...x, ...p }))
  useEffect(() => { if (isAndroid && h.source.kind === 'app' && !apps.length) AppUsage.listApps().then(r => setApps(r.apps)).catch(() => {}) }, [h.source.kind])
  const sch = h.schedule, src = h.source
  const setSource = (kind: Source['kind']) => {
    const source: Source = kind === 'app' ? { kind, packageName: '', appName: '', minMinutes: 5 } : kind === 'workout' ? { kind, group: 'gym' } : { kind } as Source
    up({ source, ...(kind === 'steps' ? { target: h.target > 100 ? h.target : 8000, unit: tr('steps') } : src.kind === 'steps' ? { target: 1, unit: undefined } : {}) })
  }
  const save = async () => {
    const name = h.name.trim()
    if (!name) return toast(tr('Give the habit a name first.'))
    if (sch.type === 'days' && !sch.days.length) return toast(tr('Pick at least one day.'))
    if (src.kind === 'app' && !src.packageName) return toast(tr('Choose the app to link, or tick the habit yourself.'))
    if (h.reminder && !(await allowReminders())) toast(tr('Reminders need notification access. You can allow it in Android settings.'))
    saveHabit({ ...h, name, target: h.target || 1 }); syncAll(); onClose()
  }
  const drop = () => { const { habits, logs } = get(); dropHabit(h.id); onClose(); toast(tr('{what} deleted', { what: habit.name }), () => set(x => ({ ...x, habits, logs }))) }
  return <Sheet title={isNew ? tr('New habit') : tr('Edit habit')} onClose={onClose} foot={<button className="btn solid full" onClick={save}>{isNew ? tr('Add habit') : tr('Save habit')}</button>}>
    <Field label={tr('Name')}><input value={h.name} maxLength={40} onChange={e => up({ name: e.target.value })} placeholder={tr('Such as Practise guitar')} /></Field>
    <div className="field"><span>{tr('Look')}</span>
      <div className="swatches" role="radiogroup" aria-label={tr('Colour')}>{[1, 2, 3, 4, 5, 6, 7, 8].map(c => <button key={c} role="radio" aria-checked={h.color === c} aria-label={tr('Colour {n}', { n: c })} style={{ background: `var(--s-${c})` }} onClick={() => up({ color: c })} />)}</div>
      <div className="icons" role="radiogroup" aria-label={tr('Icon')}>{Object.entries(TOKENS).map(([i, c]) => <button key={i} role="radio" aria-checked={h.icon === i} aria-label={c} onClick={() => up({ icon: i })}><HabitIcon name={i} size={38} /></button>)}</div>
    </div>
    <div className="field"><span>{tr('How often')}</span>
      <Pick label={tr('How often')} value={sch.type} options={[{ v: 'daily', label: tr('Every day') }, { v: 'days', label: tr('Set days') }, { v: 'weekly', label: tr('Times a week') }]}
        onChange={v => up({ schedule: v === 'daily' ? { type: 'daily' } : v === 'days' ? { type: 'days', days: [0, 1, 2, 3, 4] } : { type: 'weekly', times: 3 } })} />
      {sch.type === 'days' && <div className="days">{DAY_NAMES.map((d, i) => <button key={d} aria-pressed={sch.days.includes(i)} onClick={() => up({ schedule: { type: 'days', days: sch.days.includes(i) ? sch.days.filter(x => x !== i) : [...sch.days, i].sort() } })}>{d}</button>)}</div>}
      {sch.type === 'weekly' && <Pick label={tr('Times a week')} value={sch.times} options={[1, 2, 3, 4, 5, 6].map(v => ({ v, label: String(v) }))} onChange={times => up({ schedule: { type: 'weekly', times } })} />}
    </div>
    <div className="two">
      <Field label={tr('Amount for a full day')} hint={src.kind === 'steps' ? undefined : tr('Leave at 1 for a simple tick.')}><Num value={h.target} min={1} onChange={n => up({ target: n ?? 1 })} /></Field>
      <Field label={tr('Unit')}><input value={h.unit ?? ''} maxLength={12} placeholder={tr('glasses, pages')} disabled={src.kind === 'steps'} onChange={e => up({ unit: e.target.value || undefined })} /></Field>
    </div>
    <Field label={tr('Connect it (optional)')} hint={src.kind === 'app' ? tr('Android shows how long the app was open, not what you did in it.') : src.kind === 'workout' ? HEALTH ? tr('Uses workouts you log here or share through Health Connect.') : tr('Uses workouts you log here.') : src.kind === 'steps' ? tr('Uses the steps your phone shares through Health Connect.') : !isAndroid ? tr('Linking another app needs the Android app.') : undefined}>
      <select value={src.kind} onChange={e => setSource(e.target.value as Source['kind'])}>
        <option value="manual">{tr('To nothing, I tick it myself')}</option>{(isAndroid || habit.source.kind === 'app') && <option value="app">{tr('To another app on my phone')}</option>}<option value="workout">{tr('To my workouts')}</option>{(HEALTH || src.kind === 'steps') && <option value="steps">{tr('To my steps')}</option>}<option value="food">{tr('To my food log')}</option>
      </select>
    </Field>
    {src.kind === 'app' && <>
      <Field label={tr('App')}>{apps.length ? <select value={src.packageName} onChange={e => up({ source: { ...src, packageName: e.target.value, appName: apps.find(a => a.packageName === e.target.value)?.name ?? src.appName } })}>
        {!apps.some(a => a.packageName === src.packageName) && <option value={src.packageName} disabled={!src.packageName}>{src.packageName ? tr('{app} (not installed)', { app: src.appName }) : tr('Choose an app')}</option>}
        {apps.map(a => <option key={a.packageName} value={a.packageName}>{a.name}</option>)}</select> : <input value={src.appName} disabled />}</Field>
      <label className="check"><input type="checkbox" checked={!src.watch} onChange={e => up({ source: { ...src, watch: e.target.checked ? undefined : true } })} />{tr('Tick the habit for me')}</label>
      {!src.watch && <Field label={tr('After this many minutes')}><Num value={src.minMinutes} min={1} max={240} onChange={n => up({ source: { ...src, minMinutes: n ?? 1 } })} /></Field>}
      {isAndroid && !access && <div className="callout"><p>{tr('Android has to allow Streakbound to see how long apps are open.')}</p><button className="btn small" onClick={() => setAsk(true)}>{tr('Allow it')}</button></div>}
      {ask && <Consent what="apps" onNo={() => setAsk(false)} onYes={() => { setAsk(false); AppUsage.openAccessSettings().catch(() => toast(tr('Open Android settings and look for usage access.'))) }} />}
    </>}
    {src.kind === 'workout' && <Pick label={tr('Workout kind')} value={src.group} options={[{ v: 'gym', label: tr('Gym') }, { v: 'stretch', label: tr('Stretch') }, { v: 'cardio', label: tr('Cardio') }, { v: 'any', label: tr('Any') }]} onChange={group => up({ source: { ...src, group } })} />}
    <Field label={tr('Reminder')} hint={isAndroid ? tr('Skipped on days it is already done.') : tr('Reminders work in the Android app.')}><input type="time" value={h.reminder ?? ''} disabled={!isAndroid} onChange={e => up({ reminder: e.target.value || undefined })} /></Field>
    {!isNew && <div className="danger-zone">
      <button className="btn small" onClick={() => { saveHabit({ ...habit, archived: !habit.archived }); onClose() }}>{habit.archived ? tr('Bring back') : tr('Archive habit')}</button>
      <button className="btn small danger" onClick={() => { if (!sure) return setSure(true); drop() }}>{sure ? tr('Tap again to delete it and its history') : tr('Delete habit')}</button>
    </div>}
  </Sheet>
}

export function Habits({ s, go, start }: { s: State; go: Go; start?: string }) {
  const live = s.habits.filter(h => !h.archived), old = s.habits.filter(h => h.archived)
    const [edit, setEdit] = useState<Habit | null>(() => start === 'new' ? blankHabit(s) : null)
  const ideas = TEMPLATES.filter(t => !hasLike(s.habits, t))
  const move = (i: number, by: number) => set(x => { const a = x.habits.indexOf(live[i]), b = x.habits.indexOf(live[i + by]), hs = [...x.habits]; [hs[a], hs[b]] = [hs[b], hs[a]]; return { ...x, habits: hs } })
  return <>
    <header className="top"><Back onClick={() => go('home')} /><div><h1>{tr('Your habits')}</h1><p>{live.length ? tr('{n} on the go', { n: live.length }) : tr('Pick one to begin')}</p></div><button className="btn solid" onClick={() => setEdit(blankHabit(s))}><Plus size={18} />{tr('New')}</button></header>
    <div className="list">{live.map((h, i) => {
      const k = streak(s, h), days = lastDays(28).filter(d => d >= h.created || isDone(s, h, d)), due = days.filter(d => isDue(h, d)), hit = due.filter(d => isDone(s, h, d)).length
      return <article key={h.id} className="hcard" style={{ ['--c' as string]: `var(--s-${h.color})` }}>
        <span className="blob"><HabitIcon name={h.icon} size={42} /></span>
        <div className="hinfo"><h2>{h.name}</h2><p>{describe(h.schedule)}{from(h) && <><br />{from(h)}</>}</p>
          <div className="strip" role="img" aria-label={tr('Done on {k} of the last {n} planned days', { k: hit, n: due.length })}>{lastDays(28).map(d => <i key={d} className={isDone(s, h, d) ? 'on' : ''} />)}</div></div>
        <dl><div><dt>{tr('Now')}</dt><dd>{k.current}</dd></div><div><dt>{tr('Best')}</dt><dd>{k.best}</dd></div><small>{k.unit === 'week' ? tr('weeks') : tr('days')}</small></dl>
        <div className="hacts">
          <button className="icon-btn" aria-label={tr('Move {what} up', { what: h.name })} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={17} /></button>
          <button className="icon-btn" aria-label={tr('Move {what} down', { what: h.name })} disabled={i === live.length - 1} onClick={() => move(i, 1)}><ArrowDown size={17} /></button>
          <button className="icon-btn" aria-label={tr('Edit {what}', { what: h.name })} onClick={() => setEdit(h)}><Pencil size={17} /></button>
        </div>
      </article>
    })}</div>
    {ideas.length > 0 && <section className="ideas"><h2>{tr('Ideas to add')}</h2><div>{ideas.map(t => <button key={t.name} className="btn" onClick={() => { saveHabit(fromTemplate(t, nextColor(s.habits))); toast(tr('{what} added', { what: t.name })); syncAll() }}><HabitIcon name={t.icon} size={28} />{t.name}</button>)}</div></section>}
    {old.length > 0 && <section className="ideas"><h2>{tr('Archived')}</h2><div>{old.map(h => <button key={h.id} className="btn" onClick={() => setEdit(h)}><HabitIcon name={h.icon} size={28} />{h.name}</button>)}</div></section>}
    {edit && <HabitEditor key={edit.id} s={s} habit={edit} onClose={() => setEdit(null)} />}
  </>
}
