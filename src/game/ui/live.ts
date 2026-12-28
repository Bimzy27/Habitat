import { loadArt, type Art } from './useGame'
import type { Sheet } from '../rules/stats'
import type { Kind, Slot } from '../rules/types'
import { spoken } from '../../lib/words'

export interface Look { realm: number; tier: number; might: number; moves: string[]; gear: Partial<Record<Slot, string>>; race?: string; sheet?: Sheet }
export interface Size { w: number; h: number; d: number }
export type Wave = [wave: number, part: number, boss: boolean]
export type Moment = ['cast', Kind, string] | ['shout', string] | ['levelup', string] | ['surge', number] | ['fell', string]
export interface Opening { look: Look; size: Size; wave: Wave; still: boolean }
/** What a screen can tell a running fight. It never answers, so it does not matter where it runs. */
export interface Live { look(l: Look): void; wave(...w: Wave): void; moment(...m: Moment): void; resize(s: Size): void; see(on: boolean): void; stop(): void }

let worker: Worker | null | undefined, count = 0
const heard = new Map<number, (m: { on?: boolean; error?: string }) => void>()
/** The fight's own thread. It stays for as long as the app is open, so what it has drawn before is still there. null: this browser cannot do it. */
function thread(): Worker | null {
  if (worker !== undefined) return worker; const open = () => new Worker(new URL('../art/show-worker.js', import.meta.url), { type: 'module' })
  try {
    if (!('transferControlToOffscreen' in HTMLCanvasElement.prototype) || !new OffscreenCanvas(1, 1).getContext('2d')) return worker = null
    const w = worker = open(), fail = (error: string) => { worker = null; w.terminate(); painter?.terminate(); for (const f of [...heard.values()]) f({ error }) }
    w.onmessage = e => { heard.get(e.data.id)?.(e.data); if (e.data.on && !painter) hire() }; w.onerror = e => fail(e.message || 'The thread could not start')
    // A second one draws the pictures for the first. It comes once the first fight is on screen, so it never delays that. Without it the fight draws them itself, only less smoothly.
    let painter: Worker | undefined; const hire = () => { try { const { port1, port2 } = new MessageChannel(); painter = open(); painter.onerror = e => console.warn('No painter', e.message); painter.postMessage({ say: 'paint', port: port1 }, [port1]); w.postMessage({ say: 'hire', port: port2 }, [port2]) } catch { /* it draws for itself */ } }
    return w
  } catch { return worker = null }
}
const verbs = ['look', 'wave', 'moment', 'resize', 'see'] as const

/**
 * Starts a fight inside this box and calls on() with its first picture. It runs beside the page where the browser allows it. If that ever fails,
 * it starts again on the page itself, and what it was told last still holds.
 */
export function start(box: HTMLElement, o: Opening, on: () => void): Live {
  const id = ++count, now = { ...o }; let cv: HTMLCanvasElement, tell: (say: string, a: unknown[]) => void = () => {}, over = false
  const canvas = () => { cv?.remove(); cv = document.createElement('canvas'); box.append(cv) }, shown = () => { if (!over) { cv.dataset.on = ''; on() } }
  const here = () => { canvas(); loadArt().then((art: Art) => { if (over) return; const show = new art.Show(cv, { ...now, started: shown }) as unknown as Record<string, (...a: unknown[]) => void>; tell = (say, a) => show[say](...a) }).catch(e => console.warn('The fight could not start', e)) }
  // With less motion the fight is one still picture, and some Android WebViews now and then show only a patch of one that comes from another thread. It costs next to nothing, so the page draws it.
  const w = o.still ? null : thread()
  if (w) {
    canvas(); const off = cv!.transferControlToOffscreen()
    heard.set(id, m => { if (m.on) shown(); if (m.error && !over) { console.warn('The fight moves to the page', m.error); heard.delete(id); here() } })
    tell = (say, a) => w.postMessage({ id, say, a }); w.postMessage({ id, say: 'start', a: [o], cv: off, words: spoken() }, [off])
  } else here()
  const live = Object.fromEntries(verbs.map(v => [v, (...a: unknown[]) => { if (v === 'look') now.look = a[0] as Look; if (v === 'wave') now.wave = a as Wave; if (v === 'resize') now.size = a[0] as Size; tell(v, a) }]))
  return { ...live, stop: () => { over = true; heard.delete(id); tell('stop', []); cv.remove() } } as Live
}
