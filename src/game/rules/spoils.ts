import type { Game, Hunt } from './types'
import { REALMS } from './items'
import { seed } from './luck'
import { STANCES, type StanceId, weakAt } from './stances'
import { isBoss } from './waves'
import { gift } from './tree'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * Spoils, idea of the owner: the enemies that live in one realm only (LAIR in ../art/figure.js) leave something of it behind.
 * Habits decide how much. Effort is counted in the realm he stands in when a habit is done, and so much of it is one hunt: which of the three it was and what it left
 * follows from a seed, so waiting brings nothing and nothing can be tried again. Saved is only the effort per realm and what was made of the spoils. Every number is worked out.
 * What a kind has left behind so far is its rank in the bestiary. A rank makes that kind pay more, in gold, in how far habits push there, and in spoils. Never Power.
 */
export interface Foe { id: string; name: string; realm: number; stance: StanceId }
export interface Spoil { id: string; name: string; realm: number }
const kinds: [string, [string, string][]][] = [
  [tr('Heartbark'), [['stag', tr('Thorn stag')], ['hornet', tr('Giant hornet')], ['stump', tr('Stump guard')]]],
  [tr('Black pearl'), [['drowned', tr('Drowned raider')], ['angler', tr('Angler fish')], ['crab', tr('Reef crab')]]],
  [tr('Sun amber'), [['raptor', tr('Desert raptor')], ['vulture', tr('Carrion vulture')], ['scorpion', tr('Sandstone scorpion')]]],
  [tr('Glowcap'), [['sporeling', tr('Mushroom brawler')], ['moth', tr('Cave moth')], ['beetle', tr('Crystal beetle')]]],
  [tr('Rime fang'), [['sabre', tr('Sabrecat')], ['owl', tr('Snow owl')], ['sentinel', tr('Ice sentinel')]]],
  [tr('Cinder heart'), [['salamander', tr('Magma salamander')], ['imp', tr('Cinder imp')], ['furnace', tr('Walking furnace')]]],
  [tr('Eclipse shard'), [['ghoul', tr('Night ghoul')], ['ray', tr('Star ray')], ['husk', tr('Hollow sun knight')]]]
]
/** One for each realm, by its place in REALMS. */
export const SPOILS: Spoil[] = kinds.map(([name], realm) => ({ id: `spoil-${realm}`, name, realm }))
/** By realm, and in it by the stance they are weak to, in the order of STANCES. */
export const FOES: Foe[][] = kinds.map(([, l], realm) => l.map(([id, name], i) => ({ id, name, realm, stance: STANCES[i].id })))

const H = T.hunt
export const TOP = H.ranks.length
export const realmOf = (wave: number) => Math.floor((Math.ceil(wave / T.wave.perFall) - 1) / T.wave.fallsPerRealm) % REALMS.length
export const rankFor = (n: number) => { let r = 0; while (r < TOP && n >= H.ranks[r]) r++; return r }

