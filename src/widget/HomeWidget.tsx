import { useEffect, useRef, useState } from 'react'
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { State } from '../lib/types'
import { aiReady } from '../lib/ai'
import { AppUsage, isAndroid } from '../lib/native'
import { flush, get, set } from '../lib/store'
import { VERSION } from '../lib/update'
import { today } from '../lib/dates'
import { bank, view } from '../game/rules/game'
import { loadArt } from '../game/ui/useGame'
import { drawLoop, LOOP, type Pose } from './frames'
import { applyTaps, snapshot, type Tap } from './snapshot'

/** Something the person asked for on the home screen. with: the path of a photo, or what they said. */
export interface Wish { what: string; with: string }
interface Info { placed: number; canAdd: boolean; width: number; height: number; density: number; key: string }
const Widget = registerPlugin<{
  info(): Promise<Info>
  take(): Promise<{ queue: Tap[]; open?: Wish }>
  save(o: { snap: string; taken: string[] }): Promise<void>
  frames(o: { key: string; gap: number; normal: string[]; boss: string[] }): Promise<void>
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
const looks = (s: State) => { const g = bank(s.game, Date.now()).game, v = view(g, [], today()); return { v, worn: g.worn, race: g.race, still: !s.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches } }

async function save(taken: string[] = []) {
  const s = get(), art = await loadArt().catch(() => null), dark = parseInt((art?.palette[looks(s).v.realm].dark ?? '#0c2423').slice(1), 16) + 0xff000000
  await Widget.save({ snap: JSON.stringify(snapshot(s, Date.now(), { ai: aiReady(s), dark, seen: p => apps.has(p) })), taken })
}
let drawing = false
/** Draws the fight again when he looks different, stands in another realm, or the widget has another shape. */
async function draw() {
  if (drawing || document.hidden) return
  drawing = true
  try {
    const i = await Widget.info(), { v, worn, race, still } = looks(get()), w = Math.round(i.width * i.density), h = Math.round(i.height * i.density)
    const pose: Pose = { race, realm: v.realm, tier: v.tier, worn, wave: v.wave, boss: false, still }, key = JSON.stringify([VERSION, w, h, v.realm, v.tier, worn, still, race])
    // Without a widget on the home screen one set is enough, so that a new one has something to show.
    if (i.key === key || i.key && !i.placed) return
    // The everyday fight goes out as soon as it is drawn, so even a short visit is enough. The key is only right once the boss is there too.
    const art = await loadArt(), normal = await drawLoop(art, w, h, pose); await Widget.frames({ key: key + ' half', gap: LOOP.gap, normal, boss: [] })
    await Widget.frames({ key, gap: LOOP.gap, normal, boss: await drawLoop(art, w, h, { ...pose, boss: true }) })
  } finally { drawing = false }
}

/** Keeps the home screen widget up to date, and takes over what was tapped on it. Android only. */
export function HomeWidget({ s, onWish }: { s: State; onWish: (w: Wish) => void }) {
  const wish = useRef(onWish), busy = useRef<Promise<void>>(Promise.resolve()); wish.current = onWish
  const queue = (f: () => Promise<void>) => { busy.current = busy.current.then(f).catch(e => console.warn('Widget', e)) }
  const take = () => queue(async () => {
    const { queue: taps, open } = await Widget.take(); if (open) wish.current(open)
    if (!taps.length) return
    set(x => applyTaps(x, taps)); await flush()
    // Gives the game a moment to turn the habits into waves, so the widget shows them at once.
    await new Promise(r => setTimeout(r, 60)); await save(taps.map(t => t.n))
  })
  useEffect(() => {
    take(); lookAtApps(get()).then(() => queue(save)).catch(() => {})
    const l = Widget.addListener('wake', take), later = () => setTimeout(() => { draw().catch(e => console.warn('Widget', e)) }, 3000), flip = () => { if (document.hidden) queue(save); else { lookAtApps(get()).catch(() => {}); later() } }
    document.addEventListener('visibilitychange', flip); return () => { l.then(x => x.remove()); document.removeEventListener('visibilitychange', flip) }
  }, [])
  useEffect(() => { const a = setTimeout(() => queue(save), 700), b = setTimeout(() => { draw().catch(e => console.warn('Widget', e)) }, 5000); return () => { clearTimeout(a); clearTimeout(b) } }, [s])
  return null
}

export function WidgetCard() {
  const [info, setInfo] = useState<Info | null>(null)
  useEffect(() => { const look = () => { if (isAndroid && !document.hidden) Widget.info().then(setInfo).catch(() => {}) }; look(); document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look) }, [])
  return <>
    <p className="note">See your hero fight, tick off habits, and log food by photo or voice without opening the app first.</p>
    {info?.canAdd && <button className="btn small solid" onClick={() => Widget.add()}>{info.placed ? 'Add another' : 'Add to home screen'}</button>}
    <p className="note">{info && !info.canAdd ? 'Hold an empty spot on your home screen, tap Widgets, and look for Streakbound.' : 'You can also hold an empty spot on your home screen and tap Widgets. Hold the widget to resize it: a bigger one has room for more habits.'}</p>
  </>
}
