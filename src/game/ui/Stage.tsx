import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { toast } from '../../components/ui'
import { Hint } from '../../components/Hint'
import { burst, punch } from '../../components/juice'
import { bossAt } from '../rules/game'
import { REALMS } from '../rules/items'
import { TUNING } from '../rules/tuning'
import { fallsBefore, isBoss } from '../rules/waves'
import type { Reward } from '../rules/types'
import { Bar, Chest, Coin, Count, PixelButton, realmStill, span, tint } from './bits'
import { layers } from './chest'
import { Rewards } from './Rewards'
import { markSeen, useArt, useToday, whileAway } from './useGame'
import { start, type Live, type Look, type Moment, type Size } from './live'
import { get } from '../../lib/store'
import { note } from '../../lib/freezes'
import { labelled } from '../../lib/lab'
import { tr, tx } from '../../lib/words'

// Which of today's habits have already had their moment on stage. Kept per device, so a gym session that synced while the app was shut still plays.
const SEEN = labelled('streakbound-cast')
const readSeen = (): string[] => { try { const x = JSON.parse(localStorage.getItem(SEEN) ?? ''); return x.d === today() ? x.ids : [] } catch { return [] } }
const saveSeen = (ids: string[]) => { try { localStorage.setItem(SEEN, JSON.stringify({ d: today(), ids })) } catch { /* only costs a repeat */ } }

