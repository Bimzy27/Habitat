import { useEffect, useRef, type CSSProperties } from 'react'
import { realmStill, Safe } from '../game/ui/bits'
import { type Art, useArt } from '../game/ui/useGame'
import { room, useDesk } from '../lib/desk'

/** A realm as large as the window and sharp. The small stills of the realms are made for a phone. One that is on the page already is taken over instead of painted again. */
export async function scenery(art: Art, realm: number): Promise<HTMLCanvasElement> {
  const { w, h } = room(), W = Math.round(w), H = Math.round(h), there = [...document.querySelectorAll<HTMLCanvasElement>('canvas[data-world]')].find(x => x.dataset.world === String(realm) && x.width === W && x.height === H); if (there) return there
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; await art.backdrop(cv, realm, { s: h / 286 /* any smaller and the crowns of the trees end in a straight line */, feet: h * .9 }); return cv
}
/** Painted once for each size of the window and then left alone, so it costs nothing. */
function Painted({ realm, className }: { realm: number; className: string }) {
  const cv = useRef<HTMLCanvasElement>(null), art = useArt()
  useEffect(() => {
    const c = cv.current; if (!art || !c) return; let over = false, t = 0
    const paint = () => scenery(art, realm).then(own => { if (over || own === c) return; c.width = own.width; c.height = own.height; c.getContext('2d')!.drawImage(own, 0, 0); if (!own.isConnected) own.width = own.height = 0; c.dataset.world = String(realm) }, e => console.warn(e))
    const later = () => { clearTimeout(t); t = window.setTimeout(paint, 180) }; paint(); addEventListener('resize', later); return () => { over = true; clearTimeout(t); removeEventListener('resize', later) }
  }, [art, realm])
  return <canvas ref={cv} className={className} aria-hidden />
}
/** The realm behind everything, from one edge of the window to the other. */
export const World = ({ realm, className = 'world' }: { realm: number; className?: string }) => <Safe quiet><Painted realm={realm} className={className} /></Safe>
/** Behind a moment that takes the whole screen: painted for the window on a computer, the small still on a phone. */
export const Far = ({ realm, style }: { realm: number; style?: CSSProperties }) => useDesk() ? <World realm={realm} className="far" /> : <img className="far" src={realmStill(realm)} style={style} alt="" />
