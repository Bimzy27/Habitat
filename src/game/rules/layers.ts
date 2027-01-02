import type { DateKey } from '../../lib/types'
import { addDays, range } from '../../lib/dates'
import { BUILDS_UP, ITEM, KINDS, POSITIONS, REALMS, slotsFor, STARTER } from './items'
import { isChased } from './chase'
import { made } from './workshop'
import { allItems, gearOf, reader, wear } from './gear'
import { add, ATTRS, derive, noMods, type Mods, type School, type Sheet, type Stats } from './stats'
import { raceOf } from './races'
import { ARMS, each, mean, STANCE, type StanceId, weakAt } from './stances'
import { cast } from './spells'
import { applyTalents, inPath, PATHS, talent } from './talents'
import { signed, signOf, signWorth } from './signature'
import { TUNING as T } from './tuning'
import { dish, findsAt, levelOf, served } from './trades'
import { stoneBoost } from './mine'
import { totemBoost } from './grove'
import { bookBoost } from './water'
import { levelIn, lift, stanceOf } from './artifact'
import { helping } from './pets'
import { isOpen, sworn, told, vowsKept } from './chapters'
import { marked } from './deeds'
import { looked } from './wardrobe'
import { wholeBoost } from './chase'
import { gift } from './tree'
import { type Fight, KITS } from './kits'
import { learned, TRACKS } from './drills'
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

/** How much more his relics count for, by a vow and the skill tree. */
export const charmed = (g: Game) => (sworn(g, 'giants') ? T.vows.giants.relics : 1) * (1 + gift(g, 'relics'))

/** What the days of a hero add up to, until one day. */
interface Walk { xp: number; flame: number; effort: number; active: number; points: Record<Kind, number> }
// The fight is worked out every second and asks for this dozens of times, while the days only change when a habit does. So each list of days keeps its sums, and nobody may change a list that was read.
const WALKS = new WeakMap<Game['days'], Map<string, Walk>>()
function walk(g: Game, day: DateKey, quills: number): Walk {
  const key = `${g.start}/${day}/${quills}`; let all = WALKS.get(g.days); const was = all?.get(key); if (was) return was
  let xp = 0, flame = 0, effort = 0, active = 0
  const points = Object.fromEntries(Object.keys(KINDS).map(k => [k, 0])) as Record<Kind, number>
  if (g.start) for (const d of range(g.start, day)) {
    const x = g.days[d], e = x?.e ?? 0
    // The boost is the momentum the day began with, so the first habit of the day already counts for more.
    xp += Math.round(e * (1 + flame * T.flame.perDay + quills * .04)); effort += e
    for (const k in x?.k) points[k as Kind] += (x!.k![k as Kind] ?? 0) / T.fullDay * T.mastery.perDay
    if (e) active++
    if (d !== day) flame = e ? Math.min(T.flame.max, flame + 1) : x?.r ? flame : Math.max(0, flame - T.flame.lose)
  }
  const w = { xp, flame, effort, active, points }; if (!all) WALKS.set(g.days, all = new Map()); if (all.size > 20) all.clear(); all.set(key, w); return w
}
export function gather(g: Game, day: DateKey): Facts {
  const relics: Record<string, number> = {}
  for (const l of Object.values(g.loot)) if (l.relic) relics[l.relic] = (relics[l.relic] ?? 0) + 1
  const { xp, flame, effort, active, points } = walk(g, day, relics.quill ?? 0)
  let level = 1, into = xp
  while (into >= T.xpToNext(level)) into -= T.xpToNext(level++)
  const mastery = Object.fromEntries(Object.entries(points).map(([k, p]) => { let n = 0; while (p >= T.mastery.step * (n + 1)) p -= T.mastery.step * ++n; return [k, { level: n, into: p, need: T.mastery.step * (n + 1) }] })) as Facts['mastery']
  return { g, day, level, into, effort, active, flame, best: bestWave(g), feast: (g.days[day]?.e ?? 0) > 0, owned: allItems(g), relics: Object.fromEntries(Object.entries(relics).map(([k, n]) => [k, n * charmed(g)])), held: relics, mastery }
}