/** The hero, fighting on his own. Finished habits fire their power here. Tapping the power opens the game, or explains it when the game is already open. */
export function Stage({ s, onPower, tip }: { s: State; onPower?: () => void; tip?: ReactNode }) {
  const { g, v, deeds } = useToday(s, true), art = useArt(), cv = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), fight = useRef<Live | null>(null), seen = useRef(true), level = useRef(v.level)
  const lvl = useRef<HTMLElement>(null), [list, setList] = useState<Reward[] | null>(null), [away, setAway] = useState(() => whileAway(s.game)), last = useRef({ wave: v.wave, climb: g.climb }), surge = useRef(false), quiet = useRef(false), covered = useRef(false), peek = useRef(() => {}), shown = useRef(v.realm)
  const still = !s.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches, realm = REALMS[v.realm]
  const say = (text: string, ...m: Moment | []) => { if (still || !seen.current) toast(text); else fight.current?.moment(...(m.length ? m : ['shout', text]) as Moment) }
  const look: Look = { realm: list ? shown.current : v.realm, tier: v.tier, might: v.power, moves: v.combos, gear: s.game.worn, race: s.game.race, sheet: v.sheet }

  useEffect(() => {
    markSeen(); const h = setInterval(() => { if (!document.hidden) markSeen() }, 10_000), flip = () => { if (document.hidden) return markSeen(); const r = whileAway(get().game); if (r) { quiet.current = true; setAway(r) } markSeen() }
    document.addEventListener('visibilitychange', flip); return () => { markSeen(); clearInterval(h); document.removeEventListener('visibilitychange', flip) }
  }, [])
  // The fight itself runs beside the page (live.ts). From here it is only told what changed.
  useEffect(() => {
    const el = cv.current; if (!el) return
    const size = (): Size => ({ w: el.clientWidth, h: el.clientHeight, d: devicePixelRatio || 1 }), f = fight.current = start(el, { look, size: size(), wave: [v.wave, v.part, v.boss], still }, () => {})
    let on = true; const see = peek.current = () => { const now = seen.current && !document.hidden && !covered.current; if (now !== on) f.see(on = now) }
    // Some WebViews say too late, or never, that the stage is on screen again. So it also looks for itself now and then, or the fight would rest in plain sight.
    const here = () => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight }, check = setInterval(() => { if (!document.hidden && seen.current !== here()) { note(`stage was taken for ${seen.current ? 'visible' : 'hidden'}`); seen.current = here() } see() }, 1000)
    const fit = new ResizeObserver(() => f.resize(size())), eye = new IntersectionObserver(e => { seen.current = e[e.length - 1].isIntersecting; see() }); fit.observe(el); eye.observe(el); document.addEventListener('visibilitychange', see)
    return () => { clearInterval(check); fit.disconnect(); eye.disconnect(); document.removeEventListener('visibilitychange', see); fight.current = null; f.stop() }
  }, [still, s.game.race])
  // Chests open over the whole screen, so the fight behind them can rest.
  useEffect(() => { covered.current = !!list; peek.current() }, [list])
  // A chest that waits to be opened is fetched ahead, or it would fall in unseen.
  const waiting = [...new Set(v.rewards.map(r => r.grade))].join(); useEffect(() => { if (waiting) for (const g of waiting.split(',')) layers(g as Reward['grade']).catch(() => {}) }, [waiting])
  // The scenery waits while rewards are open, so the change is seen.
  useEffect(() => { shown.current = look.realm; fight.current?.look(look) }, [look.realm, v.tier, v.power, v.combos.length, s.game.worn])
  // The fight on screen follows the waves. A jump is announced: by a habit, or by a boss that falls.
  useEffect(() => {
    const f = fight.current, was = last.current, jump = g.climb === was.climb ? v.wave - was.wave : 0, fell = jump > 0 && fallsBefore(v.wave) > fallsBefore(was.wave); last.current = { wave: v.wave, climb: g.climb }
    f?.wave(v.wave, v.part, v.boss); if (!jump) return
    if (quiet.current) quiet.current = false
    else if (jump > 1 || surge.current) { surge.current = false; say(tr('+{n} wave|+{n} waves', { n: jump }), 'surge', jump) } else if (fell) { const name = bossAt(fallsBefore(v.wave)); say(tr('{foe} falls', { foe: name }), 'fell', name) } else if (jump > 0 && isBoss(v.wave - 1)) say(tr('{foe} retreats', { foe: v.foe }))
  }, [v.wave, v.part, v.boss])

  // Habits finished since we last looked. A level gained by them is announced right after.
  const done = deeds.filter(d => d.done).map(d => d.id).join()
  useEffect(() => {
    const had = readSeen(), fresh = deeds.filter(d => d.done && !had.includes(d.id)); saveSeen(done ? done.split(',') : []); if (fresh.length) surge.current = true
    for (const d of fresh) { const label = tr('{what} +{n} XP', { what: d.name, n: d.xp }); if (still || !seen.current) toast(label); else fight.current?.moment('cast', d.kind, label) }
  }, [done])
  useEffect(() => { if (v.level > level.current) { const text = tr('Level {n}', { n: v.level }); say(text, 'levelup', text); if (TUNING.tokens.some(l => l > level.current && l <= v.level)) toast(tr('You earned a change token')); punch(lvl.current, 1.4, 620); burst(lvl.current, { ring: true, n: 16, reach: 70 }) } level.current = v.level }, [v.level])

  const left = v.secs * (1 - v.part), step = (v.wave - 1) % TUNING.wave.perBoss, badge = <><b ref={lvl}>{v.level}</b><span><strong><Count to={v.power} bump /> <small>{tr('power')}</small></strong><Bar kind="xp" value={v.into} max={v.need} label={tr('Level progress')} /></span></>
  return <div className="game stage" ref={box} style={tint(art, v.realm)}>
    <img className="still" src={realmStill(v.realm)} alt="" />
    <div className="live" ref={cv} role="img" aria-label={tr('Your hero fighting through {realm}', { realm: realm.name })} />
    <div className="hud">
      {tip ? <Hint className="lvl" say={tr('Level {n}, {power} power', { n: v.level, power: v.power })} title={tr('Where power comes from')} tip={tip}>{badge}</Hint> : <button className="lvl" onClick={onPower} aria-label={tr('Level {n}, {power} power', { n: v.level, power: v.power })}>{badge}</button>}
      <span className="purse"><Coin /><Count to={Math.floor(g.gold)} bump /></span>
      <div className="foe" aria-label={v.boss ? tr('Wave {n}, {foe}, about {time} to go', { n: v.wave, foe: v.foe, time: span(left) }) : tr('Wave {n}, boss at wave {boss}', { n: v.wave, boss: Math.ceil(v.wave / TUNING.wave.perBoss) * TUNING.wave.perBoss })}>
        <span>{v.boss ? <><small>{tr('Wave {n}', { n: v.wave })}</small>{v.foe}</> : tx('Wave {n}', { n: <Count key="n" to={v.wave} /> })}</span>
        {v.boss ? <Bar kind="boss" value={1 - v.part} max={1} label={tr('Strength left in {foe}', { foe: v.foe })} /> : <span className="pips" aria-hidden>{Array.from({ length: TUNING.wave.perBoss }, (_, i) => <i key={i} className={(i === TUNING.wave.perBoss - 1 ? 'end' : '') + (i < step ? ' full' : '')}><b style={{ transform: `translateX(${(i < step ? 0 : i === step ? v.part - 1 : -1) * 100}%)` }} /></i>)}</span>}
        <span className="left">{span(left)}</span>
      </div>
    </div>
    {away && !list ? <div className="away" role="status">
      <h3>{tr('While you were away')}</h3>
      <p>{[away.waves ? tr('{n} wave cleared|{n} waves cleared', { n: away.waves }) : tr('Still on the same wave'), away.bosses && tr('{n} boss beaten|{n} bosses beaten', { n: away.bosses })].filter(Boolean).join(', ')}</p>
      <p><Coin />{tr('{gold} in {time}', { gold: away.gold, time: span(away.hours * 3600) })}</p>
      <PixelButton main onClick={() => setAway(null)}>{tr('Carry on')}</PixelButton>
    </div> : <div className="prow acts">
      {v.rewards.length > 0 && <PixelButton main onClick={() => setList(v.rewards)} label={v.rewards.length > 1 ? tr('Open {n} chest|Open {n} chests', { n: v.rewards.length }) : tr('Open chest')}><Chest grade={v.rewards[0].grade} size={26} />{v.rewards.length > 1 ? tr('Open {n} chest|Open {n} chests', { n: v.rewards.length }) : tr('Open chest')}</PixelButton>}
    </div>}
    {list && <Rewards s={s} list={list} realm={v.realm} picture={realmStill(v.realm)} onClose={() => setList(null)} />}
  </div>
}
