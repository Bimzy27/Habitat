import { useSyncExternalStore } from 'react'
import { isPhone } from './native'

/** From this width on the app is a desktop app: a list of every page at the side, two columns, hover and keys (src/desk.css, components/Side.tsx). Below it nothing changes. */
const wide = typeof matchMedia === 'undefined' ? null : matchMedia('(min-width: 1000px)'), mouse = typeof matchMedia === 'undefined' ? null : matchMedia('(hover: hover) and (pointer: fine)')
export const isDesk = () => !!wide?.matches
/** There is a mouse, so things can explain themselves before they are clicked. */
export const hasMouse = () => isDesk() && !!mouse?.matches
export const useDesk = () => useSyncExternalStore(f => { wide?.addEventListener('change', f); return () => wide?.removeEventListener('change', f) }, isDesk)

/* The size of everything. Games on a computer fill the window they are given: on a large screen they are drawn larger and do not lie in its middle as a small island. So from a window of 1600 by 880 on
   the whole page grows with it, by whichever side has less to give. Whoever zooms in the browser gets that on top: it is taken out of the window's size first, or the two would cancel each other out. */
const BASE = { w: 1600, h: 880 }, MOST = 2.5, DOCK = 1590
/** How much the browser itself enlarges the page (Ctrl and +). Only when both sides of the window say so: a panel at its side or its foot takes from one alone. */
const zoomed = () => { const x = outerWidth / innerWidth, y = outerHeight / innerHeight, out = Math.min(x, y), in_ = Math.min(x, (outerHeight - 90) / innerHeight); return out > 0 && out < .93 ? out : in_ > 1.07 ? in_ : 1 }
/** ratio of the window to what it is laid out at. docked: room for the fight and the habits beside every page. */
export function fitOf(w: number, h: number, zoom = 1) {
  const s = w < 1000 ? 1 : Math.max(1, Math.min(w * zoom / BASE.w, h * zoom / BASE.h, w / 1240, MOST)), ui = Math.round(s * 40) / 40
  return { ui, docked: w >= 1000 && w / ui >= DOCK }
}
let now = { ui: 1, docked: false }; const told = new Set<() => void>()
/** Sizes the page for the window. Browsers that do not know `zoom` keep everything at its own size. */
function fit() {
  const r = document.documentElement, x = isPhone ? { ui: 1, docked: false } : fitOf(innerWidth, innerHeight, zoomed()); if (!CSS.supports?.('zoom', '1.5')) x.ui = 1
  if (isDesk() && !isPhone) { r.style.setProperty('zoom', String(x.ui)); r.style.setProperty('--vh', `${innerHeight / x.ui / 100}px`); r.style.setProperty('--vw', `${innerWidth / x.ui / 100}px`) } else for (const k of ['zoom', '--vh', '--vw']) r.style.removeProperty(k)
  r.toggleAttribute('data-dock', x.docked); if (x.ui !== now.ui || x.docked !== now.docked) { now = x; for (const f of told) f() }
}
if (typeof document !== 'undefined' && typeof innerWidth !== 'undefined') { fit(); addEventListener('resize', fit) }
const listen = (f: () => void) => { told.add(f); return () => { told.delete(f) } }
/** Whether the fight and the habits of today stand beside every page (components/Dock.tsx). */
export const useDock = () => useSyncExternalStore(listen, () => now.docked)
/** How much larger the page is drawn than it is laid out. */
export const scale = () => now.ui
/** Pixels of the screen for each pixel of the layout: how fine a canvas has to be. */
export const fine = () => (devicePixelRatio || 1) * now.ui
/** Browsers disagree on whether a box is measured before or after the page was enlarged. This is what to divide by to be back in the layout. */
const off = () => { if (now.ui === 1) return 1; const r = document.documentElement; return r.getBoundingClientRect().width / (r.offsetWidth || 1) || 1 }
/** Where an element lies, in pixels of the layout, as `left` and `top` in a style want them. */
export const boxOf = (e: Element) => { const r = e.getBoundingClientRect(), k = off(); return k === 1 ? r : new DOMRect(r.x / k, r.y / k, r.width / k, r.height / k) }
/** The window in pixels of the layout. */
export const room = () => ({ w: innerWidth / now.ui, h: innerHeight / now.ui })
/** Where the mouse is, in pixels of the layout. */
export const spotOf = (e: { clientX: number; clientY: number }) => { const k = off(); return { x: e.clientX / k, y: e.clientY / k } }

/** Keys only count while nobody is typing and nothing lies over the page. */
export const freeKeys = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !document.querySelector('dialog[open]:not([popover])') && !(e.target as Element | null)?.closest?.('input, select, textarea, [contenteditable], .web')
/** Finishes the habit in this place: on Today, or in the list beside every other page. One that is counted goes up a step and stops when it is done. */
export function tickNth(n: number) {
  const row = document.querySelectorAll(':is(.today-page, .dock) .habits:not(.reached + .habits) > .habit')[n]; if (!row) return
  const count = row.querySelector<HTMLButtonElement>('.stepper button:last-child, .clock'); if (!count) return row.querySelector<HTMLButtonElement>('.tick')?.click()
  if (!row.classList.contains('done')) count.click()
}
