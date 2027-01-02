import { way } from '../lib/trail'
import { useEffect, useRef, useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, Image, Mic, Plus, Square, Trash2 } from 'lucide-react'
import type { DateKey, FoodEntry, Meal, Scan, State } from '../lib/types'
import { addDays, friendly, today } from '../lib/dates'
import { activeOn, latestWeight, plan, sum } from '../lib/nutrition'
import { set, uid } from '../lib/store'
import { parseFood, searchFoods, type Parsed } from '../lib/parseFood'
import { aiReady, estimate, type Estimate } from '../lib/ai'
import { countUse, lookAlikes, recall, remember, reused, textKey } from '../lib/memory'
import { preparePhoto, type Prepared } from '../lib/image'
import { canListen, listen } from '../lib/speech'
import { Glyph } from '../components/Glyph'
import { Back, Field, HabitIcon, Num, Pick, Sheet, toast } from '../components/ui'
import type { Given, Go } from '../App'
import { Capacitor } from '@capacitor/core'
import { hasMouse } from '../lib/desk'
import { AI } from '../lib/update'
import { locale, tr } from '../lib/words'

const MEALS: Meal[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] // saved as they are, and shown as
const MEAL: Record<Meal, string> = { Breakfast: tr('Breakfast'), Lunch: tr('Lunch'), Dinner: tr('Dinner'), Snacks: tr('Snacks') }
const ADDED: Record<Meal, (n: number) => string> = { Breakfast: n => tr('{n} kcal added to breakfast', { n }), Lunch: n => tr('{n} kcal added to lunch', { n }), Dinner: n => tr('{n} kcal added to dinner', { n }), Snacks: n => tr('{n} kcal added to snacks', { n }) }
const mealNow = (): Meal => { const h = new Date().getHours(); return h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 17 ? 'Snacks' : h < 22 ? 'Dinner' : 'Snacks' }
type Draft = {
  items: Parsed[]; note: string; via: FoodEntry['via']; preview?: string; thumb?: string; meal: Meal
  scan?: { id?: string; key?: string; sig?: string } // where the checked numbers are kept for next time
  from?: Scan // came from an earlier meal
  ask?: () => Promise<Estimate> // get a fresh estimate instead
}
const describe = (x: Scan) => x.items.map(i => i.name).join(', ')
const kcalOf = (x: Scan) => sum(x.items).kcal

