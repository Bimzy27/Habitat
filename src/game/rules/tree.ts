import type { Game } from './types'
import type { Attr } from './stats'
import { TUNING as T } from './tuning'
import { num, pct, tr } from '../../lib/words'

/**
 * The feather tree, idea of the owner: feathers are only money, and what they buy is a web of nodes the player finds a way through.
 *   small     a little bonus on the way
 *   notable   something only this node does
 *   skill     a new attack that is seen in the fight (art/skills.js), and what it changes there
 *   keystone  the end of a branch: a large gain with a price
 * Six branches grow from the middle, and bridges join each to its neighbours. A node can be bought when one beside it is his.
 * Only node ids are saved (tree in Game), so what a node does and costs can change. Never rename an id.
 * Feathers on their own give nothing. The numbers are in TUNING.tree.
 */
export type NodeKind = 'small' | 'notable' | 'skill' | 'keystone'
/** What nodes add up to. Fractions, but for the ones that count something. The first group ends up in the character sheet (layers.ts), the rest changes a rule somewhere. */
export type Gift = Attr | 'off' | 'tough' | 'rec' | 'all' | 'boss' | 'crit' | 'guard' | 'dodge' | 'surge' | 'gold' | 'work' | 'plume' | 'boots' | 'way' | 'drill' | 'trunk'
  | 'blood' | 'every' | 'weapon' | 'rush' | 'scars' | 'cut' | 'sets' | 'away' | 'after' | 'storm' | 'points' | 'rested' | 'creature' | 'haggle' | 'purse' | 'relics' | 'fresh' | 'stew' | 'gear' | 'delve' | 'masters' | 'alone'
export interface Node { id: string; kind: NodeKind; branch: number; name?: string; icon: string; cost: number; gives: Partial<Record<Gift, number>>; at: [number, number]; next: string[] }
export interface Branch { id: string; name: string; color: string }
export const BRANCHES: Branch[] = [
  { id: 'fury', name: tr('Fury@branch'), color: '#ff5a48' }, { id: 'storm', name: tr('Storm@branch'), color: '#b98aff' }, { id: 'ward', name: tr('Bastion@branch'), color: '#5fa8ff' },
  { id: 'road', name: tr('Wayfarer@branch'), color: '#5fe87a' }, { id: 'hoard', name: tr('Fortune@branch'), color: '#ffd45c' }, { id: 'craft', name: tr('Craft@branch'), color: '#ff9a3c' }
]

