import type { DateKey } from '../../lib/types'
import { addDays, range } from '../../lib/dates'
import { BUILDS_UP, ITEM, KINDS, POSITIONS, REALMS, slotsFor, TRACKS } from './items'
import { gearOf, ownedItems, reader, wear } from './gear'
import { add, ATTRS, derive, noMods, type Mods, type School, type Sheet, type Stats } from './stats'
import { raceOf, STYLES, type Style } from './races'
import { applyTalents } from './talents'
import { TUNING as T } from './tuning'
import { dish, findsAt, levelOf, served } from './trades'
import { stoneBoost } from './mine'
import { totemBoost } from './grove'
import { bookBoost } from './water'
import { helping } from './pets'
import { isOpen, lesson, sworn, told, vowsKept } from './chapters'
import { marked } from './deeds'
import { gift } from './tree'
import type { Game, Kind, LayerView, Slot, TradeId } from './types'
import { tr } from '../../lib/words'

/** Everything the layers read, worked out once from the saved facts. */
export interface Facts {
  g: Game; day: DateKey
  level: number; into: number; effort: number; active: number; flame: number
  best: number; feast: boolean // whether anything was done that day, which is what brings the feast to the table
  owned: Set<string>; relics: Record<string, number>; held: Record<string, number> // held: how many he has. relics: what they count for
  mastery: Record<Kind, { level: number; into: number; need: number }>
}
export const bestWave = (g: Game) => Math.max(g.run.wave, ...g.tops)

export function gather(g: Game, day: DateKey): Facts {
  const relics: Record<string, number> = {}
  for (const l of Object.values(g.loot)) if (l.relic) relics[l.relic] = (relics[l.relic] ?? 0) + 1
  let xp = 0, flame = 0, effort = 0, active = 0
  const points = Object.fromEntries(Object.keys(KINDS).map(k => [k, 0])) as Record<Kind, number>
  if (g.start) for (const d of range(g.start, day)) {
    const x = g.days[d], e = x?.e ?? 0
    // The boost is the momentum the day began with, so the first habit of the day already counts for more.
    xp += Math.round(e * (1 + flame * T.flame.perDay + (relics.quill ?? 0) * .04)); effort += e
    for (const k in x?.k) points[k as Kind] += (x!.k![k as Kind] ?? 0) / T.fullDay * T.mastery.perDay
    if (e) active++
    if (d !== day) flame = e ? Math.min(T.flame.max, flame + 1) : x?.r ? flame : Math.max(0, flame - T.flame.lose)
  }
  let level = 1, into = xp
  while (into >= T.xpToNext(level)) into -= T.xpToNext(level++)
  const mastery = Object.fromEntries(Object.entries(points).map(([k, p]) => { let n = 0; while (p >= T.mastery.step * (n + 1)) p -= T.mastery.step * ++n; return [k, { level: n, into: p, need: T.mastery.step * (n + 1) }] })) as Facts['mastery']
  return { g, day, level, into, effort, active, flame, best: bestWave(g), feast: (g.days[day]?.e ?? 0) > 0, owned: ownedItems(g), relics: Object.fromEntries(Object.entries(relics).map(([k, n]) => [k, n * (sworn(g, 'giants') ? T.vows.giants.relics : 1) * (1 + gift(g, 'relics'))])), held: relics, mastery }
}

/** What all layers add up to, before it becomes a character sheet. */
export interface Total { stats: Stats; mods: Mods & { surge: number; gold: number }; shield: boolean; style: Style }
/**
 * The progression systems. Each one gives stats, or makes the ones he has count for more.
 * To layer in a new system, add an entry: when it opens (as the best wave reached) and what it does.
 */