/** What one hunt brought: which of the three, and how much it left. */
export interface Drop { foe: number; n: number }
interface Bag { drops: Drop[]; kinds: number[]; total: number }
/** The hunts so far in one realm, one after the other, because a rank that was reached helps from the next one on. Kept, so only new ones are worked out. */
const bags = new Map<string, { drops: Drop[]; kinds: number[] }>()
function bagOf(g: Pick<Game, 'start' | 'hunt'>, realm: number): Bag {
  const n = Math.floor((g.hunt?.e[realm] ?? 0) / H.effort), key = `${g.start}/${realm}`; let b = bags.get(key)
  if (!b) { if (bags.size > 60) bags.clear(); bags.set(key, b = { drops: [], kinds: [0, 0, 0] }) }
  for (let i = b.drops.length; i < n; i++) { const rnd = seed(`hunt/${key}/${i}`), foe = Math.floor(rnd() * 3), left = 1 + +(rnd() < H.two) + +(rnd() < rankFor(b.kinds[foe]) * H.more); b.kinds[foe] += left; b.drops.push({ foe, n: left }) }
  const drops = b.drops.slice(0, n), own = n === b.drops.length ? b.kinds : drops.reduce((a, d) => { a[d.foe] += d.n; return a }, [0, 0, 0])
  return { drops, kinds: own, total: own[0] + own[1] + own[2] }
}
/** Everything a realm has left him so far. */
export const foundIn = (g: Pick<Game, 'start' | 'hunt'>, realm: number) => bagOf(g, realm).total
/** How many hunts there were in a realm, and what each after the `from`th brought. The fight shows them as they come in. */
export const huntsIn = (g: Pick<Game, 'start' | 'hunt'>, realm: number, from = Infinity) => { const { drops } = bagOf(g, realm); return { n: drops.length, news: drops.slice(from) } }
export const ranksIn = (g: Pick<Game, 'start' | 'hunt'>, realm: number) => bagOf(g, realm).kinds.map(rankFor)
/** The effort after which all three of a realm have this rank. Only the test lab asks. */
export function effortFor(g: Pick<Game, 'start' | 'hunt'>, realm: number, rank: number): number { let n = 0; while (n < 3000 && ranksIn({ ...g, hunt: { e: REALMS.map(() => n * H.effort) } }, realm).some(r => r < rank)) n += 5; return n * H.effort }
/** All ranks together, and how many there are. */
export const ranksOf = (g: Pick<Game, 'start' | 'hunt'>) => FOES.reduce((a, _, i) => a + ranksIn(g, i).reduce((x, r) => x + r, 0), 0), RANKS = FOES.length * 3 * TOP
/** The first wave on which a realm is seen. */
export const waveOf = (realm: number) => realm * T.wave.fallsPerRealm * T.wave.perFall + 1
export interface FoeView { foe: Foe; n: number; rank: number; next: number | null; from: number } // from, next: what this rank and the one after take
export const bestiary = (g: Pick<Game, 'start' | 'hunt'>, realm: number): FoeView[] => { const { kinds } = bagOf(g, realm); return FOES[realm].map((foe, i) => { const n = kinds[i], rank = rankFor(n); return { foe, n, rank, next: H.ranks[rank] ?? null, from: rank ? H.ranks[rank - 1] : 0 } }) }

// ---- what ranks bring
/** How much more gold a wave pays: that of the kind it is weak to. At a boss, and in the waves before one that threw him back, all three count a third. */
export const bountyAt = (g: Pick<Game, 'start' | 'hunt' | 'tree'> & Partial<Pick<Game, 'worn'>>, wave: number, all = false): number => { if (!g.hunt) return 0; const r = ranksIn(g, realmOf(wave)); return (1 + gift(g, 'bounty')) * (all || isBoss(wave) ? (r[0] + r[1] + r[2]) / 3 : r[STANCES.findIndex(s => s.id === weakAt(wave))]) * H.gold }
/** How much further habits push him in the realm he is in. */
export const huntPush = (g: Game) => g.hunt ? ranksIn(g, realmOf(g.run.wave)).reduce((a, r) => a + r, 0) * H.push * (1 + gift(g, 'bounty')) : 0

// ---- keeping them
/** Its first ones come from the realm he is in, so there is something to look at. */
export const firstHunt = (g: Pick<Game, 'run'>): Hunt => ({ e: REALMS.map((_, i) => i === realmOf(g.run.wave) ? H.start * H.effort : 0) })
/** Effort that was just made is spent on the hunt where he stands. */
export const hunted = (g: Game, effort: number): Game => g.hunt && effort > 0 ? { ...g, hunt: { ...g.hunt, e: REALMS.map((_, i) => (g.hunt!.e[i] ?? 0) + (i === realmOf(g.run.wave) ? effort * (1 + gift(g, 'hunter')) : 0)) } } : g
/** Two devices: whichever hunted more in a realm. */
export const joinHunt = (a: Hunt | null | undefined, b: Hunt | null | undefined): Hunt | null => a && b ? { e: REALMS.map((_, i) => Math.max(a.e[i] ?? 0, b.e[i] ?? 0)) } : a ?? b ?? null
