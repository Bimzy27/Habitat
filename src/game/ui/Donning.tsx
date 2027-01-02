import { useEffect, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import { burst, flash, isStill } from '../../components/juice'
import { sfx } from '../../lib/sound'
import { touch } from '../../lib/touch'
import { tr } from '../../lib/words'
import { ITEM } from '../rules/items'
import type { ItemSlot, Look } from '../rules/types'
import type { StanceId } from '../rules/stances'
import { ItemIcon, Portrait, RARITY } from './bits'
import { useArt } from './useGame'
import './donning.css'
import { boxOf } from '../../lib/desk'

/** Where each thing sits on him, as a share of the picture from the top, and how far to the side. */
const SITS: Partial<Record<ItemSlot, [number, number]>> = { head: [.34, .5], neck: [.5, .5], shoulder: [.5, .44], back: [.56, .4], body: [.58, .5], hands: [.66, .58], wrist: [.63, .56], waist: [.68, .5], legs: [.76, .5], feet: [.85, .5] }
const FLY = 460, GAP = 190, STAYS = 1150 // how long a piece flies, how long after each other they set off, and how long he is looked at
/** He puts on what was just found, large and from close by: each piece leaps from its place in the list onto him. It is worn already, this only shows it, and a tap ends it. from: where the pictures of the pieces stand, in the same order. was and now: what he had on, and what he has on. */
export function Donning({ s, items, from, was, now, stance, realm, tier, onEnd }: { s: State; items: string[]; from: (DOMRect | undefined)[]; was: Look; now: Look; stance?: StanceId; realm: number; tier: number; onEnd: () => void }) {
  const box = useRef<HTMLDivElement>(null), art = useArt(), [on, setOn] = useState(false), end = useRef(onEnd); end.current = onEnd
  useEffect(() => {
    if (!art) return; const el = box.current!, hero = el.querySelector('canvas')!, flying = [...el.querySelectorAll<HTMLElement>('.flies')]; let over = false; const t: number[] = [], run = () => {
      if (over) return; const o = boxOf(el), h = boxOf(hero)
      flying.forEach((e, i) => {
        const a = from[i], [y, x] = SITS[ITEM[items[i]].slot as ItemSlot] ?? [.6, .62], x1 = h.left - o.left + h.width * x, y1 = h.top - o.top + h.height * y, x0 = a ? a.left - o.left + a.width / 2 : x1, y0 = a ? a.top - o.top + a.height / 2 : -60
        e.animate([{ transform: `translate(${x0}px, ${y0}px) scale(.9)`, opacity: 1, easing: 'cubic-bezier(.2, .7, .4, 1)' }, { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 46}px) rotate(-10deg) scale(1.35)`, opacity: 1, offset: .5, easing: 'cubic-bezier(.6, 0, .9, .5)' }, { transform: `translate(${x1}px, ${y1}px) rotate(4deg) scale(.5)`, opacity: 1, offset: .98 }, { transform: `translate(${x1}px, ${y1}px) scale(.4)`, opacity: 0 }], { duration: FLY, delay: i * GAP, fill: 'both' })
        t.push(window.setTimeout(() => { burst(e, { colors: [RARITY[ITEM[items[i]].rarity].color, '#ffd45c', '#ffffff'], n: 14, reach: 90, size: 20 }); flash(hero, 420); if (i === flying.length - 1) { setOn(true); sfx('equip'); touch('heavy') } }, FLY + i * GAP - 20))
      }); t.push(window.setTimeout(() => end.current(), FLY + (flying.length - 1) * GAP + STAYS))
    }
    // His new clothes are there before the first piece lands, or he would stand there bare for a moment.
    Promise.race([art.dress(s.game.race, now), new Promise(r => setTimeout(r, 700))]).then(run, run); return () => { over = true; t.forEach(clearTimeout) }
  }, [art])
  return <div className="donning" ref={box} onClick={onEnd} aria-hidden>
    <Portrait worn={on ? now : was} stance={stance} race={s.game.race} realm={realm} tier={tier} motion={s.settings.motion} label={tr('Your hero in current gear')} cheer={+on} />
    {items.map(id => <span key={id} className="flies"><ItemIcon id={id} size={110} /></span>)}
  </div>
}
/** Whether there is anything to see: not with less motion. */
export const dons = () => !isStill()
