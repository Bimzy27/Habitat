import { useEffect, useRef, useState } from 'react'
import { onBack } from '../../components/ui'
import { isStill } from '../../components/juice'
import { labelled } from '../../lib/lab'
import { isAndroid, isPhone } from '../../lib/native'
import { fillSound, sfx, silence } from '../../lib/sound'
import { get } from '../../lib/store'
import { touch } from '../../lib/touch'
import { short, tr } from '../../lib/words'
import webm from '../../assets/opening/opening.webm'
import mp4 from '../../assets/opening/opening.mp4'
import { PixelButton } from './bits'
import { calm } from './news'
import './opening.css'

/* The opening, asked for by the owner: a hero in the gear of a long road loses it all to the last boss, and begins again in rags. It plays once, between the first page and the one where a hero is created.
   The film (src/assets/opening) holds pictures, sounds and the narrator, who speaks English. Words, bars, numbers and taps are laid over it here, by the clock of the film. Whatever anybody taps, it ends the same way. */
const STILLS = Object.values(import.meta.glob<string>('../../assets/opening/still-*.webp', { eager: true, query: '?url', import: 'default' }))
/** What is said: from when to when, in seconds of the film. mid: alone on the dark. gold: the two that matter most. */
const LINES: [number, number, string, string?][] = [
  [.2, 1.8, tr('The sun is going out.')], [1.8, 3.9, tr('And no, nobody can find the switch.')], [3.95, 5.55, tr('One hero remains.')], [5.6, 6.5, tr('Terrible odds.')], [6.5, 7.7, tr('Fantastic armor!')],
  [7.75, 8.15, tr('Ah.')], [8.15, 9.45, tr('It’s bigger than the poster.')], [11.05, 11.8, tr('Well, go on.')], [11.8, 12.4, tr('Hit it!')], [15.2, 15.95, tr('You’re winning!')], [15.95, 17.5, tr('What could possibly go wrong?')],
  [20.05, 20.75, tr('That.')], [20.75, 21.8, tr('That could go wrong.')], [21.95, 23.05, tr('It took your sword.')], [23.05, 24, tr('Your armor.')], [24.05, 25.4, tr('Even the good boots.')],
  [26.2, 27.8, tr('Then it took your face.')], [27.85, 29, tr('Which is just rude.')], [29.25, 30.8, tr('But it fears one thing.'), 'mid'], [30.85, 32.1, tr('You keep coming back.'), 'mid gold'],
  [32.6, 33.1, tr('So.')], [33.1, 34.3, tr('Back to the beginning.')], [34.35, 35.4, tr('Here’s a stick.')], [35.6, 36.3, tr('Now then.')], [36.3, 1e9, tr('Who were you, again?'), 'gold']]
/** Each scene begins here. The pictures that stand still follow the same list. */
const SCENES = [0, 3.85, 7.6, 11, 15, 19.6, 25.5, 31.95], DARK = [28.9, 31.95], END = 36.2, NAME = [9.5, 11], FIGHT = [11, 19.6]
const TAPS: [number, number, boolean?][] = [[11.35, 12.15], [13.35, 13.8], [15.05, 17.5, true]]
/** When a blow lands, how much it does, where (in hundredths of the picture), and what is left of the boss after it. */
const BLOWS: [number, number, number, number, number][] = [[12.45, 48.2e6, 60, 40, .78], [14.02, 91.7e6, 62, 46, .52], [14.42, 128e6, 50, 34, .31]]
/** When the ground shakes, and how hard. */
const QUAKES = [[2, 7], [4.85, 13], [9.5, 16], [9.8, 16], [10.2, 14], [12.45, 9], [14.02, 14], [14.42, 14], [17.95, 16], [18.5, 16], [21.75, 9], [22.1, 6], [23.2, 6], [23.7, 6], [24.3, 6], [24.75, 13], [27.2, 9]]
const last = <T extends readonly unknown[]>(l: T[], t: number) => { let x: T | undefined; for (const i of l) if (i[0] as number <= t) x = i; return x }, within = (l: readonly number[], t: number) => t >= l[0] && t < l[1]

const KEY = labelled('streakbound-opening')
/** Once for each device, and never for who asked the web to save data. */
export const wantsOpening = () => { try { return !calm() && localStorage.getItem(KEY) !== '1' && (isPhone || !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) } catch { return false } }
let film: HTMLVideoElement | null = null
/** Fetches the film while the first page is read. The Android app carries the small one only, iPhones the one they know (tools/slim.mjs). */
export function readyOpening() {
  if (film) return film; const v = film = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true')
  for (const [src, type] of [[webm, 'video/webm; codecs="av01.0.05M.08, opus"'], [mp4, 'video/mp4']]) { if (type === 'video/mp4' ? isAndroid : isPhone && !isAndroid) continue; const s = document.createElement('source'); s.src = src; s.type = type; v.append(s) }
  return v
}

