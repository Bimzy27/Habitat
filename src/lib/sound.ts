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
/** These have a tune in them, so they are always played at the same pitch. Everything else is a little higher or lower each time. */
const TUNED = /^(found-\d|done|undone|logged|allday|legend|levelup|victory|gem|surge|deny)$/
/** These get the stage to themselves for a moment: the music steps back. */
const PROUD: Record<string, number> = { levelup: 3.6, victory: 4, legend: 3, allday: 1.6 }
/** Milliseconds before the same sound may be heard again, when the page asks for it. */
const GAP: Record<string, number> = { coin: 260, done: 250, 'found-3': 900 }
const LEAD = .1, MOST = 12, MADE_UP = 10 ** (-2.7 / 20)

let ctx: AudioContext | undefined, master: GainNode, room: ConvolverNode, bus: Record<'music' | 'fx' | 'ui', GainNode>, vol = SOUND, side: 'habits' | 'game' = 'habits', track: Track | null = null, live = 0, touched = false
const bufs = new Map<string, AudioBuffer>(), coming = new Map<string, Promise<AudioBuffer | undefined>>(), last = new Map<string, number>(), at = new Map<string, number>(), lately = new Map<string, number>()
/** For the walk: what was played, and what is on now. */
const seen = { played: {} as Record<string, number>, late: 0, failed: [] as string[] }
/** Loudness is felt, not measured. For sounds 6 to 7 plays a recording as it is. The music is recorded much louder and leads at 5: the numbers are checked by tools/listen.mjs. */
const curve = (v: number, k: string) => k === 'music' ? (v / 10) ** 1.4 * 1.6 : (v / 10) ** 1.7 * 2
const ready = () => ctx?.state === 'running' && vol.on

/** Every sound is unpacked once. The music at 32 kHz, which nobody hears and which takes a third less memory. */
function load(u: string, music = false): Promise<AudioBuffer | undefined> {
  const b = bufs.get(u); if (b) return Promise.resolve(b); const c = coming.get(u); if (c) return c
  const p = fetch(u).then(r => { if (!r.ok) throw Error(String(r.status)); return r.arrayBuffer() }).then(a => (music ? new OfflineAudioContext(2, 1, 32000) : ctx!).decodeAudioData(a)).then(x => { bufs.set(u, x); return x }).catch(e => { if (seen.failed.length < 20) seen.failed.push(`${u}: ${e}`); return undefined }).finally(() => coming.delete(u))
  coming.set(u, p); return p
}
/** Fetches sounds ahead, a few at a time, so that the first blow is not a silent one. */
async function stock(names: string[]) { for (const n of names) { if (!vol.on) return; await Promise.all(takes(n).map(u => load(u))) } }
const START = ['tap', 'press', 'page', 'done', 'undone', 'logged', 'allday'], FIGHT = ['swing', 'hit', 'thump', 'crit', 'bow', 'arrow', 'bolt', 'boom', 'slam', 'land', 'block', 'parry', 'hurt', 'coin', 'gate', 'spell-blade', 'spell-earth', 'spell-wind', 'spell-fire', 'spell-frost', 'spell-storm', 'spell-arcane', 'spell-volley', 'slain-1', 'slain-2', 'slain-3', 'slain-4', 'slain-5', 'die-wolf', 'die-spider', 'die-bat', 'die-ghost', 'die-skeleton', 'die-elemental', 'die-ogre', 'die-soldier']
/** The sounds the app can make, for the test that each has a recording. */
export const NAMES = [...START, ...FIGHT, 'deny', 'surge', 'levelup', 'fell', 'victory', 'chest-drop', 'chest-shake', 'chest-burst', 'found-0', 'found-1', 'found-2', 'found-3', 'legend', 'gem', 'equip', 'forge', 'pick', 'crumble', 'axe', 'timber', 'plant', 'cast', 'bite', 'catch',
  ...REALM_MUSIC.map((_, i) => 'roar-' + i)]

/** Fetches what a page is about to need, all at once, when it opens. A sound that is only fetched when it is due comes too late on a slow phone, and is then left out. */
export function soon(...names: string[]) { if (ctx && vol.on) for (const n of names) for (const u of takes(n)) void load(u) }

