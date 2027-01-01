import type { Game, View } from './types'
import { ITEMS, RARITIES, REALMS, RELICS } from './items'
import { fallsBefore } from './waves'
import { FISH } from './water'
import { STONES } from './mine'
import { TRADES, tradeView } from './trades'
import { markAt } from './deeds'
import { collected, noteLooks } from './wardrobe'
import type { Facts } from './layers'
import { vowsKept, VOWS } from './chapters'
import { FORTRESSES } from './march'
import { OATHS } from './oath'
import { effortOf, levelIn } from './artifact'
import { TROPHIES } from './rivals'
import { formOf, hasSigil, THEMES } from './weekly'
import { PETS } from './pets'
import { knows, SPELLS } from './spells'
import { bestiary, FOES } from './spoils'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * The Book of Deeds: one page for everything he has met. Nothing is saved for it, it is read from what was found and done.
 * It gives titles, and a small bonus for good at four marks (deeds.ts). Only the title he wears (byname) and the highest mark (deeds) are saved.
 */
export interface Page { id: string; name: string; icon: string; has: boolean; realm?: number }
export interface Section { id: string; name: string; icon: string; title: string; pages: Page[]; n: number }
const found = (g: Game, v: Pick<View, 'owned' | 'relics' | 'best' | 'trades'>): Omit<Section, 'n'>[] => [
  { id: 'items', name: tr('Gear'), icon: 'layer-gear', title: tr('Full Armory@title'), pages: ITEMS.filter(i => i.rarity !== 'poor').sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity)).map(i => ({ id: i.id, name: i.name, icon: i.id, has: v.owned.has(i.id) })) },
  { id: 'spells', name: tr('Spells'), icon: 'spell-star', title: tr('Every Word@title'), pages: SPELLS.map(x => ({ id: x.id, name: x.name, icon: `spell-${x.id}`, has: knows(v.owned).has(x.id) })) },
  { id: 'bosses', name: tr('Bosses'), icon: 'relic-tooth', title: tr('End of Kings@title'), pages: REALMS.flatMap((r, realm) => r.bosses.map((name, i) => ({ id: `${realm}-${i}`, name, icon: 'realm', realm, has: fallsBefore(v.best) > realm * T.wave.fallsPerRealm + i }))) },
  { id: 'relics', name: tr('Relics'), icon: 'relic-heart', title: tr('Old Magic@title'), pages: RELICS.map(r => ({ id: r.id, name: r.name, icon: `relic-${r.id}`, has: !!v.relics[r.id] })) },
  { id: 'fish', name: tr('Fish@book'), icon: 'mat-fish', title: tr('Deep Water@title'), pages: FISH.map(x => ({ id: x.id, name: x.name, icon: `fish-${x.id}`, has: !!g.water?.log[x.id] })) },
  { id: 'stones', name: tr('Stones@book'), icon: 'geode', title: tr('Heart of Stone@title'), pages: STONES.map(x => ({ id: x.attr, name: x.name, icon: `stone-${x.attr}`, has: !!g.dig?.stones[x.attr] })) },
  { id: 'finds', name: tr('Keepsakes'), icon: 'find-mine-0', title: tr('Lucky Hand@title'), pages: TRADES.flatMap(t => t.finds.map((name, i) => ({ id: `${t.id}-${i}`, name, icon: `find-${t.id}-${i}`, has: (v.trades.find(x => x.id === t.id)?.found ?? 0) > i }))) },
  { id: 'pets', name: tr('Pets'), icon: 'layer-pets', title: tr('Beast Friend@title'), pages: PETS.map(p => { const has = !!g.pets?.own[p.id]; return { id: p.id, name: has || !p.secret ? p.name : tr('Secret pet'), icon: has || !p.secret ? `pet-${p.id}` : 'layer-pets', has } }) },
  { id: 'foes', name: tr('Bestiary'), icon: 'layer-hunt', title: tr('Beastmaster@title'), pages: FOES.flatMap((l, realm) => { const seen = bestiary(g, realm); return l.map((f, i) => ({ id: f.id, name: f.name, icon: `spoil-${realm}`, has: seen[i].rank > 0 })) }) },
  { id: 'weekly', name: tr('Sigils'), icon: 'sigil-wolf', title: tr('Sigilbearer@title'), pages: THEMES.map(x => ({ id: x.id, name: x.name, icon: `sigil-${formOf(g, x.id)}`, has: hasSigil(g, x.id) })) },
  { id: 'rivals', name: tr('Rivals'), icon: 'layer-rivals', title: tr('Rivalbane@title'), pages: TROPHIES.map((name, i) => ({ id: `rival-${i}`, name, icon: `rival-${i}`, has: (g.rivals?.beat ?? 0) > i })) },
  { id: 'oath', name: tr('Oath Weapons'), icon: 'oa-blade-3', title: tr('Keeper of the Oath@title'), pages: OATHS.map(x => ({ id: x.id, name: x.name, icon: `oa-${x.id}-3`, has: !!g.oath?.done[x.id] })) },
  { id: 'artifact', name: tr('Artifact weapon'), icon: 'aw-axe-4', title: tr('The Final Word@title'), pages: T.artifact.forms.map((n, i) => ({ id: `form-${i + 1}`, name: tr('Level {n}', { n }), icon: `aw-${g.artifact?.kind ?? 'axe'}-${i + 1}`, has: !!g.artifact && (levelIn({ g, effort: effortOf(g) })?.level ?? 0) >= n })) },
  { id: 'march', name: tr('Fortresses'), icon: 'layer-march', title: tr('Breaker of Walls@title'), pages: FORTRESSES.map((x, i) => ({ id: x.id, name: x.trophy, icon: `trophy-${x.id}`, has: (g.march?.fort ?? 0) > i })) },
  { id: 'vows', name: tr('Vows'), icon: 'of-tome', title: tr('Kept Word@title'), pages: VOWS.map(x => ({ id: x.id, name: x.name, icon: x.icon, has: vowsKept(g).has(x.id) })) }
]
/** The title for the whole wardrobe. Once earned it stays, also when new items come. */
const LOOKS = tr('Thousand Faces@title'), wardrobeTitle = (g: Game, owned: Set<string>): Byname => { const { n, of } = collected(g, owned); return { id: 'wardrobe', name: LOOKS, from: tr('Wardrobe'), at: (g.looks?.mark ?? 0) >= 100 ? of : n, of } }
/** Titles for the whole book, by the share of it that is filled. */
export const SHARES = [['first', .1, tr('First Page@title')], ['road', .25, tr('Open Road@title')], ['long', .5, tr('Long Memory@title')], ['song', .75, tr('Song by the Fire@title')], ['whole', 1, tr('The Whole Story@title')]] as [string, number, string][]
export interface Byname { id: string; name: string; from: string; at: number; of: number }
export interface Book { sections: Section[]; n: number; of: number; titles: Byname[] }
export function bookOf(g: Game, v: Pick<View, 'owned' | 'relics' | 'best' | 'trades'>): Book {
  const sections = found(g, v).map(s => ({ ...s, n: s.pages.filter(p => p.has).length })), n = sections.reduce((a, s) => a + s.n, 0), of = sections.reduce((a, s) => a + s.pages.length, 0)
  return { sections, n, of, titles: [...SHARES.map(([id, part, name]) => ({ id, name, from: tr('Book of Deeds'), at: n, of: Math.ceil(of * part) })), wardrobeTitle(g, v.owned), ...sections.map(s => ({ id: s.id, name: s.title, from: s.name, at: s.n, of: s.pages.length }))] }
}
const names = Object.fromEntries([...SHARES.map(([id, , name]) => [id, name]), ['wardrobe', LOOKS], ...found({ dig: null, water: null, hunt: null, start: '' } as unknown as Game, { owned: new Set(), relics: {}, best: 1, trades: [] }).map(s => [s.id, s.title])]) as Record<string, string>
export const bynameOf = (g: Pick<Game, 'byname'>): string => names[g.byname ?? ''] ?? ''
/** Puts a title on, or takes it off when it is already worn. Only one that was earned. */
export const callHim = (g: Game, v: View, id: string): Game => g.byname === id ? { ...g, byname: '' } : bookOf(g, v).titles.some(t => t.id === id && t.at >= t.of) ? { ...g, byname: id } : g
/** Writes down a mark the book or the wardrobe has reached. Called a moment after anything changed, like discover() for pets. Returns the same object when there is no new one. */
export function mark(f: Facts): Game { const b = bookOf(f.g, { owned: f.owned, relics: f.held, best: f.best, trades: tradeView(f) }), at = markAt(b.n / b.of * 100); const g = noteLooks(f); return at > (g.deeds ?? 0) ? { ...g, deeds: at } : g }
