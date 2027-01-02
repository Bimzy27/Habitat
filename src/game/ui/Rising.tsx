import { useEffect, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import { sfx } from '../../lib/sound'
import { touch } from '../../lib/touch'
import { num, tr } from '../../lib/words'
import { burst } from '../../components/juice'
import { onBack } from '../../components/ui'
import { chapterName } from '../rules/chapters'
import { REALMS } from '../rules/items'
import { lookOf } from '../rules/wardrobe'
import { ItemIcon, Portrait, realmStill } from './bits'
import './dungeons.css'
import './feel.css'

const LASTS = 2600, TURN = 1700
/** Setting out again: the realms fly past backwards, the wave runs down to where the climb begins, and the feathers come. Any tap ends it. It only shows what has happened already, and is left out for who wants less motion. */
export function Rising({ s, from, to, realm, feathers, climb, onDone }: { s: State; from: number; to: number; realm: number; feathers: number; climb: number; onDone: () => void }) {
  const box = useRef<HTMLDialogElement>(null), done = useRef(onDone), at = useRef(0), [u, setU] = useState(0); done.current = onDone
  useEffect(() => {
    const d = box.current!, t0 = performance.now(); let id = 0, lit = false; d.showModal(); sfx('surge'); const end = () => { if (at.current) return; at.current = 1; done.current() }
    const tick = () => { const t = performance.now() - t0; setU(Math.min(1, t / TURN)); if (t >= TURN && !lit) { lit = true; sfx('gate'); touch('proud'); burst(d.querySelector('.plumes'), { n: 24, reach: 130, ring: true }) } if (t >= LASTS) end(); else id = requestAnimationFrame(tick) }
    id = requestAnimationFrame(tick); const off = onBack(end); return () => { cancelAnimationFrame(id); off(); d.close() }
  }, [])
  const skip = () => { if (!at.current) { at.current = 1; done.current() } }, k = u * u * (3 - 2 * u), wave = Math.round(from + (to - from) * k), here = Math.max(0, Math.round(realm * (1 - k)))
  return <dialog ref={box} className="game delve ascent" aria-label={tr('Ascend')} onCancel={e => { e.preventDefault(); skip() }} onClick={skip}>
    {/* Each realm on the way lies over the one before, so the way back is seen. */}
    {REALMS.slice(0, realm + 1).map((_, i) => <img key={i} className="far" src={realmStill(i)} alt="" style={{ opacity: i === here ? .7 : 0 }} />)}<i className="shaft" style={{ opacity: k }} aria-hidden />
    <div className="in"><h2>{tr('Wave {n}', { n: wave })}</h2>
      <Portrait className="big-hero" worn={lookOf(s.game)} race={s.game.race} realm={realm} tier={0} motion={s.settings.motion} label={tr('Your hero')} cheer={u >= 1 ? 1 : 0} />
      <div className="plumes"><ItemIcon id="layer-feathers" size={54} /><b>+{num(Math.round(feathers * k))}</b></div><p style={{ opacity: u >= 1 ? 1 : 0 }}>{chapterName(climb)}</p></div></dialog>
}
