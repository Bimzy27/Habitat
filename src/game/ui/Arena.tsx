import { useEffect, useRef } from 'react'
import { lookOf } from '../rules/wardrobe'
import type { Rival } from '../rules/rivals'
import type { State } from '../../lib/types'
import { isStill } from '../../components/juice'
import type { View } from '../rules/types'
import { each, held } from '../rules/stances'
import { start, type Live, type Size } from './live'
import { fine } from '../../lib/desk'

export interface Hit { text: string; top: boolean }
const PATIENCE = 5000, LONGEST = 24_000 // ms: how long it may take to appear, and to be over. A run always ends, whatever happens to the pictures.
/**
 * The fight at the end of a dungeon (art/duel.js). It is there, unseen, from the first room on, so the painter has his poses ready when it begins.
 * rival: a champion of the other side stands there in place of the boss. hits: the blows of this run once it is worked out. over: it is won, or somebody would not wait. onHit tells that a blow landed, onOver that the boss lies there.
 */
export function Arena({ s, v, realm, rival, label, hits, over, at, top, onHit, onOver }: { s: State; v: View; realm: number; rival?: Rival; label: string; hits: Hit[] | null; over: boolean; at: number; top: number; onHit: (n: number) => void; onOver: () => void }) {
  const box = useRef<HTMLDivElement>(null), live = useRef<Live | null>(null), say = useRef({ onHit, onOver, over }), up = useRef(false), wants = useRef<() => void>(() => {}); say.current = { onHit, onOver, over }
  useEffect(() => {
    const el = box.current; if (!el) return; const size = (): Size => ({ w: el.clientWidth, h: el.clientHeight, d: Math.min(fine(), 1000 / (el.clientHeight || 1)) }) // on a computer it fills the window, and has to stay quick there
    const look = { realm, tier: v.tier, might: v.power, moves: v.combos, kits: each(x => ({ gear: held(lookOf(s.game), x.id), sheet: v.stances[x.id].sheet, spells: [] })), race: s.game.race, ...(rival && { champ: { race: rival.race, gear: rival.worn } }) }
    const f = live.current = start(el, { look, size: size(), wave: [1, 0, true], still: isStill(), duel: true }, () => {
      // Said twice, the fight had to move to the page and lost its place. Then the result comes at once.
      if (up.current) { f.act('skip'); if (begun.current) say.current.onOver(); return } up.current = true; wants.current()
    }, what => { if (what === 'over') say.current.onOver(); else say.current.onHit(+what.split(' ')[1] + 1) })
    const fit = new ResizeObserver(() => f.resize(size())), see = () => f.see(!document.hidden); fit.observe(el); document.addEventListener('visibilitychange', see)
    return () => { fit.disconnect(); document.removeEventListener('visibilitychange', see); f.stop(); live.current = null }
  }, [])
  const begun = useRef(false)
  useEffect(() => {
    if (!hits) return; const go = wants.current = () => { if (begun.current) return; begun.current = true; if (say.current.over) live.current?.act('skip'); else live.current?.act('begin', hits) }; if (up.current) go(); if (say.current.over) return
    const slow = setTimeout(() => { if (!up.current) say.current.onOver() }, PATIENCE), last = setTimeout(() => say.current.onOver(), LONGEST); return () => { clearTimeout(slow); clearTimeout(last) }
  }, [hits])
  useEffect(() => { if (over && up.current) live.current?.act('skip') }, [over])
  return <div className="bout" role="img" aria-label={label} ref={box} data-blow={at} style={{ top }} />
}
