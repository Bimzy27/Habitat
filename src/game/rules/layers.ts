import type { DateKey } from '../../lib/types'
import { range } from '../../lib/dates'
import { ITEM, KINDS, REALMS, TRACKS } from './items'
import { TUNING as T } from './tuning'
import type { Game, Item, Kind, LayerView, Slot } from './types'

/** Everything the layers read, worked out once from the saved facts. */
export interface Facts {
  g: Game; day: DateKey
  level: number; into: number; effort: number; active: number; flame: number
  best: number
  owned: Set<string>; relics: Record<string, number>
  mastery: Record<Kind, { level: number; into: number; need: number }>
}
export const ownedItems = (g: Game) => new Set(Object.values(g.loot).flatMap(l => l.items).filter(id => id in ITEM))
export const itemPower = (i: Item, forge = 0) => Math.round(T.itemPower[i.rarity] * (1 + T.power.perForge * forge))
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
    if (d !== day) flame = e ? Math.min(T.flame.max, flame + 1) : Math.max(0, flame - T.flame.lose)
  }
  let level = 1, into = xp
  while (into >= T.xpToNext(level)) into -= T.xpToNext(level++)
  const mastery = Object.fromEntries(Object.entries(points).map(([k, p]) => { let n = 0; while (p >= T.mastery.step * (n + 1)) p -= T.mastery.step * ++n; return [k, { level: n, into: p, need: T.mastery.step * (n + 1) }] })) as Facts['mastery']
  return { g, day, level, into, effort, active, flame, best: bestWave(g), owned: ownedItems(g), relics, mastery }
}

export function gearOf(f: Facts) {
  let sum = 0
  for (const id of f.owned) { const i = ITEM[id], p = itemPower(i, f.g.forge[id]); sum += f.g.worn[i.slot] === id ? p : p * T.power.unworn }
  const w = (['weapon', 'head', 'body', 'back'] as Slot[]).map(k => ITEM[f.g.worn[k] ?? '']?.realm)
  return { gear: Math.round(sum * (1 + (f.relics.stone ?? 0) * .1 + (f.g.study.smith ?? 0) * T.study.each)), set: w[0] !== undefined && w.every(r => r === w[0]) ? REALMS[w[0]].set : null }
}

/**
 * The progression systems. Power = everything added together x every multiplier.
 * To layer in a new system, add an entry: when it opens (as the best wave reached) and what it is worth.
 */
interface Layer { id: string; name: string; opens: number; worth: (f: Facts) => { add?: number; mult?: number } }
export const LAYERS: Layer[] = [
  { id: 'level', name: 'Level', opens: 1, worth: f => ({ add: T.power.base + T.power.perLevel * (f.level - 1) }) },
  { id: 'gear', name: 'Gear', opens: 1, worth: f => { const x = gearOf(f); return { add: x.gear, mult: x.set ? 1 + T.power.setBonus : 1 } } },
  { id: 'spirit', name: 'Spirit', opens: 1, worth: f => ({ mult: 1 + (T.spirit.today + (f.relics.horn ?? 0) * .05) * Math.min(1, (f.g.days[f.day]?.e ?? 0) / T.fullDay) + f.flame * T.spirit.perFlame }) },
  { id: 'train', name: 'Training', opens: 1, worth: f => ({ mult: TRACKS.reduce((a, t) => a * (1 + (f.g.train[t.id] ?? 0) * T.train.each), 1) }) },
  { id: 'relics', name: 'Relics', opens: T.opens.relics, worth: f => ({ mult: 1 + (f.relics.heart ?? 0) * .08 }) },
  { id: 'mastery', name: 'Mastery', opens: T.opens.mastery, worth: f => ({ mult: 1 + Object.values(f.mastery).reduce((a, m) => a + m.level, 0) * T.mastery.each }) },
  { id: 'study', name: 'Study', opens: T.opens.study, worth: f => ({ mult: 1 + (f.g.study.blade ?? 0) * T.study.each }) },
  { id: 'feathers', name: 'Feathers', opens: T.opens.feathers, worth: f => ({ mult: 1 + f.g.feathers * T.feathers.each }) }
]
export function powerOf(f: Facts): { power: number; boss: number; layers: LayerView[] } {
  let add = 0, mult = 1
  const layers = LAYERS.map(l => { const open = f.best >= l.opens, w = open ? l.worth(f) : {}, v = { id: l.id, name: l.name, open, opens: l.opens, add: Math.round(w.add ?? 0), mult: w.mult ?? 1 }; add += v.add; mult *= v.mult; return v })
  const power = Math.round(add * mult)
  return { power, boss: power * (1 + (f.relics.tooth ?? 0) * .1 + (f.g.study.lore ?? 0) * .1), layers }
}
