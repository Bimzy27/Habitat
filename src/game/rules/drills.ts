import type { Attr } from './stats'
import type { Gift } from './tree'
import type { Game } from './types'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * What gold buys from the trainer. The first four train attributes and are there from the start. The rest open wave by wave, asked for by the owner as something to look
 * forward to, and each helps another part of the game. Like every upgrade a lesson is held back by his level, and all of them start over with an ascension, so they are where gold goes.
 * The later one opens, the more its lessons cost: gold grows faster than anything else.
 * The ids are saved, so never rename one. Numbers are in TUNING.train.
 *   on: 'sheet'   it stands on the character sheet and is counted by the layer "train"
 *   on: 'rule'    it changes a rule elsewhere, which asks for it with gift() in tree.ts
 */
export type DrillId = keyof typeof T.train.drills
export interface Drill { id: string; name: string; icon: string; opens: number; each: number; price: number; attrs?: Attr[]; gives?: Gift; on: 'sheet' | 'rule' }
const basic = (id: string, icon: string, name: string, ...attrs: Attr[]): Drill => ({ id, name, icon, attrs, opens: 1, each: T.train.each, price: 1, on: 'sheet' })
const drill = (id: DrillId, icon: string, name: string, gives: Gift, on: Drill['on'] = 'rule'): Drill => { const [opens, each, price] = T.train.drills[id]; return { id, name, icon, gives, opens, each, price, on } }
export const TRACKS: Drill[] = [
  basic('might', 'runeblade', tr('Weapon drills'), 'str'), basic('speed', 'fe-road', tr('Footwork'), 'agi'), basic('vigour', 'relic-heart', tr('Conditioning'), 'sta'), basic('focus', 'of-tome', tr('Meditation'), 'int', 'spi'),
  drill('edge', 'da-viper', tr('Killing Strike'), 'crit', 'sheet'), drill('plunder', 'relic-coin', tr('Plundering'), 'gold', 'sheet'), drill('giants', 'sign-boss', tr('Giant Slaying'), 'boss', 'sheet'),
  drill('spells', 'spell-star', tr('Spellcraft'), 'spells'), drill('lore', 'sign-relic', tr('Relic Lore'), 'relics'), drill('delve', 'layer-dungeons', tr('Dungeon Craft'), 'delve'),
  drill('march', 'skill-road', tr('Forced March'), 'surge', 'sheet'), drill('toil', 'layer-trades', tr('Craftsmanship'), 'work'), drill('guard', 'of-aegis', tr('Shield Wall'), 'guard', 'sheet'),
  drill('beasts', 'layer-pets', tr('Beast Handling'), 'pals'), drill('paths', 'relic-lantern', tr('Pathfinding'), 'boots'), drill('master', 'sign-attrs', tr('Grand Mastery'), 'all', 'sheet')
]
export const TRACK: Record<string, Drill> = Object.fromEntries(TRACKS.map(t => [t.id, t]))

type Has = Partial<Pick<Game, 'train' | 'vow'>>
/** What the vows leave of every lesson. */
export const strict = (g: Has) => g.vow?.includes('hand') ? 0 : g.vow?.includes('table') ? T.vows.table.train : 1
/** What he has learned in one of them, by now or with so many lessons. */
export const learned = (g: Has, t: Drill, n = g.train?.[t.id] ?? 0) => n * t.each * strict(g)
const RULES: Partial<Record<Gift, Drill>> = Object.fromEntries(TRACKS.filter(t => t.on === 'rule').map(t => [t.gives, t]))
/** What the trainer adds to a rule. The ones on the character sheet are not in here, or they would count twice. */
export const drilled = (g: Has, k: Gift): number => { const t = RULES[k]; return t ? learned(g, t) : 0 }
/** Whether the trainer teaches it yet. The best wave ever counts, so an ascension closes nothing. */
export const teaches = (g: Pick<Game, 'run' | 'tops'>, t: Drill) => Math.max(g.run.wave, ...g.tops) >= t.opens
/** The next one to come. */
export const nextDrill = (best: number) => TRACKS.find(t => t.opens > best)
