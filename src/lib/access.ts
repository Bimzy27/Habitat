/** Two things the whole app needs so that everyone can use it: it notices when the phone's text is very large, and the arrow keys work in every row of choices. */

/** From this much on, a page is laid out for large text (src/big.css). Android goes up to 2. */
const LARGE = 1.45
/** How much larger than usual text comes out. The phone enlarges letters and nothing else, and no rule can ask for that, so a line of a known height is measured. */
function textScale() {
  const e = document.createElement('div'); e.textContent = 'A'; e.setAttribute('aria-hidden', 'true'); e.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:200px;font:100px/1 sans-serif;contain:layout'
  document.body.append(e); const n = e.offsetHeight / 100; e.remove(); return n || 1
}
export function watchText() {
  const look = () => { const n = textScale(), r = document.documentElement; r.toggleAttribute('data-big', n >= LARGE); if (n > 1) r.style.setProperty('--big', n.toFixed(2)); else r.style.removeProperty('--big') }
  look(); addEventListener('resize', look); document.addEventListener('visibilitychange', () => { if (!document.hidden) look() })
}

/** The place an arrow key leads to in a row of n choices, or null for any other key. */
export function arrow(key: string, at: number, n: number, rtl = false): number | null {
  const by = key === 'ArrowDown' || key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? 1 : key === 'ArrowUp' || key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? -1 : 0
  return by ? (at + by + n) % n : key === 'Home' ? 0 : key === 'End' ? n - 1 : null
}
/** Whoever uses keys expects arrows to choose in a group of options or tabs. One listener does it for all of them. */
export function arrowKeys() {
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    const me = (e.target as Element | null)?.closest?.<HTMLElement>('[role=radio], [role=tab]'), group = me?.closest('[role=radiogroup], [role=tablist]'); if (!me || !group) return
    const all = [...group.querySelectorAll<HTMLButtonElement>(`[role=${me.getAttribute('role')}]`)].filter(x => !x.disabled), to = arrow(e.key, all.indexOf(me as HTMLButtonElement), all.length, document.dir === 'rtl'); if (to === null || !all[to]) return
    e.preventDefault(); all[to].focus(); all[to].click()
  })
}

/** After going to another page, a screen reader starts at its title instead of staying where a button used to be. */
export const toTitle = () => { const e = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('main'); if (!e || document.querySelector('dialog[open]')) return; e.tabIndex = -1; e.focus({ preventScroll: true }) }
/** When what one had tapped is gone from an open dialog, such as a chest that opened, go on from its title. Whoever moved on by then stays there. */
export const toHeading = (box: HTMLElement | null) => { const at = document.activeElement, h = box?.querySelector<HTMLElement>('h2'); if (!h || (at && at !== document.body && at !== box)) return; h.tabIndex = -1; h.focus({ preventScroll: true }) }
