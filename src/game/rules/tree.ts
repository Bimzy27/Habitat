import { finished } from './chase'
import { weekly } from './weeklevel'
import { fromWorn } from './kits'
import type { Game } from './types'
import type { Attr } from './stats'
import { drilled } from './drills'
import { perk } from './patron'
import { lent } from './artifact'
import { tokensOf } from './purse'
import { TUNING as T } from './tuning'
import { num, pct, tr } from '../../lib/words'

/**
 * The skill tree of Ascension, idea of the owner: feathers are only money, and what they buy is a web of nodes the player finds a way through.
 * Every node only ever helps, asked for by the owner: a price on one would be a reason not to go there.
 *   small     a little bonus on the way
 *   notable   something only this node does
 *   skill     a new attack that is seen in the fight (art/skills.js), and what it changes there
 *   keystone  the crown of a branch: its largest gains
 * Six branches grow from the middle, each with an inner and an outer half, and bridges join each to its neighbours. A node can be bought when one beside it is his.
 * Only node ids are saved (tree in Game), so what a node does and costs can change. Never rename an id.
 * Feathers on their own give nothing. The numbers are in TUNING.tree.
 */
export type NodeKind = 'small' | 'notable' | 'skill' | 'keystone'
/** What nodes add up to. Fractions, but for the ones that count something. The first group ends up in the character sheet (layers.ts), the rest changes a rule somewhere. */
export type Gift = Attr | 'off' | 'tough' | 'rec' | 'all' | 'boss' | 'crit' | 'guard' | 'dodge' | 'surge' | 'gold' | 'work' | 'plume' | 'boots' | 'way' | 'drill' | 'trunk'
  | 'blood' | 'every' | 'weapon' | 'rush' | 'scars' | 'cut' | 'sets' | 'away' | 'after' | 'storm' | 'points' | 'rested' | 'creature' | 'haggle' | 'purse' | 'relics' | 'stew' | 'gear' | 'delve' | 'masters'
  | 'jewelry' | 'conquer' | 'rend' | 'blow' | 'dash' | 'crown' | 'scholar' | 'seal' | 'habit' | 'rain' | 'plate' | 'hold' | 'stones' | 'keep' | 'stride' | 'further' | 'pals' | 'wake' | 'leap' | 'forge' | 'coffers' | 'tools' | 'interest' | 'jack' | 'thrift' | 'cook' | 'finds' | 'carve' | 'spells'
  | 'mining' | 'felling' | 'fishing' | 'lode' | 'sprout' | 'lure' | 'bounty' | 'camps' | 'duels' // only on items that are chased (kits.ts)
  | 'own' | 'gate' | 'share' | 'word' | 'first' | 'hunter' | 'pack' | 'third' | 'nature' | 'five' | 'hours' // only on artifact weapons (artifact.ts), which say them in their own words
export interface Node { id: string; kind: NodeKind; branch: number; name?: string; icon: string; cost: number; gives: Partial<Record<Gift, number>>; at: [number, number]; next: string[] }
export interface Branch { id: string; name: string; color: string }
export const BRANCHES: Branch[] = [
  { id: 'fury', name: tr('Fury@branch'), color: '#ff5a48' }, { id: 'storm', name: tr('Storm@branch'), color: '#b98aff' }, { id: 'ward', name: tr('Bastion@branch'), color: '#5fa8ff' },
  { id: 'road', name: tr('Wayfarer@branch'), color: '#5fe87a' }, { id: 'hoard', name: tr('Fortune@branch'), color: '#ffd45c' }, { id: 'craft', name: tr('Craft@branch'), color: '#ff9a3c' }
]

