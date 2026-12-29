import { isAndroid } from './native'

/**
 * Links in TikTok, Instagram and the like open in a small browser inside that app. Google refuses to sign anyone in there, and what is
 * played there cannot be found again in the person's own browser. So the first visit and the sign-in offer a way out, see Elsewhere.
 */
const APPS = /Instagram|Barcelona|FBA[NV]\/|FB_IAB|musical_ly|Bytedance|TikTok|Snapchat|Twitter for|LinkedInApp|\bLine\//
export const isInside = (ua: string) => APPS.test(ua)
/** Whether this page runs inside another app. Our own Android app does not count. */
export const inside = () => !isAndroid && isInside(navigator.userAgent)

/** This page without what follows the #, which can hold a sign-in. */
export const here = () => location.origin + location.pathname + location.search
/**
 * An address that opens the page in the person's own browser, or null where no such address is known to work. TikTok lets none through
 * reliably, and one it does not know can end on an error page, so there the person is only told how.
 */
export function wayOut(ua: string, url: string): string | null {
  if (/musical_ly|Bytedance|TikTok/.test(ua)) return null
  if (/Android/.test(ua)) return url.replace(/^(https?):(.*)$/, 'intent:$2#Intent;scheme=$1;end')
  if (/Instagram/.test(ua)) return `instagram://extbrowser/?url=${encodeURIComponent(url)}`
  return /iPhone|iPad/.test(ua) && !/Twitter for/.test(ua) ? 'x-safari-' + url : null
}
