import { TUNING } from './tuning'
import type { Run } from './types'
import { by, type By } from './stances'

const W = TUNING.wave, D = TUNING.duel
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
export function lasts(wave: number, power: By, bossPower: By, p: Pace): number {
  const boss = isBoss(wave), t = seconds(wave, by(boss ? bossPower : power, wave)) * (wave < p.to ? 1 / p.known : p.fresh)
  if (boss) return t * (1 - p.cut)
  return p.every && wave % p.every === 0 ? Math.min(t, W.blow) : p.rush && wave > W.perBoss && (wave - 1) % W.perBoss < p.rush ? t / 2 : t
}

/** The Power against bosses it takes to beat this one. Wounds make it less. */
export const mustHave = (wave: number, part: number, p: Pace = PLAIN) => needs(wave) * (lasts(wave, 1, needs(wave), p) * Math.max(0, 1 - part) / D.hold) ** (1 / W.steep)
/** How long the fight goes on, and whether he wins it. */
const duel = ({ wave, part }: Run, all: By, p: Pace) => { const bossPower = by(all, wave), wins = bossPower >= mustHave(wave, part, p); return { wins, ends: wins ? Math.min(D.secs, lasts(wave, bossPower, bossPower, p) * (1 - part)) : D.falls } }

/**
 * Fights for a stretch of time. Power against bosses can differ, and so can Power in each stance: every wave is fought in the one it is weak to. alone: he fights by himself, so a boss can throw him back, and he returns to it as soon as he is strong enough.
 * Without it this is the push a habit gives: it wounds any boss, and carries him past one that falls.
 */
export function fight(run: Run, secs: number, power: By, bossPower: By = power, pace: Pace = PLAIN, alone = false): Run & { waves: number; bosses: number } {
  let { wave, part, f = 0, down = false } = run, waves = 0, bosses = 0
  const on = () => { if (isBoss(wave)) bosses++; waves++; wave++; part = f = 0; down = false }
  for (let i = 0; i < 20_000 && secs > 0; i++) {
    if (alone && isBoss(wave)) {
      const { wins, ends } = duel({ wave, part }, bossPower, pace)
      if (down && !wins) { f += secs; break }
      if (down) { down = false; f = 0 }
      if (f + secs < ends) { f += secs; break }
      secs -= Math.max(0, ends - f); f = 0; if (wins) on(); else down = true
      continue
    }
    const t = lasts(wave, power, bossPower, pace), left = t * (1 - part)
    if (secs < left) { part += secs / t; break }
    secs -= left; on()
  }
  return { wave, part, ...(f && { f }), ...(down && { down }), waves, bosses }
}
/** Where he is to be seen. Thrown back, he goes round and round in the waves before the boss. */
export function place(run: Run, power: By, p: Pace = PLAIN): { wave: number; part: number; boss: boolean } {
  if (!run.down) return { wave: run.wave, part: run.part, boss: isBoss(run.wave) }
  const first = run.wave - W.perBoss + 1, all = Array.from({ length: W.perBoss - 1 }, (_, i) => lasts(first + i, power, power, p)); let t = (run.f ?? 0) % all.reduce((a, b) => a + b, 0), i = 0
  while (i < all.length - 1 && t >= all[i]) t -= all[i++]
  return { wave: first + i, part: Math.min(1, t / all[i]), boss: false }
}
/** The health both have left in the middle of the fight. The closer it is, the closer it looks. */
export function health(run: Run, all: By, p: Pace = PLAIN): { you: number; foe: number } {
  const bossPower = by(all, run.wave), { wins, ends } = duel(run, bossPower, p), u = Math.min(1, (run.f ?? 0) / (ends || 1)), odds = bossPower / (mustHave(run.wave, run.part, p) || 1), foe = 1 - run.part
  return wins ? { you: 1 - u * .85 / odds, foe: foe * (1 - u) } : { you: 1 - u, foe: foe * (1 - u * .9 * odds) }
}
