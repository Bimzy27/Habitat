import type { Flag } from '../rules/banner'
import type { Armies, War } from '../rules/battle'
import type { Side } from '../rules/races'
export const PLACES: number[]
export interface Gathered { drop(): void }
export function gather(o: { armies: Armies; realm: number; banners: [Flag, Side, number][]; z: number }, far?: (part: number) => void, over?: () => boolean): Promise<Gathered>
export class Field {
  constructor(cv: HTMLCanvasElement, art: Gathered, armies: Armies, seed: number)
  w: War
  /** Seconds since the armies moved. Below 0 the camera looks at both of them first. */
  t: number
  /** What there was to hear since the page last looked. */
  heard: string[]
  go(dt: number): void
  draw(names: boolean): void
}
