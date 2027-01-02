import type { Artifact, Game, Look } from './types'
import type { StanceId } from './stances'
import type { Gift } from './tree'
import { tokensOf } from './purse'
import { TUNING as T } from './tuning'
import { pct, tr } from '../../lib/words'

/**
 * Artifact weapons, idea of the owner after the ones in Legion, and the last tier of weapon: an axe, a bow or a staff, and everyone carries only one of them. It lies over the weapon he
 * wears in its stance, so upgrades and spells are kept and nothing that is found is ever better. Only habits raise its level. Each level is a point for its own tree, up to the last one of
 * TUNING.artifact.tree, and a little more for ever after. It changes its shape four times on the way.
 * Saved is only which one, the effort from which it counts, and the points spent. Another one costs a streak pause and keeps the level.
 *   own stance     it hits much harder, and never less than the mean of all three
 *   other stances  it lends its strength to whichever is behind (lift), because enemies decide how he fights: without that no choice would be felt (tested). Most of it comes from its own stance,
 *                  so talents, spells and gear for the weapon he holds are the right ones, whichever he holds (tested)
 * One branch of each tree is damage, with the same numbers in all three. The other two help a part of the game each, through gift() in tree.ts.
 */
const A = T.artifact
export type ArtKind = 'axe' | 'bow' | 'staff'
export interface ArtWeapon { id: ArtKind; name: string; kind: string; stance: StanceId; line: string; move: string; moveName: string; branches: [string, string, string] }
export const ARTIFACTS: ArtWeapon[] = [
  { id: 'axe', name: tr('The Last Argument'), kind: tr('Greataxe'), stance: 'melee', line: tr('It has never had to speak twice.'), moveName: tr('The Verdict'), move: tr('A giant axe falls and splits the ground open'), branches: [tr('Fury@artifact'), tr('Siege@artifact'), tr('Command@artifact')] },
  { id: 'bow', name: tr('Farewell@artifact'), kind: tr('Longbow'), stance: 'ranged', line: tr('The dragon still flies with every arrow.'), moveName: tr('Last Flight'), move: tr('A pale dragon flies through everyone in its way'), branches: [tr('Volley@artifact'), tr('Hunt@artifact'), tr('Road@artifact')] },
  { id: 'staff', name: tr('Eventide'), kind: tr('Staff@kind'), stance: 'magic', line: tr('It keeps a piece of the night it once swallowed.'), moveName: tr('Nightfall@artifact'), move: tr('The sky turns dark and the night strikes all at once'), branches: [tr('Night@artifact'), tr('Elements@artifact'), tr('Craft@artifact')] }
]
export const ARTIFACT = Object.fromEntries(ARTIFACTS.map(a => [a.id, a])) as Record<ArtKind, ArtWeapon>

