import { useSyncExternalStore } from 'react'
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import { CLOUD_KEY, CLOUD_URL, comeBack } from './cloudConfig'
import { LAB } from './lab'
import { withApple } from './apple'
import { listenForGoogle, takes, withGoogle } from './google'
import { isIOS } from './native'
import { adopt, combine, freshMeta, hasData, merge, PAGE, type Row, type Server, stamp, startOver, syncOnce } from './engine'
import { blank, flush, get, getMeta, setBoth, subscribe } from './store'
import { tr } from './words'
import { fault } from './faults'

/** Never in the test lab, so nothing cheated there can reach an account or the leaderboard. */
export const cloudReady = !LAB && !!CLOUD_URL && !!CLOUD_KEY
export interface Account {
  user: { id: string; email: string; apple: boolean; born: number } | null // apple: signs in with an Apple account, born: when the account was made
  phase: 'idle' | 'syncing' | 'offline' | 'error'
  error: string
  last: number | null
  choose: boolean // this device and the account both have data
  recovering: boolean // arrived from a password reset email
  google: boolean // the account service takes Google accounts
  apple: boolean // and Apple accounts, which only the iPhone app offers
  trouble: string // why coming back from Google or an emailed link did not sign in
}
let acc: Account = { user: null, phase: 'idle', error: '', last: null, choose: false, recovering: false, google: false, apple: false, trouble: '' }
const subs = new Set<() => void>()
const put = (p: Partial<Account>) => { acc = { ...acc, ...p }; subs.forEach(f => f()) }
export const useAccount = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => acc, () => acc)

// Read before the client below, which clears the address once it has looked at it.
const came = typeof location === 'undefined' ? null : new URLSearchParams(location.hash.slice(1) || location.search)
const db: SupabaseClient | null = cloudReady ? createClient(CLOUD_URL, CLOUD_KEY, { auth: { storageKey: 'streakbound-account', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null
const server: Server = {
  async pull(after) {
    const { data, error } = await db!.from('records').select('key,data,edited_at,seq').gt('seq', after).order('seq').limit(PAGE)
    if (error) throw error
    return data as Row[]
  },
  async push(changes) { const { error } = await db!.rpc('push_records', { changes }); if (error) throw error }
}
/** Calls a function on the server as the signed-in person. */
export async function rpc(name: string, args: object): Promise<unknown> { const { data, error } = await db!.rpc(name, args); if (error) throw error; return data }
/** Asks a function that runs beside the database (supabase/functions). */
export async function invoke(name: string): Promise<unknown> { const { data, error } = await db!.functions.invoke(name, { body: {} }); if (error) throw error; return data }
const text = (e: unknown) => String((e as { message?: string })?.message ?? e)
const offline = (e: unknown) => !navigator.onLine || /fetch|network|load failed|timeout/i.test(text(e))

let running: Promise<void> | null = null, again = false, waiting: Row[] | null = null
export function syncNow(): Promise<void> {
  if (!acc.user || acc.choose) return Promise.resolve()
  if (running) { again = true; return running }
  put({ phase: 'syncing' })
  return (running = (async () => {
    try {
      if (getMeta()?.user !== acc.user!.id && !(await join())) return
      await syncOnce({ get, meta: getMeta, save: setBoth }, server)
      await flush()
      put({ phase: 'idle', error: '', last: Date.now() })
    } catch (e) { if (!offline(e)) fault('sync', e); put(offline(e) ? { phase: 'offline', error: '' } : { phase: 'error', error: text(e) }) }
  })().finally(() => { running = null; if (again) { again = false; later() } }))
}
/** First sync for this account on this device. Returns false when the person has to choose. */
async function join() {
  const id = acc.user!.id, rows: Row[] = []
  for (;;) { const page = await server.pull(rows.length ? rows[rows.length - 1].seq : 0); rows.push(...page); if (page.length < PAGE) break }
  if (acc.user?.id !== id) return false
  if (rows.some(r => r.data !== null) && hasData(get())) { waiting = rows; put({ choose: true, phase: 'idle' }); return false }
  const s = adopt(get(), rows), r = merge(s, stamp(s, freshMeta(id), rows.length ? 0 : Date.now()), rows, 0)
  setBoth(r.s, r.m)
  return true
}
export async function choose(how: 'combine' | 'account') {
  if (!waiting || !acc.user) return
  const id = acc.user.id, s = adopt(get(), waiting)
  const r = how === 'combine' ? combine(s, id, waiting) : merge({ ...blank(), settings: s.settings }, freshMeta(id), waiting)
  waiting = null; setBoth(r.s, r.m); put({ choose: false })
  await syncNow()
}

let timer: ReturnType<typeof setTimeout> | undefined
const later = (ms = 1500) => { clearTimeout(timer); timer = setTimeout(syncNow, ms) }
/** Asked when the app starts, and again when someone wants to sign in. Without an answer the button just stays away. */
export const askGoogle = () => { if (db && !acc.google) takes().then(t => put({ google: t.google, apple: isIOS && t.apple })).catch(() => {}) }
export const clearTrouble = () => put({ trouble: '' })
export function startCloud() {
  if (!db) return
  askGoogle(); listenForGoogle(db, e => put({ trouble: say(e as Error) }))
  const why = came?.get('error_description')
  if (came?.get('error') && why) { if (!/denied/i.test(why)) put({ trouble: say({ message: why, code: came.get('error_code') ?? '' }) }); history.replaceState(null, '', location.pathname) }
  db.auth.onAuthStateChange((event, session) => {
    // Supabase asks that its own calls are not made inside this callback.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') put({ recovering: true })
      const u: User | undefined = session?.user
      if (!u) { if (acc.user) put({ user: null, choose: false, phase: 'idle', error: '' }); return }
      if (acc.user?.id !== u.id) { put({ user: { id: u.id, email: u.email ?? '', apple: !!u.identities?.some(i => i.provider === 'apple') || u.app_metadata?.provider === 'apple', born: Date.parse(u.created_at) || 0 } }); syncNow() }
    }, 0)
  })
  // Time-stamp edits soon after they happen, so the right one wins later even if this device is offline now.
  let t: ReturnType<typeof setTimeout> | undefined
  subscribe(() => { clearTimeout(t); t = setTimeout(() => {
    const m = getMeta(); if (!m || m.user !== acc.user?.id) return
    const n = stamp(get(), m), before = JSON.stringify(m.dirty)
    if (JSON.stringify(n.dirty) !== before) setBoth(get(), n)
    if (Object.keys(n.dirty).length) later()
  }, 300) })
  const wake = () => { if (!document.hidden) syncNow() }
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake)
  setInterval(wake, 30_000)
}

