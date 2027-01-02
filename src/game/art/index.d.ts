import type { Kind, Slot } from '../rules/types'
import type { Sheet } from '../rules/stats'
type Worn = Partial<Record<Slot, string>> & { as?: 'm' | 'f' }
export interface FightOptions { app?: boolean; fixed?: number; realm?: number; tier?: number; might?: number; moves?: string[] | null; gear?: Worn; race?: string; shot?: [number, number, number] }
export class Fight {
  constructor(cv: HTMLCanvasElement, o?: FightOptions)
  realm: number; tier: number; might: number; moves: string[] | null; gear: Worn; shot?: [number, number, number]
  /** His chances to hit, dodge and block, and his damage. The fight shows them. */
  sheet?: Sheet
  maxDpr?: number; lite?: boolean; won?: number; card: number; word: unknown; wipe: unknown
  step(dt: number): void
  idle(dt: number): void
  draw(): void
  resize(): boolean
  /** Gives its drawing surfaces back at once. Call when the screen goes away. */
  dispose(): void
  /** Moves to another realm with a wipe. */
  go(realm: number): void
  /** Fires a habit's power. The label is shown on screen. */
  cast(kind: Kind, label?: string): void
  shout(text: string): void
  /** He gained a level: a pillar of light and confetti. */
  levelup(text: string): void
  /** A habit pushed him ahead this many waves. */
  surge(waves: number): void
  /** A boss fell for good. */
  fell(name: string): void
  /** Sparkles around a standing hero, such as after an upgrade. */
  cheer(): void
  /** Tells the fight which wave he is on. A boss stays on stage until its wave is over. */
  on(wave: number, part: number, boss: boolean): void
  talk(line: string, wait?: number): void
}
/** A pet that lives: it breathes, blinks, and does something of its own now and then. calm: less often, for the small ones. */
/** Where the feet of a pet are in its picture, 0 at the top to 1, and the colours of what flies about it. */
export function traits(id: string): { foot: number; light: string; hues: string[] }
export class Pal {
  constructor(id: string, o?: { calm?: boolean })
  /** Resolves once its painting is there. */
  ready(): Promise<void>
  step(dt: number): void
  /** view: how many hundredths of its picture fit across the canvas. More than 100 leaves room to jump. */
  draw(cv: HTMLCanvasElement, view?: number): void
  cheer(): void
  dispose(): void
}
export const ART: Record<string, { slot: string; x?: string | null }>
/** Resolves once it is drawn. */
export function drawItem(cv: HTMLCanvasElement, id: string): Promise<void>
/** Gets the paintings of this hero in this gear ready. stand() shows only what is there. */
export function dress(race: string | undefined, worn: Worn): Promise<void>
export function stand(cv: HTMLCanvasElement, o: { realm?: number; tier?: number; worn: Worn; race?: string; shot?: [number, number, number]; part?: [number, number, number]; floor?: number; beside?: boolean }): Fight
/** How large somebody of this people is in the world, beside a human. */
export function sizeOf(race: string | undefined, worn: Worn): number
/** The scenery of a realm as a still, over the whole canvas. s: how large, feet: how far down the ground is. */
/** An enemy of a realm in the light of its rank. dark: only its shadow. */
export function drawFoe(cv: HTMLCanvasElement, id: string, realm: number, dark?: boolean): Promise<void>
/** The boss of a realm (0 to 6) as a shadow, for one that is still to come. Resolves once it is drawn, filling the canvas. */
export function drawShadow(cv: HTMLCanvasElement, realm: number): Promise<void>
export function backdrop(cv: HTMLCanvasElement, realm: number, o: { s: number; feet: number }): Promise<void>
export const palette: { dark: string; panel: string; rim: string; hot: string }[]
/** One live fight with its own clock, see src/game/ui/live.ts for what it can be told. */
export class Show { constructor(cv: HTMLCanvasElement, o: object) }
/** The pictures of everyone on the page. hire() takes the line to a painter, who draws them in a thread of its own. */
export const REEL: { painter: unknown; hire(port: MessagePort): void }
