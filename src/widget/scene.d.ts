import type { Slot } from '../game/rules/types'
/** Who stands there and where. */
export interface Look { race?: string; realm: number; tier: number; worn: Partial<Record<Slot, string>> & { as?: 'm' | 'f' }; still: boolean }
/** Where everything is on the sheet. w and h: the backdrop, in its top left corner. cuts: [left, top, width, height] on the sheet, then the place in the scene. normal and boss: the order in which the cuts are shown, gap milliseconds each. */
export interface SceneMap { w: number; h: number; gap: number; cuts: [number, number, number, number, number, number][]; normal: number[]; boss: number[] }
/** The colour behind the buttons, as #rrggbb. */
export function dark(realm: number): string
/** Draws both fights for a scene of this size in real pixels. sheet is a JPEG as base64. */
export function drawScene(w: number, h: number, o: Look): Promise<{ sheet: string; map: SceneMap }>
