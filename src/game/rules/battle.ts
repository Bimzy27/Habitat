/**
 * A battle between two clans, without a picture: two armies and a seed in, the same fight out every time and on every device. The server fights it once and writes down who won,
 * and everyone watches it again from here. So it may only use what comes out the same everywhere: plus, minus, times, divided by and Math.sqrt, never Math.hypot, Math.pow or a sine.
 * supabase/functions/battles holds a copy of this file (tested). Whoever changes how it goes raises FIGHT, deploys that function, and older battles show their result without a replay.
 * The field: x from -520 to 520, y from 0 (far) to 1 (near), time in steps of 1/30 s.
 */
export const FIGHT = 1
export type Way = 'melee' | 'ranged' | 'magic'
/** One fighter as the server wrote them down. n: name, empty for a common soldier. r: people. s: the stance. m: strength, about 0.5 to 1.2. w: what they wear. b: a bot. */
export interface Fighter { n: string; r: string; s: Way; m: number; w: Record<string, string>; b?: boolean }
export type Armies = [Fighter[], Fighter[]] // the Unbroken stand on the left, the Relentless on the right
export type Acting = 'ready' | 'run' | 'hit' | 'down' | 'cheer'
export interface Unit { id: number; side: 0 | 1; f: Fighter; st: Way; x: number; y: number; hp: number; max: number; dmg: number; wait: number; pace: number; act: Acting; since: number; felled: number; dealt: number; on: Unit | null; look: number; busy: number; hurt: number; /** Not on the field yet: he comes in once there is room. */ bench: boolean }
export interface Shot { u: Unit; v: Unit; from: number; at: number }
export interface Happened { k: 'hit' | 'fell'; x: number; y: number; st: Way; crit: boolean; d: number; by: number; on: number }
export interface War { all: Unit[]; rnd: () => number; t: number; n: number; shots: Shot[]; events: Happened[]; left: [number, number]; over: 0 | 1 | null; end: number }

export const STEP = 1 / 30, HORN = 1.6, ROOM = 30 // ROOM: how many of one army are on the field at once
const LONG = 80, WIDE = 170, WAYS: Way[] = ['melee', 'ranged', 'magic'], KIND: Record<Way, { hp: number; dmg: number; reach: number; every: number; speed: number; back: number; few: number; many: number }> = {
  melee: { hp: 122, dmg: 11, reach: 40, every: .85, speed: 125, back: 0, few: .85, many: 1.4 }, ranged: { hp: 81, dmg: 11.3, reach: 286, every: 1.3, speed: 138, back: 135, few: 1.1, many: 1.4 }, magic: { hp: 79, dmg: 22, reach: 190, every: 1.6, speed: 93, back: 85, few: .94, many: 1.2 }
}, BEATS: Record<Way, Way> = { melee: 'ranged', ranged: 'magic', magic: 'melee' }, EDGE = 1.2
/** Who is strong against whom, for the page. */
export const beats = (w: Way) => BEATS[w]
export const seeded = (s: number) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
/** How many of an army are counted when the smaller one gets its help. Whoever brings less than three quarters of the average is not, so nobody makes their clan weaker by turning up. */
export const counted = (a: Fighter[]) => { const m = a.reduce((s, f) => s + f.m, 0) / (a.length || 1); return Math.max(1, a.filter(f => f.m >= m * .75).length) }
/** Help for the smaller army: most of the gap, so a clan with a few more people is ahead only by a little. */
const helped = (mine: number, theirs: number) => { const q = theirs / mine; return q <= 1 ? 1 : q * (.12 + .88 * q) }

/** A crowd is good for magic and bad for swords, which get in each other's way, and with a handful it is the other way round. So few and many (what a way is worth with 8 and with 24 a side) even that out, or a small clan would only have to bring swords. */
const worth = (st: Way, size: number) => size < 12 ? 1 + (KIND[st].few - 1) * Math.min(1, (12 - size) / 4) : 1 + (KIND[st].many - 1) * Math.min(1, (size - 12) / 12)