// ---- what each gift says. A price is written with its minus sign.
const signed = (n: number) => (n < 0 ? '−' : '+') + pct(Math.abs(n)), p = (n: number) => ({ p: pct(n) })
const SAYS: Record<Gift, (n: number) => string> = {
  str: n => tr('+{p} Strength', p(n)), agi: n => tr('+{p} Agility', p(n)), sta: n => tr('+{p} Stamina', p(n)), int: n => tr('+{p} Intellect', p(n)), spi: n => tr('+{p} Spirit', p(n)),
  off: n => n < 0 ? tr('{p} damage', { p: signed(n) }) : tr('+{p} damage', p(n)), tough: n => n < 0 ? tr('{p} toughness and armor', { p: signed(n) }) : tr('+{p} toughness and armor', p(n)), rec: n => tr('+{p} health and mana regeneration', p(n)),
  all: n => tr('+{p} all attributes', p(n)), boss: n => n < 0 ? tr('{p} power against bosses', { p: signed(n) }) : tr('+{p} power against bosses', p(n)), crit: n => tr('+{p} critical strike chance', p(n)), guard: n => tr('+{p} chance to parry and block', p(n)), dodge: n => tr('+{p} chance to dodge', p(n)),
  surge: n => tr('Habits push you {p} further', p(n)), gold: n => tr('+{p} gold', p(n)), work: n => tr('Professions work {p} faster', p(n)), plume: n => tr('+{p} feathers', p(n)), boots: n => tr('Waves you know fall {p} faster', p(n)),
  way: n => tr('Start at {p} of your best wave', p(n)), drill: n => tr('Keep {p} of your training', p(n)), trunk: n => tr('+{p} goods and gold in chapter chests', p(n)),
  blood: n => tr('+{p} damage for each point of Rested', p(n)), every: n => tr('One wave in {n} falls at a single blow', { n }), weapon: n => tr('Your weapon counts for {p} more', p(n)), rush: n => tr('{n} wave after each boss falls twice as fast|{n} waves after each boss fall twice as fast', { n }),
  scars: n => tr('+{p} toughness for each full chapter, up to {n}', { p: pct(n), n: num(T.tree.scars) }), cut: n => tr('Bosses start with {p} less health', p(n)), sets: () => tr('Every set you have begun counts one piece more'), away: n => tr('Fights alone {n} hours longer', { n }),
  after: n => tr('The day after a full day, habits push you {p} further', p(n)), storm: n => tr('After a full day of habits, fights {p} faster until midnight', p(n)), points: n => tr('{n} more talent point|{n} more talent points', { n }), rested: n => tr('Rested counts for {p} more', p(n)),
  creature: n => tr('{p} all attributes from the first habit of the day', { p: signed(n) }), haggle: n => tr('Lessons cost {p} less', p(n)), purse: () => tr('Bosses drop twice the gold'), relics: n => tr('Relics count for {p} more', p(n)),
  fresh: n => tr('New waves take {p} longer', p(n)), stew: () => tr("Hunter's Stew is always on the table too"), gear: n => tr('Gear counts for {p} more', p(n)), delve: n => tr('Dungeon runs bring {p} more', p(n)), masters: n => tr('Profession skills count for {p} more', p(n)), alone: n => tr('Fights {p} slower alone', p(n))
}
export interface Line { text: string; bad: boolean }
const PRICES: Gift[] = ['fresh', 'alone']
/** What stands on a node, the gains first. */
export const linesOf = (n: Node): Line[] => (Object.entries(n.gives) as [Gift, number][]).flatMap(([k, v]) => [{ text: SAYS[k](v), bad: v < 0 || PRICES.includes(k) }, ...(k === 'creature' ? [{ text: tr('{p} all attributes until then', { p: signed(-v) }), bad: true }] : [])]).sort((a, b) => +a.bad - +b.bad)

