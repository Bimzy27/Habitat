import { App as Native } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { CLOUD_KEY, CLOUD_URL, GOOGLE_CLIENT, comeBack } from './cloudConfig'
import { leaving } from './handed'
import { GoogleAccount, isAndroid, isPhone, onOpened } from './native'

/**
 * Signing in with a Google account. On the web Google opens in place of the page and comes back to it. On Android the phone offers its own
 * accounts, and where that does not work (no Google services, or a copy signed with a key Google does not know) the browser takes over. An iPhone always uses the browser.
 * Which account someone lands in is up to Supabase: the one that already has this email address, or else a new one.
 */
const BACK = 'com.bimzy27.streakbound://signed-in', STORE = 'streakbound-google', VERIFIER = `${STORE}-code-verifier`

/** Whether the account service takes Apple accounts. That button stays away until it does. */
export async function takesApple(): Promise<boolean> {
  const r = await fetch(`${CLOUD_URL}/auth/v1/settings`, { headers: { apikey: CLOUD_KEY } })
  if (!r.ok) throw new Error(`The account service answered ${r.status}`)
  return (await r.json())?.external?.apple === true
}

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
/** Google puts the hash in its answer, Supabase wants what it was made from. So an answer that somebody caught cannot be used again. */
export async function nonce() {
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)))
  return { raw, hashed: hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))) }
}

// Another app could claim the address the browser returns to, so what comes back is a code that only this copy of the app can turn into a
// sign-in. Emailed links have to work on any device and cannot use that, which is why this is a client of its own.
let own: SupabaseClient | undefined
const browserSide = () => own ??= createClient(CLOUD_URL, CLOUD_KEY, { auth: { flowType: 'pkce', storageKey: STORE, detectSessionInUrl: false, autoRefreshToken: false } })
const forget = () => { for (const k of Object.keys(localStorage)) if (k.startsWith(STORE)) localStorage.removeItem(k) }

let waiting: { ok: (signedIn: boolean) => void; no: (e: unknown) => void } | null = null, busy = false
async function throughBrowser(): Promise<boolean> {
  waiting?.ok(false)
  const { data, error } = await browserSide().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: BACK, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } })
  if (error) throw error
  const done = new Promise<boolean>((ok, no) => { waiting = { ok, no } })
  await Browser.open({ url: data.url! })
  return done
}

/** What came back from the browser, or null when this address is about something else or was already used. */
export function readReturn(url: string): { code?: string; error?: string } | null {
  if (!url.startsWith(BACK)) return null
  const at = new URL(url.replace(BACK, 'https://back/')), q = at.searchParams, h = new URLSearchParams(at.hash.slice(1)), one = (k: string) => q.get(k) ?? h.get(k) ?? undefined
  const code = one('code'), error = one('error')
  return code ? { code } : error ? { error: error === 'access_denied' ? '' : one('error_description') ?? error } : null
}
async function arrived(url: string, db: SupabaseClient, trouble: (e: unknown) => void) {
  const got = readReturn(url); if (!got || busy || !localStorage.getItem(VERIFIER)) return
  busy = true
  const w = waiting; waiting = null
  try {
    if (!got.code) { if (got.error) throw new Error(got.error); w?.ok(false); return }
    const { data, error } = await browserSide().auth.exchangeCodeForSession(got.code); if (error) throw error
    const r = await db.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token }); if (r.error) throw r.error
    w?.ok(true)
  } catch (e) { if (w) w.no(e); else trouble(e) } finally { busy = false; forget(); Browser.close().catch(() => {}) }
}
/** Listens for the way back from the browser. Android may have closed the app in the meantime, so the address it was opened with counts too. */
export function listenForGoogle(db: SupabaseClient, trouble: (e: unknown) => void) {
  if (!isPhone) return
  onOpened(url => { arrived(url, db, trouble) })
  Native.getLaunchUrl().then(o => { if (o?.url) arrived(o.url, db, trouble) }).catch(() => {})
  // Closed without choosing an account. This can also come just before the address does, so it waits a moment.
  Browser.addListener('browserFinished', () => { const w = waiting; setTimeout(() => { if (w && waiting === w) { waiting = null; w.ok(false) } }, 1500) }).catch(() => {})
}

let left = false
/** True once signed in, false when the person changed their mind or the page is on its way to Google. */
export async function withGoogle(db: SupabaseClient): Promise<boolean> {
  if (!isPhone) {
    if (!navigator.onLine) throw new Error('No network') // or the page would leave for one that cannot load
    leaving()
    const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: comeBack(), queryParams: { prompt: 'select_account' } } })
    if (error) throw error
    return false
  }
  // Google can report a copy of the app it does not know as cancelled, and then every tap would end in nothing. So a second try uses the browser.
  if (!isAndroid || !GOOGLE_CLIENT || left) return throughBrowser()
  const n = await nonce()
  let token: string
  try { token = (await GoogleAccount.choose({ client: GOOGLE_CLIENT, nonce: n.hashed })).token } catch (e) {
    if ((e as { code?: string }).code === 'cancelled') { left = true; return false }
    return throughBrowser()
  }
  const { error } = await db.auth.signInWithIdToken({ provider: 'google', token, nonce: n.raw })
  if (error) throw error
  left = false
  return true
}