export interface How { rate?: number; vol?: number; /** seconds from now */ wait?: number; /** -1 left to 1 right */ pan?: number }
/** Plays a sound once. */
export function sfx(name: string, { rate = 1, vol: v = 1, wait = 0, pan = 0 }: How = {}) {
  own = performance.now(); if (dozing && ctx && vol.on && !document.hidden) { rest(); ctx.resume().then(() => { if (performance.now() - asked < 500) sfx(name, { rate, vol: v, wait, pan }) }, () => {}); const asked = own; return } if (!ready()) return; const now = performance.now() + wait * 1000; if (now - (last.get(name) ?? -1e9) < (GAP[name] ?? 40)) return; last.set(name, now)
  const list = takes(name); if (!list.length) return; let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === lately.get(name)) i = (i + 1) % list.length; lately.set(name, i)
  const u = list[i], b = bufs.get(u), due = ctx!.currentTime + wait
  if (b) ring(name, b, rate, v, due, pan); else load(u).then(x => { const late = ctx!.currentTime - due; if (x && ready() && late < .35) ring(name, x, rate, v, Math.max(due, ctx!.currentTime), pan); else seen.late++ })
}
function ring(name: string, b: AudioBuffer, rate: number, v: number, when: number, pan: number) {
  const proud = PROUD[name]; if (live >= MOST && !proud) return
  const s = ctx!.createBufferSource(), g = ctx!.createGain(), ui = UI.test(name); s.buffer = b; s.playbackRate.value = rate * (TUNED.test(name) ? 1 : .93 + Math.random() * .14); g.gain.value = v; s.connect(g)
  const p = pan ? ctx!.createStereoPanner() : g; if (p !== g) { (p as StereoPannerNode).pan.value = pan; g.connect(p) } p.connect(ui ? bus.ui : bus.fx)
  live++; s.onended = () => { live--; p.disconnect(); if (!live) nap() }; s.start(when); seen.played[name] = (seen.played[name] ?? 0) + 1
  if (proud) yieldTo(when, .35, proud, true)
}
/** The music steps back to this part of itself, and comes up again after some seconds. */
let held = 0
function yieldTo(when: number, part: number, secs: number, proud = false) { if (!proud && when < held) return; if (proud) held = when + secs; const m = duck.gain; m.cancelScheduledValues(when); m.setTargetAtTime(part, when, .08); m.setTargetAtTime(1, when + secs, .6) }

// ---- the fight
/**
 * The fight tells everything that happens, up to ten things a second. Heard one by one that is a rattle that buries the music, so what is heard of it is chosen here:
 * - `rank` 3 always comes through, 2 when there is room, 1 (air, steps, coins) only into quiet. `full` fills with everything heard and empties again within about a second.
 * - Each has its own shortest `gap`. What comes too soon is played as something smaller (`less`) or not at all.
 * - The more often one was heard in the last seconds, the softer it gets, down to less than half: the ear has understood it by then.
 * `vol` is for the balance between them, `at` is where it comes from: -1 left, where the hero stands, to 1.
 */
