import { isAndroid } from './native'
import type { Sound } from './types'
import LOOPS from '../assets/sound/loops.json'
/**
 * Everything that is heard: `sfx('coin')` for a sound, `scene(side, track)` for the music. The recordings are cut by tools/sound.py.
 *
 * - Habits stay calm: the music and the clatter of the fight are only heard on the game's side. A habit that is done sounds on both.
 * - Nothing here can fail a tap. Without sound, or before the first touch (browsers want one), every call does nothing.
 * - A tap on any button is heard by itself. A button with a sound of its own just plays it, and the plain tap stays away.
 */
const FILES = import.meta.glob<string>('../assets/sound/*.mp3', { eager: true, query: '?url', import: 'default' })
/** The music once more, a third smaller. Only the Android app plays these, and only they are in it (tools/slim.mjs): not every browser knows Opus, and iPhones before iOS 18.4 do not either. */
const SMALL = import.meta.glob<string>('../assets/sound/music-*.opus', { eager: true, query: '?url', import: 'default' })
const url = (n: string) => (isAndroid && SMALL[`../assets/sound/${n}.opus`]) || FILES[`../assets/sound/${n}.mp3`]
/** The recordings of a sound: one, or name-1, name-2 and so on, so that a hundred blows do not sound like one. */
export const takes = (name: string): string[] => { const one = url(name); if (one) return [one]; const l: string[] = []; for (let i = 1, u; (u = url(`${name}-${i}`)); i++) l.push(u); return l }
/** The music of each realm, by its number. */
export const REALM_MUSIC: Track[] = ['wood', 'tide', 'dust', 'gloam', 'frost', 'cinder', 'eclipse']
export type Track = keyof typeof LOOPS
/** On, and how loud each part is from 0 to 10. */
export const SOUND: Sound = { on: true, music: 5, fx: 7, ui: 5 }
export const fillSound = (x?: Partial<Sound>): Sound => { const n = (k: 'music' | 'fx' | 'ui') => { const v = x?.[k]; return typeof v === 'number' && v >= 0 && v <= 10 ? v : SOUND[k] }; return { on: x?.on ?? SOUND.on, music: n('music'), fx: n('fx'), ui: n('ui') } }

const UI = /^(tap|press|page|done|undone|logged|deny)$/
/** What the fight tells even while the habits are on screen, and softer there. */
export const BIG = /^(levelup|victory)$/
/** These get the stage to themselves for a moment: the music steps back. */
const PROUD: Record<string, number> = { levelup: 3.6, victory: 4, legend: 3, allday: 1.6 }
/** Milliseconds before the same sound may be heard again. */
const GAP: Record<string, number> = { hit: 100, thump: 110, swing: 170, arrow: 90, boom: 130, crit: 260, coin: 260, bow: 120, bolt: 150, land: 300, slam: 260, done: 250 }
const LEAD = .1, MOST = 14

let ctx: AudioContext | undefined, master: GainNode, bus: Record<'music' | 'fx' | 'ui', GainNode>, vol = SOUND, side: 'habits' | 'game' = 'habits', track: Track | null = null, live = 0, touched = false
const bufs = new Map<string, AudioBuffer>(), coming = new Map<string, Promise<AudioBuffer | undefined>>(), last = new Map<string, number>(), at = new Map<string, number>(), lately = new Map<string, number>()
/** For the walk: what was played, and what is on now. */
const seen = { played: {} as Record<string, number>, late: 0, failed: [] as string[] }
const curve = (v: number) => (v / 10) ** 1.7 * 2 // loudness is felt, not measured. 6 to 7 plays a recording as it is
const ready = () => ctx?.state === 'running' && vol.on

/** Every sound is unpacked once. The music at 32 kHz, which nobody hears and which takes a third less memory. */
function load(u: string, music = false): Promise<AudioBuffer | undefined> {
  const b = bufs.get(u); if (b) return Promise.resolve(b); const c = coming.get(u); if (c) return c
  const p = fetch(u).then(r => { if (!r.ok) throw Error(String(r.status)); return r.arrayBuffer() }).then(a => (music ? new OfflineAudioContext(2, 1, 32000) : ctx!).decodeAudioData(a)).then(x => { bufs.set(u, x); return x }).catch(e => { if (seen.failed.length < 20) seen.failed.push(`${u}: ${e}`); return undefined }).finally(() => coming.delete(u))
  coming.set(u, p); return p
}
/** Fetches sounds ahead, a few at a time, so that the first blow is not a silent one. */
async function stock(names: string[]) { for (const n of names) { if (!vol.on) return; await Promise.all(takes(n).map(u => load(u))) } }
const START = ['tap', 'press', 'page', 'done', 'undone', 'logged', 'allday'], FIGHT = ['swing', 'hit', 'thump', 'crit', 'bow', 'arrow', 'bolt', 'boom', 'slam', 'land', 'block', 'parry', 'hurt', 'coin', 'gate', 'die-wolf', 'die-spider', 'die-bat', 'die-ghost', 'die-skeleton', 'die-elemental', 'die-ogre', 'die-soldier']
/** The sounds the app can make, for the test that each has a recording. */
export const NAMES = [...START, ...FIGHT, 'deny', 'surge', 'levelup', 'fell', 'victory', 'chest-drop', 'chest-shake', 'chest-burst', 'found-0', 'found-1', 'found-2', 'found-3', 'legend', 'gem', 'equip', 'forge', 'pick', 'crumble', 'axe', 'timber', 'plant', 'cast', 'bite', 'catch',
  ...REALM_MUSIC.map((_, i) => 'roar-' + i)]