// ---- the web. Every branch has the same bones: a, then b and c, then a notable (n) and a skill (s), then d and e, then two more notables (m, t) and the keystone (x).
type Special = [name: string, icon: string, gives: Node['gives']]
interface Limb { small: Record<'a' | 'b' | 'c' | 'd' | 'e', [string, Node['gives']]>; n: Special; s: Special; m: Special; t: Special; x: Special }
const G = T.tree.gives, W: Limb[] = [
  { small: { a: ['ax-wood', { off: G.off }], b: ['ha-giant', { str: G.attr }], c: ['da-shiv', { crit: G.chance }], d: ['fe-road', { agi: G.attr }], e: ['ax-doom', { off: G.off }] },
    n: [tr('Blood Up'), 'layer-spirit', { blood: .01 }], s: [tr('Falling Sword'), 'skill-fury', { off: .1, every: 6 }], m: [tr('Heavy Arms'), 'maul', { weapon: .3 }], t: [tr('No Quarter'), 'relic-tooth', { off: .05, rush: 3 }], x: [tr('Glass Blade'), 'runeblade', { off: .4, tough: -.25 }] },
  { small: { a: ['relic-glass', { surge: G.surge }], b: ['of-tome', { int: G.attr }], c: ['of-lamp', { spi: G.attr }], d: ['relic-glass', { surge: G.surge }], e: ['relic-horn', { rec: G.rec }] },
    n: [tr('Afterglow'), 'relic-lantern', { after: .3 }], s: [tr('Thunderhead'), 'skill-storm', { off: .08, storm: .4 }], m: [tr('Open Mind'), 'of-tome', { points: 3 }], t: [tr('Deep Rest'), 'layer-spirit', { rested: .5 }], x: [tr('Creature of Habit'), 'layer-mastery', { creature: .1 }] },
  { small: { a: ['sh-iron', { tough: G.tough }], b: ['ne-heart', { sta: G.attr }], c: ['of-kite', { guard: G.chance }], d: ['fe-hide', { dodge: G.chance }], e: ['sh-hide', { tough: G.tough }] },
    n: [tr('Old Scars'), 'relic-heart', { scars: .02 }], s: [tr('Rampart of Light'), 'skill-ward', { tough: .1, cut: .15 }], m: [tr('Full Regalia'), 'layer-gear', { sets: 1 }], t: [tr('Long Watch'), 'relic-lantern', { rec: .1, away: 12 }], x: [tr('Living Mountain'), 'relic-stone', { tough: .35, rec: .35, off: -.15 }] },
  { small: { a: ['fe-road', { boots: G.boots }], b: ['relic-quill', { plume: G.plume }], c: ['fe-hide', { agi: G.attr }], d: ['relic-quill', { plume: G.plume }], e: ['ne-heart', { sta: G.attr }] },
    n: [tr('Old Waystone'), 'way', { way: .4 }], s: [tr('Gale Step'), 'skill-road', { off: .08, boots: 1 }], m: [tr("Drillmaster's Book"), 'layer-train', { drill: .5 }], t: [tr('Golden Plume'), 'layer-feathers', { plume: .15 }], x: [tr('Homeward'), 'relic-horn', { boots: 2, all: .06, fresh: .2 }] },
  { small: { a: ['relic-coin', { gold: G.gold }], b: ['relic-coin', { gold: G.gold }], c: ['tr-phoenix', { all: G.all }], d: ['relic-coin', { gold: G.gold }], e: ['relic-clover', { all: G.all }] },
    n: [tr('Haggler'), 'layer-train', { haggle: .3 }], s: [tr('Golden Rain'), 'skill-hoard', { off: .08, purse: 1 }], m: [tr('Keeper of Relics'), 'relic-heart', { relics: .4 }], t: [tr('War Trunk'), 'hall-bank', { trunk: 1.5 }], x: [tr('Golden Idol'), 'gem', { gold: 1, all: .04, boss: -.3 }] },
  { small: { a: ['tool-mine', { work: G.work }], b: ['tool-wood', { work: G.work }], c: ['ha-giant', { str: G.attr }], d: ['tool-fish', { work: G.work }], e: ['relic-stone', { off: G.off }] },
    n: [tr('Second Helping'), 'dish-stew', { stew: 1 }], s: [tr('Hammerfall'), 'skill-craft', { off: .05, gear: .06 }], m: [tr('Deep Pockets'), 'key', { delve: .5 }], t: [tr('Old Masters'), 'layer-trades', { masters: .5 }], x: [tr('Life of Toil'), 'hall-shed', { work: .8, all: .05, alone: .15 }] }
]
/** Where everything stands: how far out, and how far to the side of its branch in degrees. The web turns a little on the way out, like a wing that opens. */
const PLACE: Record<string, [number, number, string[]]> = { a: [82, 0, []], b: [150, -15, ['a']], c: [150, 15, ['a']], n: [222, -14, ['b']], s: [222, 13, ['c']], d: [292, -12, ['n']], e: [292, 11, ['s']], m: [366, -12, ['d']], t: [366, 12, ['e']], x: [444, 0, ['m', 't']], p: [214, 30, ['s']], q: [374, 30, ['t']] }
export const REACH = 490 // from the middle to the edge
const place = (branch: number, r: number, side: number): [number, number] => { const a = (branch * 60 + side - 90 + r * .05) * Math.PI / 180; return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)] }
const COST = T.tree.cost
export const NODES: Node[] = W.flatMap((w, i) => {
  const b = BRANCHES[i].id, after = BRANCHES[(i + 1) % BRANCHES.length].id, make = (k: string, kind: NodeKind, icon: string, gives: Node['gives'], name?: string): Node => { const [r, side, next] = PLACE[k]; return { id: `${b}-${k}`, kind, branch: i, icon, name, cost: COST[k as keyof typeof COST], gives, at: place(i, r, side), next: next.map(x => `${b}-${x}`) } }
  return [...Object.entries(w.small).map(([k, [icon, gives]]) => make(k, 'small', icon, gives)), ...(['n', 's', 'm', 't', 'x'] as const).map(k => make(k, k === 's' ? 'skill' : k === 'x' ? 'keystone' : 'notable', w[k][1], w[k][2], w[k][0])),
    { ...make('p', 'small', 'layer-level', { all: G.all }), next: [`${b}-s`, `${after}-n`] }, { ...make('q', 'small', 'layer-level', { all: G.all * 1.5 }), next: [`${b}-t`, `${after}-m`] }]
})
export const NODE: Record<string, Node> = Object.fromEntries(NODES.map(n => [n.id, n]))
/** The way from one to the next, each once. An empty first one is the middle. */
export const LINKS: [string, string][] = NODES.flatMap(n => n.next.length ? n.next.map(m => [m, n.id] as [string, string]) : [['', n.id] as [string, string]])
const BESIDE: Record<string, string[]> = {}; for (const [a, b] of LINKS) if (a) { (BESIDE[a] ??= []).push(b); (BESIDE[b] ??= []).push(a) }
const ROOTS = LINKS.filter(([a]) => !a).map(([, b]) => b)

