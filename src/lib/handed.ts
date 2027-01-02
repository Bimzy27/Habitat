/**
 * A sign-in that stands in the address. Coming back from Google brings one, and so does an emailed link, but anybody can make such a link, and whoever followed it would put their
 * habits into somebody else's account. So the account service's own code never reads the address (`detectSessionInUrl` in cloud.ts): only who just left for Google from this very
 * tab is signed in at once, and everybody else is asked first.
 */
export interface Handed { access: string; refresh: string; recovery: boolean }
const PARTS = ['access_token', 'refresh_token', 'expires_in', 'expires_at', 'token_type', 'provider_token', 'provider_refresh_token', 'sb', 'type']

/** What an address hands over, and the address without it. It can stand behind the # as well as behind the ?. */
export function readHanded(href: string): { got: Handed | null; rest: string } {
  const u = new URL(href), hash = new URLSearchParams(u.hash.slice(1)), from = [hash, u.searchParams].find(p => p.has('access_token')); if (!from) return { got: null, rest: href }
  const access = from.get('access_token')!, refresh = from.get('refresh_token') ?? '', recovery = from.get('type') === 'recovery'
  if (hash.has('access_token')) u.hash = ''
  if (u.searchParams.has('access_token')) for (const p of PARTS) u.searchParams.delete(p)
  return { got: access && refresh ? { access, refresh, recovery } : null, rest: u.pathname + u.search + u.hash }
}

const LEFT = 'streakbound-leaving', LONG = 30 * 60_000
/** Called just before the page leaves for Google. The note stays in this tab, and a link opened anywhere else does not find it. */
export const leaving = () => { try { sessionStorage.setItem(LEFT, String(Date.now())) } catch { /* then it asks on the way back */ } }
/** Whether this tab left for Google a moment ago. Good for one return. */
export function returned(now = Date.now()): boolean {
  try { const at = Number(sessionStorage.getItem(LEFT)); sessionStorage.removeItem(LEFT); return at > 0 && now - at >= 0 && now - at < LONG } catch { return false }
}
