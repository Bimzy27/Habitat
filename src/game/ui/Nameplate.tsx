import { useEffect, useRef } from 'react'
import { STARTER } from '../rules/items'
import { bornAs, RACES, raceOf, SIDES, type RaceId, type Side } from '../rules/races'
import type { As, Look } from '../rules/types'
import type { Player } from '../rules/standing'
import type { Sort } from '../../lib/ranks'
import { sigilName } from '../rules/weekly'
import { frameName } from '../rules/war'
import { ItemIcon } from './bits'
import { Seal, sealSays } from './Seal'
import { type Art, loadArt, useArt } from './useGame'
import { num, short, spell, tr } from '../../lib/words'

const FILES = import.meta.glob<string>('../../assets/factions/*.webp', { eager: true, import: 'default', query: '?url' })
export const file = (name: string) => FILES[`../../assets/factions/${name}.webp`]
/** The emblem of each side: a greatsword in an unbroken chain, and a horned war skull over two axes. Small ones are drawings of their own, with only what can still be seen at that size. */
export const Crest = ({ side, size = 28 }: { side: Side; size?: number }) => <img className="crest" src={file(`${size > 32 ? 'crest' : 'mark'}-${side}`)} width={size} height={size} alt="" aria-hidden draggable={false} />
/** The war banner of each side: whole blue cloth on steel, torn red hide on bone. */
export const Banner = ({ side, className = '' }: { side: Side; className?: string }) => <img className={`warflag ${className}`} src={file(`banner-${side}`)} alt="" aria-hidden draggable={false} />
/** What a side stands for, on a tap on its banner. */
export const Oath = ({ side }: { side: Side }) => { const x = SIDES[side]; return <div className={'oath ' + side}><Banner side={side} /><div><b>{x.motto}</b><p>{x.mark}</p><p>{x.about}</p><strong>{x.cry}</strong></div></div> }
export const Flame = () => <svg className="mark" width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M12 23c-5 0-8.500-3.200-8.500-8 0-4 2.500-6.500 4-9 .600 1.700 1.200 2.600 2.300 3.200C10 6 11 3.500 13.500 1c.300 3.500 2 5 3.800 7.200C19 10.300 20.500 12.300 20.500 15c0 4.800-3.500 8-8.500 8z" fill="#ff8a2b" /><path d="M12 21c-2.600 0-4.300-1.600-4.300-4 0-2.200 1.600-3.600 2.600-5.300.700 1.200 1.300 1.800 2.200 2.300.200-1.200.600-2 1.300-2.800 1 1.700 2.500 3.300 2.500 5.800 0 2.400-1.700 4-4.300 4z" fill="#ffe08a" /></svg>
export const Bolt = () => <svg className="mark" width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M3 21l3.200-1 1.800 1.500L10 19l-2-2L19.500 6.500 21 2l-4.500 1.500L6 14.500l-2-2L1.800 15 3.500 17z" fill="#ffd45c" stroke="#7a4d0c" strokeWidth="1.6" strokeLinejoin="round" /><path d="M7 16L18.500 5" stroke="#fff6d2" strokeWidth="1.800" /></svg>

