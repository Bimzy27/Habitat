import { arrival } from './arrive'
import { fault } from './faults'
import { tr } from './words'

/**
 * Opens the app itself, which comes in files of its own (main.tsx). When one of them does not arrive, because the connection stuttered or a new version came out at that
 * moment, the page used to stay on the logo for good. Now it asks again, then loads the whole page once more, and only then says so, with a button.
 */
const ONCE = 'streakbound-again', WAIT = [1000, 3000]
const note = (f: () => unknown) => { try { return f() } catch { return null } }
/** The pieces of the app, as the page lists them. Fetched past the browser's memory, because that may hold on to the answer that a file was missing. */
const refetch = () => Promise.all([...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet], link[rel=modulepreload]')].map(l => fetch(l.href, { cache: 'reload' }).catch(() => {})))

export async function open(app: () => Promise<unknown>) {
  let last: unknown
  for (let i = 0; i <= WAIT.length; i++) {
    try { await app(); note(() => sessionStorage.removeItem(ONCE)); return } catch (e) { last = e }
    if (i < WAIT.length) { await new Promise(r => setTimeout(r, WAIT[i])); await refetch() }
  }
  // The page may be older than the files there are now, and some browsers never ask twice for a file that failed: both take a fresh page. Once only, or it would go round in circles,
  // and never while a save from the old address is waiting to be put away, because it would be lost. Where nothing can be written down, the button has to do.
  if (!arrival.take && !arrival.ask && !note(() => sessionStorage.getItem(ONCE)) && note(() => { sessionStorage.setItem(ONCE, '1'); return true })) { location.reload(); return }
  fault('open', last)
  const say = document.createElement('p'), again = document.createElement('button'), box = document.querySelector('#root > div')
  say.textContent = tr('That did not work. Check your connection.'); say.setAttribute('role', 'alert'); again.textContent = tr('Try again'); again.onclick = () => location.reload()
  // The app's own styles may be what is missing.
  say.style.cssText = 'margin: 24px 24px 16px; color: #fff; font: 18px system-ui, sans-serif; text-align: center'; again.style.cssText = 'min-height: 48px; padding: 0 28px; border: 0; background: #ffd45c; color: #0c1733; font: 700 18px system-ui, sans-serif; cursor: pointer'
  const all = document.createElement('div'); all.style.cssText = 'display: grid; justify-items: center'; if (box) { all.append(...box.childNodes, say, again); box.append(all) }
}