function Review({ draft, date, onClose }: { draft: Draft; date: DateKey; onClose: () => void }) {
  const [items, setItems] = useState(draft.items), [meal, setMeal] = useState(draft.meal), [note, setNote] = useState(draft.note), [fresh, setFresh] = useState(!draft.ask), [busy, setBusy] = useState(false)
  const ask = async () => {
    setBusy(true)
    try { const r = await draft.ask!(); if (r.items.length) { setItems(r.items); setNote(r.note); setFresh(true) } else toast(r.note || tr('No food found. Your list is unchanged.')) } catch (e) { toast((e as Error).message) }
    setBusy(false)
  }
  const up = (i: number, p: Partial<Parsed>) => setItems(x => x.map((y, n) => n === i ? { ...y, ...p } : y))
  /** Changing the weight scales everything else with it. */
  const weigh = (i: number, g: number | null) => {
    const base = items[i], grams = g ?? 0
    if (!base.grams || !grams) return up(i, { grams })
    const k = grams / base.grams, r = (n: number) => Math.round(n * k * 10) / 10
    up(i, { grams, kcal: Math.round(base.kcal * k), protein: r(base.protein), carbs: r(base.carbs), fat: r(base.fat) })
  }
  const missing = items.some(x => !x.known && !x.kcal), total = sum(items)
  const save = () => {
    const rows: FoodEntry[] = items.filter(x => x.name.trim()).map(({ known: _, ...x }, i) => ({ ...x, name: x.name.trim(), id: uid() + i, date, meal, via: draft.via, thumb: i === 0 ? draft.thumb : undefined }))
    if (!rows.length) return toast(tr('Add at least one food first.'))
    if (draft.from && !fresh) reused(draft.from.id)
    else if (draft.scan) remember({ ...draft.scan, thumb: draft.thumb, items: rows, saved: true })
    set(s => ({ ...s, foods: [...s.foods, ...rows] })); toast(ADDED[meal](total.kcal)); onClose()
  }
  return <Sheet title={tr('Check and save')} onClose={onClose} foot={<button className="btn solid full" onClick={save}>{tr('Save {n} kcal', { n: total.kcal })}</button>}>
    {draft.preview && <img className="preview" src={draft.preview} alt="Your meal" />}
    <Pick label={tr('Meal')} value={meal} options={MEALS.map(v => ({ v, label: MEAL[v] }))} onChange={setMeal} />
    {note && <p className="note">{note}</p>}
    {!fresh && <p className="note free">{draft.from ? tr('From a meal you logged before.') : tr('From foods Streakbound already knows.')} {AI && <>{tr('No credits used.')} <button className="link" disabled={busy} onClick={ask}>{busy ? tr('Asking…') : tr('Ask AI instead')}</button></>}</p>}
    {missing && <p className="callout">{tr('Some foods were not recognised. Type their calories, or remove them.')}</p>}
    <ul className="review">{items.map((x, i) => <li key={i} className={!x.known && !x.kcal ? 'todo' : ''}>
      <input aria-label={tr('Food')} value={x.name} onChange={e => up(i, { name: e.target.value })} />
      <button className="icon-btn" aria-label={tr('Remove {what}', { what: x.name })} onClick={() => setItems(items.filter((_, n) => n !== i))}><Trash2 size={17} /></button>
      <div className="cells">
        <Field label={tr('Grams')}><Num value={x.grams || null} max={5000} onChange={g => weigh(i, g)} /></Field><Field label={tr('kcal')}><Num value={x.kcal || null} max={10000} onChange={n => up(i, { kcal: Math.round(n ?? 0) })} /></Field>
        <Field label={tr('Protein')}><Num value={x.protein || null} max={1000} onChange={n => up(i, { protein: n ?? 0 })} /></Field><Field label={tr('Carbs')}><Num value={x.carbs || null} max={1000} onChange={n => up(i, { carbs: n ?? 0 })} /></Field><Field label={tr('Fat')}><Num value={x.fat || null} max={1000} onChange={n => up(i, { fat: n ?? 0 })} /></Field>
      </div></li>)}</ul>
    <button className="btn small" onClick={() => setItems([...items, { name: '', grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, known: true }])}><Plus size={16} />{tr('Add another food')}</button>
    <p className="note">{tr('Calories are estimates. Correct anything you know better.')}</p>
  </Sheet>
}

function Describe({ s, voice, said = '', onDone, onClose }: { s: State; voice: boolean; said?: string; onDone: (d: Omit<Draft, 'meal'>) => void; onClose: () => void }) {
  const [text, setText] = useState(said), [on, setOn] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [spoke, setSpoke] = useState(!!said)
  const stop = useRef<(() => void) | null>(null), before = useRef(''), alive = useRef(true)
  const start = async () => {
    setErr(''); before.current = text ? text.trim() + ' ' : ''; setOn(true); setSpoke(true)
    try {
      const off = await listen({ text: t => alive.current && setText(before.current + t), end: () => setOn(false), error: setErr })
      if (alive.current) stop.current = off; else off()
    } catch (e) { setOn(false); setErr((e as Error).message) }
  }
  useEffect(() => { alive.current = true; if (said) go(); else if (voice) start(); return () => { alive.current = false; stop.current?.() } }, [])
  const go = async () => {
    stop.current?.(); setOn(false)
    if (!text.trim()) return setErr(tr('Say or type what you ate first.'))
    const via = spoke ? 'voice' as const : 'text' as const, scan = { key: textKey(text) }, offline = () => onDone({ items: parseFood(text), note: '', via, scan })
    const ask = async (second = false) => { const r = await estimate(s, { text }, second); if (r.items.length) remember({ ...scan, items: r.items, saved: false }); return r }
    const known = recall(s, text)
    if (known) { if (aiReady(s)) countUse({ free: true }); return onDone({ items: known.items, note: '', via, scan, from: known.scan, ask: aiReady(s) ? () => ask(true) : undefined }) }
    if (!aiReady(s)) return offline()
    setBusy(true); setErr('')
    try { const r = await ask(); if (alive.current) r.items.length ? onDone({ ...r, via, scan }) : setErr(r.note || tr('No food found in that. Try naming each item.')) }
    catch (e) { if (alive.current) { toast(tr('{why} Used the built-in food list instead.', { why: (e as Error).message })); offline() } }
    finally { if (alive.current) setBusy(false) }
  }
  const hints = searchFoods(text.split(/,| and | with /).pop() ?? '')
  return <Sheet title={tr('What did you eat?')} onClose={onClose} foot={<button className="btn solid full" disabled={busy} onClick={go}>{busy ? tr('Working it out…') : tr('Work out calories')}</button>}>
    <textarea rows={4} autoFocus={!voice} value={text} onChange={e => setText(e.target.value)} placeholder={tr('Two eggs on toast, half an avocado and a flat white')} aria-label={tr('What you ate')} />
    {canListen() && <button className={'mic' + (on ? ' on' : '')} onClick={() => on ? (stop.current?.(), setOn(false)) : start()}>{on ? <><Square size={18} />{tr('Listening, tap when done')}</> : <><Mic size={18} />{text ? tr('Say more') : tr('Speak')}</>}</button>}
    {err && <p className="callout" role="alert">{err}</p>}
    {!on && hints.length > 0 && !aiReady(s) && <div className="chips">{hints.map(h => <button key={h.name} onClick={() => setText(text.replace(/[^,]*$/, m => m.replace(/(.*(?: and | with )|^\s*)?.*$/, (_, a) => (a ?? '') + h.name.toLowerCase())))}>{h.name}</button>)}</div>}
    <p className="note">{aiReady(s) ? tr('Foods and meals Streakbound already knows are free. Anything new goes to your AI for an estimate.') : !AI ? tr('Works offline with about 150 common foods.') : tr('Works offline with about 150 common foods. For anything else, turn on AI estimates in Settings.')}</p>
  </Sheet>
}

