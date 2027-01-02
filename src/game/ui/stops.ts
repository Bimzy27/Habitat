import { useEffect, useMemo, useRef, useState } from 'react'
import { bossAt, view } from '../rules/game'
import { isBoss } from '../rules/waves'
import { TUNING as T } from '../rules/tuning'
import { covered, staging } from '../../lib/turn'
import { openNow, waveOf } from '../rules/unlocks'
import type { Game, Reward, View } from '../rules/types'

/**
 * A big push from a habit, shown in stops instead of one jump: at each boss that falls for good, at the very first one, and wherever something opens. The rules have long worked out
 * where it ends (`settle` in game.ts). This only plays the way there, five moments at most, and everything on the stage catches up with it. A tap goes straight to the end.
 */
export interface Stop { wave: number; fell: boolean; opens: string[] }
const MOST = 5, B = T.wave.perBoss, rank = (s: Stop) => s.wave === B ? 3 : s.opens.length ? 2 : 1
/** What is worth stopping at between two waves, reached for the first time. Whatever opens does so right behind a boss, so the two make one moment. */
export function stopsOn(g: Game, from: number, to: number): Stop[] {
  const ids = openNow(g), before = Math.max(0, ...g.tops), all: Stop[] = []
  for (let w = Math.ceil(from / B) * B; w < to; w += B) { const opens = w < before ? [] : ids.filter(id => !id.startsWith('drill-') && waveOf(id) > w && waveOf(id) <= w + B && waveOf(id) <= to), fell = w % T.wave.perFall === 0; if (w >= before && (w === B || fell || opens.length)) all.push({ wave: w, fell, opens }) }
  const keep = [...all].sort((a, b) => rank(b) - rank(a) || b.wave - a.wave).slice(0, MOST); return all.filter(s => keep.includes(s))
}
/** One picture of the way: where he is, how much the boss has left (nothing when there is none), what is said, and how long it stays. */
export interface Frame { wave: number; part: number; foe?: number; /** The one boss of this push whose fall is seen from close by. */ near?: boolean; says?: { what: 'retreats' | 'fell'; name: string } | { what: 'opens'; id: string }; ms: number }
export function framesOf(stops: Stop[], from: number): Frame[] {
  let at = from; const out: Frame[] = [], star = stops.findLastIndex(s => s.fell)
  for (const [n, s] of stops.entries()) {
    const ms = (slow: number, fast: number) => n ? fast : slow // the first one takes its time
    for (let i = 1; i <= 3; i++) { const wave = Math.round(at + (s.wave - at) * i / 3); if (!isBoss(wave) && wave > at) out.push({ wave, part: .5, ms: ms(190, 110) }) }
    for (let i = 0; i <= 7; i++) out.push({ wave: s.wave, part: 0, foe: 1 - i / 8, ms: n === star ? 280 : ms(280, 130) }) // whoever is seen from close by has to have come all the way
    out.push({ wave: s.wave + 1, part: 0, ...(n === star && { near: true }), says: { what: s.fell ? 'fell' : 'retreats', name: bossAt(Math.ceil(s.wave / T.wave.perFall)) }, ms: ms(1250, 950) })
    for (const id of s.opens) out.push({ wave: s.wave + 1, part: .3, says: { what: 'opens', id }, ms: ms(1150, 850) })
    at = s.wave + 1
  }
  return out
}
interface Run { frames: Frame[]; i: number; from: number; to: number; gold: number }
/** The hero as the stage shows him: as he is, or on the way there. can: whether anybody is looking. ready: the fight is on screen. busy: the stage plays something that goes first, such as the blow of the habit that began it. */
export function useStops(g: Game, v: View, streaks: Parameters<typeof view>[1], day: string, can: () => boolean, ready: boolean, busy: () => boolean) {
  const [mark, setMark] = useState({ wave: v.wave, climb: g.climb, start: g.start, gold: g.gold }), [run, setRun] = useState<Run | null>(null), same = mark.climb === g.climb && mark.start === g.start
  // Worked out while rendering, so the end is never seen before the way there.
  if (mark.wave !== v.wave || !same) {
    setMark({ wave: v.wave, climb: g.climb, start: g.start, gold: g.gold }); const more = same && v.wave - mark.wave > 2 && can() ? stopsOn(g, mark.wave, v.wave) : []
    if (!same) setRun(null)
    else if (run && more.length) setRun({ ...run, frames: [...run.frames, ...framesOf(more, run.frames[run.frames.length - 1].wave)], to: v.wave })
    else if (more.length) setRun({ frames: [{ wave: mark.wave, part: .5, ...(isBoss(mark.wave) && { part: 0, foe: .9 }), ms: 60 }, ...framesOf(more, mark.wave)], i: 0, from: mark.wave, to: v.wave, gold: mark.gold })
  }
  const end = useRef(() => {}); end.current = () => setRun(null); staging.on = !!run; useEffect(() => () => { staging.on = false }, [])
  const on = !!run; useEffect(() => { if (!on || ready) return; const h = setTimeout(() => end.current(), 9000); return () => clearTimeout(h) }, [on, ready]) // a fight that never comes up holds nothing back
  // A milestone that opens over it is seen first, and the push goes on behind it where it was.
  useEffect(() => { if (!run || !ready) return; let h: ReturnType<typeof setTimeout>, late = false; const on = () => { if (busy() || covered()) { late = true; h = setTimeout(on, 120); return } if (late) { late = false; h = setTimeout(on, 250); return } // whoever waited for the same moment goes first
    setRun(r => r && (can() && r.i + 1 < r.frames.length ? { ...r, i: r.i + 1 } : null)) }; h = setTimeout(on, run.frames[run.i].ms); return () => clearTimeout(h) }, [run?.i, on, ready])
  const f = run?.frames[run.i], shown = useMemo((): View => {
    if (!run || !f) return v
    const x = view({ ...g, run: { wave: f.wave, part: f.part } }, streaks, day), boss = f.foe !== undefined
    return { ...x, boss, at: { wave: f.wave, part: f.part }, down: false, duel: boss ? { you: .45 + .55 * f.foe!, foe: f.foe! } : null, rewards: x.rewards as Reward[] }
  }, [f, run ? 0 : v, g.loot, g.worn])
  const way = run && f ? Math.min(1, (f.wave - run.from) / Math.max(1, run.to - run.from)) : 1
  return { v: shown, frame: f ?? null, gold: run ? run.gold + Math.max(0, g.gold - run.gold) * way : g.gold, skip: run ? () => setRun(null) : null }
}