// ---- what each gift says
const p = (n: number) => ({ p: pct(n) })
const SAYS: Record<Exclude<Gift, 'own' | 'word' | 'first' | 'pack' | 'third' | 'nature' | 'five' | 'hours'>, (n: number) => string> = {
  str: n => tr('+{p} Strength', p(n)), agi: n => tr('+{p} Agility', p(n)), sta: n => tr('+{p} Stamina', p(n)), int: n => tr('+{p} Intellect', p(n)), spi: n => tr('+{p} Spirit', p(n)),
  off: n => tr('+{p} damage', p(n)), tough: n => tr('+{p} toughness and armor', p(n)), rec: n => tr('+{p} health and mana regeneration', p(n)),
  all: n => tr('+{p} all attributes', p(n)), boss: n => tr('+{p} power against bosses', p(n)), crit: n => tr('+{p} critical strike chance', p(n)), guard: n => tr('+{p} chance to parry and block', p(n)), dodge: n => tr('+{p} chance to dodge', p(n)),
  surge: n => tr('Habits push you {p} further', p(n)), gold: n => tr('+{p} gold', p(n)), work: n => tr('Professions work {p} faster', p(n)), plume: n => tr('+{p} feathers', p(n)), boots: n => tr('Waves you know fall {p} faster', p(n)),
  way: n => tr('Start at {p} of your best wave', p(n)), drill: n => tr('Keep {p} of your training', p(n)), trunk: n => tr('+{p} goods and gold in ascension chests', p(n)),
  blood: n => tr('+{p} damage for each point of Momentum', p(n)), every: n => tr('One wave in {n} falls at a single blow', { n }), weapon: n => tr('Your weapon counts for {p} more', p(n)), rush: n => tr('{n} wave after each boss falls twice as fast|{n} waves after each boss fall twice as fast', { n }),
  scars: n => tr('+{p} toughness for each full ascension, up to {n}', { p: pct(n), n: num(T.tree.scars) }), cut: n => tr('Bosses start with {p} less health', p(n)), sets: () => tr('Each realm set and the largest other set you wear count one piece more'), away: n => tr('Fights alone {n} hours longer', { n }),
  after: n => tr('The day after a full day, habits push you {p} further', p(n)), storm: n => tr('After a full day of habits, fights {p} faster until midnight', p(n)), points: n => tr('{n} more talent point|{n} more talent points', { n }), rested: n => tr('Momentum counts for {p} more', p(n)),
  creature: n => tr('+{p} all attributes from the first habit of the day', p(n)), haggle: n => tr('Lessons cost {p} less', p(n)), purse: () => tr('Bosses drop twice the gold'), relics: n => tr('Relics count for {p} more', p(n)),
  stew: () => tr("Hunter's Stew is always on the table too"), gear: n => tr('Gear counts for {p} more', p(n)), delve: n => tr('Dungeon runs bring {p} more', p(n)), masters: n => tr('Profession skills count for {p} more', p(n)),
  jewelry: n => tr('Necklace, rings and trinkets count for {p} more', p(n)), conquer: n => tr('+{p} damage for each boss chest opened, up to {n}', { p: pct(n), n: num(T.tree.bosses) }), rend: n => tr('Habits wound bosses {p} deeper', p(n)), blow: n => tr('One more wave in {n} falls at a single blow', { n }), dash: n => tr('{n} wave before each boss falls twice as fast|{n} waves before each boss fall twice as fast', { n }),
  crown: n => tr('A full day of habits pushes you {n} hour further at once|A full day of habits pushes you {n} hours further at once', { n }), scholar: n => tr('Workshop lessons take {p} less time', p(n)), seal: n => tr('The Book of Deeds gives {p} more', p(n)), habit: n => tr('What your habits build counts for {p} more', p(n)), rain: n => tr('After a full day of habits, +{p} gold until midnight', p(n)),
  plate: n => tr('Armor counts for {p} more', p(n)), hold: n => tr('You last {p} longer against bosses', p(n)), stones: n => tr('Stones from the mine count for {p} more', p(n)), keep: n => tr('The stronghold gives {p} more', p(n)),
  stride: n => tr('The first {n} waves of each realm fall twice as fast', { n }), further: n => tr('Start another {p} further along', p(n)), pals: n => tr('Pets help {p} more', p(n)), wake: n => tr('Waves you know fall {p} faster for each full ascension, up to {n}', { p: pct(n), n: num(T.tree.scars) }), leap: n => tr('Habits push you {p} further through waves you know', p(n)),
  forge: n => tr('Gear upgrades cost {p} less gold', p(n)), coffers: n => tr('+{p} gold in chests', p(n)), tools: n => tr('Better tools cost {p} less', p(n)), interest: n => tr('+{p} gold for each point of Momentum', p(n)), jack: n => tr('Waves drop {p} more gold', p(n)),
  mining: n => tr('Mining goes {p} faster', p(n)), felling: n => tr('Woodcutting goes {p} faster', p(n)), fishing: n => tr('Fishing goes {p} faster', p(n)), lode: n => tr('One strike in {n} costs nothing', { n }), sprout: n => tr('A new tree starts {n} ring old|A new tree starts {n} rings old', { n }), lure: n => tr('Rare fish bite {p} more often', p(n)),
  bounty: n => tr('Ranks in the bestiary give {p} more', p(n)), camps: n => tr('Stops on the Long March bring {p} more', p(n)), duels: n => tr('Duels you win bring {p} more', p(n)), hunter: n => tr('Realm enemies leave {p} more spoils', p(n)), share: () => tr('The first dungeon run of each day pays double'), gate: n => tr('{n} more blow at every fortress|{n} more blows at every fortress', { n }),
  thrift: n => tr('Gear upgrades take {p} less ore', p(n)), cook: n => tr('Dishes give {p} more', p(n)), finds: n => tr('Keepsakes count for {p} more', p(n)), carve: n => tr('Totems count for {p} more', p(n)), spells: n => tr('Spells count for {p} more', p(n))
}
export const says = (k: Gift, n: number) => (SAYS as Partial<Record<Gift, (n: number) => string>>)[k]!(n)
/** What stands on a node. */
export const linesOf = (n: Node): string[] => (Object.entries(n.gives) as [Gift, number][]).map(([k, v]) => (SAYS as Partial<Record<Gift, (n: number) => string>>)[k]!(v))
/** The other systems a gift makes stronger, by the page they are on (FEATURES in ui/Features.tsx). Their pages show it under the sign of Ascension, and the node shows theirs. */
export const TIES: Partial<Record<Gift, string>> = {
  weapon: 'gear', jewelry: 'gear', plate: 'gear', gear: 'gear', sets: 'gear', forge: 'gear', thrift: 'gear', points: 'talents', haggle: 'train', drill: 'train', work: 'trades', masters: 'trades', stones: 'trades', keep: 'trades', cook: 'trades', stew: 'trades', finds: 'trades', carve: 'trades', tools: 'trades',
  scholar: 'study', delve: 'dungeons', pals: 'pets', relics: 'relics', seal: 'book', habit: 'stats', blood: 'stats', rested: 'stats', interest: 'stats', way: 'journey', further: 'journey', boots: 'journey', wake: 'journey', stride: 'journey', leap: 'journey', rush: 'journey', dash: 'journey', every: 'journey', blow: 'journey'
}
export const tiesOf = (n: Node): string[] => [...new Set((Object.keys(n.gives) as Gift[]).flatMap(k => TIES[k] ?? []))]
/** What his nodes do for one page, as lines to read. */
export const helpsWith = (g: Pick<Game, 'tree'>, page: string): string[] => (Object.keys(TIES) as Gift[]).filter(k => TIES[k] === page && grown(g, k)).map(k => (SAYS as Partial<Record<Gift, (n: number) => string>>)[k]!(grown(g, k)))
/** The same for what supporters get (patron.ts). */
export const thanksWith = (g: Pick<Game, 'ledger'>, page: string): string[] => (Object.keys(TIES) as Gift[]).filter(k => TIES[k] === page && perk(g, k)).map(k => (SAYS as Partial<Record<Gift, (n: number) => string>>)[k]!(perk(g, k)))

