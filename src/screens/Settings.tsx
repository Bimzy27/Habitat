import { useEffect, useRef, useState } from 'react'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { Check } from 'lucide-react'
import type { State } from '../lib/types'
import { connectHealth, syncAll } from '../lib/sync'
import { AppUsage, isAndroid } from '../lib/native'
import { exportJson, flush, importJson, patchSettings, set } from '../lib/store'
import { openUrl, PRIVACY, RULES } from '../lib/links'
import { checkForUpdate, HEALTH, PLAY, REPO, VERSION, type Update } from '../lib/update'
import { today } from '../lib/dates'
import { enterLab, LAB, leaveLab } from '../lib/lab'
import { cloudReady, linked, resetProgress, useAccount } from '../lib/cloud'
import { AccountCard } from './Account'
import { checkClaudeKey } from '../lib/ai'
import { forgetMeals, useNow } from '../lib/memory'
import { Back, Field, Num, Pick, Sheet, toast } from '../components/ui'
import { Card } from './Trends'
import { Consent, useAppAccess } from '../components/Consent'
import { WidgetCard } from '../widget/HomeWidget'

function Connections({ s }: { s: State }) {
  const access = useAppAccess(), [msg, setMsg] = useState(''), [ask, setAsk] = useState<'apps' | 'health' | null>(null), [busy, setBusy] = useState(false)
  const connect = async () => { setBusy(true); setMsg(''); try { setMsg((await connectHealth()) ?? '') } catch (e) { setMsg((e as Error).message) } setBusy(false) }
  const apps = [...new Set(s.habits.flatMap(h => !h.archived && h.source.kind === 'app' ? [h.source.appName] : []))]
  if (!isAndroid) return <Card title="Connections"><p className="note">The Android app can read Health Connect and the time in apps you link to a habit. Sign in with the same account on both and what your phone reads shows up here too.</p></Card>
  return <Card title="Connections">
    <div className="conn"><div><strong>{apps.length ? apps.join(', ') : 'Other apps'}</strong><p>{apps.length ? 'Android tells Streakbound how many minutes the apps you linked were open.' : 'Optional. Open a habit and link an app to it to see its minutes, or to have it tick the habit.'}</p></div>
      {access ? <span className="ok"><Check size={16} />On</span> : <button className="btn small solid" onClick={() => setAsk('apps')}>Turn on</button>}</div>
    {!access && !PLAY && <details><summary>Streakbound is greyed out or says "Restricted setting"</summary><p className="note">Android does this for apps installed outside the Play Store. Open App info, tap the three dots at the top right, choose "Allow restricted settings", then come back and tap Turn on.</p><button className="btn small" onClick={() => AppUsage.openAppInfo()}>Open App info</button></details>}
    {HEALTH && <div className="conn"><div><strong>Health Connect</strong><p>Workouts, steps, active calories and weight from Samsung Health, Fitbit, Google Fit, Strava and others that share with it.</p></div>
      {s.settings.health ? <span className="ok"><Check size={16} />On</span> : <button className="btn small solid" disabled={busy} onClick={() => setAsk('health')}>Connect</button>}</div>}
    {msg && <p className="callout" role="alert">{msg}</p>}
    <button className="btn small" onClick={async () => { const e = await syncAll(); toast(e.length ? e.join('. ') : 'Up to date') }}>Sync now</button>
    {s.settings.lastSync && <p className="note">Last synced {new Date(s.settings.lastSync).toLocaleString()}. Streakbound also syncs each time you open it.</p>}
    {ask && <Consent what={ask} onNo={() => setAsk(null)} onYes={() => { setAsk(null); if (ask === 'apps') AppUsage.openAccessSettings(); else connect() }} />}
  </Card>
}