/** Fetches what a page is about to need, all at once, when it opens. A sound that is only fetched when it is due comes too late on a slow phone, and is then left out. */
export function soon(...names: string[]) { if (ctx && vol.on) for (const n of names) for (const u of takes(n)) void load(u) }

export interface How { rate?: number; vol?: number; /** seconds from now */ wait?: number }
/** Plays a sound once. */
export function sfx(name: string, { rate = 1, vol: v = 1, wait = 0 }: How = {}) {
  own = performance.now(); if (dozing && ctx && vol.on && !document.hidden) { rest(); ctx.resume().then(() => { if (performance.now() - asked < 500) sfx(name, { rate, vol: v, wait }) }, () => {}); const asked = own; return } if (!ready()) return; const now = performance.now() + wait * 1000; if (now - (last.get(name) ?? -1e9) < (GAP[name] ?? 40)) return; last.set(name, now)
  const list = takes(name); if (!list.length) return; let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === lately.get(name)) i = (i + 1) % list.length; lately.set(name, i)
  const u = list[i], b = bufs.get(u), due = ctx!.currentTime + wait
  if (b) ring(name, b, rate, v, due); else load(u).then(x => { const late = ctx!.currentTime - due; if (x && ready() && late < .35) ring(name, x, rate, v, Math.max(due, ctx!.currentTime)); else seen.late++ })
}
function ring(name: string, b: AudioBuffer, rate: number, v: number, when: number) {
  const proud = PROUD[name]; if (live >= MOST && !proud) return
  const s = ctx!.createBufferSource(), g = ctx!.createGain(); s.buffer = b; s.playbackRate.value = rate * (proud || name.startsWith('found') || name === 'done' ? 1 : .95 + Math.random() * .1); g.gain.value = v; s.connect(g).connect(UI.test(name) ? bus.ui : bus.fx)
  live++; s.onended = () => { live--; g.disconnect(); if (!live) nap() }; s.start(when); seen.played[name] = (seen.played[name] ?? 0) + 1
  if (proud) { const m = duck.gain; m.cancelScheduledValues(when); m.setTargetAtTime(.3, when, .08); m.setTargetAtTime(1, when + proud, .6) }
}
/** What happened in the fight, a few names in one text. It comes from its thread, once a picture at most. */
export function fought(names: string) {
  if (!ready() && !dozing) return
  for (const n of names.split(' ')) if (BIG.test(n)) sfx(n, { vol: side === 'game' ? 1 : .45 }); else if (side === 'game' && live < 9) sfx(n, { vol: n === 'coin' ? .5 : .6 })
}

// ---- music
interface Playing { t: Track; s: AudioBufferSourceNode; g: GainNode; from: number }
let playing: Playing | null = null, duck: GainNode
function hush(secs: number) {
  const p = playing; if (!p || !ctx) return; playing = null; const n = ctx.currentTime, L = LOOPS[p.t]; at.set(p.t, ((n - p.from) % L + L) % L)
  p.g.gain.cancelScheduledValues(n); p.g.gain.setTargetAtTime(0, n, secs / 4); p.s.stop(n + secs * 1.3); p.s.onended = () => p.g.disconnect()
}
/** Brings in the track that should be on now. It goes on where it was left, and only the one in use is kept in memory. */
async function tune() {
  const t = vol.on && vol.music > 0 && ctx ? lent ?? track : null; if (playing?.t === t) return; if (!t) { hush(1.2); return }
  const u = url('music-' + t), b = await load(u, true); if (!b || (lent ?? track) !== t || playing?.t === t || !ctx || !vol.on) return
  hush(1.6); for (const k of bufs.keys()) if (k !== u && Object.keys(LOOPS).some(x => url('music-' + x) === k)) bufs.delete(k)
  const s = ctx.createBufferSource(), g = ctx.createGain(), n = ctx.currentTime, off = at.get(t) ?? 0; s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + LOOPS[t]; g.gain.value = 0; g.gain.setTargetAtTime(1, n, .5)
  s.connect(g).connect(duck); s.start(n, LEAD + off); playing = { t, s, g, from: n - off }
}
/** Which side of the app is on screen, and its music. */
export function scene(where: typeof side, t: Track | null) { side = where; track = t; if (!ctx) return; if (dozing) rest(); else nap(); void tune(); if (side === 'game') void stock(FIGHT) }