// ---- what is his
const sums = new WeakMap<string[], Partial<Record<Gift, number>>>()
/** Everything his nodes give of one kind, added up. */
export function gift(g: Pick<Game, 'tree'>, k: Gift): number {
  if (!g.tree?.length) return 0
  let s = sums.get(g.tree); if (!s) { s = {}; for (const id of new Set(g.tree)) for (const [q, v] of Object.entries(NODE[id]?.gives ?? {}) as [Gift, number][]) s[q] = (s[q] ?? 0) + v; sums.set(g.tree, s) }
  return s[k] ?? 0
}
export const hasNode = (g: Pick<Game, 'tree'>, id: string) => !!g.tree?.includes(id)
/** The skills that show in the fight, by node. */
export const skillsOf = (g: Pick<Game, 'tree'>) => NODES.filter(n => n.kind === 'skill' && hasNode(g, n.id)).map(n => ({ id: n.id.split('-')[0], name: n.name! }))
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
/** For whoever would rather not choose: the cheapest node of note, over and over, and small ones with the rest. Keystones come last, because they have a price. */
export function growAll(g: Game): Game {
  const rank = { skill: 0, notable: 0, small: 1, keystone: 2 }
  for (let i = 0; i < NODES.length; i++) { const next = NODES.filter(n => grow(g, n.id) !== g).map(n => ({ n, c: wayCost(g, n.id) })).sort((a, b) => rank[a.n.kind] - rank[b.n.kind] || a.c - b.c)[0]; if (!next) break; g = grow(g, next.n.id) }
  return g
}
/** All feathers can be taken back once in each chapter. Not whenever he likes: then the best play would be to swap nodes around all day. */
export const canUproot = (g: Game) => !!g.tree?.length && g.uprooted !== g.climb + 1
export const uproot = (g: Game): Game => canUproot(g) ? { ...g, tree: [], uprooted: g.climb + 1 } : g
/** Two devices. A tree that was started over wins, otherwise nodes from both count. Where that costs more than there is, the device used last is right. */
export function joinTree(own: Pick<Game, 'tree' | 'uprooted'>, other: Pick<Game, 'tree' | 'uprooted'>, feathers: number): Pick<Game, 'tree' | 'uprooted'> {
  const a = own.uprooted ?? 0, b = other.uprooted ?? 0, both = [...new Set([...own.tree ?? [], ...other.tree ?? []])].sort(), from = a > b ? own : b > a ? other : paid(both) <= feathers ? { tree: both } : own
  return { ...(from.tree && { tree: from.tree }), ...((a || b) && { uprooted: Math.max(a, b) }) }
}