interface Layer { id: string; name: string; opens: number; does: (t: Total, f: Facts) => void }
const every = (n: number): Stats => Object.fromEntries(ATTRS.map(a => [a, n]))
export const LAYERS: Layer[] = [
  { id: 'level', name: tr('Level'), opens: 1, does: (t, f) => { t.stats = add(t.stats, every(T.power.attribute + T.power.perLevel * (f.level - 1))) } },
  { id: 'gear', name: tr('Gear'), opens: 1, does: (t, f) => wearing(t, gearFor(f)) },
  { id: 'talents', name: tr('Talents'), opens: 1, does: (t, f) => { const m = { ...noMods(), surge: 1, gold: 1 }; applyTalents(f.g, m); for (const a of ATTRS) t.mods.attr[a] *= m.attr[a]; for (const k of ['all', 'off', 'tough', 'rec', 'boss', 'surge', 'gold'] as const) t.mods[k] *= m[k]; for (const k of ['crit', 'hit', 'dodge', 'guard'] as const) t.mods[k] += m[k] } },
  { id: 'mastery', name: tr('Habits'), opens: 1, does: (t, f) => { for (const a of ATTRS) t.mods.attr[a] *= 1 + (habitBoost(f, a) - 1) * (1 + gift(f.g, 'habit')) } },
  { id: 'spirit', name: tr('Rested'), opens: 1, does: (t, f) => { t.mods.all *= 1 + ((T.spirit.today + (f.relics.horn ?? 0) * T.horn) * Math.min(1, (f.g.days[f.day]?.e ?? 0) / T.fullDay) + f.flame * T.spirit.perFlame) * (1 + gift(f.g, 'rested')) } },
  { id: 'train', name: tr('Trainer'), opens: 1, does: (t, f) => { for (const x of TRACKS) for (const a of x.attrs) t.mods.attr[a] *= 1 + (f.g.train[x.id] ?? 0) * lesson(f.g) } },
  { id: 'feathers', name: tr('Ascension'), opens: T.opens.feathers, does: (t, f) => {
    // The nodes feathers bought, and the vow of this chapter. Feathers themselves give nothing. Some nodes work elsewhere: look for gift().
    const V = T.vows, { g } = f, has = (k: Parameters<typeof gift>[1]) => gift(g, k); for (const a of ATTRS) t.mods.attr[a] *= 1 + has(a); for (const k of ['crit', 'dodge', 'guard'] as const) t.mods[k] += has(k)
    t.mods.off *= (1 + has('off')) * (1 + f.flame * has('blood')) * (1 + Math.min(T.tree.bosses, has('conquer') && Object.keys(g.loot).filter(k => /^b\d/.test(k)).length) * has('conquer')); t.mods.tough *= (1 + has('tough')) * (1 + Math.min(T.tree.scars, told(g)) * has('scars')); t.mods.rec *= 1 + has('rec')
    t.mods.all *= (1 + has('all')) * (1 + (f.feast ? has('creature') : 0)) * (sworn(g, 'old') ? 1 + vowsKept(g).size * V.old.each : 1)
    t.mods.boss *= (1 + has('boss')) * (sworn(g, 'giants') ? V.giants.boss : 1) * (sworn(g, 'old') ? V.old.boss : 1); t.mods.gold *= (1 + has('gold')) * (1 + f.flame * has('interest')) * (1 + ((g.days[f.day]?.e ?? 0) >= T.fullDay ? has('rain') : 0)) * (sworn(g, 'craft') ? V.craft.gold : 1)
    t.mods.surge *= (1 + has('surge')) * (1 + ((g.days[addDays(f.day, -1)]?.e ?? 0) >= T.fullDay ? has('after') : 0)) * (sworn(g, 'dawn') ? V.dawn.surge : 1)
  } },
  { id: 'relics', name: tr('Relics'), opens: T.opens.relics, does: (t, f) => { t.mods.all *= 1 + (f.relics.heart ?? 0) * T.heart; t.mods.boss *= 1 + (f.relics.tooth ?? 0) * .1 } },
  { id: 'mine', name: tr('Mining'), opens: T.opens.mine, does: (t, f) => { t.mods.off *= skill(f, 'mine'); t.mods.all *= keepsakes(f, 'mine'); for (const a of ATTRS) t.mods.attr[a] *= stoneBoost(f.g, a) } },
  { id: 'study', name: tr('Workshop'), opens: T.opens.study, does: (t, f) => { t.mods.all *= 1 + (f.g.study.blade ?? 0) * T.study.enchant; t.mods.boss *= 1 + (f.g.study.lore ?? 0) * .1 } },
  { id: 'wood', name: tr('Woodcutting'), opens: T.opens.wood, does: (t, f) => { t.mods.tough *= skill(f, 'wood') * totemBoost(f.g, 'bear'); t.mods.off *= totemBoost(f.g, 'wolf'); t.mods.surge *= totemBoost(f.g, 'raven'); t.mods.all *= keepsakes(f, 'wood') * (1 + keep(f, 'hall') * T.halls.all); t.mods.boss *= 1 + keep(f, 'war') * T.halls.boss; t.mods.gold *= 1 + keep(f, 'bank') * T.halls.gold } },
  { id: 'fish', name: tr('Fishing'), opens: T.opens.fish, does: (t, f) => { t.mods.rec *= skill(f, 'fish'); t.mods.all *= keepsakes(f, 'fish') * bookBoost(f.g); if (!f.feast) return; const on = (d: string) => served(f.g, d), n = (d: string) => f.g.dishes[d] ?? 0; if (on('stew')) t.mods.all *= 1 + dish('all', n('stew')) * (1 + gift(f.g, 'cook')); if (on('roast')) t.mods.boss *= 1 + dish('boss', n('roast')) * (1 + gift(f.g, 'cook')); if (on('plate')) t.mods.gold *= 1 + dish('gold', n('plate')) * (1 + gift(f.g, 'cook')) } },
  { id: 'book', name: tr('Book of Deeds'), opens: 1, does: (t, f) => { t.mods.all *= 1 + marked(f.g, 'all'); t.mods.gold *= 1 + marked(f.g, 'gold') } } // faster professions: workBy in chapters.ts
]
const tradeLevel = (f: Facts, id: TradeId) => levelOf(f.g.trades[id]?.w ?? 0, f.level), skill = (f: Facts, id: TradeId) => 1 + tradeLevel(f, id) * T.trades.skill * (1 + gift(f.g, 'masters')), keepsakes = (f: Facts, id: TradeId) => 1 + findsAt(tradeLevel(f, id)) * T.trades.find * (1 + gift(f.g, 'finds')), keep = (f: Facts, id: string) => (f.g.halls[id] ?? 0) * (1 + gift(f.g, 'keep'))
const gearBoost = (f: Facts) => (1 + gift(f.g, 'gear')) * (1 + (f.relics.stone ?? 0) * T.stone + (f.g.study.smith ?? 0) * T.study.each)
/** The habits that build an attribute add up. */
export const habitBoost = (f: Pick<Facts, 'mastery'>, a: string) => 1 + (Object.keys(BUILDS_UP) as Kind[]).reduce((n, k) => n + (BUILDS_UP[k] === a ? f.mastery[k].level : 0), 0) * T.mastery.each
const wearing = (t: Total, w: ReturnType<typeof gearOf>) => { t.stats = add(t.stats, w.stats); t.mods.all *= w.all; t.mods.off *= 1 + w.proc; t.shield = w.shield; t.style = w.style }
// One look at the bag serves every question about the same moment.
const seen = new WeakMap<Facts, ReturnType<typeof gearOf>>(), gearFor = (f: Facts) => { let w = seen.get(f); if (!w) seen.set(f, w = gearOf(f.g, f.owned, f.level, gearBoost(f))); return w }
/** The magic of the realm he is in: that is the resistance that counts. */
const schoolAt = (g: Game): School => REALMS[Math.floor((Math.ceil(g.run.wave / T.wave.perFall) - 1) / T.wave.fallsPerRealm) % REALMS.length].school