export function setup(armies: Armies, seed: number): War {
  const rnd = seeded(seed), n = armies.map(counted), all: Unit[] = [], size = Math.min(ROOM, (n[0] + n[1]) / 2)
  armies.forEach((a, s) => {
    const side = s as 0 | 1, help = helped(n[side], n[1 - side]), dir = side ? 1 : -1, line = (l: Fighter[], bench: boolean) => {
      for (const st of WAYS) l.filter(f => f.s === st).forEach((f, i, same) => {
        const k = KIND[st], row = Math.floor(i / 7), power = Math.sqrt(f.m * help * worth(st, size)), hp = k.hp * power
        all.push({ id: all.length, side, f, st, x: dir * (bench ? 560 : 300 + k.back + row * 48 + rnd() * 26), y: Math.max(.02, Math.min(.98, ((i % 7) + .5 + (rnd() - .5) * .5) / Math.min(7, same.length - row * 7))), hp, max: hp, dmg: k.dmg * power, wait: rnd() * .5, pace: .92 + rnd() * .16, act: 'ready', since: 0, felled: 0, dealt: 0, on: null, look: 0, busy: 0, hurt: -1, bench })
      })
    }
    line(a.slice(0, ROOM), false); line(a.slice(ROOM), true)
  })
  return { all, rnd, t: 0, n: 0, shots: [], events: [], left: [armies[0].length, armies[1].length], over: null, end: 0 }
}
const gap = (a: Unit, b: Unit) => { const x = a.x - b.x, y = (a.y - b.y) * WIDE; return Math.sqrt(x * x + y * y) }
function strike(w: War, u: Unit, v: Unit, part: number) {
  if (v.hp <= 0) return
  const crit = w.rnd() < .12, d = u.dmg * part * (.8 + w.rnd() * .4) * (BEATS[u.st] === v.st ? EDGE : 1) * (crit ? 1.7 : 1); u.dealt += Math.min(d, v.hp); v.hp -= d; v.hurt = w.t
  w.events.push({ k: 'hit', x: v.x, y: v.y, st: u.st, crit, d: Math.round(d), by: u.id, on: v.id })
  if (v.hp <= 0) { v.act = 'down'; v.since = w.t; u.felled++; w.left[v.side]--; w.events.push({ k: 'fell', x: v.x, y: v.y, st: u.st, crit, d: 0, by: u.id, on: v.id }); const next = w.all.find(o => o.side === v.side && o.bench); if (next) next.bench = false }
  else if (crit && u.st === 'melee') v.x += v.side ? 7 : -7
}
function aim(w: War, u: Unit, chased: number[]) {
  let best: Unit | null = null, near = 1e9
  for (const v of w.all) if (v.side !== u.side && v.hp > 0 && !v.bench) { let d = gap(u, v); if (u.st === 'melee') d += Math.max(0, chased[v.id] - (u.on === v ? 1 : 0) - 1) * 45; if (d < near) { near = d; best = v } }
  if (u.st === 'melee') { if (u.on && u.on.hp > 0) chased[u.on.id]--; if (best) chased[best.id]++ }
  u.on = best; u.look = w.t + .5 + w.rnd() * .3
}
/** One step on. Once it is over whoever stands cheers. */
export function step(w: War) {
  w.n++; w.t = w.n * STEP; w.events.length = 0
  if (w.over !== null) { for (const u of w.all) if (u.hp > 0 && u.act !== 'cheer') { u.act = 'cheer'; u.since = w.t } return }
  if (w.t < HORN) return
  const due = w.shots.filter(s => w.t >= s.at); w.shots = w.shots.filter(s => w.t < s.at)
  for (const { u, v } of due) if (u.st === 'magic') { for (const o of w.all) if (o.side === v.side && o.hp > 0 && !o.bench && (o === v || gap(o, v) < 34)) strike(w, u, o, o === v ? .8 : .28) } else strike(w, u, v, 1)
  const chased = w.all.map(() => 0); for (const u of w.all) if (u.st === 'melee' && u.hp > 0 && u.on) chased[u.on.id]++
  const l = w.all.length, turn = Math.floor(w.rnd() * l), way = w.rnd() < .5 ? 1 : l - 1 // another one begins each time, so no side always strikes first
  for (let i = 0, j = turn; i < l; i++, j = (j + way) % l) {
    const u = w.all[j]; if (u.hp <= 0 || u.bench) continue; const k = KIND[u.st]
    if (!u.on || u.on.hp <= 0 || u.look < w.t) aim(w, u, chased)
    const v = u.on; if (!v) continue; const d = gap(u, v)
    if (d > k.reach) { if (u.busy > w.t) continue; const s = k.speed * u.pace * STEP; u.x += (v.x - u.x) / d * s; u.y += (v.y - u.y) / d * s; if (u.act !== 'run') { u.act = 'run'; u.since = w.t } }
    else if (w.t >= u.wait) { u.wait = w.t + k.every * (.9 + w.rnd() * .2); u.busy = w.t + .42; u.act = 'hit'; u.since = w.t; w.shots.push({ u, v, from: w.t + .16, at: w.t + .16 + (u.st === 'melee' ? 0 : d / (u.st === 'ranged' ? 620 : 420)) }) }
    else if (u.act !== 'ready' && u.busy <= w.t) { u.act = 'ready'; u.since = w.t }
    for (const o of w.all) if (o !== u && o.hp > 0 && !o.bench) { const x = u.x - o.x; if (x > 36 || x < -36) continue; const y = (u.y - o.y) * WIDE, e = Math.sqrt(x * x + y * y); if (e < 36 && e > .01) { const q = (1 - e / 36) * 1.7; u.x += x / e * q; u.y += y / e * q / WIDE } }
    u.y = Math.max(.02, Math.min(.98, u.y))
  }
  if (!w.left[0] || !w.left[1] || w.t > LONG) { const sum = (s: number) => w.all.reduce((a, u) => a + (u.side === s && u.hp > 0 ? u.hp / u.max : 0), 0); w.over = !w.left[0] && !w.left[1] ? (w.n % 2 as 0 | 1) : !w.left[1] ? 0 : !w.left[0] ? 1 : sum(1) > sum(0) ? 1 : 0; w.end = w.t }
}
export const whole = (armies: Armies, seed: number): War => { const w = setup(armies, seed); while (w.over === null) step(w); return w }
