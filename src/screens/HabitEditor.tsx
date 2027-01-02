import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bell, ChevronDown, Link2, Palette, Plus, Repeat, Target, type LucideIcon } from 'lucide-react'
import type { Habit, Schedule, Source, State } from '../lib/types'
import { DAY_NAMES, today } from '../lib/dates'
import { AREAS, dropHabit, fromTemplate, get, hasLike, likely, nextColor, saveHabit, set, uid } from '../lib/store'
import { needs, offered, tracks, type Extra } from '../lib/extras'
import { AppUsage, isAndroid, isIOS, isPhone, type PhoneApp } from '../lib/native'
import { HEALTH } from '../lib/update'
import { allowReminders } from '../lib/reminders'
import { syncAll } from '../lib/sync'
import { TOKENS } from '../components/tokens'
import { canSkip, SkipButton, SkipNote } from '../components/Skip'
import { Late, TimeIt } from '../components/TimeIt'
import { timed } from '../lib/timer'
import { Consent, useAppAccess } from '../components/Consent'
import { Field, HabitIcon, Num, Pick, Sheet, toast } from '../components/ui'
import { locale, num, tr } from '../lib/words'

const often = (x: Schedule) => x.type === 'daily' ? tr('Every day') : x.type === 'weekly' ? tr('{n} time a week|{n} times a week', { n: x.times }) : x.days.length === 7 ? tr('Every day') : x.days.map(d => DAY_NAMES[d]).join(', ')
/** What a habit asks for, in a few words: how often, and how much if it is counted. */
export const describe = (h: Habit) => often(h.schedule) + (timed(h) ? ` · ${tr('{n} min timer', { n: num(h.target) })}` : h.target > 1 ? ` · ${num(h.target)} ${h.unit ?? ''}`.trimEnd() : '')
/** What ticks a habit apart from the person, or nothing. */
export const linkOf = (h: Habit) => h.source.kind === 'app' ? h.source.watch ? tr('Shows your time in {app}', { app: h.source.appName }) : tr('Ticks itself after {n} min in {app}', { n: h.source.minMinutes, app: h.source.appName }) : h.source.kind === 'workout' ? tr('Ticks itself from workouts') : h.source.kind === 'steps' ? tr('Counts your steps') : h.source.kind === 'food' ? tr('Ticks itself when you log food') : ''

/** A new habit for the editor, empty or with the name someone typed. */
export const blankHabit = (s: State, name = ''): Habit => ({ id: uid(), name, icon: likely(name) ?? 'star', color: nextColor(s.habits), schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: today() })

/** Ideas by area of life. An idea is only a start: it opens in the editor, and nothing is added before the person has looked at it there. */
export function Ideas({ s, onPick }: { s: State; onPick: (h: Habit) => void }) {
  const left = AREAS.map(a => ({ ...a, ideas: a.ideas.filter(t => !hasLike(s.habits, t)) })).filter(a => a.ideas.length), [at, setAt] = useState(''), area = left.find(a => a.name === at) ?? left[0]
  if (!area) return null
  return <section className="ideas"><h2>{tr('Need an idea?')}</h2>
    <div className="areas" role="radiogroup" aria-label={tr('Areas of life')}>{left.map(a => <button key={a.name} role="radio" aria-checked={a === area} onClick={() => setAt(a.name)}>{a.name}</button>)}</div>
    <div className="from">{area.ideas.map(t => <button key={t.name} onClick={() => onPick(fromTemplate(t, nextColor(s.habits)))}><HabitIcon name={t.icon} size={34} /><span>{t.name}</span><Plus size={17} aria-hidden /></button>)}</div>
  </section>
}

/** What can be kept track of beside habits, under the habits on the first visit and on Your habits. Off until somebody asks for it, or a habit needs it. */
export function Extras({ s }: { s: State }) {
  const list: [Extra, string, string][] = [['food', 'food', tr('Food@diary')], ['weight', 'heart', tr('Weight')], ['workouts', 'gym', tr('Workouts')]]
  return <section className="ideas extras"><h2>{tr('Also keep track of')}</h2>
    <ul>{list.filter(([x]) => offered(s, x)).map(([x, art, name]) => { const by = needs(s, x); return <li key={x}><label className="check"><HabitIcon name={art} size={34} /><span>{name}{by && <small>{tr('Comes with {habit}', { habit: by.name })}</small>}</span>
      <input type="checkbox" checked={tracks(s, x)} disabled={!!by} onChange={e => { const on = e.target.checked; set(y => ({ ...y, profile: { ...y.profile, tracks: { ...y.profile.tracks, [x]: on } } })) }} /></label></li> })}</ul>
  </section>
}

