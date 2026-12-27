import type { Art } from '../game/ui/useGame'
import type { Slot } from '../game/rules/types'

/**
 * A short fight that repeats without a visible seam. A home screen widget cannot run the game, but it can flip through pictures.
 * The scene is cropped close: a widget is small, and the hero has to be easy to make out.
 */
export const LOOP = { frames: 24, gap: 90, blend: 4 }
const GROUND = 262, HIGH = 320, ABOVE = 146, SHOWN = 176 // the game's own units: where the ground is, and which strip of the picture is used
const WIDEST = 680

export interface Pose { race?: string; realm: number; tier: number; worn: Partial<Record<Slot, string>>; wave: number; boss: boolean; still: boolean }
const breathe = () => new Promise<void>(r => setTimeout(r))
const jpeg = (c: HTMLCanvasElement) => c.toDataURL('image/jpeg', .82).split(',')[1]

/** Draws the loop for a scene of this size (in real pixels) and gives back JPEG pictures as base64. */
export async function drawLoop(art: Art, w: number, h: number, p: Pose): Promise<string[]> {
  const fit = Math.min(1, WIDEST / w), W = Math.round(w * fit), H = Math.round(h * fit), k = H / SHOWN
  const big = document.createElement('canvas'); big.width = W; big.height = Math.round(HIGH * k)
  const f = new art.Fight(big, { app: true, fixed: 1, realm: p.realm, tier: p.tier, gear: p.worn, race: p.race, might: 0 }) as unknown as Loose
  const keep: HTMLCanvasElement[] = [], out: string[] = []
  try {
    // He stands left of the middle, so a widget cut down to a square still shows him and the monster.
    f.hx = f.W / 2 - (p.boss ? 62 : 52); f.stage = null; f.E = []; f.spawn(f.hx + (p.boss ? 82 : 96), p.boss); if (p.boss) f.E[0].s = 1.08
    f.E = p.boss ? f.E : f.E.slice(0, 3); f.spawn = () => {}; f.word = null; f.card = 0
    const home = f.E.map(e => e.x), snap = () => {
      f.F = []; f.word = null; f.shake *= .4; f.zoom = 0; f.flash *= .5
      for (const o of [f.me, ...f.E.map(e => e.pic)]) if (o) o.key = '' // every picture is drawn fresh, nothing is saved for later as it is on a slow phone
      f.draw()
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d')!.drawImage(big, 0, -Math.round((GROUND - ABOVE) * k)); return c
    }
    const run = (secs: number) => { for (let t = 0; t < secs - 1e-6; t += 1 / 60) { for (const [i, e] of f.E.entries()) { e.hp = e.max; e.x += (home[i] - e.x) * .06 } f.step(1 / 60) } }
    f.choose = () => {}; f.queue = []; f.atk = null; run(.7)
    if (p.still) { f.play(['chop']); run(.36); return [jpeg(snap())] }
    for (let i = 0; i < LOOP.frames + LOOP.blend; i++) {
      // A short rest first, so the seam falls on a quiet moment.
      if (i === LOOP.blend) f.play(['chop', 'rise', 'sweep'])
      keep.push(snap()); run(LOOP.gap / 1000); if (i % 3 === 2) await breathe()
    }
    // The last few pictures fade into the lead-in, which hides the jump back to the start.
    for (let i = 0; i < LOOP.blend; i++) { const g = keep[i].getContext('2d')!; g.globalAlpha = 1 - (i + 1) / (LOOP.blend + 1); g.drawImage(keep[LOOP.frames + i], 0, 0) }
    for (let i = 0; i < LOOP.frames; i++) { out.push(jpeg(keep[i])); if (i % 4 === 3) await breathe() }
    return out
  } finally { f.dispose(); for (const c of keep) c.width = c.height = 0; big.width = big.height = 0 }
}
/** The parts of the engine only this file reaches into. */
interface Loose { hx: number; W: number; stage: unknown; me?: { key?: string } | null; E: { x: number; s: number; hp: number; max: number; pic?: { key?: string } | null }[]; F: unknown[]; word: unknown; card: number; shake: number; zoom: number; flash: number; queue: string[]; atk: unknown; spawn(at?: number, boss?: boolean): void; choose(): void; play(list: string[]): void; step(dt: number): void; draw(): void; dispose(): void }
