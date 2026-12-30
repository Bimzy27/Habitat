import { useEffect, useState, type FormEvent } from 'react'
import { Check, CloudOff, RefreshCw, TriangleAlert } from 'lucide-react'
import { askGoogle, choose, clearTrouble, deleteAccount, newPassword, sendReset, signIn, signInWithApple, signInWithGoogle, signOut, signUp, skipRecovery, syncNow, unsent, useAccount } from '../lib/cloud'
import { Field, Sheet, toast } from '../components/ui'
import { Elsewhere } from '../components/Elsewhere'
import { inside } from '../lib/inside'
import { Card } from './Trends'
import type { State } from '../lib/types'
import { useSharing } from '../lib/analytics'
import { openUrl, PRIVACY } from '../lib/links'
import { NameRow } from '../game/ui/Ranks'
import { locale, tr } from '../lib/words'

/** Google's own mark. Its shape and colours are theirs and may not be changed. */
const G = () => <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>

/** Apple's mark, as theirs has to look on a black button. */
const AppleMark = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M17.05 12.54c-.03-2.75 2.25-4.07 2.35-4.13-1.28-1.87-3.27-2.13-3.98-2.16-1.7-.17-3.31 1-4.17 1-.86 0-2.19-.97-3.6-.95-1.85.03-3.56 1.08-4.51 2.73-1.92 3.34-.49 8.28 1.38 10.99.92 1.33 2.01 2.82 3.44 2.76 1.38-.05 1.9-.89 3.57-.89 1.66 0 2.14.89 3.6.86 1.49-.02 2.43-1.35 3.34-2.69 1.05-1.54 1.49-3.03 1.51-3.11-.03-.01-2.9-1.11-2.93-4.41zM14.3 4.47c.76-.92 1.27-2.2 1.13-3.47-1.1.04-2.42.73-3.21 1.65-.7.81-1.32 2.12-1.15 3.36 1.22.1 2.47-.62 3.23-1.54z" /></svg>