export function totalOf(f: Facts, skip?: string): Total {
  const t: Total = { stats: {}, mods: { ...noMods(), surge: 1, gold: 1 }, shield: false, style: STYLES[0] }
  raceOf(f.g.race).does(t.mods)
  for (const l of LAYERS) if (l.id !== skip && isOpen(f.g, l.id)) l.does(t, f)
  helping(f, t.mods) // pets
  return t
}
const sum = (f: Facts, t: Total) => derive(t.stats, t.mods, f.level, { shield: t.shield, style: t.style, school: schoolAt(f.g) })
export function powerOf(f: Facts): { power: number; boss: number; surge: number; gold: number; sheet: Sheet } { const t = totalOf(f), d = sum(f, t); return { ...d, surge: t.mods.surge, gold: t.mods.gold } }
/** Each system with how much stronger it makes him, for the board. */
export const layersOf = (f: Facts, power: number): LayerView[] => LAYERS.map(l => ({ id: l.id, name: l.name, open: isOpen(f.g, l.id), opens: l.opens, mult: isOpen(f.g, l.id) && l.id !== 'level' ? power / Math.max(1, sum(f, totalOf(f, l.id)).power) : 1 }))

/** Power in any outfit, quickly: everything but the gear is only worked out once. */
export function fitting(f: Facts): (worn: Game['worn']) => number {
  const rest = totalOf(f, 'gear'), read = reader(f.g, f.owned, f.level, gearBoost(f))
  return worn => { const t: Total = { stats: rest.stats, mods: { ...rest.mods }, shield: false, style: STYLES[0] }; wearing(t, read(worn)); return sum(f, t).power }
}
/** The strongest outfit from what he has found. Tries what he wears now, and each set he has begun, and improves it piece by piece. */
export function strongest(f: Facts): Game['worn'] {
  const score = fitting(f), have = [...f.owned].map(id => ITEM[id]), hands = have.filter(i => i.slot === 'weapon'), offs = have.filter(i => i.slot === 'off'), begun = [...new Set(have.flatMap(i => i.realm ?? []))].filter(r => have.filter(i => i.realm === r).length > 3)
  const from = [f.g.worn, ...begun.map(r => have.filter(i => i.realm === r).reduce((g, i) => wear(g, i.id), f.g).worn).map(w => ({ w, n: score(w) })).sort((a, b) => b.n - a.n).slice(0, 2).map(x => x.w)]
  let best = f.g.worn, top = score(best)
  for (let worn of from) {
    let at = score(worn)
    const take = (w: Game['worn']) => { const n = score(w); if (n > at) { at = n; worn = w } }
    for (let round = 0; round < 2; round++) {
      const was = at
      for (const pos of POSITIONS) if (pos !== 'weapon' && pos !== 'off') for (const i of have) if (slotsFor(i).includes(pos) && worn[pos] !== i.id) take(wear({ ...f.g, worn }, i.id, pos).worn)
      for (const w of hands) { const { off: _, ...bare } = worn, one = { ...bare, weapon: w.id }; if (w.two || !offs.length) take(one); else for (const o of offs) take({ ...one, off: o.id }) }
      if (!hands.length) for (const o of offs) take({ ...worn, off: o.id })
      if (at === was) break
    }
    if (at > top) { top = at; best = worn }
  }
  return best
}
export type { Slot }