function Ai({ s }: { s: State }) {
  const x = s.settings, u = useNow(s), [state, setState] = useState<'idle' | 'busy' | 'ok'>('idle'), [err, setErr] = useState('')
  const check = async () => { setState('busy'); setErr(''); const e = await checkClaudeKey(x.claudeKey); setErr(e ?? ''); setState(e ? 'idle' : 'ok') }
  const money = u.usd === 0 ? 'nothing' : u.usd < 0.01 ? 'less than US$0.01' : `about US$${u.usd.toFixed(2)}`
  return <Card title="AI food estimates">
    <p className="note">Reads your food photos, and works out anything you say or type that Streakbound does not know yet. Each photo or text you ask about goes straight to the service you pick.</p>
    <Pick label="Service" value={x.provider} options={[{ v: 'none', label: 'Off' }, { v: 'claude', label: 'Claude' }, { v: 'gemini', label: 'Gemini' }]} onChange={provider => patchSettings({ provider })} />
    {x.provider === 'claude' && <>
      {!x.claudeKey && <ol className="steps">
        <li>On a Max or Ultra plan? Claim your monthly API credits in a browser: Claude settings, Billing, API credits, Link organization. <button className="link" onClick={() => openUrl('https://claude.ai/settings/billing')}>Open Billing</button></li>
        <li>Create a key in that same organization and copy it. On other plans, buy a small amount of API credit there first. <button className="link" onClick={() => openUrl('https://platform.claude.com/settings/keys')}>Create a key</button></li>
        <li>Paste it below.</li>
      </ol>}
      <Field label="Claude API key" hint="Stays on this device and is sent only to Claude."><input type="password" autoComplete="off" value={x.claudeKey} placeholder="sk-ant-…" onChange={e => { patchSettings({ claudeKey: e.target.value.trim() }); setState('idle'); setErr('') }} /></Field>
      {x.claudeKey && <div className="row"><button className="btn small" disabled={state === 'busy'} onClick={check}>{state === 'busy' ? 'Checking…' : 'Check key'}</button>{state === 'ok' && <span className="ok" role="status"><Check size={16} />Connected</span>}</div>}
      {err && <p className="callout" role="alert">{err}</p>}
      <Field label="Model" hint={x.claudeModel === 'claude-haiku-5-5' ? 'Roughly 2,000 photos for US$1.' : 'Roughly 100 to 150 photos for US$1.'}><select value={x.claudeModel} onChange={e => patchSettings({ claudeModel: e.target.value })}><option value="claude-haiku-5-5">Haiku 5.5, cheapest</option><option value="claude-sonnet-5-6">Sonnet 5.6, more careful</option></select></Field>
      <Field label="Stop at this much a month (US$)" hint="Leave empty for no limit."><Num value={x.aiCap} max={1000} onChange={aiCap => patchSettings({ aiCap })} /></Field></>}
    {x.provider === 'gemini' && <>
      <Field label="Gemini API key"><input type="password" autoComplete="off" value={x.geminiKey} onChange={e => patchSettings({ geminiKey: e.target.value.trim() })} /></Field>
      <p className="note">Has a free tier. Google says it uses free-tier content to improve its products.</p><button className="btn small" onClick={() => openUrl('https://aistudio.google.com/apikey')}>Get a Gemini key</button></>}
    {x.provider !== 'none' && <><dl className="facts"><div><dt>Asked AI this month</dt><dd>{u.calls}</dd></div><div><dt>Free from memory</dt><dd>{u.free}</dd></div>{x.provider === 'claude' && <div><dt>Spent</dt><dd className="plain">{money}</dd></div>}</dl>
      {s.scans.length > 0 && <div className="row between"><span className="note">{s.scans.length} meal{s.scans.length === 1 ? '' : 's'} remembered</span><button className="link" onClick={() => { const old = s.scans; forgetMeals(); toast('Meals forgotten', () => set(y => ({ ...y, scans: old }))) }}>Forget them</button></div>}</>}
  </Card>
}

function Updates() {
  const [u, setU] = useState<Update | null | undefined>(), [err, setErr] = useState('')
  const look = () => { setErr(''); setU(undefined); checkForUpdate().then(setU).catch(e => setErr((e as Error).message)) }
  useEffect(() => { if (isAndroid && !PLAY) look() }, [])
  return <Card title="About">
    <p>Streakbound {VERSION}</p>
    {isAndroid && !PLAY && (u ? <button className="btn solid" onClick={() => openUrl(u.url)}>Download {u.version}</button> : <div className="row"><button className="btn small" onClick={look}>Check for update</button><span className="note">{err || (u === null ? 'You have the latest version.' : 'Checking…')}</span></div>)}
    <p className="note">Streakbound is not a medical device and does not diagnose, treat, cure or prevent any condition. Calories and targets are estimates. Ask a doctor or dietitian for medical advice.</p>
    <div className="row"><button className="link" onClick={() => openUrl(PRIVACY)}>Privacy policy</button><button className="link" onClick={() => openUrl(RULES)}>Player rules</button>{REPO && !PLAY && <button className="link" onClick={() => openUrl(`https://github.com/${REPO}/releases`)}>All releases</button>}</div>
  </Card>
}

