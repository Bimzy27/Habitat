import { isPhone } from './native'

/** A page one was on: which, what it was opened with, and how far down one had read. */
export interface Place { tab: string; start?: string; y: number }
/** What the page is told: where to go, how far down it was, and whether one came back to it. */
export type Show = (to: Place, back: boolean) => void

/**
 * The way back through the app. Every page one leaves is kept with the place on it, so Back leads to the page before, where one had been reading.
 * - In the phone app the list is kept here. Both front pages start it over, so Back on Today closes the app, as before.
 * - In a browser the browser's own history is the list, because its Back button and the phone's gesture go through it. An open sheet gets an entry of its own, so Back closes that first
 *   and never leaves the site by surprise. Each entry carries `i`, its place in the list, and `sheet` when it only stands for something that lies over the page.
 */
export class Trail {
  private list: Place[] = []; private i = 0; private show?: Show; private early?: [string, string?]; private jumps = false
  /** Opens what lies over the page: how many, and how the one on top is closed. */
  constructor(private over: { open: () => number; close: () => void }, private web = !isPhone, private y = () => scrollY) {}
  private get state(): { tab?: string; start?: string; i?: number; y?: number; sheet?: boolean } { return history.state ?? {} }
  begin(at: Place, show: Show) {
    this.show = show; const early = this.early; this.early = undefined
    if (!this.web) { this.list = [at]; if (early) this.go(...early); return () => {} }
    this.i = this.state.i ?? 0; this.list[this.i] = at; history.scrollRestoration = 'manual'; history.replaceState({ tab: at.tab, start: at.start, i: this.i }, '')
    const step = () => this.step(), leave = () => history.replaceState({ ...this.state, y: this.y() }, ''); addEventListener('popstate', step); addEventListener('pagehide', leave); if (early) this.go(...early); if (this.over.open()) this.opened()
    return () => { removeEventListener('popstate', step); removeEventListener('pagehide', leave) }
  }
  /** Goes on to a page. The one that is open already is not kept twice. */
  go(tab: string, start?: string) {
    if (!this.show) { this.early = [tab, start]; return } // a link that started the app can ask for its page before the way begins
    const here = this.list[this.i]; if (here) here.y = this.y(); const to: Place = { tab, start, y: 0 }
    if (!this.web) { if (tab === 'home') this.list = [to]; else if (tab === 'hero') this.list = [{ tab: 'home', y: 0 }, to]; else if (here?.tab === tab) this.list[this.i] = to; else this.list = [...this.list.slice(0, this.i + 1), to]; this.i = this.list.length - 1 }
    else if (here?.tab === tab) { this.list[this.i] = to; history.replaceState({ ...this.state, start }, '') }
    else {
      // A sheet that was closed by its own button leaves its entry behind. The next page takes its place.
      const own = this.state.sheet; if (!own) history.replaceState({ ...this.state, y: here?.y }, ''); this.i++; this.list.length = this.i; this.list[this.i] = to
      if (own) history.replaceState({ tab, start, i: this.i }, ''); else history.pushState({ tab, start, i: this.i }, '')
    }
    this.show(to, false)
  }
  /** The arrow at the top of a page, and Android's own button. `home`: where it leads when this page is the first there is. Says whether there was anywhere to go. */
  back(home: string) {
    if (this.web) { if (this.i > 0) { this.jumps = true; history.go(this.state.sheet ? -2 : -1) } else this.go(home); return true }
    if (this.i < 1) { if (this.list[this.i]?.tab === home) return false; this.go(home); return true }
    this.list.length = this.i--; this.show?.(this.list[this.i], true); return true
  }
  /** Something opened over the page. */
  opened() { if (this.show && this.web && !this.state.sheet) history.pushState({ ...this.state, sheet: true }, '') }
  private step() {
    // Somebody else changed the address: signing in empties what stands behind its #. That is no step of ours, and going back from it would lead out to Google again.
    if (!history.state) { const at = this.list[this.i]; history.replaceState({ tab: at?.tab, start: at?.start, i: this.i }, ''); return }
    const x = this.state, i = x.i ?? 0, same = i === this.i, jumps = this.jumps; this.jumps = false
    if (this.over.open() && !jumps) { this.over.close(); setTimeout(() => { if (this.over.open()) this.opened() }, 60); if (same) return }
    else if (same) { if (!x.sheet) { this.jumps = jumps; history.back() } return } // what had stood over the page is gone already, so this step would do nothing
    const here = this.list[this.i], back = i < this.i; if (here) here.y = this.y(); this.i = i
    const to = this.list[i] ?? { tab: x.tab ?? 'home', start: x.tab === 'habit' ? x.start : undefined, y: x.y ?? 0 }; this.list[i] = to; this.show?.(to, back || to.y > 0)
  }
}

/** Puts the page back where it was. It can take a moment until it is tall enough again, and whoever scrolls by then is left alone. */
export function scrollBack(y: number) {
  let n = 0, mine = true; const stop = () => { mine = false }, on = ['wheel', 'touchstart', 'keydown'] as const; for (const e of on) addEventListener(e, stop, { once: true, passive: true })
  const step = () => { if (mine) scrollTo(0, y); if (mine && Math.abs(scrollY - y) > 2 && n++ < 40) requestAnimationFrame(step); else for (const e of on) removeEventListener(e, stop) }
  requestAnimationFrame(step)
}

// ---- what a page was showing, such as one of its tabs. Forgotten when one goes on to a page afresh.
const was = new Map<string, unknown>(); let came = false
export const coming = (back: boolean) => { came = back }
/** What this page showed when it was left, if one came back to it. */
export const recall = <T,>(k: string): T | undefined => came ? was.get(k) as T | undefined : undefined
export const remember = (k: string, x: unknown) => { was.set(k, x) }

/** For what lies outside the pages and still leads to one, such as the card of a find. Filled in by App. */
export const way: { go: (tab: string, start?: string) => void; back: () => void } = { go: () => {}, back: () => {} }