const METAL: Record<string, [string, string, string]> = { '': ['#7d8798', '#525b6c', '#a3adbd'], 7: ['#d6deec', '#8b97ae', '#ffffff'], 30: ['#2fd6c3', '#0f7f78', '#a8fff2'], 100: ['#ffd45c', '#b5741a', '#fff3c0'] }
/** Two joined links, the sign of a shared oath (rules/bond.ts): steel after a week, teal after a month, gold after a hundred days, and grey iron for a chain that is cold. */
export const Joined = ({ at, size = 24 }: { at: string; size?: number }) => { const [a, b, c] = METAL[at] ?? METAL['']
  const ring = (x: number, y: number, tone: string) => <g><path d={`M${x + 3} ${y}h7l3 3v4l-3 3h-7l-3-3v-4z`} fill="none" stroke="#0b0814" strokeWidth="6" strokeLinejoin="bevel" /><path d={`M${x + 3} ${y}h7l3 3v4l-3 3h-7l-3-3v-4z`} fill="none" stroke={tone} strokeWidth="3" strokeLinejoin="bevel" /><path d={`M${x + 3.500} ${y - .7}h6`} stroke={c} strokeWidth="1.200" /></g>
  return <svg className="joined" width={size} height={size} viewBox="0 0 32 24" aria-hidden>{ring(3, 7, a)}{ring(16, 7, at === '' ? a : b)}<path d="M13 7l3 3v2" fill="none" stroke="#0b0814" strokeWidth="5.500" /><path d="M12.500 7h.500l3 3v2.500" fill="none" stroke={a} strokeWidth="3" strokeLinejoin="bevel" /></svg> }