export function SignIn({ onClose, first }: { onClose: () => void; first: 'in' | 'up' }) {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot' | 'confirm' | 'sent'>(first), [byMail, setByMail] = useState(false), { google, apple } = useAccount(), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [away, setAway] = useState(false)
  useEffect(askGoogle, [])
  const viaGoogle = async () => { if (inside()) return setAway(true); setBusy(true); setErr(''); try { if (await signInWithGoogle()) onClose() } catch (x) { setErr((x as Error).message) } finally { setBusy(false) } }
  const viaApple = async () => { setBusy(true); setErr(''); try { if (await signInWithApple()) onClose() } catch (x) { setErr((x as Error).message) } finally { setBusy(false) } }
  const go = (m: typeof mode) => { setErr(''); setMode(m) }
  const submit = async (e?: FormEvent) => {
    e?.preventDefault(); setErr('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr(tr('Type your full email address.'))
    if (mode === 'up' && pw.length < 8) return setErr(tr('Choose a password with at least 8 characters.'))
    if (mode !== 'forgot' && !pw) return setErr(tr('Type your password.'))
    setBusy(true)
    try {
      if (mode === 'forgot') { await sendReset(email.trim()); setMode('sent') }
      else if (mode === 'up') { if (await signUp(email.trim(), pw)) onClose(); else setMode('confirm') }
      else { await signIn(email.trim(), pw); onClose() }
    } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  const title = { in: tr('Sign in'), up: tr('Create account'), forgot: tr('Reset password'), confirm: tr('Check your email'), sent: tr('Check your email') }[mode]
  if (away) return <Elsewhere onClose={() => setAway(false)} />
  if (mode === 'sent') return <Sheet title={title} onClose={onClose}><p>{tr('If {email} has an account, a reset link is on its way. It opens the Streakbound website, where you can choose a new password.', { email })}</p><button className="btn full" onClick={() => go('in')}>{tr('Back to sign in')}</button></Sheet>
  if (mode === 'confirm') return <Sheet title={title} onClose={onClose} foot={<button className="btn solid full" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { await signIn(email.trim(), pw); onClose() } catch (x) { setErr((x as Error).message) } setBusy(false) }}>{busy ? tr('Signing in…') : tr('I opened the link')}</button>}>
    <p>{tr('We sent a link to {email}. Open it, then come back here.', { email })}</p>{err && <p className="callout" role="alert">{err}</p>}</Sheet>
  const stored = <p className="note">{tr('Your habits, food, weight and synced workouts are stored in your account so each device can show them. API keys are not. A few numbers a day about your progress help balance the game. You can stop that in Settings.')} <button type="button" className="link" onClick={() => openUrl(PRIVACY)}>{tr('Privacy policy')}</button></p>
  if (google && mode !== 'forgot' && (!byMail || mode === 'up')) return <Sheet title={title} onClose={onClose}>
    {apple && <button className="btn full google apple" disabled={busy} onClick={viaApple}><AppleMark />{tr('Continue with Apple')}</button>}
    <button className="btn full google" disabled={busy} onClick={viaGoogle}><G />{busy && !apple ? tr('Waiting for Google…') : tr('Continue with Google')}</button>
    {err && <p className="callout" role="alert">{err}</p>}
    {stored}
    {/* New accounts come from Google, and on an iPhone also from Apple, agreed with the owner. Email stays for the accounts made with one. */}
    {mode === 'in' ? <button className="link" onClick={() => { setErr(''); setByMail(true) }}>{tr('Use an email and password')}</button> : <button className="link" onClick={() => go('in')}>{tr('I have an account')}</button>}
  </Sheet>
  return <Sheet title={title} onClose={onClose}>
    <form className="form" onSubmit={submit}>
      <Field label={tr('Email')}><input type="email" name="email" autoComplete="email" autoCapitalize="none" value={email} onChange={e => setEmail(e.target.value)} /></Field>
      {mode !== 'forgot' && <Field label={tr('Password')} hint={mode === 'up' ? tr('At least 8 characters.') : undefined}><input type="password" name="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} /></Field>}
      {err && <p className="callout" role="alert">{err}</p>}
      {mode === 'up' && stored}
      <button className="btn solid full" disabled={busy}>{busy ? tr('One moment…') : mode === 'in' ? tr('Sign in') : mode === 'up' ? tr('Create account') : tr('Send reset link')}</button>
    </form>
    <div className="row between">
      <button className="link" onClick={() => { setByMail(false); go(mode === 'in' ? 'up' : 'in') }}>{mode === 'in' ? tr('Create an account') : tr('I have an account')}</button>
      {mode === 'in' && <button className="link" onClick={() => go('forgot')}>{tr('Forgot password')}</button>}
    </div>
    {google && <button className="link" onClick={() => { go('in'); setByMail(false) }}>{tr('Use Google instead')}</button>}
  </Sheet>
}

/** Taking part in the analytics, see lib/analytics.ts. */
function Sharing() {
  const [on, set] = useSharing(), [busy, setBusy] = useState(false); if (on === null) return null
  return <><label className="check"><input type="checkbox" checked={on} disabled={busy} onChange={async e => { const x = e.target.checked; setBusy(true); try { await set(x); toast(x ? tr('Thank you') : tr('Stopped, and what was sent is deleted')) } catch { toast(tr('That did not work. Check your connection.')) } setBusy(false) }} />{tr('Help balance the game')}</label>
    <p className="note">{tr('Sends a few numbers a day: how many habits you planned and kept, and how far your hero is. Never which habits, your food, weight or email.')}</p></>
}

export function AccountCard({ s }: { s: State }) {
  const a = useAccount(), [sheet, setSheet] = useState<'in' | 'up' | 'out' | 'delete' | null>(null), [busy, setBusy] = useState(false)
  const leave = async (clear: boolean) => {
    setBusy(true); await syncNow()
    if (clear && unsent()) { setBusy(false); return toast(tr('Some changes have not reached your account yet. Connect to the internet first.')) }
    await signOut(clear); setBusy(false); setSheet(null)
  }
  if (!a.user) return <Card title={tr('Account')}><p className="note">{tr('Sign in with the same account on your phone and on the web to see one profile everywhere.')}</p>
    <div className="row"><button className="btn small solid" onClick={() => setSheet('in')}>{tr('Sign in')}</button><button className="btn small" onClick={() => setSheet('up')}>{tr('Create account')}</button></div>
    {(sheet === 'in' || sheet === 'up') && <SignIn first={sheet} onClose={() => setSheet(null)} />}</Card>
  return <Card title={tr('Account')}>
    <p className="email">{a.user.email}</p>
    <NameRow s={s} />
    <p className="state" role="status">{a.phase === 'syncing' ? <><RefreshCw size={16} />{tr('Syncing')}</> : a.phase === 'offline' ? <><CloudOff size={16} />{tr('Offline. Changes are saved here and sync later.')}</> : a.phase === 'error' ? <><TriangleAlert size={16} />{tr('Sync stopped: {why}', { why: a.error })}</> : <><Check size={16} />{a.last ? tr('Synced at {time}', { time: new Date(a.last).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }) }) : tr('Signed in')}</>}</p>
    <div className="row"><button className="btn small" disabled={a.phase === 'syncing'} onClick={() => syncNow()}>{tr('Sync now')}</button><button className="btn small" onClick={() => setSheet('out')}>{tr('Sign out')}</button></div>
    <Sharing />
    <button className="link danger" onClick={() => setSheet('delete')}>{tr('Delete account')}</button>
    {sheet === 'out' && <Sheet title={tr('Sign out')} onClose={() => setSheet(null)}><p>{tr('Your account keeps everything. What should happen to the copy on this device?')}</p>
      <button className="btn full" disabled={busy} onClick={() => leave(false)}>{tr('Keep it here')}</button><button className="btn full danger" disabled={busy} onClick={() => leave(true)}>{tr('Remove it from this device')}</button></Sheet>}
    {sheet === 'delete' && <Sheet title={tr('Delete account')} onClose={() => setSheet(null)}><p>{tr('This removes your account and everything stored in it, for good. Your player name leaves the leaderboard too. The copy on this device stays.')}</p>
      <button className="btn full danger" disabled={busy} onClick={async () => { setBusy(true); try { const apple = a.user?.apple; await deleteAccount(); toast(apple ? tr('Account deleted. To end the link with Apple too, open the settings of your phone, tap your name, then Sign in with Apple.') : tr('Account deleted')); setSheet(null) } catch (e) { toast((e as Error).message) } setBusy(false) }}>{tr('Delete my account')}</button><button className="btn full" onClick={() => setSheet(null)}>{tr('Keep my account')}</button></Sheet>}
  </Card>
}