// ---- the web. Every branch has the same bones: a, then b and c, then a notable (n) and a skill (s), then d and e, then two more notables (m, t) and the keystone (x).
// The outer half goes on from there: f and g, two notables (h, i) with j behind the keystone, k and l, two more notables (u, v), the greater skill (y) and the crown (z).
type Special = [name: string, icon: string, gives: Node['gives']]
interface Limb { small: Record<'a' | 'b' | 'c' | 'd' | 'e', [string, Node['gives']]>; n: Special; s: Special; m: Special; t: Special; x: Special; far: Record<'f' | 'g' | 'j' | 'k' | 'l', [string, Node['gives']]>; h: Special; i: Special; u: Special; v: Special; y: Special; z: Special }
const G = T.tree.gives, W: Limb[] = [
  { small: { a: ['ax-wood', { off: G.off }], b: ['ha-giant', { str: G.attr }], c: ['da-shiv', { crit: G.chance }], d: ['fe-road', { agi: G.attr }], e: ['ax-doom', { off: G.off }] },
    n: [tr('Blood Up'), 'layer-spirit', { blood: .01 }], s: [tr('Falling Sword'), 'skill-fury', { off: .1, every: 6 }], m: [tr('Heavy Arms'), 'maul', { weapon: .3 }], t: [tr('No Quarter'), 'relic-tooth', { off: .05, rush: 3 }], x: [tr('Glass Blade'), 'runeblade', { off: .3 }],
    far: { f: ['ha-giant', { str: G.far.attr }], g: ['ax-doom', { off: G.far.off }], j: ['relic-tooth', { boss: G.far.boss }], k: ['da-shiv', { crit: G.far.chance }], l: ['ax-wood', { off: G.far.off }] },
    h: [tr('Spoils of War'), 'tr-phoenix', { jewelry: .4 }], i: [tr('Open Wounds'), 'relic-tooth', { rend: .5 }], u: [tr('Conqueror'), 'layer-mastery', { conquer: .01 }], v: [tr('Scent of the Hunt'), 'da-shiv', { dash: 3 }], y: [tr('Rain of Swords'), 'skill-fury', { off: .12, blow: 10 }], z: [tr('God of War'), 'runeblade', { off: .3, boss: .2 }] },
  { small: { a: ['relic-glass', { surge: G.surge }], b: ['of-tome', { int: G.attr }], c: ['of-lamp', { spi: G.attr }], d: ['relic-glass', { surge: G.surge }], e: ['relic-horn', { rec: G.rec }] },
    n: [tr('Afterglow'), 'relic-lantern', { after: .3 }], s: [tr('Thunderhead'), 'skill-storm', { off: .08, storm: .4 }], m: [tr('Open Mind'), 'of-tome', { points: 3 }], t: [tr('Deep Rest'), 'layer-spirit', { rested: .5 }], x: [tr('Creature of Habit'), 'layer-mastery', { creature: .1 }],
    far: { f: ['of-tome', { int: G.far.attr }], g: ['relic-glass', { surge: G.far.surge }], j: ['relic-glass', { surge: G.far.surge }], k: ['of-lamp', { spi: G.far.attr }], l: ['relic-horn', { rec: G.far.rec }] },
    h: [tr('Night School'), 'layer-study', { scholar: .3 }], i: [tr('Crown of the Day'), 'relic-horn', { crown: 6 }], u: [tr('Written in Thunder'), 'of-tome', { seal: .5 }], v: [tr('Second Nature'), 'layer-mastery', { habit: .3 }], y: [tr('Eye of the Storm'), 'skill-storm', { off: .1, rain: .5 }], z: [tr('Stormheart'), 'relic-glass', { surge: .35, all: .06 }] },
  { small: { a: ['sh-iron', { tough: G.tough }], b: ['ne-heart', { sta: G.attr }], c: ['of-kite', { guard: G.chance }], d: ['fe-hide', { dodge: G.chance }], e: ['sh-hide', { tough: G.tough }] },
    n: [tr('Old Scars'), 'relic-heart', { scars: .02 }], s: [tr('Rampart of Light'), 'skill-ward', { tough: .1, cut: .15 }], m: [tr('Full Regalia'), 'layer-gear', { sets: 1 }], t: [tr('Long Watch'), 'relic-lantern', { rec: .1, away: 12 }], x: [tr('Living Mountain'), 'relic-stone', { tough: .35, rec: .35 }],
    far: { f: ['ne-heart', { sta: G.far.attr }], g: ['sh-iron', { tough: G.far.tough }], j: ['relic-heart', { rec: G.far.rec }], k: ['of-kite', { guard: G.far.chance }], l: ['fe-hide', { dodge: G.far.chance }] },
    h: [tr('Second Skin'), 'sh-iron', { plate: .2 }], i: [tr('Hold the Line'), 'of-kite', { hold: 1 }], u: [tr('Castellan'), 'hall-hall', { keep: .5 }], v: [tr('Bones of the Earth'), 'tool-mine', { stones: .4 }], y: [tr('Citadel of Light'), 'skill-ward', { tough: .12, cut: .15 }], z: [tr('Unbreakable'), 'relic-stone', { tough: .25, rec: .25, all: .05 }] },
  { small: { a: ['fe-road', { boots: G.boots }], b: ['relic-quill', { plume: G.plume }], c: ['fe-hide', { agi: G.attr }], d: ['relic-quill', { plume: G.plume }], e: ['ne-heart', { sta: G.attr }] },
    n: [tr('Old Waystone'), 'way', { way: .4 }], s: [tr('Gale Step'), 'skill-road', { off: .08, boots: 1 }], m: [tr("Drillmaster's Book"), 'layer-train', { drill: .5 }], t: [tr('Golden Plume'), 'layer-feathers', { plume: .15 }], x: [tr('Homeward'), 'relic-horn', { boots: 2, all: .06 }],
    far: { f: ['fe-hide', { agi: G.far.attr }], g: ['relic-quill', { plume: G.far.plume }], j: ['fe-road', { boots: G.far.boots }], k: ['ne-heart', { sta: G.far.attr }], l: ['relic-quill', { plume: G.far.plume }] },
    h: [tr('Fast Friends'), 'layer-pets', { pals: .4 }], i: [tr('Long Stride'), 'fe-road', { stride: 25 }], u: [tr('Hidden Path'), 'way', { further: .2 }], v: [tr('Worn Roads'), 'fe-road', { wake: .1 }], y: [tr('Hurricane'), 'skill-road', { off: .1, leap: 1 }], z: [tr('Beyond the Horizon'), 'ascension', { boots: 2, plume: .15, all: .05 }] },
  { small: { a: ['relic-coin', { gold: G.gold }], b: ['relic-coin', { gold: G.gold }], c: ['tr-phoenix', { all: G.all }], d: ['relic-coin', { gold: G.gold }], e: ['relic-clover', { all: G.all }] },
    n: [tr('Haggler'), 'layer-train', { haggle: .3 }], s: [tr('Golden Rain'), 'skill-hoard', { off: .08, purse: 1 }], m: [tr('Keeper of Relics'), 'relic-heart', { relics: .4 }], t: [tr('War Trunk'), 'hall-bank', { trunk: 1.5 }], x: [tr('Golden Idol'), 'gem', { gold: 1, all: .04 }],
    far: { f: ['relic-coin', { gold: G.far.gold }], g: ['relic-clover', { all: G.far.all }], j: ['relic-coin', { gold: G.far.gold }], k: ['tr-phoenix', { all: G.far.all }], l: ['relic-coin', { gold: G.far.gold }] },
    h: [tr("The Smith's Favour"), 'layer-gear', { forge: .3 }], i: [tr('Deep Coffers'), 'hall-bank', { coffers: 1 }], u: [tr('Bulk Order'), 'layer-trades', { tools: .4 }], v: [tr('Old Money'), 'layer-spirit', { interest: .05 }], y: [tr('Coinstorm'), 'skill-hoard', { off: .1, jack: 1 }], z: [tr('Dragon Hoard'), 'gem', { gold: .8, all: .08 }] },
  { small: { a: ['tool-mine', { work: G.work }], b: ['tool-wood', { work: G.work }], c: ['ha-giant', { str: G.attr }], d: ['tool-fish', { work: G.work }], e: ['relic-stone', { off: G.off }] },
    n: [tr('Second Helping'), 'dish-stew', { stew: 1 }], s: [tr('Hammerfall'), 'skill-craft', { off: .05, gear: .06 }], m: [tr('Deep Pockets'), 'key', { delve: .5 }], t: [tr('Old Masters'), 'layer-trades', { masters: .5 }], x: [tr('Life of Toil'), 'hall-shed', { work: .8, all: .05 }],
    far: { f: ['tool-mine', { work: G.far.work }], g: ['relic-stone', { off: G.far.off }], j: ['tool-wood', { work: G.far.work }], k: ['ha-giant', { str: G.far.attr }], l: ['tool-fish', { work: G.far.work }] },
    h: [tr('Nothing Wasted'), 'tool-mine', { thrift: .3 }], i: [tr('Master Chef'), 'dish-roast', { cook: .4 }], u: [tr('Living Wood'), 'tool-wood', { carve: .5 }], v: [tr('Trophy Wall'), 'layer-trades', { finds: 1 }], y: [tr('Anvil of Stars'), 'skill-craft', { off: .08, gear: .08 }], z: [tr('Grandmaster'), 'hall-shed', { work: .6, masters: .3, all: .06 }] }
]
/** Where everything stands: how far out, and how far to the side of its branch in degrees. The web turns a little on the way out, like a wing that opens. */
const PLACE: Record<string, [number, number, string[]]> = { a: [82, 0, []], b: [150, -15, ['a']], c: [150, 15, ['a']], n: [222, -14, ['b']], s: [222, 13, ['c']], d: [292, -12, ['n']], e: [292, 11, ['s']], m: [366, -12, ['d']], t: [366, 12, ['e']], x: [444, 0, ['m', 't']], p: [214, 30, ['s']], q: [374, 30, ['t']],
  f: [446, -16, ['m']], g: [446, 16, ['t']], h: [526, -14, ['f']], i: [526, 14, ['g']], j: [540, 0, ['x']], k: [610, -9, ['h', 'j']], l: [610, 9, ['i', 'j']], r: [596, 30, ['i']], u: [692, -14, ['k']], v: [692, 14, ['l']], y: [700, 0, ['k', 'l']], z: [792, 0, ['u', 'v', 'y']] }
