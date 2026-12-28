/**
 * The test lab: the same app on a save of its own, where the game can be cheated and the clock moved on. Nothing from it can reach the real
 * hero: it opens another database, and accounts, the leaderboard, reminders, the widget and phone data are all switched off.
 * It lasts as long as this tab, so an app that is closed and opened again always comes back to the real hero.
 */
import './before'

const KEY = 'streakbound-lab', CLOCK = 'streakbound-lab-clock'
const read = (f: () => boolean) => { try { return f() } catch { return false } }
export const LAB = typeof location !== 'undefined' && read(() => new URLSearchParams(location.search).has('debug') || sessionStorage.getItem(KEY) === '1')
/** Small notes in localStorage and the database go by another name in the lab. */
export const labelled = (name: string) => LAB ? `${name}-lab` : name

const Real = Date
let ahead = 0
/** The time outside the lab. */
export const realNow = () => Real.now()
if (LAB) {
  read(() => { sessionStorage.setItem(KEY, '1'); ahead = Number(localStorage.getItem(CLOCK)) || 0; return true })
  // Every part of the app asks Date for the time, so moving this one clock moves all of them.
  globalThis.Date = class extends Real {
    constructor(...a: []) { if (a.length) super(...a); else super(Real.now() + ahead) }
    static now() { return Real.now() + ahead }
  } as DateConstructor
}
/** Nothing was ever loaded here, so the lab starts with its tools open. */
export const firstTime = () => !read(() => localStorage.getItem(CLOCK) !== null)
/** Moves the lab's clock to this moment. */
export function setClock(to: number) {
  if (!LAB) return
  ahead = to - Real.now(); read(() => { localStorage.setItem(CLOCK, String(ahead)); return true })
}
/** Screens that follow the time look again at once, as if the app had just been opened. */
export const lookAgain = () => document.dispatchEvent(new Event('visibilitychange'))
const reopen = () => location.assign(location.pathname)
export const enterLab = () => { sessionStorage.setItem(KEY, '1'); reopen() }
export const leaveLab = () => { sessionStorage.removeItem(KEY); reopen() }