interface Say { rank: 1 | 2 | 3; gap: number; vol: number; at: number; less?: string; /** Comes through even when this much is going on. */ room?: number; /** How far the music steps back, and for how many seconds. */ duck?: [number, number] }
const say = (rank: Say['rank'], gap: number, vol = 1, at = .15, more: Partial<Say> = {}): Say => ({ rank, gap, vol, at, ...more })
const SAY: Record<string, Say> = {
  swing: say(1, 900, .8, -.2), bow: say(1, 800, .8, -.2), land: say(1, 1500, .8, -.15), coin: say(1, 3500, .7, .05),
  hit: say(2, 420), thump: say(2, 420), arrow: say(2, 420), bolt: say(2, 420), boom: say(2, 700), block: say(2, 900, .9, -.1), parry: say(2, 900, .9, -.1), hurt: say(2, 1200, .9, -.25), equip: say(2, 900, .8, -.2), cast: say(2, 900, .9, -.2),
  crit: say(3, 2600, .95, .15, { less: 'hit', duck: [.85, .25] }), slam: say(3, 1100, 1, .1, { less: 'thump', duck: [.75, .5] }), fell: say(3, 2000, 1, .15, { duck: [.55, 1.8] }), gate: say(3, 2000, .9, .3), surge: say(3, 2000, .9, 0)
}
const SPELL = say(3, 1300, .95, .12, { less: 'boom' }), DIES = say(2, 800, 1, .2, { room: 1.5 }), SLAIN = say(1, 800, .7, .2), ROAR = say(3, 4000, .9, .3, { duck: [.6, 1.6] })
const how = (n: string): Say => SAY[n] ?? (n.startsWith('spell-') ? SPELL : n.startsWith('roar-') ? ROAR : n.startsWith('slain-') ? SLAIN : DIES)
const WEIGHT = [0, .35, .6, 1], ROOM = [0, .55, 1.05, 9], /** All of the fight against the music and the rewards. */ FIGHTS = .7
/** One kind of sound, for what gets tiring: all deaths are one, and so are all spells. */
const kind = (n: string) => n.replace(/-.*/, '')
/** An end is told before the blow that brought it. */
const order = (n: string) => how(n).rank + (how(n) === DIES ? .5 : 0)
let full = 0, asOf = 0
const tired = new Map<string, number>()
/** Chooses what is heard of these. Apart from the playing, so that it can be tried without a speaker. */
export function choose(names: string[], now: number): { n: string; vol: number; wait: number; say: Say }[] {
  const past = Math.max(0, now - asOf) / 1000; asOf = now; full *= Math.exp(-past / 1.1); for (const [k, v] of tired) tired.set(k, v * Math.exp(-past / 7))
  const out: ReturnType<typeof choose> = [], free = (n: string) => now - (last.get('~' + kind(n)) ?? -1e9) >= how(n).gap
  for (const first of [...names].sort((a, b) => order(b) - order(a))) {
    let n = first; if (!free(n)) { const l = how(n).less; if (!l || !free(l)) continue; n = l }
    const x = how(n), k = kind(n), worn = tired.get(k) ?? 0; if (out.length > 1 || full > (x.room ?? ROOM[x.rank]) && !(k === 'slain' && out.some(o => o.n.startsWith('die-')))) continue
    // Never at even distances, or it turns into a machine: the gap before the next one is a little longer or shorter each time.
    const uneven = now + (Math.random() - .25) * .6 * x.gap; full += WEIGHT[x.rank]; tired.set(k, worn + 1); last.set('~' + k, uneven)
    out.push({ n, vol: x.vol * 10 ** (-Math.min(8, 1.3 * Math.max(0, worn - .6)) / 20), wait: out.length * .06, say: x })
  }
  return out
}
/** What happened in the fight, a few names in one text. It comes from its thread, once a picture at most. */
export function fought(names: string) {
  if (!ready() && !dozing) return
  const l = names.split(' '); for (const n of l) if (BIG.test(n)) sfx(n, { vol: side === 'game' ? 1 : .45 }); if (side !== 'game' || !ready()) return
  for (const { n, vol, wait, say: x } of choose(l.filter(n => !BIG.test(n)), performance.now())) {
    sfx(n, { vol: FIGHTS * vol * (.85 + Math.random() * .3), wait, pan: Math.max(-1, Math.min(1, x.at + (Math.random() - .5) * .4)) }); if (x.duck) yieldTo(ctx!.currentTime + wait, ...x.duck)
  }
}