let lent: Track | null = null
/** Another track for as long as something covers the page, such as the boss of a dungeon. Give the result back to an effect. */
export function borrow(t: Track) { lent = t; void tune(); return () => { lent = null; void tune() } }

// ---- on and off
function level() { if (!ctx) return; const n = ctx.currentTime; for (const k of ['music', 'fx', 'ui'] as const) bus[k].gain.setTargetAtTime(curve(vol[k]) * (k === 'music' ? .8 : 1), n, .03); master.gain.setTargetAtTime(vol.on ? 1 : 0, n, .03) }
/** Awake only while there is something to hear: not in the background, and not when sound is off. */
function rest() { if (!ctx) return; dozing = false; nap(); if (document.hidden || !vol.on) { if (ctx.state === 'running') void ctx.suspend() } else if (ctx.state !== 'running') ctx.resume().catch(() => {}) }
function begin() {
  if (ctx || !vol.on || typeof AudioContext === 'undefined') return
  // On an iPhone this plays along with other music and keeps quiet when the phone is muted.
  try { const a = (navigator as Navigator & { audioSession?: { type: string } }).audioSession; if (a) a.type = 'ambient' } catch { /* older ones */ }
  try {
    ctx = new AudioContext({ latencyHint: 'interactive' }); master = ctx.createGain(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -10; c.knee.value = 8; c.ratio.value = 6; c.attack.value = .003; c.release.value = .18; master.connect(c).connect(ctx.destination)
    bus = { music: ctx.createGain(), fx: ctx.createGain(), ui: ctx.createGain() }; for (const g of Object.values(bus)) g.connect(master); duck = ctx.createGain(); duck.connect(bus.music); level(); ctx.onstatechange = () => { if (ctx?.state === 'running') void tune() }; rest()
    void stock(START).then(() => scene(side, track))
  } catch { ctx = undefined }
}
/** Takes over what was chosen in Settings. */
export function setSound(x: Sound) { const was = vol; vol = x; if (x.on && touched) begin(); level(); if (x.on !== was.on || (x.music > 0) !== (was.music > 0)) void tune(); if (x.on) rest(); else setTimeout(rest, 200) }

/** Beside the habits there is seldom anything to hear, and an open line to the speaker costs battery all the time. So it closes after a few quiet seconds, and the next touch or sound opens it. */
let dozing = false, bed: ReturnType<typeof setTimeout> | undefined
function nap() { clearTimeout(bed); bed = setTimeout(() => { if (ctx?.state === 'running' && side === 'habits' && !playing && !live && !lent) { dozing = true; void ctx.suspend() } }, 5000) }

let own = -1e9 // when a sound was last asked for
/** Listens for the first touch, and gives every button its tap. */
export function listen() {
  const wake = () => { touched = true; begin(); rest() }; for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) document.addEventListener(e, wake, { capture: true, passive: true })
  document.addEventListener('visibilitychange', rest)
  document.addEventListener('click', e => {
    const b = (e.target as Element | null)?.closest?.('button, summary, input[type=checkbox], [role=button], select'); if (!b || (b as HTMLButtonElement).disabled) return; const from = performance.now()
    setTimeout(() => { if (own < from) sfx(b.matches('.pbtn, .btn') ? 'press' : b.matches('nav button, .tiles button, .gtiles button, .back') ? 'page' : 'tap') }, 0)
  }, true)
  Object.assign(window, { sounds: { get state() { return ctx?.state ?? 'none' }, get track() { return playing?.t ?? null }, get side() { return side }, seen, decode: async () => { const bad: string[] = []; for (const [k, u] of Object.entries({ ...FILES, ...SMALL })) { const x = await fetch(u).then(r => r.arrayBuffer()).then(a => new OfflineAudioContext(1, 1, 32000).decodeAudioData(a)).catch(() => null); const t = k.match(/music-(\w+)/)?.[1] as Track | undefined; if (!x || x.duration < .05 || t && x.duration < LEAD + LOOPS[t] + .1) bad.push(k) } return bad }, /** How loud it is right now. */ async loud(secs = 1) { if (!ctx) return 0; const a = ctx.createAnalyser(), d = new Float32Array(2048); master.connect(a); let m = 0; for (const end = performance.now() + secs * 1000; performance.now() < end;) { await new Promise(r => setTimeout(r, 20)); a.getFloatTimeDomainData(d); for (const v of d) m = Math.max(m, Math.abs(v)) } master.disconnect(a); return m } } })
}
