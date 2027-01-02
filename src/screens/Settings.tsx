import { useEffect, useRef, useState } from 'react'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { Check } from 'lucide-react'
import type { State } from '../lib/types'
import { connectHealth, syncAll } from '../lib/sync'
import { AppUsage, isAndroid, isIOS, isPhone } from '../lib/native'
import { table } from '../lib/history'
import { exportJson, flush, importJson, patchSettings, set } from '../lib/store'
import { CONTACT, openUrl, PRIVACY, RULES } from '../lib/links'
import { AI, checkForUpdate, HEALTH, PLAY, STORED, REPO, VERSION, type Update } from '../lib/update'
import { DEFAULT } from '../lib/call'
import { allowReminders } from '../lib/reminders'
import { isCalm, tracks } from '../lib/extras'
import { today } from '../lib/dates'
import { report } from '../lib/freezes'
import { reporting, setReporting } from '../lib/faults'
import { counting, setCounting } from '../lib/opens'
import { enterLab, LAB, leaveLab } from '../lib/lab'
import { cloudReady, linked, resetProgress, useAccount } from '../lib/cloud'
import { AccountCard } from './Account'
import { checkClaudeKey } from '../lib/ai'
import { forgetMeals, useNow } from '../lib/memory'
import { Back, Field, Num, Pick, Sheet, toast } from '../components/ui'
import { Card } from './Trends'
import { Consent, useAppAccess } from '../components/Consent'
import { WidgetCard } from '../widget/HomeWidget'
import { LanguagePick } from '../components/Language'
import { locale, num, tr } from '../lib/words'
import { sfx } from '../lib/sound'
import { BUZZES, setTouch, touch } from '../lib/touch'

function Connections({ s }: { s: State }) {
  const access = useAppAccess(), [msg, setMsg] = useState(''), [ask, setAsk] = useState<'apps' | 'health' | null>(null), [busy, setBusy] = useState(false)
  const connect = async () => { setBusy(true); setMsg(''); try { setMsg((await connectHealth()) ?? '') } catch (e) { setMsg((e as Error).message) } setBusy(false) }
  const apps = [...new Set(s.habits.flatMap(h => !h.archived && h.source.kind === 'app' ? [h.source.appName] : []))]
  if (!isAndroid) return <Card title={tr('Connections')}><p className="note">{tr('The Android app can read Health Connect and the time in apps you link to a habit. Sign in with the same account on both and what your phone reads shows up here too.')}</p></Card>
  return <Card title={tr('Connections')}>
    <div className="conn"><div><strong>{apps.length ? apps.join(', ') : tr('Other apps')}</strong><p>{apps.length ? tr('Android tells Streakbound how many minutes the apps you linked were open.') : tr('Optional. Open a habit and link an app to it to see its minutes, or to have it tick the habit.')}</p></div>
      {access ? <span className="ok"><Check size={16} />{tr('On')}</span> : <button className="btn small solid" onClick={() => setAsk('apps')}>{tr('Turn on')}</button>}</div>
    {!access && !PLAY && <details><summary>{tr('Streakbound is greyed out or says "Restricted setting"')}</summary><p className="note">{tr('Android does this for apps installed outside the Play Store. Open App info, tap the three dots at the top right, choose "Allow restricted settings", then come back and tap Turn on.')}</p><button className="btn small" onClick={() => AppUsage.openAppInfo()}>{tr('Open App info')}</button></details>}
    {HEALTH && <div className="conn"><div><strong>{tr('Health Connect')}</strong><p>{tr('Workouts, steps, active calories and weight from Samsung Health, Fitbit, Google Fit, Strava and others that share with it.')}</p></div>
      {s.settings.health ? <span className="ok"><Check size={16} />{tr('On')}</span> : <button className="btn small solid" disabled={busy} onClick={() => setAsk('health')}>{tr('Connect')}</button>}</div>}
    {msg && <p className="callout" role="alert">{msg}</p>}
    <button className="btn small" onClick={async () => { const e = await syncAll(); toast(e.length ? e.join('. ') : tr('Up to date')) }}>{tr('Sync now')}</button>
    {s.settings.lastSync && <p className="note">{tr('Last synced {time}', { time: new Date(s.settings.lastSync).toLocaleString(locale) })}</p>}
    {ask && <Consent what={ask} onNo={() => setAsk(null)} onYes={() => { setAsk(null); if (ask === 'apps') AppUsage.openAccessSettings(); else connect() }} />}
  </Card>
}