/** One line of the editor: a question and its answer, which open to be changed. A habit is ready with nothing but a name, so none is open at first. */
const Row = ({ Icon, name, now, open, onOpen, children }: { Icon: LucideIcon; name: string; now: string; open: boolean; onOpen: () => void; children: ReactNode }) => {
  const box = useRef<HTMLDivElement>(null)
  // The row above closes when this one opens, which moves everything: what was asked for stays in sight.
  useEffect(() => { if (open) box.current?.scrollIntoView({ block: 'nearest' }) }, [open])
  return <div className={'fold' + (open ? ' open' : '')} ref={box}><button type="button" aria-expanded={open} onClick={onOpen}><Icon size={20} aria-hidden /><span><b>{name}</b> <small>{now}</small></span><ChevronDown size={20} aria-hidden /></button>{open && <div>{children}</div>}</div>
}
/** A reminder the way the person reads a clock. */
const clock = (at: string) => { const [h, m] = at.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }) }

export function HabitEditor({ s, habit, onClose }: { s: State; habit: Habit; onClose: () => void }) {
  const [h, setH] = useState(habit), [apps, setApps] = useState<PhoneApp[]>([]), isNew = !s.habits.some(x => x.id === habit.id)
  const [sure, setSure] = useState(false), access = useAppAccess(), [ask, setAsk] = useState(false)
  const [open, setOpen] = useState<'' | 'look' | 'often' | 'much' | 'remind' | 'link'>(''), row = (x: typeof open) => ({ open: open === x, onOpen: () => setOpen(open === x ? '' : x) }), look = open === 'look', [count, setCount] = useState(habit.target > 1 || !!habit.unit), chose = useRef(!isNew), name = useRef<HTMLInputElement>(null)
  const up = (p: Partial<Habit>) => setH(x => ({ ...x, ...p }))
  useEffect(() => { if (!habit.name) name.current?.focus() }, [])
  useEffect(() => { if (isAndroid && h.source.kind === 'app' && !apps.length) AppUsage.listApps().then(r => setApps(r.apps)).catch(() => {}) }, [h.source.kind])
  const sch = h.schedule, src = h.source, steps = src.kind === 'steps', time = count && timed(h), units = [tr('minutes'), tr('pages'), tr('glasses')]
  const setSource = (kind: Source['kind']) => {
    const source: Source = kind === 'app' ? { kind, packageName: '', appName: '', minMinutes: 5 } : kind === 'workout' ? { kind, group: 'gym' } : { kind } as Source
    // What is linked ticks itself, so there is nothing to time.
    up({ source, timer: kind === 'manual' ? h.timer : undefined, ...(kind === 'steps' ? { target: h.target > 100 ? h.target : 8000, unit: tr('steps') } : steps ? { target: 1, unit: undefined } : {}) })
    if (kind === 'steps' || steps) setCount(kind === 'steps')
  }
  const save = async () => {
    const called = h.name.trim()
    if (!called) { name.current?.focus(); return toast(tr('Give the habit a name first.')) }
    if (sch.type === 'days' && !sch.days.length) { setOpen('often'); return toast(tr('Pick at least one day.')) }
    if (src.kind === 'app' && !src.packageName) { setOpen('link'); return toast(tr('Choose the app to link, or tick the habit yourself.')) }
    if (h.reminder && !(await allowReminders())) toast(tr('Reminders need notification access. You can allow it in the settings of your phone.'))
    saveHabit({ ...h, name: called, ...(count ? { target: h.target || 1, unit: h.unit?.trim() || undefined } : { target: 1, unit: undefined }) }); syncAll(); onClose()
  }
  const drop = () => { const { habits, logs, skips } = get(); dropHabit(h.id); onClose(); toast(tr('{what} deleted', { what: habit.name }), () => set(x => ({ ...x, habits, logs, skips }))) }
  return <Sheet title={isNew ? tr('New habit') : tr('Edit habit')} onClose={onClose} foot={<button className="btn solid full" onClick={save}>{isNew ? tr('Add habit') : tr('Save habit')}</button>}><div className="habit-form">
    <div className="called" style={{ ['--c' as string]: `var(--s-${h.color})` }}>
      <button type="button" className="blob" aria-label={tr('Change the look')} aria-expanded={look} onClick={row('look').onOpen}><HabitIcon name={h.icon} size={46} /><i><Palette size={14} /></i></button>
      <Field label={tr('Name')}><input ref={name} value={h.name} maxLength={40} onChange={e => up({ name: e.target.value, ...(chose.current ? {} : { icon: likely(e.target.value) ?? habit.icon }) })} placeholder={tr('Such as Practise guitar')} /></Field>
    </div>
    {look && <div className="field looks">
      <div className="swatches" role="radiogroup" aria-label={tr('Colour')}>{[1, 2, 3, 4, 5, 6, 7, 8].map(c => <button key={c} role="radio" aria-checked={h.color === c} aria-label={tr('Colour {n}', { n: c })} style={{ background: `var(--s-${c})` }} onClick={() => up({ color: c })} />)}</div>
      <div className="icons" role="radiogroup" aria-label={tr('Icon')}>{Object.entries(TOKENS).map(([i, c]) => <button key={i} role="radio" aria-checked={h.icon === i} aria-label={c} onClick={() => { chose.current = true; up({ icon: i }) }}><HabitIcon name={i} size={38} /></button>)}</div>
    </div>}
    <div className="folds">
    <Row Icon={Repeat} name={tr('How often')} now={often(sch) || tr('Set days')} {...row('often')}>
      <Pick label={tr('How often')} value={sch.type} options={[{ v: 'daily', label: tr('Every day') }, { v: 'days', label: tr('Set days') }, { v: 'weekly', label: tr('Times a week') }]}
        onChange={v => up({ schedule: v === 'daily' ? { type: 'daily' } : v === 'days' ? { type: 'days', days: [0, 1, 2, 3, 4] } : { type: 'weekly', times: 3 } })} />
      {sch.type === 'days' && <div className="days">{DAY_NAMES.map((d, i) => <button key={d} aria-pressed={sch.days.includes(i)} onClick={() => up({ schedule: { type: 'days', days: sch.days.includes(i) ? sch.days.filter(x => x !== i) : [...sch.days, i].sort() } })}>{d}</button>)}</div>}
      {sch.type === 'weekly' && <Pick label={tr('Times a week')} value={sch.times} options={[1, 2, 3, 4, 5, 6].map(v => ({ v, label: String(v) }))} onChange={times => up({ schedule: { type: 'weekly', times } })} />}
    </Row>
    <Row Icon={Target} name={tr('How much')} now={time ? tr('{n} min timer', { n: num(h.target) }) : count ? `${num(h.target)} ${h.unit ?? ''}`.trimEnd() : tr('Just tick it')} {...row('much')}>
      {!steps && <Pick label={tr('How much')} value={time ? 'time' : count ? 'count' : 'tick'} options={[{ v: 'tick', label: tr('Just tick it') }, { v: 'count', label: tr('Count it') }, ...(src.kind === 'manual' ? [{ v: 'time', label: tr('Time it') }] : [])]} onChange={v => {
        setCount(v !== 'tick')
        if (v === 'time') up({ timer: true, target: h.target > 1 && h.unit === units[0] ? Math.round(h.target) : 30, unit: units[0] })
        else up({ timer: undefined, ...(v === 'count' && h.target === 1 ? { target: 10, unit: h.unit ?? units[0] } : {}) })
      }} />}
      {time && <TimeIt minutes={h.target} onChange={target => up({ target })} />}
      {count && !time && <div className="amount"><Num label={tr('Amount for a full day')} value={h.target} min={1} onChange={n => up({ target: n ?? 1 })} /><input aria-label={tr('Unit')} value={h.unit ?? ''} maxLength={12} placeholder={tr('Unit')} disabled={steps} onChange={e => up({ unit: e.target.value || undefined })} /></div>}
      {count && !steps && !time && <div className="chips">{units.filter(u => u !== h.unit).map(u => <button type="button" key={u} onClick={() => up({ unit: u })}>{u}</button>)}</div>}
    </Row>
    {(isPhone || h.reminder) && <Row Icon={Bell} name={tr('Reminder')} now={h.reminder ? clock(h.reminder) : tr('Off')} {...row('remind')}><input type="time" aria-label={tr('Reminder')} value={h.reminder ?? ''} disabled={!isPhone} onChange={e => up({ reminder: e.target.value || undefined })} />{h.reminder && <Late />}</Row>}
    <Row Icon={Link2} name={tr('Connect it')} now={src.kind === 'app' && !src.packageName ? tr('Choose an app') : linkOf(h) || tr('You tick it yourself')} {...row('link')}>
      <Field label={tr('Connect to')} hint={src.kind === 'app' ? isIOS ? tr('Your phone counts the minutes. Sign in with the same account there and here to see them.') : tr('Android shows how long the app was open, not what you did in it.') : src.kind === 'workout' ? HEALTH ? tr('Uses workouts you log here or share through Health Connect.') : tr('Uses workouts you log here.') : isIOS ? undefined : steps ? tr('Uses the steps your phone shares through Health Connect.') : !isAndroid ? tr('Linking another app needs the Android app.') : undefined}>
        <select value={src.kind} onChange={e => setSource(e.target.value as Source['kind'])}>
          <option value="manual">{tr('To nothing, I tick it myself')}</option>{(isAndroid || habit.source.kind === 'app') && <option value="app">{tr('To another app on my phone')}</option>}<option value="workout">{tr('To my workouts')}</option>{(HEALTH || steps) && <option value="steps">{tr('To my steps')}</option>}<option value="food">{tr('To my food log')}</option>
        </select>
      </Field>
      {src.kind === 'app' && <>
        <Field label={tr('App')}>{apps.length ? <select value={src.packageName} onChange={e => up({ source: { ...src, packageName: e.target.value, appName: apps.find(a => a.packageName === e.target.value)?.name ?? src.appName } })}>
          {!apps.some(a => a.packageName === src.packageName) && <option value={src.packageName} disabled={!src.packageName}>{src.packageName ? tr('{app} (not installed)', { app: src.appName }) : tr('Choose an app')}</option>}
          {apps.map(a => <option key={a.packageName} value={a.packageName}>{a.name}</option>)}</select> : <input value={src.appName} disabled />}</Field>
        <label className="check"><input type="checkbox" checked={!src.watch} onChange={e => up({ source: { ...src, watch: e.target.checked ? undefined : true } })} />{tr('Tick the habit for me')}</label>
        {!src.watch && <Field label={tr('After this many minutes')}><Num value={src.minMinutes} min={1} max={240} onChange={n => up({ source: { ...src, minMinutes: n ?? 1 } })} /></Field>}
        {isAndroid && !access && <div className="callout"><p>{tr('Android has to allow Streakbound to see how long apps are open.')}</p><button className="btn small" onClick={() => setAsk(true)}>{tr('Allow it')}</button></div>}
      </>}
      {src.kind === 'workout' && <Pick label={tr('Workout kind')} value={src.group} options={[{ v: 'gym', label: tr('Gym') }, { v: 'stretch', label: tr('Stretch') }, { v: 'cardio', label: tr('Cardio') }, { v: 'any', label: tr('Any') }]} onChange={group => up({ source: { ...src, group } })} />}
    </Row>
    </div>
    {ask && <Consent what="apps" onNo={() => setAsk(false)} onYes={() => { setAsk(false); AppUsage.openAccessSettings().catch(() => toast(tr('Open Android settings and look for usage access.'))) }} />}
    {!isNew && canSkip(s, habit, today()) && <div className="skips"><SkipButton s={s} h={habit} onDone={onClose} /><SkipNote s={s} h={habit} /></div>}
    {!isNew && <div className="danger-zone">
      <button className="btn small" onClick={() => { saveHabit({ ...habit, archived: !habit.archived }); onClose() }}>{habit.archived ? tr('Bring back') : tr('Archive habit')}</button>
      <button className="btn small danger" onClick={() => { if (!sure) return setSure(true); drop() }}>{sure ? tr('Tap again to delete it and its history') : tr('Delete habit')}</button>
    </div>}
  </div></Sheet>
}