// ---- the tree. Three branches of two small talents, a great one, another small one and the last great one. The crown opens when all three are full.
export type TalentKind = 'small' | 'great' | 'crown'
export interface ArtTalent { id: string; kind: TalentKind; branch: number; row: number; max: number; icon: string; name: string; gift: Gift; each: number; says: (n: number) => string }
type Small = [Gift, number, string]; type Great = [Gift, number, string, string, (n: number) => string]
const p = (n: number) => ({ p: pct(n) }), L = {
  own: (n: number) => tr('+{p} Power with this weapon', p(n)), boss: (n: number) => tr('+{p} power against bosses', p(n)), rend: (n: number) => tr('Habits wound bosses {p} deeper', p(n)), delve: (n: number) => tr('Dungeon runs bring {p} more', p(n)), gold: (n: number) => tr('+{p} gold', p(n)),
  hunter: (n: number) => tr('Realm enemies leave {p} more spoils', p(n)), pals: (n: number) => tr('Pets help {p} more', p(n)), boots: (n: number) => tr('Waves you know fall {p} faster', p(n)), plume: (n: number) => tr('+{p} feathers', p(n)), spells: (n: number) => tr('Spells count for {p} more', p(n)),
  nature: (n: number) => tr('Elements on spells count for {p} more', p(n)), work: (n: number) => tr('Professions work {p} faster', p(n)), masters: (n: number) => tr('Profession skills count for {p} more', p(n)), scholar: (n: number) => tr('Workshop lessons take {p} less time', p(n))
}
const B = A.branch, own = (name: string, says: () => string, last = 0): Great => ['own', B.great[last], 'own', name, n => `${says()}. ${L.own(n)}`]
const TREES: Record<ArtKind, { icons: [string, string, string]; limbs: { small: [Small, Small, Small]; great: [Great, Great] }[]; crown: Great }> = {
  axe: { icons: ['ax-doom', 'sign-boss', 'layer-dungeons'], limbs: [
    { small: [['own', B.own, 'ax-doom'], ['own', B.own, 'sign-attrs'], ['own', B.own, 'ax-doom']], great: [own(tr('Closing Word'), () => tr('{move} comes twice as often', { move: tr('The Verdict') })), own(tr('Second Argument'), () => tr('A ghost of the axe repeats every critical hit'), 1)] },
    { small: [['boss', B.boss, 'sign-boss'], ['rend', .05, 'relic-tooth'], ['boss', B.boss, 'sign-boss']], great: [['rend', .4, 'art-crown', tr('Cracked Crown'), L.rend], ['cut', .1, 'art-king', tr('Kingsfall'), n => tr('A boss with less than {p} of its health left falls at once', p(n))]] },
    { small: [['delve', .03, 'layer-dungeons'], ['gold', .04, 'relic-coin'], ['delve', .03, 'layer-dungeons']], great: [['gate', 1, 'art-gate', tr('Gatebreaker'), n => tr('{n} more blow at every fortress|{n} more blows at every fortress', { n })], ['share', 1, 'art-share', tr("Warlord's Share"), () => tr('The first dungeon run of each day pays double')]] }
  ], crown: ['word', 1, 'art-word', tr('Final Word'), () => tr('After each full day of habits, the next boss falls in one blow')] },
  bow: { icons: ['bo-star', 'layer-hunt', 'skill-road'], limbs: [
    { small: [['own', B.own, 'bo-star'], ['own', B.own, 'sign-attrs'], ['own', B.own, 'bo-star']], great: [own(tr('Long Goodbye'), () => tr('An arrow that kills flies on to the next enemy')), ['first', 1, 'art-sky', tr('Dark Sky'), () => `${tr('The first wave after each boss falls to one storm of arrows')}. ${L.own(B.great[1])}`]] },
    { small: [['hunter', .05, 'layer-hunt'], ['pals', .03, 'layer-pets'], ['hunter', .05, 'layer-hunt']], great: [['hunter', .35, 'art-trophy', tr('Trophy Hunter'), L.hunter], ['pack', 1, 'art-pack', tr('Pack Leader'), () => tr('A second pet helps as if it walked beside you: the one with the most treats')]] },
    { small: [['boots', .1, 'skill-road'], ['plume', .02, 'layer-feathers'], ['boots', .1, 'skill-road']], great: [['boots', .6, 'art-swift', tr('Swift Farewell'), L.boots], ['plume', .15, 'art-gift', tr('Parting Gift'), L.plume]] }
  ], crown: ['third', A.third, 'art-dragon', tr('No Goodbyes'), () => tr('After a full day of habits, one wave in {n} falls to a single arrow until midnight', { n: 3 })] },
  staff: { icons: ['st-tree', 'spell-star', 'layer-trades'], limbs: [
    { small: [['own', B.own, 'st-tree'], ['own', B.own, 'sign-attrs'], ['own', B.own, 'st-tree']], great: [own(tr('Lights Out'), () => tr('{move} comes twice as often', { move: tr('Nightfall@artifact') })), own(tr('Second Moon'), () => tr('The night strikes again, far bigger'), 1)] },
    { small: [['spells', .02, 'spell-star'], ['nature', .05, 'scroll'], ['spells', .02, 'spell-star']], great: [['nature', .4, 'art-two', tr('Two Natures'), L.nature], ['five', .15, 'art-five', tr('Master of Five'), n => tr('Every element a spell has learned gives {p} of its help, even when another is in use', p(n))]] },
    { small: [['work', .03, 'layer-trades'], ['masters', .03, 'layer-mastery'], ['work', .03, 'layer-trades']], great: [['scholar', .15, 'art-shift', tr('Night Shift'), L.scholar], ['hours', .3, 'art-hours', tr('Quiet Hours'), n => tr('A full day of habits is worth {p} more hours of work in the professions', p(n))]] }
  ], crown: ['crown', A.night, 'art-night', tr('The Long Night'), n => tr('A full day of habits pushes you {n} hour further at once|A full day of habits pushes you {n} hours further at once', { n })] }
}
export const TREE: Record<ArtKind, ArtTalent[]> = Object.fromEntries(ARTIFACTS.map(({ id: k }) => [k, [
  ...TREES[k].limbs.flatMap(({ small, great }, branch) => {
    const s = (row: number, [gift, each, icon]: Small): ArtTalent => ({ id: `${k}-${branch}-${row}`, kind: 'small', branch, row, max: A.small, icon, name: '', gift, each, says: L[gift as keyof typeof L] })
    const g = (row: number, [gift, each, icon, name, says]: Great): ArtTalent => ({ id: `${k}-${branch}-${row}`, kind: 'great', branch, row, max: 1, icon: icon === 'own' ? `art-${k}-${row === 2 ? 1 : 2}` : icon, name, gift, each, says })
    return [s(0, small[0]), s(1, small[1]), g(2, great[0]), s(3, small[2]), g(4, great[1])]
  }),
  ((c: Great): ArtTalent => ({ id: `${k}-crown`, kind: 'crown', branch: 3, row: 5, max: 1, icon: c[2], name: c[3], gift: c[0], each: c[1], says: c[4] }))(TREES[k].crown)
]])) as Record<ArtKind, ArtTalent[]>
export const BRANCH_ICONS = (k: ArtKind) => TREES[k].icons
const ALL: Record<string, ArtTalent> = Object.fromEntries(Object.values(TREE).flat().map(t => [t.id, t]))
export const artTalent = (id: string) => ALL[id]