/** again: watched once more from the page Journey, by a hero who is long there. */
export function Opening({ onDone, again }: { onDone: () => void; again?: boolean }) {
  const box = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null), [now, setNow] = useState(0), [still] = useState(isStill), [quiet, setQuiet] = useState(false), [sparks, setSparks] = useState<{ n: number; x: number; y: number }[]>([]), done = useRef(onDone); done.current = onDone
  useEffect(() => {
    const d = box.current!, v = readyOpening(), sound = fillSound(get().settings.sound), loud = silence(); let raf = 0, was = '', at = -1, moved = performance.now(), over = false
    const end = () => { if (over) return; over = true; done.current() }, off = onBack(end)
    try { localStorage.setItem(KEY, '1') } catch { /* then it plays once more another day */ }
    d.showModal(); stage.current!.prepend(v); v.currentTime = 0; v.muted = !sound.on; v.volume = Math.min(1, Math.max(sound.music, sound.fx) / 6); setQuiet(v.muted || !v.volume)
    const go = () => v.play().catch(e => { if (over || e?.name === 'AbortError') return; if (e?.name === 'NotAllowedError' && !v.muted) { v.muted = true; setQuiet(true); void go() } else end() }); void go()
    const hide = () => { if (document.hidden) v.pause(); else if (!v.ended) void go(); moved = performance.now() }; document.addEventListener('visibilitychange', hide)
    const tick = () => {
      raf = requestAnimationFrame(tick); const t = v.currentTime, n = performance.now(); if (t !== at || v.ended || document.hidden) { at = t; moved = n }
      // A film that does not come, or gets stuck, never keeps anybody from their hero.
      if (n - moved > (t ? 5000 : 3500)) return end()
      const key = keyOf(t); if (key !== was) { was = key; setNow(t) }
      if (!still) { const q = last(QUAKES, t), a = Math.max(q ? q[1] * Math.exp((q[0] - t) * 5) : 0, within([15.25, 17.4], t) ? 5 : 0), dark = t >= DARK[0]; v.style.transform = dark ? '' : `translate(${(Math.sin(t * 71) * a).toFixed(1)}px, ${(Math.cos(t * 83) * a * .8).toFixed(1)}px) scale(${(1.035 + .012 * Math.sin(t * .9) + a * .0022).toFixed(4)})` }
    }; raf = requestAnimationFrame(tick)
    return () => { over = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hide); off(); v.pause(); v.remove(); v.replaceChildren(); v.load(); /* lets go of the file and of its memory */ film = null; loud(); d.close() }
  }, [])
  const line = LINES.find(l => within(l as unknown as number[], now)), ask = TAPS.find(a => now >= a[0] && now < a[1]), blow = last(BLOWS, now), hit = blow && now < blow[0] + .95 ? blow : null, ready = now >= END, dark = within(DARK, now), scene = SCENES.findLastIndex(x => x <= now)
  const strike = (x: number, y: number) => { if (!ask) return; const r = box.current!.getBoundingClientRect(), n = performance.now(); setSparks(l => [...l.slice(-5), { n, x: x - r.left, y: y - r.top }]); sfx('hit', { vol: .5 }); touch('tick') }
  return <dialog ref={box} className={'game opening' + (still ? ' still' : '')} aria-label={tr('The opening')} onCancel={e => { e.preventDefault(); done.current() }} onPointerDown={e => { if (!(e.target as Element).closest('.skip')) strike(e.clientX, e.clientY) }}>
    <div className="film" ref={stage}>
      {still && !dark && <img className="held" src={STILLS[scene]} alt="" />}
      <i className="foot" data-on={now < DARK[0] || undefined} />
      {within(FIGHT, now) && <div className="vigor"><b>{tr('Your Shadow')}</b>
        <i className="boss" style={{ ['--v' as string]: now >= 15.05 ? .07 : blow?.[4] ?? 1, ['--t' as string]: now >= 15.05 ? '2.2s' : '.3s' }} /><i className="me" style={{ ['--v' as string]: now >= 17.95 ? 0 : 1, ['--t' as string]: '.7s' }} /></div>}
      {hit && <b key={hit[0]} className={'harm' + (hit[1] > 9e7 ? ' crit' : '')} style={{ left: hit[2] + '%', top: hit[3] + '%' }} aria-hidden>{short(hit[1])}</b>}
      {within(NAME, now) && <div className="plate"><b>{tr('Your Shadow')}</b><small>{tr('The last boss')}</small></div>}
      <p className={'line ' + (line?.[3] ?? '') + (ask ? ' over' : ready ? ' last' : '')} aria-live={quiet ? 'polite' : 'off'}>{line && <span key={line[0]}>{line[2]}</span>}</p>
      {ask && <button key={ask[0]} className={'hitme' + (ask[2] ? ' many' : '')} onClick={e => { if (!e.detail) { const r = e.currentTarget.getBoundingClientRect(); strike(r.left + r.width / 2, r.top + r.height / 2) } }}>{tr('Tap!')}</button>}
      {ready && <div className="go"><PixelButton main onClick={() => { sfx('surge'); done.current() }}>{again ? tr('Carry on') : tr('Create your hero')}</PixelButton></div>}
    </div>
    {sparks.map(p => <i key={p.n} className="spark" style={{ left: p.x, top: p.y }} aria-hidden />)}
    {!ready && <button className="skip" aria-label={tr('Skip the opening')} onClick={() => done.current()}>{tr('Skip')}</button>}
  </dialog>
}
/** Changes whenever something else should be seen, so the page is only drawn again then. */
const keyOf = (t: number) => [LINES.findIndex(l => within(l as unknown as number[], t)), TAPS.findIndex(a => t >= a[0] && t < a[1]), BLOWS.filter(b => b[0] <= t).length, BLOWS.some(b => within([b[0], b[0] + .95], t)), SCENES.filter(x => x <= t).length, ...[...DARK, END, ...NAME, ...FIGHT, 15.05, 17.95].map(x => +(t >= x))].join()