/** What all layers add up to, before it becomes a character sheet. */
export interface Total { stats: Stats; mods: Mods & { surge: number; gold: number }; shield: boolean }
/**
 * The progression systems. Each one gives stats, or makes the ones he has count for more.
 * To layer in a new system, add an entry: when it opens (as the best wave reached) and what it does.
 */
interface Layer { id: string; name: string; opens: number; always?: true; does?: (t: Total, f: Facts) => void; stance?: (t: Total, f: Facts, s: StanceId) => void } // stance: what it does in one stance only, on top of what it does in all. always: it counts from the first wave, only its page opens later
const every = (n: number): Stats => Object.fromEntries(ATTRS.map(a => [a, n]))
export const LAYERS: Layer[] = [
  { id: 'level', name: tr('Level'), opens: 1, does: (t, f) => { const l = f.level - 1; t.stats = add(t.stats, every(T.power.attribute + T.power.perLevel * l + T.power.levelGrows * Math.max(0, l - T.power.growsFrom) ** 2)) } },
  { id: 'gear', name: tr('Gear'), opens: 1, stance: (t, f, s) => wearing(t, gearFor(f)[s]) },
  { id: 'talents', name: tr('Talents'), opens: 1, does: (t, f) => { t.mods.surge *= (1 + talent(f.g, 'surge')) * (1 + signed(f.g, 'trail')); t.mods.gold *= (1 + talent(f.g, 'gold')) * (1 + signed(f.g, 'hoard')) }, stance: (t, f, s) => { applyTalents(f.g, s, t.mods); if (signOf(f.g, s)?.goal === 'giant') t.mods.boss *= 1 + signWorth(f.g, s, 'giant') } },
  { id: 'mastery', name: tr('Habits'), opens: 1, does: (t, f) => { for (const a of ATTRS) t.mods.attr[a] *= 1 + (habitBoost(f, a) - 1) * (1 + gift(f.g, 'habit')) } },
  { id: 'spirit', name: tr('Momentum'), opens: 1, does: (t, f) => { t.mods.all *= 1 + ((T.spirit.today + (f.relics.horn ?? 0) * T.horn) * Math.min(1, (f.g.days[f.day]?.e ?? 0) / T.fullDay) + f.flame * T.spirit.perFlame) * (1 + gift(f.g, 'rested')) } },
  { id: 'train', name: tr('Trainer'), opens: 1, does: (t, f) => { for (const x of TRACKS) {
    const n = x.on === 'sheet' ? learned(f.g, x) : 0, k = x.gives as 'crit' | 'guard' | 'boss' | 'gold' | 'surge' | 'all'; if (!n) continue
    if (x.attrs) for (const a of x.attrs) t.mods.attr[a] *= 1 + n; else if (k === 'crit' || k === 'guard') t.mods[k] += n; else t.mods[k] *= 1 + n
  } } },
  { id: 'spells', name: tr('Spells'), opens: T.opens.spells, always: true, stance: (t, f, s) => cast(f, s, t.mods, (1 + (s === 'magic' ? talent(f.g, 'echo') : 0)) * (1 + gift(f.g, 'spells'))) },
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
  { id: 'study', name: tr('Workshop'), opens: T.opens.study, does: (t, f) => { t.mods.all *= 1 + made(f.g, 'attrs'); t.mods.off *= 1 + made(f.g, 'off'); t.mods.tough *= 1 + made(f.g, 'tough'); t.mods.boss *= 1 + made(f.g, 'boss') } },
  { id: 'wood', name: tr('Woodcutting'), opens: T.opens.wood, does: (t, f) => { t.mods.tough *= skill(f, 'wood') * totemBoost(f.g, 'bear'); t.mods.off *= totemBoost(f.g, 'wolf'); t.mods.surge *= totemBoost(f.g, 'raven'); t.mods.all *= keepsakes(f, 'wood') * (1 + keep(f, 'hall') * T.halls.all); t.mods.boss *= 1 + keep(f, 'war') * T.halls.boss; t.mods.gold *= 1 + keep(f, 'bank') * T.halls.gold } },
  { id: 'fish', name: tr('Fishing'), opens: T.opens.fish, does: (t, f) => { t.mods.rec *= skill(f, 'fish'); t.mods.all *= keepsakes(f, 'fish') * bookBoost(f.g); if (!f.feast) return; const on = (d: string) => served(f.g, d), n = (d: string) => f.g.dishes[d] ?? 0; if (on('stew')) t.mods.all *= 1 + dish('all', n('stew')) * (1 + gift(f.g, 'cook')); if (on('roast')) t.mods.boss *= 1 + dish('boss', n('roast')) * (1 + gift(f.g, 'cook')); if (on('plate')) t.mods.gold *= 1 + dish('gold', n('plate')) * (1 + gift(f.g, 'cook')) } },
  { id: 'artifact', name: tr('Artifact weapon'), opens: T.opens.artifact }, // it lifts the finished stances, see sums
  { id: 'book', name: tr('Book of Deeds'), opens: 1, does: (t, f) => { t.mods.all *= (1 + marked(f.g, 'all')) * (1 + wholeBoost(f.g)); t.mods.gold *= 1 + marked(f.g, 'gold') } }, // faster professions: workBy in chapters.ts
  { id: 'wardrobe', name: tr('Wardrobe'), opens: 1, does: (t, f) => { t.mods.all *= 1 + looked(f.g, 'all') } } // what is worn over the gear counts for nothing, only how much was found. Fuller chests and the push from habits: game.ts
]
const tradeLevel = (f: Facts, id: TradeId) => levelOf(f.g.trades[id]?.w ?? 0, f.level), skill = (f: Facts, id: TradeId) => 1 + tradeLevel(f, id) * T.trades.skill * (1 + gift(f.g, 'masters')), keepsakes = (f: Facts, id: TradeId) => 1 + findsAt(tradeLevel(f, id)) * T.trades.find * (1 + gift(f.g, 'finds')), keep = (f: Facts, id: string) => (f.g.halls[id] ?? 0) * (1 + gift(f.g, 'keep'))
const gearBoost = (f: Facts) => (1 + gift(f.g, 'gear')) * (1 + (f.relics.stone ?? 0) * T.stone + made(f.g, 'gear'))
/** The habits that build an attribute add up. */
export const habitBoost = (f: Pick<Facts, 'mastery'>, a: string) => 1 + (Object.keys(BUILDS_UP) as Kind[]).reduce((n, k) => n + (BUILDS_UP[k] === a ? f.mastery[k].level : 0), 0) * T.mastery.each
const wearing = (t: Total, w: ReturnType<typeof gearOf>) => { t.stats = add(t.stats, w.stats); t.mods.all *= w.all; t.mods.off *= 1 + w.proc; t.shield = w.shield; for (const k in w.gives) { const n = w.gives[k as Fight]!; if (k === 'crit' || k === 'dodge' || k === 'guard') t.mods[k] += n; else t.mods[k as 'all'] *= 1 + n } }
// One look at the bag serves every question about the same moment.
const seen = new WeakMap<Facts, Record<StanceId, ReturnType<typeof gearOf>>>(), gearFor = (f: Facts) => { let w = seen.get(f); if (!w) { const read = reader(f.g, f.owned, f.level, gearBoost(f)); seen.set(f, w = each(s => read(f.g.worn, s.id))) } return w }
/** The magic of the realm he is in: that is the resistance that counts. */
const schoolAt = (g: Game): School => REALMS[Math.floor((Math.ceil(g.run.wave / T.wave.perFall) - 1) / T.wave.fallsPerRealm) % REALMS.length].school

