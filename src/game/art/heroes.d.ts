/** The figure for a people in an outfit, which says man or woman. */
export function figure(race: string | undefined, gear?: { as?: 'm' | 'f' }): string
/** The bones and the look of every figure. */
export const HEROES: Record<string, { rig: { R: number; stoop?: number } }>