export const REACH = 850 // from the middle to the edge
const place = (branch: number, r: number, side: number): [number, number] => { const a = (branch * 60 + side - 90 + r * .05) * Math.PI / 180; return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)] }
const COST = T.tree.cost
export const NODES: Node[] = W.flatMap((w, i) => {
  const b = BRANCHES[i].id, after = BRANCHES[(i + 1) % BRANCHES.length].id, make = (k: string, kind: NodeKind, icon: string, gives: Node['gives'], name?: string): Node => { const [r, side, next] = PLACE[k]; return { id: `${b}-${k}`, kind, branch: i, icon, name, cost: COST[k as keyof typeof COST], gives, at: place(i, r, side), next: next.map(x => `${b}-${x}`) } }
  return [...Object.entries(w.small).map(([k, [icon, gives]]) => make(k, 'small', icon, gives)), ...Object.entries(w.far).map(([k, [icon, gives]]) => make(k, 'small', icon, gives)), ...(['n', 's', 'm', 't', 'x', 'h', 'i', 'u', 'v', 'y', 'z'] as const).map(k => make(k, 'sy'.includes(k) ? 'skill' : 'xz'.includes(k) ? 'keystone' : 'notable', w[k][1], w[k][2], w[k][0])),
    { ...make('p', 'small', 'layer-level', { all: G.all }), next: [`${b}-s`, `${after}-n`] }, { ...make('q', 'small', 'layer-level', { all: G.all * 1.5 }), next: [`${b}-t`, `${after}-m`] }, { ...make('r', 'small', 'layer-level', { all: G.far.all }), next: [`${b}-i`, `${after}-h`] }]
})
export const NODE: Record<string, Node> = Object.fromEntries(NODES.map(n => [n.id, n]))
/** The way from one to the next, each once. An empty first one is the middle. */
export const LINKS: [string, string][] = NODES.flatMap(n => n.next.length ? n.next.map(m => [m, n.id] as [string, string]) : [['', n.id] as [string, string]])
const BESIDE: Record<string, string[]> = {}; for (const [a, b] of LINKS) if (a) { (BESIDE[a] ??= []).push(b); (BESIDE[b] ??= []).push(a) }
const ROOTS = LINKS.filter(([a]) => !a).map(([, b]) => b)