/** A place to try every stage of the game without touching the real hero. See lib/lab.ts. */
const LabCard = () => <Card title="Test lab"><p className="note">{LAB ? 'You are in the test lab. Your real hero, habits and streaks are untouched and wait outside.' : 'Try any stage of the game on a separate hero: ready-made profiles, any item, any wave, and a clock you can move. Your real hero is not touched.'}</p>
  <button className={'btn small' + (LAB ? ' solid' : '')} onClick={async () => { await flush(); if (LAB) leaveLab(); else enterLab() }}>{LAB ? 'Back to my real hero' : 'Open the test lab'}</button></Card>

function Reset({ onBackup, onDone }: { onBackup: () => Promise<void>; onDone: () => void }) {
  const [ask, setAsk] = useState(false), [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); try { await resetProgress(); onDone(); toast('Your progress was reset') } catch (e) { toast((e as Error).message); setBusy(false); setAsk(false) } }
  return <Card title="Start over"><p className="note">Begin again with new habits and a new hero.</p>
    <button className="link danger" onClick={() => setAsk(true)}>Reset my progress</button>
    {ask && <Sheet title="Reset my progress?" onClose={() => setAsk(false)}>
      <p>This erases your habits, streaks, food, weight, workouts and hero for good{linked() ? ', on every device that uses your account' : ''}.</p>
      <p className="note">{linked() ? 'You keep your account, your player name and your settings.' : 'You keep your settings.'} Only a backup can bring the rest back.</p>
      <button className="btn full" disabled={busy} onClick={onBackup}>Save a backup first</button>
      <button className="btn full danger" disabled={busy} onClick={go}>Erase everything and start over</button>
      <button className="btn full" disabled={busy} onClick={() => setAsk(false)}>Keep my progress</button></Sheet>}
  </Card>
}

export function Settings({ s, onBack }: { s: State; onBack: () => void }) {
  const account = useAccount().user, file = useRef<HTMLInputElement>(null), [pending, setPending] = useState('')
  const backup = async () => {
    const name = `streakbound-backup-${today()}.json`, data = exportJson()
    try {
      if (isAndroid) {
        const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 })
        await Share.share({ title: 'Streakbound backup', files: [uri] })
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      }
      patchSettings({ lastBackup: new Date().toISOString() })
    } catch (e) { if (!/cancel/i.test(String(e))) toast('The backup could not be shared. Try again.') }
  }
  return <>
    <header className="top"><Back onClick={onBack} /><div><h1>Settings</h1><p>{LAB ? 'Test lab' : account ? 'Synced with your account' : 'Everything is stored on this device'}</p></div></header>
    <div className="board plain">
      {cloudReady && <div className="w"><AccountCard s={s} /></div>}
      {LAB && <div className="w"><LabCard /></div>}
      {!LAB && <div className="w"><Connections s={s} /></div>}
      {isAndroid && !LAB && <div className="w"><Card title="Home screen widget"><WidgetCard /></Card></div>}
      <div className="w" id="ai"><Ai s={s} /></div>
      {!LAB && <div className="w"><Card title="Backup">
        <p className="note">{account ? 'Your account keeps your data. A backup file is an extra copy that you hold yourself.' : 'Your data lives only on this device. Save a backup now and then.'}</p>
        <div className="row"><button className="btn small solid" onClick={backup}>Save backup</button><button className="btn small" onClick={() => file.current?.click()}>Restore backup</button></div>
        {pending && <div className="callout"><p>Restoring replaces everything on this device{account ? ' and in your account' : ''}.</p><div className="row"><button className="btn small danger" onClick={() => { try { importJson(pending); toast('Backup restored') } catch (e) { toast((e as Error).message) } setPending('') }}>Replace my data</button><button className="btn small" onClick={() => setPending('')}>Keep what I have</button></div></div>}
        {s.settings.lastBackup && <p className="note">Last backup {new Date(s.settings.lastBackup).toLocaleDateString()}</p>}
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPending(await f.text()) }} />
      </Card></div>}
      {!LAB && <div className="w"><Reset onBackup={backup} onDone={onBack} /></div>}
      <div className="w"><Card title="Appearance"><Pick label="Theme" value={s.settings.theme} options={[{ v: 'auto', label: 'Match phone' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }]} onChange={theme => patchSettings({ theme })} />
        <label className="check"><input type="checkbox" checked={s.settings.motion} onChange={e => patchSettings({ motion: e.target.checked })} />Animate the hero</label><p className="note">Turn this off to save battery. Habits still count.</p>
        <button className="link" onClick={() => set(x => ({ ...x, onboarded: false }))}>Run the setup again</button></Card></div>
      {!LAB && !PLAY && <div className="w"><LabCard /></div>}
      <div className="w"><Updates /></div>
    </div>
  </>
}