type Has = Partial<Pick<Game, 'artifact'>>
export const kindOf = (g: Has): ArtKind | null => { const k = g.artifact?.kind; return k && k in ARTIFACT ? k as ArtKind : null }
export const stanceOf = (g: Has): StanceId | null => { const k = kindOf(g); return k && ARTIFACT[k].stance }
export const points = (g: Has, id: string) => Math.min(ALL[id]?.max ?? 0, g.artifact?.tree[id] ?? 0)
/** What his tree adds to a rule. Part of gift() in tree.ts. Dark Sky is damage as well, so the three damage branches stay equal. */
export function lent(g: Has, k: Gift): number { const a = kindOf(g); return a ? TREE[a].reduce((n, t) => n + (t.gift === k ? points(g, t.id) * t.each : k === 'own' && t.gift === 'first' ? points(g, t.id) * B.great[1] : 0), 0) : 0 }

// ---- its level
export const artNext = (level: number) => A.next(level)
export function artLevel(xp: number): { level: number; into: number; need: number } { let level = 1, into = Math.max(0, xp); while (into >= A.next(level)) into -= A.next(level++); return { level, into, need: A.next(level) } }
/** The effort that takes it to a level. */
export const artEffort = (level: number) => { let n = 0; for (let l = 1; l < level; l++) n += A.next(l); return n }
export const formOf = (level: number) => A.forms.filter(l => level >= l).length
export interface ArtView { kind: ArtKind; weapon: ArtWeapon; level: number; into: number; need: number; form: number; nextForm: number | null; left: number; spent: number }
type Known = { g: Game; effort: number }
/** All the effort there has been, the same sum as in gather(). */
export const effortOf = (g: Pick<Game, 'days' | 'start'>) => Object.entries(g.days).reduce((n, [d, x]) => g.start && d >= g.start ? n + x.e : n, 0)
export const levelIn = ({ g, effort }: Known) => g.artifact ? artLevel(effort - g.artifact.from) : null
const spentIn = (g: Has) => { const k = kindOf(g); return k ? TREE[k].reduce((n, t) => n + points(g, t.id), 0) : 0 }
/** The first point went into choosing it. */
export const leftAt = (g: Has, level: number) => Math.max(0, Math.min(A.tree, level) - 1 - spentIn(g))
export function artOf(f: Known): ArtView | null {
  const kind = kindOf(f.g), l = levelIn(f); if (!kind || !l) return null
  const form = formOf(l.level); return { kind, weapon: ARTIFACT[kind], ...l, form, nextForm: A.forms[form] ?? null, left: leftAt(f.g, l.level), spent: spentIn(f.g) }
}

// ---- what it does to his Power
/** Lifts what he has in each stance. one: power or power against bosses. known: the talents he has in the tree of its stance, each of which makes it a little stronger. */
export function lift(g: Has, level: number, n: Record<StanceId, number>, known = 0): Record<StanceId, number> {
  const s = stanceOf(g); if (!s) return n
  const ids = Object.keys(n) as StanceId[], mid = ids.reduce((a, k) => a + n[k], 0) / ids.length, l = Math.min(1, level / A.tree), top = Math.max(n[s], mid) * (1 + A.point * l * known), more = 1 + Math.max(0, level - A.tree) * A.after, mine = 1 + lent(g, 'own')
  return Object.fromEntries(ids.map(k => [k, k === s ? top * (1 + A.own * l) * more * mine : Math.max(n[k], mid * (A.least + A.lend * l), top * A.share * (1 + l) / 2) * more])) as Record<StanceId, number>
}

