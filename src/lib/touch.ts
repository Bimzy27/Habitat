import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { isPhone } from './native'

/**
 * What the hand feels, in four words and never a fifth:
 * - `tick` something was done: a habit, something bought.
 * - `heavy` something big gives way: the lid of a chest, the boss of a realm. Only on the side of the game.
 * - `proud` a level, a full day, a milestone of a streak.
 * - `no` that did not work, such as a fish that got away.
 * The ordinary blows of the fight are never felt: they come by the second. It reads nothing and is switched beside the sound (`settings.touch`).
 */
export type Feel = 'tick' | 'heavy' | 'proud' | 'no'
const WEB: Record<Feel, number | number[]> = { tick: 12, heavy: 45, proud: [14, 70, 32], no: [22, 60, 22] }
let on = true, last = -1e9
/** What was felt lately, for the walks: a browser on a computer cannot buzz. */
export const felt: Feel[] = []
export const setTouch = (x: boolean) => { on = x }
/** Two at once would be one long buzz, so the second within a moment is left out, unless it is the bigger one. */
export function touch(what: Feel) {
  if (!on || document.hidden) return
  const now = performance.now(); if (now - last < (what === 'tick' ? 120 : what === felt[felt.length - 1] ? 600 : 0)) return; last = now; felt.push(what); if (felt.length > 40) felt.shift()
  if (isPhone) { void (what === 'tick' ? Haptics.impact({ style: ImpactStyle.Light }) : what === 'heavy' ? Haptics.impact({ style: ImpactStyle.Heavy }) : Haptics.notification({ type: what === 'proud' ? NotificationType.Success : NotificationType.Error })).catch(() => {}); return }
  try { navigator.vibrate?.(WEB[what]) } catch { /* not every browser lets a page do this */ }
}
Object.assign(globalThis, { felt })
/** Whether there is anything to switch: a phone, or a browser on one. */
export const BUZZES = isPhone || typeof navigator !== 'undefined' && 'vibrate' in navigator && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