function Ai({ s }: { s: State }) {
  const x = s.settings, u = useNow(s), [state, setState] = useState<'idle' | 'busy' | 'ok'>('idle'), [err, setErr] = useState('')
  const check = async () => { setState('busy'); setErr(''); const e = await checkClaudeKey(x.claudeKey); setErr(e ?? ''); setState(e ? 'idle' : 'ok') }
  const money = u.usd === 0 ? tr('nothing@money') : u.usd < 0.01 ? tr('less than US$0.01') : tr('about US${n}', { n: num(u.usd, 2, 2) })
  return <Card title={tr('AI food estimates')}>
    <p className="note">{tr('Reads your food photos, and works out anything you say or type that Streakbound does not know yet. Each photo or text you ask about goes straight to the service you pick.')}</p>
    <Pick label={tr('Service')} value={x.provider} options={[{ v: 'none', label: tr('Off') }, { v: 'claude', label: 'Claude' }, { v: 'gemini', label: 'Gemini' }]} onChange={provider => patchSettings({ provider })} />
    {x.provider === 'claude' && <>
      {!x.claudeKey && <ol className="steps">
        <li>{tr('On a Max or Ultra plan? Claim your monthly API credits in a browser: Claude settings, Billing, API credits, Link organization.')} <button className="link" onClick={() => openUrl('https://claude.ai/settings/billing')}>{tr('Open Billing')}</button></li>
        <li>{tr('Create a key in that same organization and copy it. On other plans, buy a small amount of API credit there first.')} <button className="link" onClick={() => openUrl('https://platform.claude.com/settings/keys')}>{tr('Create a key')}</button></li>
        <li>{tr('Paste it below.')}</li>
      </ol>}
      <Field label={tr('Claude API key')} hint={tr('Stays on this device and is sent only to Claude.')}><input type="password" autoComplete="off" value={x.claudeKey} placeholder="sk-ant-…" onChange={e => { patchSettings({ claudeKey: e.target.value.trim() }); setState('idle'); setErr('') }} /></Field>
      {x.claudeKey && <div className="row"><button className="btn small" disabled={state === 'busy'} onClick={check}>{state === 'busy' ? tr('Checking…') : tr('Check key')}</button>{state === 'ok' && <span className="ok" role="status"><Check size={16} />{tr('Connected')}</span>}</div>}
      {err && <p className="callout" role="alert">{err}</p>}
      <Field label={tr('Model')} hint={x.claudeModel === 'claude-haiku-5-5' ? tr('Roughly 2,000 photos for US$1.') : tr('Roughly 100 to 150 photos for US$1.')}><select value={x.claudeModel} onChange={e => patchSettings({ claudeModel: e.target.value })}><option value="claude-haiku-5-5">{tr('Haiku 5.5, cheapest')}</option><option value="claude-sonnet-5-6">{tr('Sonnet 5.6, more careful')}</option></select></Field>
      <Field label={tr('Stop at this much a month (US$)')} hint={tr('Leave empty for no limit.')}><Num value={x.aiCap} max={1000} onChange={aiCap => patchSettings({ aiCap })} /></Field></>}
    {x.provider === 'gemini' && <>
      <Field label={tr('Gemini API key')}><input type="password" autoComplete="off" value={x.geminiKey} onChange={e => patchSettings({ geminiKey: e.target.value.trim() })} /></Field>
      <p className="note">{tr('Has a free tier. Google says it uses free-tier content to improve its products.')}</p><button className="btn small" onClick={() => openUrl('https://aistudio.google.com/apikey')}>{tr('Get a Gemini key')}</button></>}
    {x.provider !== 'none' && <><dl className="facts"><div><dt>{tr('Asked AI this month')}</dt><dd>{u.calls}</dd></div><div><dt>{tr('Free from memory')}</dt><dd>{u.free}</dd></div>{x.provider === 'claude' && <div><dt>{tr('Spent')}</dt><dd className="plain">{money}</dd></div>}</dl>
      {s.scans.length > 0 && <div className="row between"><span className="note">{tr('{n} meal remembered|{n} meals remembered', { n: s.scans.length })}</span><button className="link" onClick={() => { const old = s.scans; forgetMeals(); toast(tr('Meals forgotten'), () => set(y => ({ ...y, scans: old }))) }}>{tr('Forget them')}</button></div>}</>}
  </Card>
}