// ---- the place
/** How long a sound rings on in each place, in seconds, how dark that is (0 to 1) and how much of it there is. */
const ROOMS: Record<Track, [number, number, number]> = { wood: [.7, .75, .2], tide: [1.1, .6, .24], dust: [.5, .7, .14], gloam: [1.7, .7, .34], frost: [1.3, .5, .26], cinder: [.9, .8, .24], eclipse: [1.9, .75, .32], boss: [1.3, .7, .26], craft: [.6, .75, .18] }
let furnished: Track | null = null
/** The echo of a place, made from noise that fades and gets darker, so that the blows lie in the picture and not on top of it. */
function furnish(t: Track) {
  if (!ctx || furnished === t) return; furnished = t; const [secs, dark, much] = ROOMS[t], r = ctx.sampleRate, n = Math.floor(secs * r), b = ctx.createBuffer(2, n, r)
  for (const c of [0, 1]) { const d = b.getChannelData(c); let y = 0, z = 0, sum = 0; for (let i = Math.floor(.012 * r); i < n; i++) { const u = i / n, k = (1 - dark) * (1 - u) * .6 + .04; y += k * (Math.random() * 2 - 1 - y); z += .012 * (y - z); d[i] = (y - z) * Math.exp(-5.5 * u) * Math.min(1, (i - .012 * r) / (.01 * r)); sum += d[i] ** 2 } const g = much / Math.sqrt(sum || 1); for (let i = 0; i < n; i++) d[i] *= g }
  room.buffer = b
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
  const t = vol.on && vol.music > 0 && ctx && !silent ? lent ?? track : null; if (playing?.t === t) return; if (!t) { hush(1.2); return }
  const u = url('music-' + t), b = await load(u, true); if (!b || silent || (lent ?? track) !== t || playing?.t === t || !ctx || !vol.on) return
  furnish(t); hush(1.6); for (const k of bufs.keys()) if (k !== u && Object.keys(LOOPS).some(x => url('music-' + x) === k)) bufs.delete(k)
  const s = ctx.createBufferSource(), g = ctx.createGain(), n = ctx.currentTime, off = at.get(t) ?? 0; s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + LOOPS[t]; g.gain.value = 0; g.gain.setTargetAtTime(1, n, .5)
  s.connect(g).connect(duck); s.start(n, LEAD + off); playing = { t, s, g, from: n - off }
}
/** Which side of the app is on screen, and its music. */
export function scene(where: typeof side, t: Track | null) { side = where; track = t; if (!ctx) return; if (dozing) rest(); else nap(); void tune(); if (side === 'game') void stock(FIGHT) }

let lent: Track | null = null
/** Another track for as long as something covers the page, such as the boss of a dungeon. Give the result back to an effect. */
export function borrow(t: Track) { lent = t; void tune(); return () => { lent = null; void tune() } }

let silent = false
/** No music at all for as long as something brings its own, such as the film of the opening. Give the result back to an effect. */
export function silence() { silent = true; void tune(); return () => { silent = false; void tune() } }

// ---- on and off
function level() { if (!ctx) return; const n = ctx.currentTime; for (const k of ['music', 'fx', 'ui'] as const) bus[k].gain.setTargetAtTime(curve(vol[k], k), n, .03); master.gain.setTargetAtTime(vol.on ? 1 : 0, n, .03) }
/** Awake only while there is something to hear: not in the background, and not when sound is off. */
function rest() { if (!ctx) return; dozing = false; nap(); if (document.hidden || !vol.on) { if (ctx.state === 'running') void ctx.suspend() } else if (ctx.state !== 'running') ctx.resume().catch(() => {}) }
function begin() {
  if (ctx || !vol.on || typeof AudioContext === 'undefined') return
  // On an iPhone this plays along with other music and keeps quiet when the phone is muted.
  try { const a = (navigator as Navigator & { audioSession?: { type: string } }).audioSession; if (a) a.type = 'ambient' } catch { /* older ones */ }
  try {
    ctx = new AudioContext({ latencyHint: 'interactive' }); master = ctx.createGain()
    // Only for the seldom moment when much comes together: it holds the peaks and leaves everything below alone. Browsers make up for what a compressor takes away by turning everything up, so that is taken back.
    const c = ctx.createDynamicsCompressor(), back = ctx.createGain(); c.threshold.value = -5; c.knee.value = 4; c.ratio.value = 20; c.attack.value = .002; c.release.value = .2; back.gain.value = MADE_UP; master.connect(c).connect(back).connect(ctx.destination)
    bus = { music: ctx.createGain(), fx: ctx.createGain(), ui: ctx.createGain() }; for (const g of Object.values(bus)) g.connect(master); duck = ctx.createGain(); duck.connect(bus.music); room = ctx.createConvolver(); room.normalize = false; bus.fx.connect(room).connect(master); furnish('wood'); level(); ctx.onstatechange = () => { if (ctx?.state === 'running') void tune() }; rest()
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