const say = (e: { message: string; code?: string }) => {
  const c = `${e.code ?? ''} ${e.message}`
  return /invalid_credentials|invalid login/i.test(c) ? tr('That email and password do not match.')
    : /not_confirmed|not confirmed/i.test(c) ? tr('Open the link in your confirmation email first, then sign in.')
      : /rate|too many/i.test(c) ? tr('Too many tries in a short time. Wait a while, then try again.')
        : /weak_password|at least/i.test(c) ? tr('Choose a longer password, with at least 8 characters.')
          : /same_password/i.test(c) ? tr('Choose a password that is different from your old one.')
            : /fetch|network|load failed/i.test(c) ? tr('Could not reach the account service. Check your connection.') : e.message
}
const run = async (p: Promise<{ error: { message: string; code?: string } | null }>) => { const { error } = await p; if (error) throw new Error(say(error)) }
export const signIn = (email: string, password: string) => run(db!.auth.signInWithPassword({ email, password }))
/** True once signed in. False when the person changed their mind, or the page is leaving for Google. */
export const signInWithGoogle = async () => { try { return await withGoogle(db!) } catch (e) { throw new Error(say(e as Error)) } }
export const signInWithApple = async () => { try { return await withApple(db!) } catch (e) { throw new Error(say(e as Error)) } }
/** Returns true when signed in straight away, false when a confirmation email is on its way. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await db!.auth.signUp({ email, password, options: { emailRedirectTo: comeBack() } })
  if (error) throw new Error(/already/i.test(error.message) ? tr('That email already has an account. Sign in instead.') : say(error))
  if (data.user && !data.user.identities?.length) throw new Error(tr('That email already has an account. Sign in instead.'))
  return !!data.session
}
export const sendReset = (email: string) => run(db!.auth.resetPasswordForEmail(email, { redirectTo: comeBack() }))
export const newPassword = async (password: string) => { await run(db!.auth.updateUser({ password })); put({ recovering: false }) }
export const skipRecovery = () => put({ recovering: false })
export const unsent = () => Object.keys(getMeta()?.dirty ?? {}).length

export async function signOut(clear: boolean) {
  await db!.auth.signOut({ scope: 'local' })
  waiting = null; put({ user: null, choose: false, phase: 'idle', error: '', last: null })
  setBoth(clear ? { ...blank(), settings: { ...get().settings, health: false } } : get(), null)
}
/** Whether a reset here also empties an account. */
export const linked = () => !!getMeta()
/** Wipes habits, logs and hero, here and in the account, which itself stays. Without a connection the account follows with the next sync. */
export async function resetProgress() {
  const m = getMeta()
  if (acc.user && m?.user !== acc.user.id) throw new Error(tr('Your account has not loaded on this device yet. Connect to the internet and try again.'))
  const r = startOver(get(), m, Math.max(Date.now(), (get().game.reset ?? 0) + 1))
  setBoth(r.s, r.m); await flush(); syncNow()
}
export async function deleteAccount() {
  const { error } = await db!.rpc('delete_account'); if (error) throw new Error(say(error))
  await signOut(false)
}