// ---- what he can do
/** He takes one. Before that nothing counts for it. */
export function take(f: Known, kind: ArtKind, now: number): Game { return f.g.artifact || !ARTIFACT[kind] ? f.g : { ...f.g, artifact: { kind, from: f.effort, at: now, tree: {} } } }
/** Another one for a streak pause, asked for by the owner. The level stays, and its points are free again. The ledger line is named after which change it is, so two devices pay once. */
export function swap(g: Game, kind: ArtKind, now: number): Game {
  const a = g.artifact; if (!a || a.kind === kind || !ARTIFACT[kind] || !tokensOf(g, 'pause')) return g
  const n = (a.swaps ?? 0) + 1; return { ...g, artifact: { kind, from: a.from, at: now, swaps: n, tree: {} }, ledger: { ...g.ledger, [`artifact-${n}`]: { p: -1, at: now } } }
}
const full = (g: Has, t: ArtTalent) => points(g, t.id) >= t.max
/** Whether what stands before it is full. */
export const opened = (g: Has, t: ArtTalent): boolean => { const k = kindOf(g), l = k && TREE[k]; return !!l && l.includes(t) && (t.kind === 'crown' ? l.every(x => x === t || full(g, x)) : !t.row || full(g, l.find(x => x.branch === t.branch && x.row === t.row - 1)!)) }
export const canImbue = (g: Has, id: string, level: number) => { const t = ALL[id]; return !!t && opened(g, t) && !full(g, t) && leftAt(g, level) > 0 }
export const imbue = (g: Game, id: string, level: number): Game => canImbue(g, id, level) ? { ...g, artifact: { ...g.artifact!, tree: { ...g.artifact!.tree, [id]: points(g, id) + 1 } } } : g
/** All points back, free as with the other talents. */
export const unbind = (g: Game): Game => spentIn(g) ? { ...g, artifact: { ...g.artifact!, tree: {} } } : g
/** Spends every point in a plain way: one branch after the other, the one that was begun first. */
export function imbueAll(g: Game, level: number): Game {
  const k = kindOf(g); if (!k) return g; const had = (b: number) => TREE[k].filter(t => t.branch === b).reduce((n, t) => n + points(g, t.id), 0), order = [0, 1, 2].sort((a, b) => had(b) - had(a) || a - b)
  for (const b of [...order, 3]) for (const t of TREE[k].filter(t => t.branch === b)) for (let i = 0; i < t.max; i++) g = imbue(g, t.id, level)
  return g
}

// ---- how it is seen
/** Great talents that show in the fight (../art/artifact.js). */
export const boonOf = (g: Has) => { const k = kindOf(g); return k ? TREE[k].filter(t => t.branch === 0 && t.kind === 'great' && points(g, t.id)).map(t => t.id) : [] }
/** As others get it: "axe-4", the kind and its shape. "axe-4-x" when another look lies over it: then only its aura and its effects show (wardrobe.ts). */
export const shownAs = (f: Known): string | undefined => { const v = artOf(f); return v ? `${v.kind}-${v.form}` : undefined }
export const readArtifact = (s: unknown) => typeof s === 'string' && /^(axe|bow|staff)-[1-4](-x)?$/.test(s) ? s : ''
export const paintingOf = (w: Pick<Look, 'artifact'>) => w.artifact && !w.artifact.endsWith('-x') ? `aw-${w.artifact}` : undefined
/** Whose aura stands around him, also under another look. */
export const auraOf = (w: Pick<Look, 'artifact'>) => w.artifact ? `aw-${w.artifact.slice(0, w.artifact.lastIndexOf('-x') > 0 ? -2 : undefined)}` : undefined
export const stanceShown = (w: Pick<Look, 'artifact'>): StanceId | null => w.artifact ? ARTIFACT[w.artifact.split('-')[0] as ArtKind]?.stance ?? null : null
/** Two devices: the one that was changed more often for a pause, or else what the device used last (own) says. Never fewer points than the same weapon has on either. */
export function joinArtifact(own: Artifact | null | undefined, other: Artifact | null | undefined): Artifact | null {
  if (!own || !other) return own ?? other ?? null
  const far = (other.swaps ?? 0) > (own.swaps ?? 0) ? other : own; return { ...far, from: Math.min(own.from, other.from) }
}