// ---- what is his
const sums = new WeakMap<string[], Partial<Record<Gift, number>>>()
/** Everything his nodes give of one kind, added up. */
function grown(g: Pick<Game, 'tree'>, k: Gift): number {
  if (!g.tree?.length) return 0
  let s = sums.get(g.tree); if (!s) { s = {}; for (const id of new Set(g.tree)) for (const [q, v] of Object.entries(NODE[id]?.gives ?? {}) as [Gift, number][]) s[q] = (s[q] ?? 0) + v; sums.set(g.tree, s) }
  return s[k] ?? 0
}
/** What a rule asks for: his nodes, what the trainer taught him (drills.ts), the chased sets he finished (chase.ts), what he wears of them (kits.ts) and, for a supporter, the small thanks on top. */
export const gift = (g: Pick<Game, 'tree'> & Partial<Pick<Game, 'ledger' | 'train' | 'vow' | 'artifact' | 'finds' | 'dig' | 'grove' | 'water' | 'worn' | 'weekly'>>, k: Gift): number => grown(g, k) + drilled(g, k) + perk(g, k) + lent(g, k) + finished(g, k) + weekly(g, k) + fromWorn(g.worn, k, grown(g, 'sets'))
export const hasNode = (g: Pick<Game, 'tree'>, id: string) => !!g.tree?.includes(id)
/** The skills that show in the fight, one for each branch. Its greater one takes its place and is seen three times over. */
export const skillsOf = (g: Pick<Game, 'tree'>) => BRANCHES.flatMap(({ id }) => { const big = hasNode(g, `${id}-y`); return big || hasNode(g, `${id}-s`) ? [{ id, name: NODE[`${id}-${big ? 'y' : 's'}`].name!, big }] : [] })
export const paid = (tree: string[] = []) => tree.reduce((a, id) => a + (NODE[id]?.cost ?? 0), 0)
/** Feathers not spent yet. Added up from what was bought, so no balance is ever saved. */
export const loose = (g: Pick<Game, 'tree' | 'feathers'>) => Math.max(0, g.feathers - paid(g.tree))
/** The cheapest way to a node: everything still to be bought, the node itself last. Empty when it is his already. */
export function wayTo(g: Pick<Game, 'tree'>, id: string): string[] {
  if (!NODE[id] || hasNode(g, id)) return []
  const cost: Record<string, number> = { [id]: NODE[id].cost }, back: Record<string, string> = {}, done = new Set<string>()
  for (;;) {
    const at = Object.keys(cost).filter(n => !done.has(n)).sort((a, b) => cost[a] - cost[b])[0]; if (!at) return []
    if (ROOTS.includes(at) || BESIDE[at].some(n => hasNode(g, n))) { const way = [at]; while (back[way[way.length - 1]]) way.push(back[way[way.length - 1]]); return way }
    done.add(at); for (const n of BESIDE[at]) if (!done.has(n) && cost[at] + NODE[n].cost < (cost[n] ?? Infinity)) { cost[n] = cost[at] + NODE[n].cost; back[n] = at }
  }
}
export const wayCost = (g: Pick<Game, 'tree'>, id: string) => paid(wayTo(g, id))
/** Buys a node and whatever lies on the way to it, or nothing if that is more than he has. */
export function grow(g: Game, id: string): Game { const way = wayTo(g, id); return !way.length || paid(way) > loose(g) ? g : { ...g, tree: [...g.tree ?? [], ...way] } }
/** Whether there is anything he could buy. */
export const canGrow = (g: Game) => { const left = loose(g); return left > 0 && NODES.some(n => !hasNode(g, n.id) && n.cost <= left && (ROOTS.includes(n.id) || BESIDE[n.id].some(m => hasNode(g, m)))) }
/** For whoever would rather not choose: the cheapest node of note, over and over, and small ones with the rest. */
export function growAll(g: Game): Game {
  const rank = { skill: 0, notable: 0, small: 1, keystone: 0 }
  for (let i = 0; i < NODES.length; i++) { const next = NODES.filter(n => grow(g, n.id) !== g).map(n => ({ n, c: wayCost(g, n.id) })).sort((a, b) => rank[a.n.kind] - rank[b.n.kind] || a.c - b.c)[0]; if (!next) break; g = grow(g, next.n.id) }
  return g
}
/** All feathers can be taken back for a streak shield, asked for by the owner. The price keeps swapping nodes around all day from being the best play. The line carries the number of the time, so two devices pay once. */
export const canUproot = (g: Game) => !!g.tree?.length && tokensOf(g, 'shield') > 0
export function uproot(g: Game, now: number): Game { if (!canUproot(g)) return g; const n = (g.uprooted ?? 0) + 1; return { ...g, tree: [], uprooted: n, ledger: { ...g.ledger, [`uproot-${n}`]: { s: -1, at: now } } } }
/** Two devices. A tree that was started over wins, otherwise nodes from both count. Where that costs more than there is, the device used last is right. */
export function joinTree(own: Pick<Game, 'tree' | 'uprooted'>, other: Pick<Game, 'tree' | 'uprooted'>, feathers: number): Pick<Game, 'tree' | 'uprooted'> {
  const a = own.uprooted ?? 0, b = other.uprooted ?? 0, both = [...new Set([...own.tree ?? [], ...other.tree ?? []])].sort(), from = a > b ? own : b > a ? other : paid(both) <= feathers ? { tree: both } : own
  return { ...(from.tree && { tree: from.tree }), ...((a || b) && { uprooted: Math.max(a, b) }) }
}