/** One loudness. It lets go of a sample, so the ear can judge. The music is only heard in the game. */
const Loud = ({ s, k, label, try: sample }: { s: State; k: 'music' | 'fx' | 'ui'; label: string; try?: string }) => { const x = s.settings.sound, v = x[k]; return <label className="loud"><span>{label}</span><b>{v ? v : tr('Off')}</b>
  <input type="range" min={0} max={10} step={1} value={v} disabled={!x.on} style={{ ['--v' as string]: v / 10 }} onChange={e => { patchSettings({ sound: { ...x, [k]: +e.target.value } }); if (sample) requestAnimationFrame(() => sfx(sample)) }} /></label> }
const SoundCard = ({ s }: { s: State }) => <Card title={tr('Sound')}>
  <label className="check"><input type="checkbox" checked={s.settings.sound.on} onChange={e => patchSettings({ sound: { ...s.settings.sound, on: e.target.checked } })} />{tr('Play sound')}</label>
  <Loud s={s} k="music" label={tr('Music in the game')} /><Loud s={s} k="fx" label={tr('Fights and rewards')} try="hit" /><Loud s={s} k="ui" label={tr('Buttons and habits')} try="done" />
  {BUZZES && <label className="check"><input type="checkbox" checked={s.settings.touch} onChange={e => { patchSettings({ touch: e.target.checked }); if (e.target.checked) { setTouch(true); touch('heavy') } }} />{tr('Vibrate')}</label>}
</Card>

/** The one reminder for the whole day (lib/call.ts). Each habit has one of its own in its editor. */
const Evening = ({ s }: { s: State }) => <Card title={tr('Evening reminder')}>
  <label className="check"><input type="checkbox" checked={!!s.settings.call} onChange={async e => { const on = e.target.checked; if (on && !(await allowReminders())) return toast(tr('Reminders need notification access. You can allow it in the settings of your phone.')); patchSettings({ call: on ? DEFAULT : '' }) }} />{tr('When something is still open')}</label>
  {s.settings.call && <input type="time" aria-label={tr('Time of the reminder')} value={s.settings.call} onChange={e => patchSettings({ call: e.target.value || DEFAULT })} />}
</Card>

