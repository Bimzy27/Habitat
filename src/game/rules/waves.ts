import { TUNING } from './tuning'
import type { Run } from './types'

const W = TUNING.wave
export const isBoss = (wave: number) => wave % W.perBoss === 0
export const bossesBefore = (wave: number) => Math.floor((wave - 1) / W.perBoss)
/** Bosses beaten for good. */
export const fallsBefore = (wave: number) => Math.floor((wave - 1) / W.perFall)
/** Power at which a wave takes its normal time. */
export const needs = (wave: number) => W.needs * W.early ** (Math.min(wave, W.earlyTo) - 1) * W.grows ** Math.max(0, wave - W.earlyTo)
export const seconds = (wave: number, power: number) => Math.max(W.least, W.secs * (needs(wave) / power) ** W.steep) * (isBoss(wave) ? W.boss : 1)

/** to: the last wave he has been through before, known and fresh: how much faster those fall and how much longer new ones take. every: one wave in so many falls at once. rush: how many after a boss take half as long. cut: health bosses are missing. */
export interface Pace { to: number; known: number; fresh: number; every: number; rush: number; cut: number }
export const PLAIN: Pace = { to: 0, known: 1, fresh: 1, every: 0, rush: 0, cut: 0 }
/** How long a wave takes him, everything counted. It follows from the wave alone, so it does not matter how often anyone looks. */
export function lasts(wave: number, power: number, bossPower: number, p: Pace): number {
  const boss = isBoss(wave), t = seconds(wave, boss ? bossPower : power) * (wave < p.to ? 1 / p.known : p.fresh)
  if (boss) return t * (1 - p.cut)
  return p.every && wave % p.every === 0 ? Math.min(t, W.blow) : p.rush && wave > W.perBoss && (wave - 1) % W.perBoss < p.rush ? t / 2 : t
}

/** Fights for a stretch of time. Power against bosses can differ. */
export function fight(run: Run, secs: number, power: number, bossPower = power, pace: Pace = PLAIN): Run & { waves: number; bosses: number } {
  let { wave, part } = run, waves = 0, bosses = 0
  for (let i = 0; i < 20_000 && secs > 0; i++) {
    const t = lasts(wave, power, bossPower, pace), left = t * (1 - part)
    if (secs < left) { part += secs / t; break }
    secs -= left; part = 0; waves++; if (isBoss(wave)) bosses++; wave++
  }
  return { wave, part, waves, bosses }
}