/** Everything he is in each stance. Only the weapon in his hands and the spells differ, so the rest is worked out once. */
export function totalOf(f: Facts, skip?: string): Record<StanceId, Total> {
  const t: Total = { stats: {}, mods: { ...noMods(), surge: 1, gold: 1 }, shield: false }, on = LAYERS.filter(l => l.id !== skip && (l.always || isOpen(f.g, l.id)))
  raceOf(f.g.race).does(t.mods)
  for (const l of on) l.does?.(t, f)
  helping(f, t.mods) // pets
  return each(({ id }) => { const own = copy(t); for (const l of on) l.stance?.(own, f, id); return own })
}
const copy = (t: Total): Total => ({ ...t, mods: { ...t.mods, attr: { ...t.mods.attr } } })
const sum = (f: Facts, t: Total, s: StanceId) => derive(t.stats, t.mods, f.level, { shield: t.shield, stance: STANCE[s], school: schoolAt(f.g) })
/** All three stances, with what the artifact weapon makes of them. skip: without that one. */
const sums = (f: Facts, t: Record<StanceId, Total>, skip?: string) => raised(f, each(s => sum(f, t[s.id], s.id)), skip), meanPower = (d: ReturnType<typeof sums>) => Math.round(mean(each(s => d[s.id].power)))
function raised<X extends { power: number; boss: number }>(f: Facts, d: Record<StanceId, X>, skip?: string): Record<StanceId, X> {
  const at = skip === 'artifact' ? null : levelIn(f); if (!at) return d
  const known = inPath(f.g, PATHS.find(p => p.id === stanceOf(f.g))!), power = lift(f.g, at.level, each(s => d[s.id].power), known), boss = lift(f.g, at.level, each(s => d[s.id].boss), known); return each(s => ({ ...d[s.id], power: Math.round(power[s.id]), boss: boss[s.id] }))
}
/** power: the mean of the three stances, which is the one number shown. might and bosses: what he has in each, which is what the waves go by. */
export interface Strength { power: number; might: Record<StanceId, number>; bosses: Record<StanceId, number>; surge: number; gold: number; stances: Record<StanceId, { power: number; boss: number; sheet: Sheet }>; sheet: Sheet }
export function powerOf(f: Facts): Strength { const t = totalOf(f), d = sums(f, t), { surge, gold } = t.melee.mods; return { power: meanPower(d), might: each(s => d[s.id].power), bosses: each(s => d[s.id].boss), stances: d, sheet: d[weakAt(f.g.run.wave)].sheet, surge, gold } }
/** Each system with how much stronger it makes him, for the board. That takes his whole Power once more for each of them, so it is only worked out where somebody looks at it, and not with every second of the fight. */
export const layersOf = (f: Facts, power: number): LayerView[] => LAYERS.map(l => {
  const open = isOpen(f.g, l.id); let known: number | undefined
  return { id: l.id, name: l.name, open, opens: l.opens, get mult() { return known ??= open && l.id !== 'level' ? power / Math.max(1, meanPower(sums(f, totalOf(f, l.id), l.id))) : 1 } }
})

