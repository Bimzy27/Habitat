export const PLACES: string[]
export interface Step { version: string; status: string; at: string; share?: number }
export interface Place { now?: { version: string; at: string }; next?: Step }
export interface Live { places: Record<string, Place>; log: (Step & { kind: string; place: string })[] }
export function note(was: Partial<Live>, step: { kind: string; place: string; version: string; status: string; share?: string; at: string }): Live
