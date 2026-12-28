import { useState } from 'react'
import { deleteAccount, signOut, useAccount } from '../lib/cloud'
import { hasData } from '../lib/engine'
import { get } from '../lib/store'
import { toast } from '../components/ui'
import { SignIn } from './Account'
import { tr } from '../lib/words'

/**
 * Deleting an account from the web, without the phone app. Google Play asks for this page, and public/delete-account.html leads here.
 * Signing in with another service comes back to the start page, so a note in this tab remembers where the person was going.
 */
const NOTE = 'streakbound-leaving'
const read = (f: () => boolean) => { try { return f() } catch { return false } }
export const LEAVING = typeof location !== 'undefined' && read(() => { const asked = new URLSearchParams(location.search).has('delete-account'); if (asked) sessionStorage.setItem(NOTE, '1'); return asked || sessionStorage.getItem(NOTE) === '1' })
const back = () => { read(() => { sessionStorage.removeItem(NOTE); return true }); location.assign(location.pathname) }

export function Leave() {
  const { user } = useAccount(), [had] = useState(() => hasData(get())), [enter, setEnter] = useState(false), [busy, setBusy] = useState(false), [gone, setGone] = useState(false)
  // A browser that was empty before should be empty again afterwards, not left with what the account just sent it.
  const go = async () => { setBusy(true); try { await deleteAccount(); if (!had) await signOut(true); setGone(true) } catch (e) { toast((e as Error).message) } setBusy(false) }
  return <main className="welcome">
    <h1>{gone ? tr('Your account is deleted') : tr('Delete your Streakbound account')}</h1>
    {gone ? <><p>{tr('Your account and everything stored in it are gone.')} {had && `${tr('The copy in this browser stays until you clear it.')} `}{tr('Copies on your other devices go when you remove the app.')}</p><button className="btn full" onClick={back}>{tr('Open Streakbound')}</button></>
      : <><p>{tr('This removes your habits, food, weight, workouts, hero, player name and sign-in details for good. Nobody can bring them back.')}</p>
        {user ? <><p>{tr('Signed in as {email}', { email: user.email ?? '' })}</p><button className="btn full danger" disabled={busy} onClick={go}>{busy ? tr('One moment…') : tr('Delete my account')}</button></>
          : <button className="btn solid full" onClick={() => setEnter(true)}>{tr('Sign in to continue')}</button>}
        <button className="link" onClick={back}>{tr('Keep my account')}</button></>}
    {enter && !user && <SignIn first="in" onClose={() => setEnter(false)} />}
  </main>
}
