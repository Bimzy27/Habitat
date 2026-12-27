import { useEffect, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { today } from '../../lib/dates'
import { toast } from '../../components/ui'
import { burst, punch } from '../../components/juice'
import type { Fight } from '../art/index.js'
import { bossAt } from '../rules/game'
import { REALMS } from '../rules/items'
import { TUNING } from '../rules/tuning'
import { fallsBefore, isBoss } from '../rules/waves'
import type { Reward } from '../rules/types'
import { Bar, Chest, Coin, Count, PixelButton, span, tint } from './bits'
import { Rewards } from './Rewards'
import { markSeen, useArt, useToday, whileAway } from './useGame'
import { get } from '../../lib/store'

// Which of today's habits have already had their moment on stage. Kept per device, so a gym session that synced while the app was shut still plays.
const SEEN = 'habitat-cast'
const readSeen = (): string[] => { try { const x = JSON.parse(localStorage.getItem(SEEN) ?? ''); return x.d === today() ? x.ids : [] } catch { return [] } }
const saveSeen = (ids: string[]) => { try { localStorage.setItem(SEEN, JSON.stringify({ d: today(), ids })) } catch { /* only costs a repeat */ } }

/** The hero, fighting on his own. Finished habits fire their power here. */
export function Stage({ s, go }: { s: State; go?: Go }) {
  const { g, v, deeds } = useToday(s, true), art = useArt(), cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), fight = useRef<Fight | null>(null), seen = useRef(true), level = useRef(v.level), queue = useRef<(() => void)[]>([])
  const lvl = useRef<HTMLElement>(null), [list, setList] = useState<Reward[] | null>(null), [away, setAway] = useState(() => whileAway(s.game)), last = useRef({ wave: v.wave, climb: g.climb }), surge = useRef(false), quiet = useRef(false)
  const still = !s.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches, realm = REALMS[v.realm]
  const say = (text: string, show: (f: Fight) => void = f => f.shout(text)) => { if (still || !seen.current) toast(text); else queue.current.push(() => { if (fight.current) show(fight.current) }) }

  useEffect(() => {
    markSeen(); const h = setInterval(() => { if (!document.hidden) markSeen() }, 10_000), flip = () => { if (document.hidden) return markSeen(); const r = whileAway(get().game); if (r) { quiet.current = true; setAway(r) } markSeen() }
    document.addEventListener('visibilitychange', flip); return () => { markSeen(); clearInterval(h); document.removeEventListener('visibilitychange', flip) }
  }, [])
  useEffect(() => {
    if (!art || !cv.current) return
    const f = fight.current = new art.Fight(cv.current, { app: true, realm: v.realm, tier: v.tier, might: v.power, moves: v.combos, gear: s.game.worn }); f.on(v.wave, v.part, v.boss); (window as unknown as { hero?: Fight }).hero = import.meta.env.DEV ? f : undefined
    for (let i = 0; i < 30; i++) f.step(1 / 60); f.draw()
    const size = new ResizeObserver(() => { f.resize(); f.draw() }), eye = new IntersectionObserver(e => { seen.current = e[e.length - 1].isIntersecting }); size.observe(cv.current); eye.observe(cv.current)
    if (still) return () => { size.disconnect(); eye.disconnect(); fight.current = null; f.dispose() }
    const cvs = cv.current; for (const n of ['contextlost', 'contextrestored']) cvs.addEventListener(n, () => console.log('DIAG ' + n + ' ' + Math.round(performance.now())))
    let shown = 0; const peek = setInterval(() => { try { const t = document.createElement('canvas'); t.width = t.height = 8; const q = t.getContext('2d', { willReadFrequently: true })!; q.drawImage(cvs, 0, 0, 8, 8); const d = q.getImageData(0, 0, 8, 8).data; let s = 0; for (let i = 0; i < 256; i += 4) s += d[i] + d[i + 1] + d[i + 2]; console.log('DIAG peek ' + JSON.stringify({ t: Math.round(performance.now()), s, a: d[3], w: cvs.width, h: cvs.height, lite: f.lite, dpr: f.maxDpr, slow: Math.round(slow), frames: shown, ft: Math.round((f as unknown as { t: number }).t * 10) / 10, seen: seen.current, hid: document.hidden })) } catch (x) { console.log('DIAG peek failed ' + x) } }, 3000); setTimeout(() => clearInterval(peek), 90000)
    let id = 0, last = performance.now(), slow = 12, eased = last, wait = 0, busy = 0, rest = 30
    const tick = (t: number) => {
      id = requestAnimationFrame(tick); if (document.hidden || !seen.current) { last = t; return }
      if (wait <= 0 && queue.current.length && !f.wipe) { queue.current.shift()!(); wait = 1.25; busy = 3 }
      // Half speed drawing while nothing special happens saves battery.
      const gap = t - last; if (busy <= 0 && gap < rest || gap < rest - 30) return
      shown++; last = t; wait -= gap / 1000; busy -= gap / 1000; const from = performance.now(); f.step(Math.min(1 / 20, gap / 1000)); f.draw(); slow = slow * .95 + (performance.now() - from) * .05
      // Too slow: first drop the glow, then a little sharpness, then the frame rate. Never so coarse that edges look blocky.
      if (slow > 18 && t - eased > 2500) { if (!f.lite) f.lite = true; else if ((f.maxDpr ?? 2) > 1.5 && devicePixelRatio > 1.5) { f.maxDpr = 1.5; f.resize() } else if (slow > 24) rest = 62; eased = t; slow = 12 }
    }
    id = requestAnimationFrame(tick); return () => { cancelAnimationFrame(id); size.disconnect(); eye.disconnect(); fight.current = null; f.dispose() }
  }, [art, still])
  useEffect(() => { const f = fight.current; if (!f) return; f.tier = v.tier; f.might = v.power; f.moves = v.combos; f.gear = s.game.worn; if (still) f.draw() }, [v.tier, v.power, v.combos.length, s.game.worn])
  // The fight on screen follows the waves. A jump is announced: by a habit, or by a boss that falls.
  useEffect(() => {
    const f = fight.current, was = last.current, jump = g.climb === was.climb ? v.wave - was.wave : 0, fell = jump > 0 && fallsBefore(v.wave) > fallsBefore(was.wave); last.current = { wave: v.wave, climb: g.climb }
    f?.on(v.wave, v.part, v.boss); if (!jump) return
    if (still) f?.draw()
    if (quiet.current) quiet.current = false
    else if (jump > 1 || surge.current) { surge.current = false; say(`+${jump} wave${jump > 1 ? 's' : ''}`, f => f.surge(jump)) } else if (fell) { const name = bossAt(fallsBefore(v.wave)); say(`${name} falls`, f => f.fell(name)) } else if (jump > 0 && isBoss(v.wave - 1)) say(`${v.foe} retreats`)
  }, [v.wave, v.part, v.boss, art])
  useEffect(() => { const f = fight.current; if (!f || list || f.realm === v.realm) return; if (still) { f.realm = v.realm; f.draw(); return } const h = setTimeout(() => f.go(v.realm), (f.won ?? 0) > 0 ? 1700 : 0); return () => clearTimeout(h) }, [v.realm, list, art])

  // Habits finished since we last looked. A level gained by them is announced right after.
  const done = deeds.filter(d => d.done).map(d => d.id).join()
  useEffect(() => {
    const had = readSeen(), fresh = deeds.filter(d => d.done && !had.includes(d.id)); saveSeen(done ? done.split(',') : []); if (fresh.length) surge.current = true
    for (const d of fresh) { const label = `${d.name} +${d.xp} XP`; if (still || !seen.current) toast(label); else queue.current.push(() => fight.current?.cast(d.kind, label)) }
  }, [done])
  useEffect(() => { if (v.level > level.current) { const text = `Level ${v.level}`; say(text, f => f.levelup(text)); punch(lvl.current, 1.4, 620); burst(lvl.current, { ring: true, n: 16, reach: 70 }) } level.current = v.level }, [v.level])

  const left = v.secs * (1 - v.part), step = (v.wave - 1) % TUNING.wave.perBoss, todo = Object.values(v.ready).some(Boolean)
  return <div className="game stage" ref={box} style={tint(art, v.realm)}>
    <canvas ref={cv} role="img" aria-label={`Your hero fighting through ${realm.name}`} />
    <div className="hud">
      <button className="lvl" onClick={() => go?.('hero')} disabled={!go} aria-label={`Level ${v.level}, ${v.power} power`}><b ref={lvl}>{v.level}</b><span><strong><Count to={v.power} bump /> <small>power</small></strong><Bar kind="xp" value={v.into} max={v.need} label="Level progress" /></span></button>
      <span className="purse"><Coin /><Count to={Math.floor(g.gold)} bump /></span>
      <div className="foe" aria-label={v.boss ? `Wave ${v.wave}, ${v.foe}, about ${span(left)} to go` : `Wave ${v.wave}, boss at wave ${Math.ceil(v.wave / TUNING.wave.perBoss) * TUNING.wave.perBoss}`}>
        <span>{v.boss ? <><small>Wave {v.wave}</small>{v.foe}</> : <>Wave <Count to={v.wave} /></>}</span>
        {v.boss ? <Bar kind="boss" value={1 - v.part} max={1} label={`Strength left in ${v.foe}`} /> : <span className="pips" aria-hidden>{Array.from({ length: TUNING.wave.perBoss }, (_, i) => <i key={i} className={(i === TUNING.wave.perBoss - 1 ? 'end' : '') + (i < step ? ' full' : '')}><b style={{ transform: `translateX(${(i < step ? 0 : i === step ? v.part - 1 : -1) * 100}%)` }} /></i>)}</span>}
        <span className="left">{span(left)}</span>
      </div>
    </div>
    {away && !list ? <div className="away" role="status">
      <h3>While you were away</h3>
      <p>{away.waves ? `${away.waves} wave${away.waves > 1 ? 's' : ''} cleared` : 'Still on the same wave'}{away.bosses ? `, ${away.bosses} boss${away.bosses > 1 ? 'es' : ''} beaten` : ''}</p>
      <p><Coin />{away.gold.toLocaleString()} in {span(away.hours * 3600)}</p>
      <PixelButton main onClick={() => setAway(null)}>Carry on</PixelButton>
    </div> : <div className="prow acts">
      {v.rewards.length > 0 && <PixelButton main onClick={() => setList(v.rewards)} label={v.rewards.length > 1 ? `Open ${v.rewards.length} chests` : 'Open chest'}><Chest grade={v.rewards[0].grade} size={26} />{v.rewards.length > 1 ? `Open ${v.rewards.length} chests` : 'Open chest'}</PixelButton>}
      {todo && go && <PixelButton main={!v.rewards.length} onClick={() => go('hero')}>Upgrade</PixelButton>}
    </div>}
    {list && <Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} />}
  </div>
}