const exact = (): Draft => ({ items: [{ name: '', grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, known: true }], note: '', via: 'manual', meal: mealNow() })
/** What came from the widget is used once, even if the screen is built again. */
const used = new WeakSet<Given>()
const fresh = (g?: Given) => { if (!g || used.has(g)) return undefined; used.add(g); return g }

export function Food({ s, go, start, given }: { s: State; go: Go; start?: string; given?: Given }) {
  const [got] = useState(() => fresh(given))
  const [date, setDate] = useState(today()), [mode, setMode] = useState<'photo' | 'voice' | 'text' | null>(start === 'photo' || start === 'voice' || start === 'text' ? start : null)
  const [draft, setDraft] = useState<Draft | null>(() => start === 'exact' ? exact() : null), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [edit, setEdit] = useState<FoodEntry | null>(null), [hint, setHint] = useState(''), [like, setLike] = useState<{ pre: Prepared; found: Scan[] } | null>(null)
  const cam = useRef<HTMLInputElement>(null), pics = useRef<HTMLInputElement>(null)
  const day = s.foods.filter(f => f.date === date), t = sum(day), p = plan(s.profile, latestWeight(s))
  const recent = [...new Map([...s.foods].reverse().map(f => [f.name.toLowerCase(), f])).values()].slice(0, 8)
  const scan = async (pre: Prepared, second = false) => {
    const r = await estimate(s, { photo: pre.photo, text: hint }, second)
    return { r, id: r.items.length ? remember({ sig: pre.sig, thumb: pre.thumb, items: r.items, saved: false }) : undefined }
  }
  const send = async (pre: Prepared) => {
    setLike(null); setErr(''); setBusy(pre.preview)
    try {
      const { r, id } = await scan(pre)
      if (!r.items.length) throw new Error(r.note || tr('No food was found in that photo.'))
      setMode(null); setHint(''); setDraft({ ...r, via: 'photo', preview: pre.preview, thumb: pre.thumb, meal: mealNow(), scan: { id, sig: pre.sig } })
    } catch (e) { setErr((e as Error).message) } finally { setBusy('') }
  }
  const photo = async (file?: Blob) => {
    if (!file) return
    setErr('')
    const pre = await preparePhoto(file).catch(() => null)
    if (!pre) return setErr(tr('That picture could not be opened. Try taking a new one.'))
    const found = lookAlikes(s, pre.sig)
    if (found.length) setLike({ pre, found }); else await send(pre)
  }
  useEffect(() => {
    if (!got?.photo || !aiReady(s)) return
    const src = Capacitor.convertFileSrc(got.photo); setBusy(src)
    fetch(src).then(r => r.blob()).then(photo).catch(() => setErr(tr('That picture could not be opened. Try taking a new one.'))).finally(() => setBusy(''))
  }, [])
  const reuse = (x: Scan) => {
    const { pre } = like!
    countUse({ free: true }); setLike(null); setMode(null); setHint('')
    setDraft({ items: x.items.map(i => ({ ...i, known: true })), note: '', via: 'photo', preview: pre.preview, thumb: pre.thumb, meal: mealNow(), from: x, scan: { sig: pre.sig }, ask: async () => (await scan(pre, true)).r })
  }
  const again = (f: FoodEntry) => { const row = { ...f, id: uid(), date, meal: mealNow(), thumb: undefined }; set(x => ({ ...x, foods: [...x.foods, row] })); toast(tr('{what} added', { what: f.name }), () => set(x => ({ ...x, foods: x.foods.filter(y => y.id !== row.id) }))) }
  return <>
    <header className="top"><Back onClick={way.back} /><div><h1>{tr('Food@diary')}</h1><p>{friendly(date)}</p></div>
      <button className="icon-btn" aria-label={tr('Previous day')} onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={22} /></button>
      <button className="icon-btn" aria-label={tr('Next day')} disabled={date >= today()} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={22} /></button></header>
    <div className="food-page"><div className="food-day"><section className="card eaten"><p className="big">{t.kcal.toLocaleString(locale)}<span> {p.target ? tr('of {n} kcal', { n: p.target }) : tr('kcal')}</span></p>
      {p.target !== null ? <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={p.target} aria-valuenow={t.kcal} aria-label={tr('Calories eaten')}><i style={{ width: `${Math.min(100, t.kcal / p.target * 100)}%` }} /></div> : <button className="link" onClick={() => go('body')}>{tr('Set a goal')}</button>}</section>
    <div className={'addbar' + (AI ? '' : ' three')}>
      {AI && <button className="main" onClick={() => setMode('photo')}><Glyph name="photo" size={34} />{tr('Photo')}</button>}
      <button onClick={() => setMode('voice')}><Glyph name="speak" size={29} />{tr('Speak')}</button>
      <button onClick={() => setMode('text')}><Glyph name="type" size={29} />{tr('Type')}</button>
      <button onClick={() => setDraft(exact())}><Glyph name="exact" size={29} />{tr('Exact')}</button>
    </div>
    <div className="macros">
      {([[tr('Protein'), t.protein], [tr('Carbs'), t.carbs], [tr('Fat'), t.fat]] as const).map(([n, v]) => <div key={n}><span>{n}</span><b>{tr('{n} g', { n: Math.round(v) })}</b></div>)}
      <div><span>{tr('Burned moving')}</span><b>{activeOn(s, date).toLocaleString(locale)}</b></div>
      {p.target !== null && <div><span>{p.target >= t.kcal ? tr('Left@kcal') : tr('Past target')}</span><b>{Math.abs(p.target - t.kcal).toLocaleString(locale)}</b></div>}
    </div>
    {recent.length > 0 && <section className="again"><h2>{tr('Eat again')}</h2><div className="chips">{recent.map(f => <button key={f.id} onClick={() => again(f)}><Plus size={14} />{f.name} <small>{f.kcal}</small></button>)}</div></section>}</div>
    <div className="food-meals">    {MEALS.map(m => { const fs = day.filter(f => f.meal === m); return fs.length > 0 && <section key={m} className="meal"><h2>{MEAL[m]}<span>{tr('{n} kcal', { n: sum(fs).kcal })}</span></h2><ul>{fs.map(f =>
      <li key={f.id}><button onClick={() => setEdit(f)}>{f.thumb && <img src={f.thumb} alt="" />}<span><strong>{f.name}</strong><small>{f.grams ? tr('{n} g', { n: f.grams }) : ''}</small></span><b>{f.kcal.toLocaleString(locale)}</b></button></li>)}</ul></section> })}
    {!day.length && <div className="empty art"><HabitIcon name="food" size={84} /><p>{date === today() ? tr('Nothing logged yet') : tr('Nothing logged on this day')}</p></div>}</div></div>

    {mode === 'photo' && <Sheet title={tr('Photo of your food')} onClose={() => { setMode(null); setErr(''); setLike(null) }}>
      {aiReady(s) ? like ? <>
        <img className="preview" src={like.pre.preview} alt="Your meal" />
        <h3>{tr('Had this before?')}</h3>
        <ul className="alike">{like.found.map(x => <li key={x.id}><button onClick={() => reuse(x)}>{x.thumb && <img src={x.thumb} alt="" />}<span><strong>{describe(x)}</strong><small>{new Date(x.at).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}</small></span><b>{kcalOf(x).toLocaleString(locale)}</b></button></li>)}</ul>
        <button className="btn full" onClick={() => send(like.pre)}>{tr('No, scan this photo')}</button>
      </> : busy ? <div className="scanning"><img className="preview" src={busy} alt="Your meal" /><p role="status">{tr('Working out what is on the plate…')}</p></div> : <>
        <Field label={tr("Anything the photo can't show?")} hint={tr('Optional. Such as cooked in butter, or I ate half.')}><input value={hint} maxLength={200} onChange={e => setHint(e.target.value)} /></Field>
        <div className="two">{!hasMouse() && <button className="btn solid" onClick={() => cam.current?.click()}><Camera size={18} />{tr('Take photo')}</button>}<button className={hasMouse() ? 'btn solid' : 'btn'} onClick={() => pics.current?.click()}><Image size={18} />{tr('Choose photo')}</button></div>
        {err && <p className="callout" role="alert">{err}</p>}
        <p className="note">{tr('Streakbound first looks for a meal like it in your log. If there is none, the photo goes to your AI for an estimate.')}</p>
      </> : <div className="empty art"><HabitIcon name="food" size={84} /><p>{tr('Reading photos needs an AI service. Connect Claude once and it is ready.')}</p><button className="btn solid" onClick={() => go('settings', 'ai')}>{tr('Connect Claude')}</button><button className="link" onClick={() => setMode(canListen() ? 'voice' : 'text')}>{canListen() ? tr('Speak it instead, no key needed') : tr('Type it instead, no key needed')}</button></div>}
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={e => { photo(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={pics} type="file" accept="image/*" hidden onChange={e => { photo(e.target.files?.[0]); e.target.value = '' }} />
    </Sheet>}
    {(mode === 'voice' || mode === 'text') && <Describe key={mode} s={s} voice={mode === 'voice'} said={mode === 'voice' ? got?.text : undefined} onClose={() => setMode(null)} onDone={d => { setMode(null); setDraft({ ...d, meal: mealNow() }) }} />}
    {draft && <Review draft={draft} date={date} onClose={() => setDraft(null)} />}
    {edit && <EditFood f={edit} onClose={() => setEdit(null)} />}
  </>
}

function EditFood({ f, onClose }: { f: FoodEntry; onClose: () => void }) {
  const [x, setX] = useState(f), up = (p: Partial<FoodEntry>) => setX(y => ({ ...y, ...p }))
  const replace = (r: FoodEntry | null) => set(s => ({ ...s, foods: s.foods.flatMap(y => y.id === f.id ? (r ? [r] : []) : [y]) }))
  return <Sheet title={tr('Edit food')} onClose={onClose} foot={<div className="two"><button className="btn danger" onClick={() => { replace(null); toast(tr('{what} removed', { what: f.name }), () => set(s => ({ ...s, foods: [...s.foods, f] }))); onClose() }}><Trash2 size={17} />{tr('Remove')}</button><button className="btn solid" onClick={() => { replace({ ...x, name: x.name.trim() || f.name }); onClose() }}>{tr('Save food')}</button></div>}>
    <Field label={tr('Food')}><input value={x.name} onChange={e => up({ name: e.target.value })} /></Field>
    <Pick label={tr('Meal')} value={x.meal} options={MEALS.map(v => ({ v, label: MEAL[v] }))} onChange={meal => up({ meal })} />
    <div className="cells">
      <Field label={tr('Grams')}><Num value={x.grams || null} max={5000} onChange={n => { const k = f.grams && n ? n / f.grams : 0, r = (v: number) => Math.round(v * k * 10) / 10; up(k ? { grams: n!, kcal: Math.round(f.kcal * k), protein: r(f.protein), carbs: r(f.carbs), fat: r(f.fat) } : { grams: n ?? 0 }) }} /></Field>
      <Field label={tr('kcal')}><Num value={x.kcal || null} max={10000} onChange={n => up({ kcal: Math.round(n ?? 0) })} /></Field>
      <Field label={tr('Protein')}><Num value={x.protein || null} max={1000} onChange={n => up({ protein: n ?? 0 })} /></Field><Field label={tr('Carbs')}><Num value={x.carbs || null} max={1000} onChange={n => up({ carbs: n ?? 0 })} /></Field><Field label={tr('Fat')}><Num value={x.fat || null} max={1000} onChange={n => up({ fat: n ?? 0 })} /></Field>
    </div>
  </Sheet>
}