/** Zoom and where the head is, for each people. */
const HEAD: Record<RaceId, [number, number, number]> = { human: [6.6, 0, -62], dwarf: [6.6, 0, -55], elf: [6.2, -1, -64], orc: [5.6, 0, -66], goblin: [6.6, 2, -49], ogre: [6.2, 0, -62], stoneborn: [6.6, 1, -62], whisker: [6.8, 0, -50], thornwood: [7, 0, -80], minotaur: [5.8, 3, -64], troll: [6.6, 10, -62], hollow: [7.2, 2, -64] }
/** What can be seen of an outfit in a picture this close. The rest is left out, so a row fetches and keeps less. Weapons stay out: they are held upright beside the face and would crowd it. */
const BUST = ['head', 'shoulder', 'body', 'neck', 'back', 'wrist', 'hands'] as const
type Bust = Pick<Look, typeof BUST[number] | 'as'>
const bustOf = (race: RaceId, worn: Look): Bust => ({ as: worn.as ?? bornAs(race), ...Object.fromEntries(BUST.flatMap(s => worn[s] ? [[s, worn[s]]] : [])) })
const faces = new Map<string, Promise<HTMLCanvasElement>>(), PX = 132, KEPT = 120
/** How much further away a whole outfit is seen from than a bare head, so that horns, shoulders and the chest are in the picture, and how far down it looks. */
const BACK = .72, DOWN = 2
/** He holds a dagger, out of sight, because with one his arms hang down and leave his chest free. */
const REST = 'da-shiv'
async function draw(art: Art, race: RaceId, worn: Bust, geared: boolean) {
  const [z, x, y] = HEAD[race]; await art.dress(race, worn); const big = document.createElement('canvas'); big.width = big.height = PX * 2; const f = art.stand(big, { worn: geared ? { ...worn, weapon: REST } : worn, race, realm: 0, tier: 1, shot: geared ? [z * BACK, x, y + DOWN] : [z, x, y] })
  const c = document.createElement('canvas'); c.width = c.height = PX; c.getContext('2d')!.drawImage(big, 0, 0, PX, PX); f.dispose(); big.width = big.height = 0; return c
}
// One after another: each outfit brings pictures of its own, and two at once would push each other's out before they are drawn. It also leaves the page room to breathe between two rows.
let queue: Promise<unknown> = Promise.resolve()
/** Somebody from close by, drawn once and shared by every row. worn: as others see him, with his helmet and armour on. Without it only the head of his people, man or woman. */
export function faceOf(art: Art, race: RaceId, as?: As, worn?: Look) {
  const bust = bustOf(race, worn ?? { as }), k = race + !!worn + JSON.stringify(bust), had = faces.get(k); if (had) { faces.delete(k); faces.set(k, had); return had }
  const p = queue.then(() => draw(art, race, bust, !!worn)); queue = p.then(() => new Promise(r => setTimeout(r)), () => {}); p.catch(() => faces.delete(k)); faces.set(k, p); if (faces.size > KEPT) faces.delete(faces.keys().next().value!); return p
}
/** Gets everything ready that creating a hero shows first: him in rags, then the head of each people, one at a time so that nothing stutters. */
export async function warm() { const art = await loadArt(); await art.dress(RACES[0].id, STARTER); for (const r of RACES) await faceOf(art, r.id) }
/** worn: everything he shows, for somebody who is there already. Without it the bare head, for choosing a people. */
export function Face({ race, as, worn, size = 44 }: { race: RaceId; as?: As; worn?: Look; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt()
  // A long list has an outfit for each row, so one is drawn only when it is about to be seen.
  useEffect(() => {
    const c = ref.current; if (!c || !art) return; let over = false
    const near = new IntersectionObserver(l => { if (!l.some(e => e.isIntersecting)) return; near.disconnect(); faceOf(art, race, as, worn).then(p => { if (over) return; c.width = c.height = PX; c.getContext('2d')!.drawImage(p, 0, 0) }, () => {}) }, { rootMargin: '300px' }); near.observe(c)
    return () => { over = true; near.disconnect() }
  }, [art, race, as, worn && JSON.stringify(bustOf(race, worn))])
  return <canvas ref={ref} className="face" style={{ width: size, height: size }} aria-hidden />
}
export const days = (n: number) => spell(n, 'day')
/** "Level 12 Orc". */
export const calling = (p: Pick<Player, 'level' | 'race'>) => tr('Level {n} {people}', { n: p.level, people: raceOf(p.race).name })
const MEDAL = ['', 'first', 'second', 'third']

/** One player, dressed in the colours of their side. */
export function Nameplate({ p, sort = 'renown', onClick }: { p: Player; sort?: Sort; onClick?: () => void }) {
  const value = sort === 'power' ? short(p.power) : sort === 'streak' ? num(p.streak) : short(p.renown), unit = sort === 'power' ? tr('power') : sort === 'streak' ? tr('in a row') : tr('renown')
  return <button className={`np ${p.side}${p.worn.plate ? ' ' + p.worn.plate : ''}${p.worn.frame ? ` framed f${p.worn.frame}` : ''}${p.me ? ' me' : ''} ${MEDAL[p.place ?? 0] ?? ''}`} onClick={onClick} disabled={!onClick} aria-label={`${[p.place && tr('Place {n}', { n: p.place }), p.name, p.me ? tr('you') : p.bot && tr('a bot'), SIDES[p.side].name, calling(p), sealSays(p.book), p.worn.sigil && tr('Sigil: {name}', { name: sigilName(p.worn.sigil) }), p.worn.plate && tr('Herald@title'), p.worn.bond && tr('Shared oath: {days}', { days: days(+p.worn.bond) }), p.worn.frame && tr('Clan battles: {rank}', { rank: frameName(p.worn.frame) })].filter(Boolean).join(', ')}. ${tr('Renown {n}, power {power}, streak {streak}', { n: p.renown, power: p.power, streak: days(p.streak) })}`}>
    <span className="in">
      <span className="stand"><b className="place">{p.place ?? '–'}</b>{p.worn.sigil && <ItemIcon id={`sigil-${p.worn.sigil}`} size={30} />}</span><span className="frame"><Face race={p.race} worn={p.worn} /></span>
      <span className="who2"><span className="called"><strong>{p.name}</strong><Seal at={p.book} size={22} />{p.worn.plate && <ItemIcon id="layer-invite" size={24} />}{p.worn.bond && <Joined at={p.worn.bond} size={26} />}</span><small>{p.bot && <i className="bot">{tr('Bot')}</i>}{calling(p)}</small><small className="marks">{sort !== 'power' && <span><Bolt />{short(p.power)}</span>}{sort !== 'streak' && <span><Flame />{days(p.streak)}</span>}{sort !== 'renown' && <span>{tr('Renown {n}', { n: p.renown })}</span>}</small></span>
      <span className="score"><Crest side={p.side} size={30} /><b>{value}</b><small>{unit}</small></span>
    </span>
  </button>
}
