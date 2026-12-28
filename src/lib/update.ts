import { Capacitor } from '@capacitor/core'
import { tr } from './words'
declare const __APP_VERSION__: string
declare const __REPO__: string
declare const __PLAY__: boolean
/** The version for Google Play. Play installs its updates, and does not allow an app to bring its own. */
export const PLAY = typeof __PLAY__ !== 'undefined' && __PLAY__
/** Whether this version reads Health Connect. The one for Google Play does not yet, so its first review has less to approve (see build.gradle). */
export const HEALTH = !PLAY
export const VERSION = typeof __APP_VERSION__ === 'undefined' ? '0.0.0' : __APP_VERSION__
export const REPO = typeof __REPO__ === 'undefined' ? '' : __REPO__
export const newer = (a: string, b: string) => {
  const [x, y] = [a, b].map(v => v.replace(/^v/, '').split('.').map(Number))
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}
export interface Update { version: string; url: string; notes: string }
export async function checkForUpdate(): Promise<Update | null> {
  if (PLAY || !Capacitor.isNativePlatform() || !REPO) return null
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store' })
  if (!r.ok) throw new Error(tr('GitHub answered {code}', { code: String(r.status) }))
  const j = await r.json()
  const apk = j.assets?.find((a: { name: string }) => a.name.endsWith('.apk'))
  return apk && newer(j.tag_name, VERSION) ? { version: j.tag_name.replace(/^v/, ''), url: apk.browser_download_url, notes: j.body ?? '' } : null
}
