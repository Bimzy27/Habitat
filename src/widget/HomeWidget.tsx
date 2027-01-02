import { useEffect, useRef, useState } from 'react'
import { lookOf } from '../game/rules/wardrobe'
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { State } from '../lib/types'
import { aiReady } from '../lib/ai'
import { AppUsage, isAndroid } from '../lib/native'
import { flush, get, set } from '../lib/store'
import { VERSION } from '../lib/update'
import { today } from '../lib/dates'
import { bank, view } from '../game/rules/game'
import { note } from '../lib/freezes'
import { fault } from '../lib/faults'
import type { Look } from './scene.js'
import { applyTaps, outdated, snapshot, type Snapshot, type Tap } from './snapshot'
import { tr } from '../lib/words'
import { held, poses } from '../game/rules/stances'

/** Something the person asked for on the home screen. with: the path of a photo, or what they said. */
export interface Wish { what: string; with: string }
interface Info { placed: number; canAdd: boolean; width: number; height: number; density: number; key: string }
export const Widget = registerPlugin<{
  info(): Promise<Info>
  take(): Promise<{ queue: Tap[]; open?: Wish }>
  save(o: { snap: string; taken: string[] }): Promise<void>
  /** sheet: one JPEG as base64. map: where everything is on it (SceneMap). took: how many milliseconds drawing it took, for the phone's log. */
  scene(o: { key: string; sheet: string; map: string; took: number }): Promise<void>
  add(): Promise<{ asked: boolean }>
  addListener(e: 'wake', f: () => void): Promise<PluginListenerHandle>
}>('Widget')

const apps = new Set<string>()
/** Which of the followed apps can be opened from the widget: installed, and seen by Streakbound afterwards. */
async function lookAtApps(s: State) {
  apps.clear(); const names = [...new Set(s.habits.flatMap(h => h.source.kind === 'app' ? [h.source.packageName] : []))]
  if (!names.length || !(await AppUsage.hasAccess()).granted) return
  for (const packageName of names) if ((await AppUsage.isInstalled({ packageName })).installed) apps.add(packageName)
}
const looks = (s: State) => { const g = bank(s.game, Date.now()).game, v = view(g, [], today()); return { v, worn: held(lookOf(g), poses(lookOf(g))), race: g.race, still: !s.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches } }

// The widget's own drawings, apart from the game's. They arrive on their own, after the rest of the app.
const loadScene = () => import('./scene.js')
let last: { snap: Snapshot; at: number } | null = null
/** Tells the widget how things stand. When nothing is different it stays quiet, because each word wakes the home screen. */
async function save(taken: string[] = []) {
  const s = get(), dark = parseInt((await loadScene().then(m => m.dark(looks(s).v.realm)).catch(() => '#0c2423')).slice(1), 16) + 0xff000000, now = Date.now()
  const snap = snapshot(s, now, { ai: aiReady(s), dark, seen: p => apps.has(p) })
  if (last && !taken.length && !outdated(last.snap, last.at, snap, now)) return
  await Widget.save({ snap: JSON.stringify(snap), taken }); last = { snap, at: now }
}
/** Waits for a quiet moment, so the game on screen never stutters for the widget. */
const quiet = () => new Promise<void>(r => { if ('requestIdleCallback' in window) requestIdleCallback(() => r(), { timeout: 4000 }); else setTimeout(r, 50) })
let drawing = false
/** Draws the fight again when he looks different, stands in another realm, or the widget has another shape. */
async function draw() {
  if (drawing || document.hidden) return
  drawing = true
  try {
    const i = await Widget.info(), { v, worn, race, still } = looks(get()), w = Math.round(i.width * i.density), h = Math.round(i.height * i.density)
    const look: Look = { race, realm: v.realm, tier: v.tier, worn, still }, key = JSON.stringify([VERSION, w, h, look])
    // Without a widget on the home screen one set is enough, so that a new one has something to show.
    if (i.key === key || i.key && !i.placed) return
    await quiet(); note('widget drawing starts'); const { drawScene } = await loadScene(), from = performance.now(), { sheet, map } = await drawScene(w, h, look); note('widget drawn')
    await Widget.scene({ key, sheet, map: JSON.stringify(map), took: Math.round(performance.now() - from) })
  } finally { drawing = false }
}

/** Keeps the home screen widget up to date, and takes over what was tapped on it. Android only. */
export function HomeWidget({ s, onWish }: { s: State; onWish: (w: Wish) => void }) {
  const wish = useRef(onWish), busy = useRef<Promise<void>>(Promise.resolve()); wish.current = onWish
  const queue = (f: () => Promise<void>) => { busy.current = busy.current.then(f).catch(e => { console.warn('Widget', e); fault('widget', e) }) }
  const take = () => queue(async () => {
    const { queue: taps, open } = await Widget.take(); if (open) wish.current(open)
    if (!taps.length) return
    set(x => applyTaps(x, taps)); await flush()
    // Gives the game a moment to turn the habits into waves, so the widget shows them at once.
    await new Promise(r => setTimeout(r, 60)); await save(taps.map(t => t.n))
  })
  useEffect(() => {
    take(); lookAtApps(get()).then(() => queue(save)).catch(() => {})
    const l = Widget.addListener('wake', take), later = () => setTimeout(() => { draw().catch(e => { console.warn('Widget', e); fault('widget', e) }) }, 3000), flip = () => { if (document.hidden) queue(save); else { lookAtApps(get()).catch(() => {}); later() } }
    document.addEventListener('visibilitychange', flip); return () => { l.then(x => x.remove()); document.removeEventListener('visibilitychange', flip) }
  }, [])
  useEffect(() => { const a = setTimeout(() => queue(save), 700), b = setTimeout(() => { draw().catch(e => { console.warn('Widget', e); fault('widget', e) }) }, 5000); return () => { clearTimeout(a); clearTimeout(b) } }, [s])
  return null
}

export function WidgetCard() {
  const [info, setInfo] = useState<Info | null>(null)
  useEffect(() => { const look = () => { if (isAndroid && !document.hidden) Widget.info().then(setInfo).catch(() => {}) }; look(); document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look) }, [])
  return <>
    <p className="note">{tr('See your hero fight, tick off habits, and log food by photo or voice without opening the app first.')}</p>
    {info?.canAdd && <button className="btn small solid" onClick={() => Widget.add()}>{info.placed ? tr('Add another') : tr('Add to home screen')}</button>}
    <p className="note">{info && !info.canAdd ? tr('Hold an empty spot on your home screen, tap Widgets, and look for Streakbound.') : tr('You can also hold an empty spot on your home screen and tap Widgets. Hold the widget to resize it: a bigger one has room for more habits.')}</p>
  </>
}
