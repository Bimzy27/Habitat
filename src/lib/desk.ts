import { useSyncExternalStore } from 'react'

/** From this width on the app is a desktop app: a list of every page at the side, two columns, hover and keys (src/desk.css, components/Side.tsx). Below it nothing changes. */
const wide = typeof matchMedia === 'undefined' ? null : matchMedia('(min-width: 1000px)'), mouse = typeof matchMedia === 'undefined' ? null : matchMedia('(hover: hover) and (pointer: fine)')
export const isDesk = () => !!wide?.matches
/** There is a mouse, so things can explain themselves before they are clicked. */
export const hasMouse = () => isDesk() && !!mouse?.matches
export const useDesk = () => useSyncExternalStore(f => { wide?.addEventListener('change', f); return () => wide?.removeEventListener('change', f) }, isDesk)

/** Keys only count while nobody is typing and nothing lies over the page. */
export const freeKeys = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !document.querySelector('dialog[open]:not([popover])') && !(e.target as Element | null)?.closest?.('input, select, textarea, [contenteditable], .web')
/** Finishes the habit in this place on Today. One that is counted goes up a step and stops when it is done. */
export function tickNth(n: number) {
  const row = document.querySelectorAll('.today-page .habits:not(.reached + .habits) > .habit')[n]; if (!row) return
  const count = row.querySelector<HTMLButtonElement>('.stepper button:last-child, .clock'); if (!count) return row.querySelector<HTMLButtonElement>('.tick')?.click()
  if (!row.classList.contains('done')) count.click()
}
