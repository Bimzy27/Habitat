import type { Kind, Look, Slot } from '../rules/types'
type Worn = Partial<Record<Slot, string>>
export interface FightOptions { app?: boolean; fixed?: number; realm?: number; tier?: number; might?: number; moves?: string[] | null; style?: Look; gear?: Worn; shot?: [number, number, number] }
export class Fight {
  constructor(cv: HTMLCanvasElement, o?: FightOptions)
  realm: number; tier: number; might: number; moves: string[] | null; style: Look; gear: Worn; shot?: [number, number, number]
  maxDpr?: number; lite?: boolean; fighting?: boolean; card: number; word: unknown; wipe: unknown
  onwin?: () => void
  step(dt: number): void
  idle(dt: number): void
  draw(): void
  resize(): void
  /** Moves to another realm with a wipe. */
  go(realm: number): void
  /** Fires a habit's power. The label is shown on screen. */
  cast(kind: Kind, label?: string): void
  shout(text: string): void
  talk(line: string, wait?: number): void
  /** Starts the fight with the realm's boss. onwin runs when it falls. */
  duel(): void
}
export const ART: Record<string, { slot: string; x?: string | null }>
export function drawItem(cv: HTMLCanvasElement, id: string): void
export function drawRealm(cv: HTMLCanvasElement, realm: number): void
export function stand(cv: HTMLCanvasElement, o: { realm?: number; tier?: number; look: Look; worn: Worn; shot?: [number, number, number] }): Fight
export const looks: { hair: { id: string; name: string }[]; skins: string[]; locks: string[] }
export const palette: { dark: string; panel: string; rim: string; hot: string }[]
