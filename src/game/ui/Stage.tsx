import { useEffect, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { today } from '../../lib/dates'
import { toast } from '../../components/ui'
import type { Fight } from '../art/index.js'
import { bossReward, collect, idleGold } from '../rules/game'
import { REALMS } from '../rules/items'
import type { Reward } from '../rules/types'
import { Bar, Chest, Coin, PixelButton, tint } from './bits'
import { Rewards } from './Rewards'
import { play, useArt, useToday } from './useGame'

// Which of today's habits have already had their moment on stage. Kept per device, so a gym session that synced while the app was shut still plays.
const SEEN = 'habitat-cast'
const readSeen = (): string[] => { try { const x = JSON.parse(localStorage.getItem(SEEN) ?? ''); return x.d === today() ? x.ids : [] } catch { return [] } }
const saveSeen = (ids: string[]) => { try { localStorage.setItem(SEEN, JSON.stringify({ d: today(), ids })) } catch { /* only costs a repeat */ } }

/** The hero, fighting on his own. Finished habits fire their power here. */
export function Stage({ s, go }: { s: State; go?: Go }) {
  const { v, deeds } = useToday(s), art = useArt(), cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), fight = useRef<Fight | null>(null), seen = useRef(true), level = useRef(v.level), queue = useRef<(() => void)[]>([])
  const [list, setList] = useState<Reward[] | null>(null), [duel, setDuel] = useState(false), [now, setNow] = useState(Date.now())
  const still = !s.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches, realm = REALMS[v.realm], gold = idleGold(s.game, v, now)

  useEffect(() => { const h = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(h) }, [])
  useEffect(() => {
    if (!art || !cv.current) return
    const f = fight.current = new art.Fight(cv.current, { app: true, realm: v.realm, tier: v.tier, might: v.power, moves: v.combos, style: s.game.look, gear: s.game.worn }); (window as unknown as { hero?: Fight }).hero = import.meta.env.DEV ? f : undefined
    for (let i = 0; i < 30; i++) f.step(1 / 60); f.draw()
    const size = new ResizeObserver(() => { f.resize(); f.draw() }), eye = new IntersectionObserver(e => { seen.current = e[e.length - 1].isIntersecting }); size.observe(cv.current); eye.observe(cv.current)
    if (still) return () => { size.disconnect(); eye.disconnect(); fight.current = null }
    let id = 0, last = performance.now(), slow = 12, eased = last, wait = 0, busy = 0, rest = 30
    const tick = (t: number) => {
      id = requestAnimationFrame(tick); if (document.hidden || !seen.current) { last = t; return }
      if (wait <= 0 && queue.current.length && !f.fighting) { queue.current.shift()!(); wait = 1.25; busy = 3 }
      // Half speed drawing while nothing special happens saves battery.
      const gap = t - last; if (busy <= 0 && !f.fighting && gap < rest || gap < rest - 30) return
      last = t; wait -= gap / 1000; busy -= gap / 1000; const from = performance.now(); f.step(Math.min(1 / 20, gap / 1000)); f.draw(); slow = slow * .95 + (performance.now() - from) * .05
      if (slow > 18 && (f.maxDpr ?? 3) > 1 && t - eased > 2500) { f.maxDpr = Math.max(1, Math.min(f.maxDpr ?? 3, devicePixelRatio || 1) - .5); f.lite = f.maxDpr < 1.5; f.resize(); eased = t; slow = 12 } else if (slow > 24 && t - eased > 2500) { rest = 62; eased = t }
    }
    id = requestAnimationFrame(tick); return () => { cancelAnimationFrame(id); size.disconnect(); eye.disconnect(); fight.current = null }
  }, [art, still])
  useEffect(() => { const f = fight.current; if (!f) return; f.tier = v.tier; f.might = v.power; f.moves = v.combos; f.style = s.game.look; f.gear = s.game.worn; if (still) f.draw() }, [v.tier, v.power, v.combos.length, s.game.look, s.game.worn])
  useEffect(() => { const f = fight.current; if (!f || list || duel || f.realm === v.realm) return; if (still) { f.realm = v.realm; f.draw() } else f.go(v.realm) }, [v.realm, list, duel, art])

  // Habits finished since we last looked. A level gained by them is announced right after.
  const done = deeds.filter(d => d.done).map(d => d.id).join()
  useEffect(() => {
    const had = readSeen(), fresh = deeds.filter(d => d.done && !had.includes(d.id)); saveSeen(done ? done.split(',') : [])
    for (const d of fresh) { const label = `${d.name} +${d.xp} XP`; if (still || !seen.current) toast(label); else queue.current.push(() => fight.current?.cast(d.kind, label)) }
  }, [done])
  useEffect(() => {
    if (v.level > level.current) { if (still || !seen.current) toast(`Level ${v.level}`); else queue.current.push(() => fight.current?.shout(`Level ${v.level}`)) } level.current = v.level
  }, [v.level])

  const reward = bossReward(v.round), end = () => { setDuel(false); setList([reward]) }
  const start = () => { const f = fight.current; if (still || !f) return end(); setDuel(true); box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); f.onwin = () => { f.onwin = undefined; end() }; f.duel() }
  return <div className="game stage" ref={box} style={tint(art, v.realm)}>
    <canvas ref={cv} role="img" aria-label={`Your hero fighting through ${realm.name}`} />
    {!duel && <div className="hud">
      <button className="lvl" onClick={() => go?.('hero')} disabled={!go} aria-label={`Level ${v.level}, ${v.into} of ${v.need} XP`}><b>{v.level}</b><span><Bar kind="xp" value={v.into} max={v.need} label="Level progress" />{v.power} power</span></button>
      <span className="purse"><Coin />{s.game.gold.toLocaleString()}</span>
      <div className="foe"><span>{realm.boss}</span><Bar kind="boss" value={v.boss.hp} max={v.boss.max} label={`Strength left in ${realm.boss}`} /></div>
    </div>}
    {!duel && <div className="prow acts">
      {v.boss.ready && <PixelButton main onClick={start}>Fight {realm.boss}</PixelButton>}
      {v.rewards.length > 0 && <PixelButton main={!v.boss.ready} onClick={() => setList(v.rewards)} label={v.rewards.length > 1 ? `Open ${v.rewards.length} chests` : 'Open chest'}><Chest grade={v.rewards[0].grade} size={26} />{v.boss.ready ? v.rewards.length : v.rewards.length > 1 ? `Open ${v.rewards.length} chests` : 'Open chest'}</PixelButton>}
      {gold >= 5 && !(v.boss.ready && v.rewards.length) && <PixelButton onClick={() => { play(g => collect(g, v, Date.now())); setNow(Date.now()) }}><Coin />Collect {gold}</PixelButton>}
    </div>}
    {list && <Rewards s={s} list={list} realm={v.realm} onClose={() => setList(null)} />}
  </div>
}