function Updates() {
  const [tell, setTell] = useState(reporting), [count, setCount] = useState(counting), [u, setU] = useState<Update | null | undefined>(), [err, setErr] = useState('')
  const look = () => { setErr(''); setU(undefined); checkForUpdate().then(setU).catch(e => setErr((e as Error).message)) }
  useEffect(() => { if (isAndroid && !PLAY) look() }, [])
  return <Card title={tr('About')}>
    <p>Streakbound {VERSION}</p>
    {isAndroid && !PLAY && (u ? <button className="btn solid" onClick={() => openUrl(u.url)}>{tr('Download {v}', { v: u.version })}</button> : <div className="row"><button className="btn small" onClick={look}>{tr('Check for update')}</button><span className="note">{err || (u === null ? tr('You have the latest version.') : tr('Checking…'))}</span></div>)}
    <p className="note">{tr('Streakbound is not a medical device and does not diagnose, treat, cure or prevent any condition. Calories and targets are estimates. Ask a doctor or dietitian for medical advice.')}</p>
    {!LAB && <><label className="check"><input type="checkbox" checked={tell} onChange={e => { setReporting(e.target.checked); setTell(e.target.checked) }} />{tr('Send error reports')}</label>
      <p className="note">{tr('When something breaks, sends what went wrong, the version of the app and your phone model. Never your name, email, habits, food or weight.')}</p>
      <label className="check"><input type="checkbox" checked={count} onChange={e => { setCounting(e.target.checked); setCount(e.target.checked) }} />{tr('Count me as a player')}</label>
      <p className="note">{tr('Once a day, adds one to how many people play and how many come back. Nothing about you is sent.')}</p></>}
    <div className="row"><a className="link" href={CONTACT}>{tr('Contact us')}</a><button className="link" onClick={() => openUrl(PRIVACY)}>{tr('Privacy policy')}</button><button className="link" onClick={() => openUrl(RULES)}>{tr('Player rules')}</button>{REPO && !STORED && <button className="link" onClick={() => openUrl(`https://github.com/${REPO}/releases`)}>{tr('All releases')}</button>}{!STORED && <button className="link" onClick={() => navigator.clipboard.writeText(report()).then(() => toast(tr('Copied')), () => toast(tr('Could not copy it')))}>{tr('Copy fight report')}</button>}</div>
  </Card>
}

/** A place to try every stage of the game without touching the real hero. See lib/lab.ts. */
const LabCard = () => <Card title={tr('Test lab')}><p className="note">{LAB ? tr('You are in the test lab. Your real hero, habits and streaks are untouched and wait outside.') : tr('Try any stage of the game on a separate hero: ready-made profiles, any item, any wave, and a clock you can move. Your real hero is not touched.')}</p>
  <button className={'btn small' + (LAB ? ' solid' : '')} onClick={async () => { await flush(); if (LAB) leaveLab(); else enterLab() }}>{LAB ? tr('Back to my real hero') : tr('Open the test lab')}</button></Card>

function Reset({ onBackup, onDone }: { onBackup: () => Promise<void>; onDone: () => void }) {
  const [ask, setAsk] = useState(false), [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); try { await resetProgress(); onDone(); toast(tr('Your progress was reset')) } catch (e) { toast((e as Error).message); setBusy(false); setAsk(false) } }
  return <Card title={tr('Start over')}>
    <button className="link danger" onClick={() => setAsk(true)}>{tr('Reset my progress')}</button>
    {ask && <Sheet title={tr('Reset my progress?')} onClose={() => setAsk(false)}>
      <p>{linked() ? tr('This erases your habits, streaks, food, weight, workouts and hero for good, on every device that uses your account.') : tr('This erases your habits, streaks, food, weight, workouts and hero for good.')}</p>
      <p className="note">{linked() ? tr('You keep your account, your player name and your settings.') : tr('You keep your settings.')} {tr('Only a backup can bring the rest back.')}</p>
      <button className="btn full" disabled={busy} onClick={onBackup}>{tr('Save a backup first')}</button>
      <button className="btn full danger" disabled={busy} onClick={go}>{tr('Erase everything and start over')}</button>
      <button className="btn full" disabled={busy} onClick={() => setAsk(false)}>{tr('Keep my progress')}</button></Sheet>}
  </Card>
}

