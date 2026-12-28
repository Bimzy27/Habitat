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

/** Fights for a stretch of time. Power against bosses can differ, and up to a wave he knows he can be faster. */
export function fight(run: Run, secs: number, power: number, bossPower = power, [to, by]: [number, number] = [0, 1]): Run & { waves: number; bosses: number } {
  let { wave, part } = run, waves = 0, bosses = 0
  for (let i = 0; i < 20_000 && secs > 0; i++) {
    const t = seconds(wave, isBoss(wave) ? bossPower : power) / (wave < to ? by : 1), left = t * (1 - part)
    if (secs < left) { part += secs / t; break }
    secs -= left; part = 0; waves++; if (isBoss(wave)) bosses++; wave++
  }
  return { wave, part, waves, bosses }
}