/** Power in any outfit, quickly: everything but the gear is only worked out once. skip: 'artifact' for what it is without the artifact weapon. */
export function fitting(f: Facts, skip?: string): (worn: Game['worn']) => number {
  const rest = totalOf(f, 'gear'), read = reader(f.g, f.owned, f.level, gearBoost(f))
  return worn => meanPower(raised(f, each(({ id }) => { const t = copy(rest[id]); wearing(t, read(worn, id)); return sum(f, t, id) }), skip))
}
/**
 * The strongest outfit from what he has found, over all three stances.
 * An artifact weapon lifts the stances that are behind, so what he holds there hardly counts any more and a common shield can win by a hair.
 * Such a near tie goes to the outfit that is the strongest without it: his best weapons stay in his hands.
 */
export function strongest(f: Facts): Game['worn'] {
  const fit = fitting(f), top = searched(f, fit); if (!levelIn(f)) return top
  const alone = fitting(f, 'artifact'), own = searched(f, alone, top), near = fit(top) * (1 - T.artifact.tie) // a small step from there, so it starts where the first search ended
  const best = fit(own) >= near ? own : top, now = f.g.worn; return fit(now) >= near && alone(now) >= alone(best) * (1 - T.artifact.tie) ? now : best // and no change of clothes for a hair
}
/** Tries what he wears now, and each set he has begun, and improves it piece by piece. */
function searched(f: Facts, fit: (worn: Game['worn']) => number, near?: Game['worn']): Game['worn'] {
  // The search comes back to the same outfits again and again, so each one is only measured once.
  const known = new Map<string, number>(), score = (w: Game['worn']) => { const k = POSITIONS.map(p => w[p] ?? '').join(); let n = known.get(k); if (n === undefined) known.set(k, n = fit(w)); return n }
  const have = [...f.owned].map(id => ITEM[id]), offs = have.filter(i => i.slot === 'off'), begun = [...new Set(have.flatMap(i => i.realm ?? []))].filter(r => have.filter(i => i.realm === r).length > 3)
  const suits = [...begun.map(r => have.filter(i => i.realm === r)), ...KITS.map(k => have.filter(i => k.items.includes(i.id))).filter(l => l.length > 2)]
  const over = (base: Game['worn']) => suits.map(l => l.reduce((worn, i) => wear({ ...f.g, worn }, i.id).worn, base)).map(w => ({ w, n: score(w) })).sort((a, b) => b.n - a.n).slice(0, 2).map(x => x.w)
  const plain = Object.values(f.g.worn).some(id => isChased(id!)) ? POSITIONS.reduce<Game['worn']>((w, p) => { const now = w[p]; if (!now || !isChased(now)) return w; const { [p]: _, ...bare } = w; return STARTER[p] ? { ...bare, [p]: STARTER[p] } : bare }, f.g.worn) : f.g.worn // without the chased ones: from there it climbs to the best of the chests
  // Loose items only differ in how strong they are, so the few best for each place are found once. Only pieces of a set depend on what else he wears.
  const loose = have.filter(i => !isChased(i.id) && !(i.realm !== undefined && begun.includes(i.realm))), base = near ?? f.g.worn, good = new Set<string>(Object.values(f.g.worn) as string[])
  for (const slot of new Set(loose.map(i => i.slot))) for (const { i } of loose.filter(i => i.slot === slot).map(i => ({ i, n: score(wear({ ...f.g, worn: base }, i.id).worn) })).sort((a, b) => b.n - a.n).slice(0, 4)) good.add(i.id)
  const few = new Set(loose.map(i => i.id)), likely = have.filter(i => !few.has(i.id) || good.has(i.id))
  let best = near ?? f.g.worn, top = score(best); const from = near ? [near] : f.g.worn === plain ? [plain] : [f.g.worn, plain]
  let laid: Game['worn'] | null = null
  for (let k = 0; k < from.length; k++) {
    let worn = from[k]; let at = score(worn)
    const take = (w: Game['worn']) => { const n = score(w); if (n > at) { at = n; worn = w } }
    for (let round = 0; round < 6; round++) {
      const was = at
      for (const pos of POSITIONS) if (!(ARMS as string[]).includes(pos)) for (const i of likely) if (slotsFor(i).includes(pos) && worn[pos] !== i.id) take(wear({ ...f.g, worn }, i.id, pos).worn)
      // A weapon for one hand may only be the better one together with something in the other.
      // Trying every one with every other would take far too long with a full bag, so only the best few of the other hand are paired up.
      for (const arm of ARMS) {
        const arms = likely.filter(i => i.slot === arm), light = arms.find(i => !i.two), now = worn, best3 = light ? offs.filter(o => likely.includes(o)).map(o => ({ o, n: score({ ...now, [arm]: light.id, off: o.id }) })).sort((a, b) => b.n - a.n).slice(0, 3) : []
        for (const w of arms) { take({ ...worn, [arm]: w.id }); if (!w.two) for (const { o } of best3) take({ ...worn, [arm]: w.id, off: o.id }) }
      }
      // A set only pays at its steps, so its best pieces are also tried on together.
      for (const l of suits) { let now = worn; for (const { i } of l.filter(i => !Object.values(now).includes(i.id)).map(i => ({ i, n: score(wear({ ...f.g, worn: now }, i.id).worn) })).sort((a, b) => b.n - a.n).slice(0, 6)) { now = wear({ ...f.g, worn: now }, i.id).worn; take(now) } }
      if (at === was) break
    }
    if (at > top) { top = at; best = worn }
    if (!near && k === from.length - 1 && laid !== best && from.length < 9) { laid = best; from.push(...over(best)) } // each set is laid over the best so far, so the two that are most worth going on with show
  }
  return best
}
export type { Slot }
