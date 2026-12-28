import { useEffect, useRef } from 'react'
import { raceOf, SIDES, styleById, type RaceId, type Side } from '../rules/races'
import type { Player } from '../rules/standing'
import type { Sort } from '../../lib/ranks'
import { type Art, useArt } from './useGame'
import { locale, spell, tr } from '../../lib/words'

const INK = '#12142a', line = { stroke: INK, strokeWidth: 3.4, strokeLinejoin: 'round' as const }
/** The mark of each side. They differ in shape as well as colour: a shield with a rising sun, and an iron maw full of fangs. */
export function Crest({ side, size = 28 }: { side: Side; size?: number }) {
  return <svg className="crest" width={size} height={size} viewBox="0 0 64 64" aria-hidden>{side === 'dawn' ? <>
    <path d="M32 3 57 11v21c0 14-10 23-25 29C17 55 7 46 7 32V11z" fill="#ffcf4a" {...line} /><path d="M32 10 51 16v16c0 10-7 17-19 22-12-5-19-12-19-22V16z" fill="#2a5fd0" /><path d="M32 10v44c-12-5-19-12-19-22V16z" fill="#1c459f" />
    <path d="M32 15l2.600 11h-5.200zM19.500 20.500l7.700 8.300-3.700 2.900zM44.500 20.500l-7.700 8.300 3.700 2.900z" fill="#fff1b8" /><path d="M20 40a12 12 0 0 1 24 0z" fill="#ffd45c" /><path d="M24.500 40a7.500 7.500 0 0 1 15 0z" fill="#fff6d2" /><path d="M15 40h34v4H15z" fill="#ffcf4a" />
  </> : <>
    <path d="M10 2l9 11h26l9-11 3 19 5 10-8 8-3 13-10-2-9 12-9-12-10 2-3-13-8-8 5-10z" fill="#4a4350" {...line} /><path d="M32 13H19L10 2 7 21 2 31l8 8 3 13 10-2 9 12z" fill="#2f2a38" />
    <path d="M14 20l15 6-3 6-10-3zM50 20l-15 6 3 6 10-3z" fill="#ffb02e" /><path d="M13 35h38l-5 14H18z" fill="#c22a24" stroke={INK} strokeWidth="2.400" strokeLinejoin="round" /><path d="M14 35l4.500 9 4-9 4.500 7 5-7 5 7 4.500-7 4 9 4.500-9z" fill="#f6ead0" /><path d="M21 49l4-7 3.500 7zM35.500 49l3.500-7 4 7z" fill="#f6ead0" />
  </>}</svg>
}
export const Flame = () => <svg className="mark" width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M12 23c-5 0-8.500-3.200-8.500-8 0-4 2.500-6.500 4-9 .600 1.700 1.200 2.600 2.300 3.200C10 6 11 3.500 13.500 1c.300 3.500 2 5 3.800 7.200C19 10.300 20.500 12.300 20.500 15c0 4.800-3.500 8-8.500 8z" fill="#ff8a2b" /><path d="M12 21c-2.600 0-4.300-1.600-4.300-4 0-2.200 1.600-3.600 2.600-5.300.700 1.200 1.300 1.800 2.200 2.300.200-1.200.600-2 1.300-2.800 1 1.700 2.500 3.300 2.500 5.800 0 2.400-1.700 4-4.300 4z" fill="#ffe08a" /></svg>
export const Bolt = () => <svg className="mark" width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M3 21l3.200-1 1.800 1.500L10 19l-2-2L19.500 6.500 21 2l-4.500 1.500L6 14.500l-2-2L1.800 15 3.500 17z" fill="#ffd45c" stroke="#7a4d0c" strokeWidth="1.6" strokeLinejoin="round" /><path d="M7 16L18.500 5" stroke="#fff6d2" strokeWidth="1.800" /></svg>

/** Zoom and where the head is, for each people. */
const HEAD: Record<RaceId, [number, number, number]> = { human: [6.6, 0, -62], dwarf: [6.6, 0, -55], elf: [6.2, -1, -64], orc: [5.6, 0, -66], goblin: [6.6, 2, -49], ogre: [6.2, 0, -62] }
const faces = new Map<string, Promise<HTMLCanvasElement>>(), PX = 132
/** The head of each people, drawn once and shared by every row. */
async function draw(art: Art, race: RaceId) {
  await art.dress(race, {}); const big = document.createElement('canvas'); big.width = big.height = PX * 2; const f = art.stand(big, { worn: {}, race, realm: 0, tier: 1, shot: HEAD[race] })
  const c = document.createElement('canvas'); c.width = c.height = PX; c.getContext('2d')!.drawImage(big, 0, 0, PX, PX); f.dispose(); big.width = big.height = 0; return c
}
const faceOf = (art: Art, race: RaceId) => { let p = faces.get(race); if (!p) { p = draw(art, race); p.catch(() => faces.delete(race)); faces.set(race, p) } return p }
export function Face({ race, size = 44 }: { race: RaceId; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt()
  useEffect(() => { const c = ref.current; if (!c || !art) return; let over = false; faceOf(art, race).then(p => { if (over) return; c.width = c.height = PX; c.getContext('2d')!.drawImage(p, 0, 0) }, () => {}); return () => { over = true } }, [art, race])
  return <canvas ref={ref} className="face" style={{ width: size, height: size }} aria-hidden />
}
export const short = (n: number) => n < 100_000 ? n.toLocaleString(locale) : new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
export const days = (n: number) => spell(n, 'day')
/** "Level 12 Orc Ranger". */
export const calling = (p: Pick<Player, 'level' | 'race' | 'style'>) => tr('Level {n} {people} {style}', { n: p.level, people: raceOf(p.race).name, style: styleById(p.style).name })
const MEDAL = ['', 'first', 'second', 'third']

/** One player, dressed in the colours of their side. */
export function Nameplate({ p, sort = 'renown', onClick }: { p: Player; sort?: Sort; onClick?: () => void }) {
  const value = sort === 'power' ? short(p.power) : sort === 'streak' ? p.streak.toLocaleString(locale) : p.renown.toLocaleString(locale), unit = sort === 'power' ? tr('power') : sort === 'streak' ? tr('in a row') : tr('renown')
  return <button className={`np ${p.side}${p.me ? ' me' : ''} ${MEDAL[p.place ?? 0] ?? ''}`} onClick={onClick} disabled={!onClick} aria-label={`${[p.place && tr('Place {n}', { n: p.place }), p.name, p.me ? tr('you') : p.bot && tr('a bot'), SIDES[p.side].name, calling(p)].filter(Boolean).join(', ')}. ${tr('Renown {n}, power {power}, streak {streak}', { n: p.renown, power: p.power, streak: days(p.streak) })}`}>
    <span className="in">
      <b className="place">{p.place ?? '–'}</b><span className="frame"><Face race={p.race} /></span>
      <span className="who2"><strong>{p.name}</strong><small>{p.bot && <i className="bot">{tr('Bot')}</i>}{calling(p)}</small><small className="marks">{sort !== 'power' && <span><Bolt />{short(p.power)}</span>}{sort !== 'streak' && <span><Flame />{days(p.streak)}</span>}{sort !== 'renown' && <span>{tr('Renown {n}', { n: p.renown })}</span>}</small></span>
      <span className="score"><Crest side={p.side} size={24} /><b>{value}</b><small>{unit}</small></span>
    </span>
  </button>
}
