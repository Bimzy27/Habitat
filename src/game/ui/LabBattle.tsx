import { useMemo, useState } from 'react'
import { lookOf } from '../rules/wardrobe'
import type { State } from '../../lib/types'
import { FIRST, type Flag } from '../rules/banner'
import { whole } from '../rules/battle'
import { ITEMS } from '../rules/items'
import type { ItemSlot } from '../rules/types'
import { RACES, raceOf, type Side } from '../rules/races'
import { STANCES } from '../rules/stances'
import type { Card, Replay } from '../rules/war'
import { PixelButton } from './bits'
import { BattleView } from './War'

const PARTS: ItemSlot[] = ['head', 'shoulder', 'body', 'back', 'wrist', 'hands', 'waist', 'legs', 'feet'], ARMS: [ItemSlot, string[]][] = [['weapon', ['knight', 'breaker', 'ax-doom', 'runeblade', 'cleaver', 'soul', 'dragon']], ['ranged', ['bo-long', 'bo-cross', 'bo-star', 'bo-short', 'bo-wind', 'bo-long', 'bo-cross']], ['magic', ['st-moon', 'st-oak', 'st-tree', 'st-ember', 'st-moon', 'st-oak', 'st-tree']]]
/** The set of each realm, with a weapon for every stance. */
const KITS = [0, 1, 2, 3, 4, 5, 6].map(r => Object.fromEntries([...PARTS.flatMap(p => { const i = ITEMS.find(x => x.slot === p && x.realm === r); return i ? [[p, i.id]] : [] }), ...ARMS.map(([p, l]) => [p, l[r]])]) as Record<string, string>)
const of = (side: Side) => RACES.filter(r => r.side === side).map(r => r.id)
/** For the test lab: a battle between made-up clans, so the fight can be looked at without an account. */
function madeUp(s: State, n: number, outfits: Record<string, string>[]): { replay: Replay; cards: [Card, Card] } {
  const folk = { dawn: of('dawn'), maw: of('maw') }, names = ['Aelwyn', 'Borin', 'Celandine', 'Dunstan', 'Edda', 'Falk', 'Gisela', 'Hobb', 'Isolde', 'Joss', 'Kestrel', 'Lorn'], own = raceOf(s.game.race), army = (side: Side) => Array.from({ length: n }, (_, i) => ({ n: `${names[i % 12]}${i >= 12 ? Math.floor(i / 12) : ''}${side === 'maw' ? '_x' : ''}`, r: folk[side][i % 6], s: STANCES[Math.floor(i / 2) % 3].id, m: .75 + (i * 7 % 10) / 40, w: outfits[(i * 5 + (side === 'maw' ? 3 : 0)) % outfits.length] }))
  const armies = [army('dawn'), army('maw')] as Replay['armies'], me = own.side === 'dawn' ? 0 : 1; armies[me][0] = { n: 'You', r: own.id, s: 'melee', m: 1, w: lookOf(s.game) as Record<string, string>, me: true }
  const card = (name: string, side: Side, rating: number, b: Partial<Flag>): Card => ({ name, side, rating, battles: 9, bot: false, banner: { ...FIRST[side], ...b } })
  return { replay: { seed: 20 + n, armies, won: 0 }, cards: [card('The Early Birds', 'dawn', 1340, { emblem: 2, pattern: 2, shape: 1 }), card('Black Tusk', 'maw', 1170, { emblem: 1, pattern: 5 })] }
}
/** The test lab has no account, so it gets battles of its own. Only in English, like the rest of the lab. */
export function LabBattle({ s }: { s: State }) {
  const [n, setN] = useState(0), x = useMemo(() => { if (!n) return null; const x = madeUp(s, n, KITS); return { ...x, won: whole(x.replay.armies, x.replay.seed).over! } }, [n]), own = raceOf(s.game.race).side === 'dawn' ? 0 : 1
  return <><div className="prow">{[8, 14, 30].map(k => <PixelButton key={k} onClick={() => setN(k)}>{`Battle of ${k}`}</PixelButton>)}</div>{x && <BattleView id="lab" replay={x.replay} own={own} cards={x.cards} result={{ won: x.won === own, name: x.cards[own].name, foe: x.cards[1 - own].name, before: 1290, after: x.won === own ? 1306 : 1274 }} onClose={() => setN(0)} />}</>
}
