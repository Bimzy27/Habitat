import { useState, type FormEvent } from 'react'
import { Check, CloudOff, RefreshCw, TriangleAlert } from 'lucide-react'
import { choose, deleteAccount, newPassword, sendReset, signIn, signOut, signUp, skipRecovery, syncNow, unsent, useAccount } from '../lib/cloud'
import { Field, Sheet, toast } from '../components/ui'
import { Card } from './Trends'
import type { State } from '../lib/types'
import { useSharing } from '../lib/analytics'
import { NameRow } from '../game/ui/Ranks'

export function SignIn({ onClose, first }: { onClose: () => void; first: 'in' | 'up' }) {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot' | 'confirm' | 'sent'>(first), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const go = (m: typeof mode) => { setErr(''); setMode(m) }
  const submit = async (e?: FormEvent) => {
    e?.preventDefault(); setErr('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Type your full email address.')
    if (mode === 'up' && pw.length < 8) return setErr('Choose a password with at least 8 characters.')
    if (mode !== 'forgot' && !pw) return setErr('Type your password.')
    setBusy(true)
    try {
      if (mode === 'forgot') { await sendReset(email.trim()); setMode('sent') }
      else if (mode === 'up') { if (await signUp(email.trim(), pw)) onClose(); else setMode('confirm') }
      else { await signIn(email.trim(), pw); onClose() }
    } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  const title = { in: 'Sign in', up: 'Create account', forgot: 'Reset password', confirm: 'Check your email', sent: 'Check your email' }[mode]
  if (mode === 'sent') return <Sheet title={title} onClose={onClose}><p>If {email} has an account, a reset link is on its way. It opens the Streakbound website, where you can choose a new password.</p><button className="btn full" onClick={() => go('in')}>Back to sign in</button></Sheet>
  if (mode === 'confirm') return <Sheet title={title} onClose={onClose} foot={<button className="btn solid full" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { await signIn(email.trim(), pw); onClose() } catch (x) { setErr((x as Error).message) } setBusy(false) }}>{busy ? 'Signing in…' : 'I opened the link'}</button>}>
    <p>We sent a link to {email}. Open it, then come back here.</p>{err && <p className="callout" role="alert">{err}</p>}</Sheet>
  return <Sheet title={title} onClose={onClose}>
    <form className="form" onSubmit={submit}>
      <Field label="Email"><input type="email" name="email" autoComplete="email" autoCapitalize="none" value={email} onChange={e => setEmail(e.target.value)} /></Field>
      {mode !== 'forgot' && <Field label="Password" hint={mode === 'up' ? 'At least 8 characters.' : undefined}><input type="password" name="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} /></Field>}
      {err && <p className="callout" role="alert">{err}</p>}
      {mode === 'up' && <p className="note">Your habits, food, weight and synced workouts are stored in your account so each device can show them. API keys are not. A few numbers a day about your progress help balance the game. You can stop that in Settings.</p>}
      <button className="btn solid full" disabled={busy}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
    </form>
    <div className="row between">
      <button className="link" onClick={() => go(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'Create an account' : 'I have an account'}</button>
      {mode === 'in' && <button className="link" onClick={() => go('forgot')}>Forgot password</button>}
    </div>
  </Sheet>
}

/** Taking part in the analytics, see lib/analytics.ts. */
function Sharing() {
  const [on, set] = useSharing(), [busy, setBusy] = useState(false); if (on === null) return null
  return <><label className="check"><input type="checkbox" checked={on} disabled={busy} onChange={async e => { const x = e.target.checked; setBusy(true); try { await set(x); toast(x ? 'Thank you' : 'Stopped, and what was sent is deleted') } catch { toast('That did not work. Check your connection.') } setBusy(false) }} />Help balance the game</label>
    <p className="note">Sends a few numbers a day: how many habits you planned and kept, and how far your hero is. Never which habits, your food, weight or email.</p></>
}

export function AccountCard({ s }: { s: State }) {
  const a = useAccount(), [sheet, setSheet] = useState<'in' | 'up' | 'out' | 'delete' | null>(null), [busy, setBusy] = useState(false)
  const leave = async (clear: boolean) => {
    setBusy(true); await syncNow()
    if (clear && unsent()) { setBusy(false); return toast('Some changes have not reached your account yet. Connect to the internet first.') }
    await signOut(clear); setBusy(false); setSheet(null)
  }
  if (!a.user) return <Card title="Account"><p className="note">Sign in with the same account on your phone and on the web to see one profile everywhere.</p>
    <div className="row"><button className="btn small solid" onClick={() => setSheet('in')}>Sign in</button><button className="btn small" onClick={() => setSheet('up')}>Create account</button></div>
    {(sheet === 'in' || sheet === 'up') && <SignIn first={sheet} onClose={() => setSheet(null)} />}</Card>
  return <Card title="Account">
    <p className="email">{a.user.email}</p>
    <NameRow s={s} />
    <p className="state" role="status">{a.phase === 'syncing' ? <><RefreshCw size={16} />Syncing</> : a.phase === 'offline' ? <><CloudOff size={16} />Offline. Changes are saved here and sync later.</> : a.phase === 'error' ? <><TriangleAlert size={16} />Sync stopped: {a.error}</> : <><Check size={16} />{a.last ? `Synced at ${new Date(a.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Signed in'}</>}</p>
    <div className="row"><button className="btn small" disabled={a.phase === 'syncing'} onClick={() => syncNow()}>Sync now</button><button className="btn small" onClick={() => setSheet('out')}>Sign out</button></div>
    <Sharing />
    <button className="link danger" onClick={() => setSheet('delete')}>Delete account</button>
    {sheet === 'out' && <Sheet title="Sign out" onClose={() => setSheet(null)}><p>Your account keeps everything. What should happen to the copy on this device?</p>
      <button className="btn full" disabled={busy} onClick={() => leave(false)}>Keep it here</button><button className="btn full danger" disabled={busy} onClick={() => leave(true)}>Remove it from this device</button></Sheet>}
    {sheet === 'delete' && <Sheet title="Delete account" onClose={() => setSheet(null)}><p>This removes your account and everything stored in it, for good. Your player name leaves the leaderboard too. The copy on this device stays.</p>
      <button className="btn full danger" disabled={busy} onClick={async () => { setBusy(true); try { await deleteAccount(); toast('Account deleted'); setSheet(null) } catch (e) { toast((e as Error).message) } setBusy(false) }}>Delete my account</button><button className="btn full" onClick={() => setSheet(null)}>Keep my account</button></Sheet>}
  </Card>
}

/** Questions that can come up on any screen. */
export function AccountPrompts() {
  const a = useAccount(), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (a.recovering) return <Sheet title="Choose a new password" onClose={skipRecovery}><form className="form" onSubmit={async e => { e.preventDefault(); if (pw.length < 8) return setErr('Use at least 8 characters.'); try { await newPassword(pw); toast('Password changed') } catch (x) { setErr((x as Error).message) } }}>
    <Field label="New password"><input type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>{err && <p className="callout" role="alert">{err}</p>}<button className="btn solid full">Save password</button></form></Sheet>
  if (!a.choose) return null
  const pick = async (how: 'combine' | 'account') => { setBusy(true); await choose(how); setBusy(false); toast('This device now shows your account') }
  return <Sheet title="Two sets of data" onClose={() => { signOut(false) }}>
    <p>Your account already has a profile, and so does this device.</p>
    <button className="btn solid full" disabled={busy} onClick={() => pick('combine')}>Combine them</button>
    <p className="note">Habits with the same name become one, and nothing you ticked or logged is lost. Goals come from your account.</p>
    <button className="btn full" disabled={busy} onClick={() => pick('account')}>Use only my account's data</button>
    <p className="note">Replaces what is on this device. Close this to stay signed out.</p>
  </Sheet>
}
