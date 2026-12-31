import type { Game, Gift } from './types'
import { p, up } from './items'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * The workshop, asked for by the owner: seven rows of upgrades hung on chains, the widest on top and the best at the very bottom.
 * An upgrade opens once the ones it hangs on are at level `T.study.link`, not at their top, so the bottom is weeks away and not a year.
 * Beside a row as wide as itself it hangs on the one straight above, under a wider row on the two above. One is worked on at a time.
 * The ids are saved, the names are not. The five of the first row are from before there were others: whoever has levels in them keeps them.
 */
export interface Topic { id: string; name: string; icon: string; kind: Extract<Gift, 'gear' | 'attrs' | 'boss' | 'push' | 'gold' | 'off' | 'tough' | 'works'>; each: number; row: number; at: number; short: (n: number) => { by: string; to: Gift[] }; effect: (n: number) => string }
const SAYS: Record<Topic['kind'], (by: { p: string }) => string> = {
  attrs: x => tr('+{p} all attributes', x), gear: x => tr('+{p} stats from gear', x), boss: x => tr('+{p} power against bosses', x), push: x => tr('Habits push you {p} further', x), gold: x => tr('+{p} gold', x), off: x => tr('+{p} damage', x), tough: x => tr('+{p} toughness', x), works: x => tr('+{p} from every upgrade above', x)
}
type Line = [id: string, name: string, icon: string, kind: Topic['kind']]
const LINES: Line[][] = [
  [['smith', tr('Blacksmithing'), 'relic-stone', 'gear'], ['blade', tr('Enchanting'), 'runeblade', 'attrs'], ['lore', tr('Alchemy'), 'jar', 'boss'], ['breath', tr('Banner weaving'), 'pack-banner', 'push'], ['trade', tr('Trading'), 'relic-coin', 'gold']],
  [['temper', tr('Tempering'), 'skill-craft', 'gear'], ['runes', tr('Rune scribing'), 'scroll', 'attrs'], ['oils', tr('Ember oils'), 'pack-fire', 'boss'], ['horns', tr('War horns'), 'relic-horn', 'push'], ['seals', tr('Trade seals'), 'ri-signet', 'gold']],
  [['shields', tr('Shieldsmithing'), 'skill-ward', 'tough'], ['souls', tr('Soul binding'), 'relic-heart', 'attrs'], ['fire', tr('Dragonfire'), 'tr-phoenix', 'boss'], ['captains', tr('Captains@workshop'), 'march-captain', 'push'], ['silk', tr('Silk trade'), 'royal', 'gold']],
  [['forging', tr('Runeforging'), 'oa-blade-3', 'off'], ['brew', tr('Spellbrewing'), 'tr-orb', 'attrs'], ['drums', tr('Battle drums'), 'tr-drum', 'push'], ['guild', tr('Guild hall'), 'skill-hoard', 'gold']],
  [['dragon', tr('Dragonsmithing'), 'dragon', 'gear'], ['engines', tr('War machines'), 'kiln', 'boss'], ['towers', tr('Watchtowers'), 'pack-keep', 'push']],
  [['titan', tr('Titan plate'), 'molten', 'attrs'], ['conquest', tr('Conquest'), 'banner', 'boss']],
  [['master', tr('Masterwork'), 'crown', 'works']]
]
export const FLOORS: Topic[][] = LINES.map((line, row) => line.map(([id, name, icon, kind], at) => { const each = T.study.each[kind][row]; return { id, name, icon, kind, each, row, at, short: up(each * 100, ...(kind === 'push' ? ['habits', 'push'] as Gift[] : [kind])), effect: n => SAYS[kind](p(n * each * 100)) } }))
export const TOPICS: Topic[] = FLOORS.flat()
export const TOPIC: Record<string, Topic> = Object.fromEntries(TOPICS.map(t => [t.id, t]))
/** What each hangs on, and what hangs on it. */
const OVER = Object.fromEntries(TOPICS.map(t => [t.id, !t.row ? [] : FLOORS[t.row - 1].slice(t.at, t.at + (FLOORS[t.row - 1].length > FLOORS[t.row].length ? 2 : 1))]))
export const over = (t: Topic): Topic[] => OVER[t.id], under = (t: Topic): Topic[] => TOPICS.filter(x => over(x).includes(t))

type Works = Pick<Game, 'study'>
export const learnt = (g: Works, id: string) => g.study[id] ?? 0
/** What has a level stays open, whatever the rules once were. */
export const hangs = (g: Works, t: Topic) => learnt(g, t.id) > 0 || over(t).every(x => learnt(g, x.id) >= T.study.link)
/** As far as this one goes. */
export const topOf = (t: Topic) => t.row ? T.study.top : T.cap.study(999)
/** What the one at the bottom does for all the others. */
export const mastery = (g: Works) => 1 + learnt(g, 'master') * TOPIC.master.each
/** Everything the workshop gives of one kind. */
export const made = (g: Works, kind: Topic['kind']) => mastery(g) * TOPICS.reduce((n, t) => n + (t.kind === kind ? learnt(g, t.id) * t.each : 0), 0)