/** Questions that can come up on any screen. */
export function AccountPrompts() {
  const a = useAccount(), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { if (a.trouble) { toast(a.trouble); clearTrouble() } }, [a.trouble])
  if (a.recovering) return <Sheet title={tr('Choose a new password')} onClose={skipRecovery}><form className="form" onSubmit={async e => { e.preventDefault(); if (pw.length < 8) return setErr(tr('Use at least 8 characters.')); try { await newPassword(pw); toast(tr('Password changed')) } catch (x) { setErr((x as Error).message) } }}>
    <Field label={tr('New password')}><input type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>{err && <p className="callout" role="alert">{err}</p>}<button className="btn solid full">{tr('Save password')}</button></form></Sheet>
  if (!a.choose) return null
  const pick = async (how: 'combine' | 'account') => { setBusy(true); await choose(how); setBusy(false); toast(tr('This device now shows your account')) }
  return <Sheet title={tr('Two sets of data')} onClose={() => { signOut(false) }}>
    <p>{tr('Your account already has a profile, and so does this device.')}</p>
    <button className="btn solid full" disabled={busy} onClick={() => pick('combine')}>{tr('Combine them')}</button>
    <p className="note">{tr('Habits with the same name become one, and nothing you ticked or logged is lost. Goals come from your account.')}</p>
    <button className="btn full" disabled={busy} onClick={() => pick('account')}>{tr("Use only my account's data")}</button>
    <p className="note">{tr('Replaces what is on this device. Close this to stay signed out.')}</p>
  </Sheet>
}
