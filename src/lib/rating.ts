import { LAB, labelled } from './lab'
import { isAndroid, Rating } from './native'
import { PLAY } from './update'

/**
 * Asks for a rating on Google Play, with the card Play itself lays over the app. Only in the version from there, and only after a good moment: the chest
 * of a boss that fell. Google's rules: no question of our own before it, and no button that opens it, because Play decides whether the card shows at all
 * and never says whether it did or what was answered.
 */
const DAY = 864e5, KEY = labelled('streakbound-rating')
/** full: days of habits before the first time. rest: days until the next one. most: times in all, on this device. */
export const ASK = { full: 3, rest: 120, most: 3 }
/** Whether it may be asked now. full: full days of habits so far, asked: when it was before. */
export const mayAsk = (full: number, asked: number[], now: number) => full >= ASK.full && asked.length < ASK.most && asked.every(at => now - at >= ASK.rest * DAY)

const read = (): number[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(x) ? x.filter(n => typeof n === 'number') : [] } catch { return [] } }
let busy = false
/** Call this after a good moment. It waits a breath, and gives way to anything that opened meanwhile. */
export function askForRating(full: number) {
  if (!PLAY || !isAndroid || LAB || busy || !mayAsk(full, read(), Date.now())) return
  busy = true
  setTimeout(async () => {
    try {
      if (document.hidden || document.querySelector('dialog[open]')) return
      await Rating.ask(); localStorage.setItem(KEY, JSON.stringify([...read(), Date.now()]))
    } catch { /* no connection, or no Google Play on this phone. The next boss is another chance */ } finally { busy = false }
  }, 1200)
}
