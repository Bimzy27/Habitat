import type { Flag } from '../rules/banner'
import type { Side } from '../rules/races'
/** A banner as a picture of its own, 140 by 180 units with the cloth at 20, 14. trim: the rank of the clan. k: how many pixels a unit is. */
export function bannerSheet(b: Flag, side: Side, trim: number, k: number, cv?: HTMLCanvasElement): Promise<HTMLCanvasElement>
export function emblem(side: Side, n: number): Promise<ImageBitmap>
