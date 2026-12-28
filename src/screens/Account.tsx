import { useEffect, useState, type FormEvent } from 'react'
import { Check, CloudOff, RefreshCw, TriangleAlert } from 'lucide-react'
import { askGoogle, choose, clearTrouble, deleteAccount, newPassword, sendReset, signIn, signInWithGoogle, signOut, signUp, skipRecovery, syncNow, unsent, useAccount } from '../lib/cloud'
import { Field, Sheet, toast } from '../components/ui'
import { Card } from './Trends'
import type { State } from '../lib/types'
import { useSharing } from '../lib/analytics'
import { openUrl, PRIVACY } from '../lib/links'
import { NameRow } from '../game/ui/Ranks'

/** Google's own mark. Its shape and colours are theirs and may not be changed. */
const G = () => <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>

export function SignIn({ onClose, first }: { onClose: () => void; first: 'in' | 'up' }) {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot' | 'confirm' | 'sent'>(first), [byMail, setByMail] = useState(false), { google } = useAccount(), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  useEffect(askGoogle, [])
  const viaGoogle = async () => { setBusy(true); setErr(''); try { if (await signInWithGoogle()) onClose() } catch (x) { setErr((x as Error).message) } finally { setBusy(false) } }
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
  const stored = <p className="note">Your habits, food, weight and synced workouts are stored in your account so each device can show them. API keys are not. A few numbers a day about your progress help balance the game. You can stop that in Settings. <button type="button" className="link" onClick={() => openUrl(PRIVACY)}>Privacy policy</button></p>
  if (google && mode !== 'forgot' && (!byMail || mode === 'up')) return <Sheet title={title} onClose={onClose}>
    <button className="btn full google" disabled={busy} onClick={viaGoogle}><G />{busy ? 'Waiting for Google…' : 'Continue with Google'}</button>
    {err && <p className="callout" role="alert">{err}</p>}
    {stored}
    {/* New accounts come from Google only, agreed with the owner. Email stays for the accounts made with one. */}
    {mode === 'in' ? <button className="link" onClick={() => { setErr(''); setByMail(true) }}>Use an email and password</button> : <button className="link" onClick={() => go('in')}>I have an account</button>}
  </Sheet>
  return <Sheet title={title} onClose={onClose}>
    <form className="form" onSubmit={submit}>
      <Field label="Email"><input type="email" name="email" autoComplete="email" autoCapitalize="none" value={email} onChange={e => setEmail(e.target.value)} /></Field>
      {mode !== 'forgot' && <Field label="Password" hint={mode === 'up' ? 'At least 8 characters.' : undefined}><input type="password" name="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} /></Field>}
      {err && <p className="callout" role="alert">{err}</p>}
      {mode === 'up' && stored}
      <button className="btn solid full" disabled={busy}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
    </form>
    <div className="row between">
      <button className="link" onClick={() => { setByMail(false); go(mode === 'in' ? 'up' : 'in') }}>{mode === 'in' ? 'Create an account' : 'I have an account'}</button>
      {mode === 'in' && <button className="link" onClick={() => go('forgot')}>Forgot password</button>}
    </div>
    {google && <button className="link" onClick={() => { go('in'); setByMail(false) }}>Use Google instead</button>}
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
  useEffect(() => { if (a.trouble) { toast(a.trouble); clearTrouble() } }, [a.trouble])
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
