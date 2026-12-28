import { VERSION } from './update'
/* Remembers when the fight or the page stood still, and what was going on, so that a stutter that only one phone shows can be understood.
   It stays in memory, is gone when the app closes, and leaves the phone only when the person copies it (Settings, About). */
const MOST = 150, list: string[] = []
let frames = '', off = 0
/** One line. at: when it happened, on the clock of the page (performance.now()). */
export const note = (text: string, at = performance.now()) => { list.push(`${(at / 1000).toFixed(1)}s ${text}`); if (list.length > MOST) { list.shift(); off++ } }
/** How the fight has gone so far. Only the newest counts. */
export const tally = (text: string) => { frames = text }

/** Writes down when the page itself was busy for so long that it is felt, and when the app came and went. */
export function watch() {
  document.addEventListener('visibilitychange', () => note(document.hidden ? 'app hidden' : 'app shown'))
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 100) note(`page busy ${Math.round(e.duration)} ms`, e.startTime) }).observe({ type: 'longtask', buffered: true }) } catch { /* an old WebView. The fight still reports */ }
}

/** The name of the graphics chip, which decides most about how fast pictures are shown. */
const chip = () => { try { const g = document.createElement('canvas').getContext('webgl'), x = g?.getExtension('WEBGL_debug_renderer_info'), n = g && x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'no webgl'; g?.getExtension('WEBGL_lose_context')?.loseContext(); return n } catch { return '?' } }
/** Everything as one text. Nothing in it is about the person: no names, habits or progress. */
export function report() {
  const n = navigator as Navigator & { deviceMemory?: number }
  return [`Streakbound ${VERSION}, fight report`, n.userAgent, `screen ${innerWidth}x${innerHeight} at ${devicePixelRatio}, ${n.hardwareConcurrency} cores, ${n.deviceMemory ?? '?'} GB, ${chip()}`, `less motion: ${matchMedia('(prefers-reduced-motion: reduce)').matches}, open for ${Math.round(performance.now() / 1000)}s`, frames || 'no fight has run', ...(off ? [`(${off} older lines left out)`] : []), ...list].join('\n')
}
