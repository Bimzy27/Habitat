/* The four chests: paintings on one canvas of 200 by 180, seen from the front. Each has an open box full of gold, the lid that sits on it, and a small picture of it closed.
   The skull that locks it is part of the box, and once more on its own, because it lies over the lid while the chest is shut.
   They differ in shape as well as colour: a spike for effort, a crown for streaks, horns for bosses, a ruby for a full day. Light, sparks and the flying lid belong to trove.ts. */
import type { Reward } from '../rules/types'

export type Grade = Reward['grade']
/** Where things are in the picture: the front edge of the opening, the lower edge of the lid, the ground, and the sockets of the skull. */
export const BOX = { w: 200, h: 180, seam: 92, lip: 105, floor: 168, eyes: [[93.5, 109], [106.5, 109]] } as const
export interface Layers { body: HTMLCanvasElement; lid: HTMLCanvasElement; lock: HTMLCanvasElement }

const FILES = import.meta.glob<string>('../../assets/chests/*.webp', { eager: true, import: 'default', query: '?url' }), file = (name: string) => FILES[`../../assets/chests/${name}.webp`]
/** The closed chest, for buttons and lists. */
export const closed = (g: Grade) => file(look(g))

/** Monday's chest from the dungeons wears the horns of the bosses. */
const look = (g: Grade) => g === 'raid' ? 'boss' : g

const ready = new Map<Grade, Promise<Layers>>()
const picture = (src: string) => new Promise<HTMLCanvasElement>((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = 580; c.height = 522; c.getContext('2d')!.drawImage(i, 0, 0, 580, 522); ok(c) }; i.onerror = no; i.src = src })
/** The layers for the big moment, loaded once. Ask as soon as a chest is waiting, so it is there when it drops in. */
export function layers(g: Grade) { let q = ready.get(g); if (!q) { ready.set(g, q = Promise.all([`${look(g)}-body`, `${look(g)}-lid`, 'lock'].map(n => picture(file(n)))).then(([body, lid, lock]) => ({ body, lid, lock }))); q.catch(() => ready.delete(g)) } return q }