export function Settings({ s, onBack }: { s: State; onBack: () => void }) {
  const account = useAccount().user, file = useRef<HTMLInputElement>(null), [pending, setPending] = useState('')
  /** Hands a file to the phone's share sheet, or saves it in a browser. */
  const hand = async (name: string, data: string, type: string, title: string) => {
    try {
      if (isPhone) {
        const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 })
        await Share.share({ title, files: [uri] })
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      }
      return true
    } catch (e) { if (!/cancel/i.test(String(e))) toast(tr('The file could not be shared. Try again.')); return false }
  }
  const backup = async () => { if (await hand(`streakbound-backup-${today()}.json`, exportJson(), 'application/json', tr('Streakbound backup'))) patchSettings({ lastBackup: new Date().toISOString() }) }
  return <>
    <header className="top"><Back onClick={onBack} /><div><h1>{tr('Settings')}</h1><p>{LAB ? tr('Test lab') : account ? tr('Synced with your account') : tr('Everything is stored on this device')}</p></div></header>
    <div className="board plain">
      {cloudReady && <div className="w"><AccountCard s={s} /></div>}
      <div className="w"><SoundCard s={s} /></div>
      {isPhone && !LAB && <div className="w"><Evening s={s} /></div>}
      {LAB && <div className="w"><LabCard /></div>}
      {!LAB && !isIOS && <div className="w"><Connections s={s} /></div>}
      {isAndroid && !LAB && <div className="w"><Card title={tr('Home screen widget')}><WidgetCard /></Card></div>}
      {AI && (tracks(s, 'food') || s.settings.provider !== 'none') && <div className="w" id="ai"><Ai s={s} /></div>}
      {!LAB && <div className="w"><Card title={tr('Backup')}>
        {!account && <p className="note">{tr('Your data lives only on this device. Save a backup now and then.')}</p>}
        <div className="row"><button className="btn small solid" onClick={backup}>{tr('Save backup')}</button><button className="btn small" onClick={() => file.current?.click()}>{tr('Restore backup')}</button></div>
        {pending && <div className="callout"><p>{account ? tr('Restoring replaces everything on this device and in your account.') : tr('Restoring replaces everything on this device.')}</p><div className="row"><button className="btn small danger" onClick={() => { try { importJson(pending); toast(tr('Backup restored')) } catch (e) { toast((e as Error).message) } setPending('') }}>{tr('Replace my data')}</button><button className="btn small" onClick={() => setPending('')}>{tr('Keep what I have')}</button></div></div>}
        {s.settings.lastBackup && <p className="note">{tr('Last backup {date}', { date: new Date(s.settings.lastBackup).toLocaleDateString(locale) })}</p>}
        {s.habits.length > 0 && <button className="link" onClick={() => hand(`streakbound-habits-${today()}.csv`, table(s), 'text/csv', tr('My habits as a table'))}>{tr('Save my habits as a table (CSV)')}</button>}
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPending(await f.text()) }} />
      </Card></div>}
      {!LAB && <div className="w"><Reset onBackup={backup} onDone={onBack} /></div>}
      <div className="w"><Card title={tr('Appearance')}><Pick label={tr('Theme')} value={s.settings.theme === 'light' ? 'light' : 'dark'} options={[{ v: 'dark', label: tr('Dark') }, { v: 'light', label: tr('Light') }]} onChange={theme => patchSettings({ theme })} />
        <LanguagePick />
        <label className="check"><input type="checkbox" checked={s.settings.motion} onChange={e => patchSettings({ motion: e.target.checked })} />{tr('Animate the hero')}</label>
        <label className="check"><input type="checkbox" checked={!isCalm(s)} onChange={e => set(x => ({ ...x, profile: { ...x.profile, calm: !e.target.checked } }))} />{tr('Show the fight on Today')}</label>
        <p className="note">{tr('Without it, Today is a plain list of your habits. Your hero goes on fighting under Game.')}</p>
        <button className="link" onClick={() => set(x => ({ ...x, onboarded: false }))}>{tr('Run the setup again')}</button></Card></div>
      {!LAB && !STORED && <div className="w"><LabCard /></div>}
      <div className="w"><Updates /></div>
    </div>
  </>
}
