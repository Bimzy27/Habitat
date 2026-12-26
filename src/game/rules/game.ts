import type { DateKey } from '../../lib/types'
import { addDays, range } from '../../lib/dates'
import type { Deed, Game, Item, Loot, Rarity, Reward, Slot, Streak, View } from './types'
import { ITEM, ITEMS, RARITIES, REALMS } from './items'
import { TUNING as T } from './tuning'

export const blankGame = (): Game => ({ start: null, gold: 0, at: 0, worn: {}, look: { hair: 'mane', skin: 1, lock: 0 }, days: {}, loot: {}, forge: {} })
export const fillGame = (g: Partial<Game> | undefined): Game => { const b = blankGame(); return { ...b, ...g, look: { ...b.look, ...g?.look } } }
export const begin = (g: Game, today: DateKey, now: number): Game => g.start ? g : { ...g, start: today, at: now, gold: T.gold.startWith }

// ---- effort
/** What each deed is worth today, in effort. */
export function worth(deeds: Deed[]): Map<string, number> {
  const core = deeds.filter(d => !d.extra).length
  return new Map(deeds.map(d => [d.id, d.extra ? (core ? T.extraDeed : T.extraAlone) : T.fullDay / core]))
}
export function effortOf(deeds: Deed[]) {
  const w = worth(deeds)
  return Math.min(T.dayCap, Math.round(deeds.reduce((a, d) => a + d.part * w.get(d.id)!, 0)))
}
/**
 * Writes down what was done. Today follows the ticks both ways. Earlier days can only grow, so editing or
 * deleting a habit never takes away what was earned. Returns the same object when nothing changed.
 */
export function settle(g: Game, deedsOn: (d: DateKey) => Deed[], today: DateKey, power: number): Game {
  if (!g.start) return g
  let days = g.days
  const from = addDays(today, -T.backfillDays)
  for (const d of range(from > g.start ? from : g.start, today)) {
    const e = effortOf(deedsOn(d)), old = days[d]
    if (!old ? !e : d === today ? e === old.e : e <= old.e) continue
    const p = old && e > old.e ? Math.round((old.e * old.p + (e - old.e) * power) / e) : old?.p ?? power
    days = { ...days, [d]: { e, p } }
  }
  return days === g.days ? g : { ...g, days }
}

// ---- strength
export const ownedItems = (g: Game) => new Set(Object.values(g.loot).flatMap(l => l.items).filter(id => id in ITEM))
export const itemPower = (i: Item, forge = 0) => Math.round(T.itemPower[i.rarity] * (1 + T.power.perForge * forge))
export const forgeCost = (i: Item, forge: number) => Math.round(T.forgeCost[i.rarity] * T.forgeGrowth ** forge / 5) * 5
function gearPower(g: Game, owned: Set<string>) {
  let sum = 0
  for (const id of owned) { const i = ITEM[id], p = itemPower(i, g.forge[id]); sum += g.worn[i.slot] === id ? p : p * T.power.unworn }
  const w = (['weapon', 'head', 'body', 'back'] as Slot[]).map(k => ITEM[g.worn[k] ?? '']?.realm)
  return { gear: Math.round(sum), set: w[0] !== undefined && w.every(r => r === w[0]) ? REALMS[w[0]].set : null }
}

// ---- rewards. Each source lists what has been earned. Add a source to layer in a new kind of reward.
interface Facts { effort: number; streaks: Streak[]; bossReady: boolean; bossesDown: number }
type Source = (f: Facts, g: Game) => Reward[]
const effortChests: Source = f => f.effort <= 0 ? [] : Array.from({ length: 1 + Math.floor(f.effort / T.effortPerChest) }, (_, i) => ({ id: `chest-${i}`, grade: 'chest' as const, title: i ? 'Chest' : 'First chest', why: i ? 'For the habits you kept' : 'For your first habit' }))
const streakChests: Source = f => f.streaks.flatMap(s => (s.unit === 'day' ? T.streakDays : T.streakWeeks).filter(n => s.best >= n).map(n => ({ id: `streak-${s.id}-${n}`, grade: 'streak' as const, title: 'Streak chest', why: `${s.name}: ${n} ${s.unit}s in a row` })))
export const SOURCES: Source[] = [effortChests, streakChests]
export const bossReward = (round: number): Reward => { const r = REALMS[Math.min(round, REALMS.length - 1)]; return { id: `boss-${round}`, grade: 'boss', title: r.boss, why: round < REALMS.length ? `The ${r.set} set` : 'Beaten again' } }

const seed = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
/** Decides what is inside. The same reward gives the same thing on every device. Always something new until everything is found. */
export function roll(r: Reward, g: Game, now: number): Loot {
  const owned = ownedItems(g), rnd = seed(`${r.id}/${g.start}`)
  if (r.grade === 'boss') {
    const set = ITEMS.filter(i => `boss-${i.realm}` === r.id && !owned.has(i.id)).map(i => i.id)
    return { items: set, gold: T.bossGold * (set.length ? 1 : T.nothingNew), at: now }
  }
  const pool = ITEMS.filter(i => i.realm === undefined && !owned.has(i.id)), gold = r.grade === 'streak' ? T.streakGold : T.chestGold
  if (!pool.length) return { items: [], gold: gold * T.nothingNew, at: now }
  if (r.id === 'chest-0' && !owned.has(T.firstItem)) return { items: [T.firstItem], gold, at: now }
  const odds = RARITIES.map(k => pool.some(i => i.rarity === k) ? T.odds[r.grade as 'chest' | 'streak'][k] : 0), total = odds.reduce((a, b) => a + b, 0)
  let x = rnd() * total, pick: Rarity | null = null
  RARITIES.forEach((k, i) => { if (!pick && odds[i] && (x -= odds[i]) < 0) pick = k })
  const from = pick ? pool.filter(i => i.rarity === pick) : pool
  return { items: [from[Math.floor(rnd() * from.length)].id], gold, at: now }
}

// ---- everything the screens need
export const bossMax = (round: number) => round < T.bosses.length ? T.bosses[round] : Math.round(T.bosses[T.bosses.length - 1] * T.bossGrowth ** (round - T.bosses.length + 1))
export function view(g: Game, streaks: Streak[], today: DateKey): View {
  let xp = 0, flame = 0, effort = 0, damage = 0, active = 0
  if (g.start) for (const d of range(g.start, today)) {
    const day = g.days[d], e = day?.e ?? 0
    // The boost is the momentum the day began with, so the first habit of the day already counts for more.
    xp += Math.round(e * (1 + flame * T.flame.perDay)); effort += e; damage += e * (day?.p ?? 0) / 100
    if (e) active++
    if (d !== today) flame = e ? Math.min(T.flame.max, flame + 1) : Math.max(0, flame - T.flame.lose)
  }
  let level = 1, into = xp
  while (into >= T.xpToNext(level)) into -= T.xpToNext(level++)
  const owned = ownedItems(g), { gear, set } = gearPower(g, owned)
  const power = Math.round((T.power.base + T.power.perLevel * (level - 1) + gear) * (set ? 1 + T.power.setBonus : 1))
  let round = 0, spent = 0
  while (g.loot[`boss-${round}`]) spent += bossMax(round++)
  const max = bossMax(round), hp = Math.max(0, Math.ceil(max - (damage - spent))), facts: Facts = { effort, streaks, bossReady: !hp, bossesDown: round }
  const now = g.days[today]?.e ?? 0, tier = T.swordDays.filter(n => active >= n).length
  return {
    level, into, need: T.xpToNext(level), power, gear, setBonus: set, flame, boost: flame * T.flame.perDay, effort: now, active, tier, nextTier: T.swordDays[tier] ?? null,
    realm: Math.min(round, REALMS.length - 1), round, boss: { hp: Math.min(max, hp), max, ready: !hp },
    rewards: SOURCES.flatMap(f => f(facts, g)).filter(r => !g.loot[r.id]), toChest: T.effortPerChest - effort % T.effortPerChest,
    rate: Math.round((T.gold.base + power * T.gold.perPower) * (1 + Math.min(1, now / T.fullDay))), combos: T.combos.filter(([, l]) => level >= l).map(([n]) => n), owned
  }
}
/** Gold found since it was last collected. He keeps going for a day, then waits for you. */
export const idleGold = (g: Game, v: View, now: number) => g.at ? Math.floor(v.rate * Math.min(T.gold.away, Math.max(0, now - g.at) / 3600_000)) : 0

// ---- what the person can do
export const collect = (g: Game, v: View, now: number): Game => ({ ...g, gold: g.gold + idleGold(g, v, now), at: now })
export const open = (g: Game, r: Reward, now: number): Game => { if (g.loot[r.id]) return g; const l = roll(r, g, now); return { ...g, gold: g.gold + l.gold, loot: { ...g.loot, [r.id]: l } } }
export const wear = (g: Game, slot: Slot, id: string | null): Game => { const worn = { ...g.worn }; if (id) worn[slot] = id; else delete worn[slot]; return { ...g, worn } }
export function upgrade(g: Game, id: string): Game {
  const n = g.forge[id] ?? 0, cost = forgeCost(ITEM[id], n)
  return n >= T.forgeMax || g.gold < cost || !ownedItems(g).has(id) ? g : { ...g, gold: g.gold - cost, forge: { ...g.forge, [id]: n + 1 } }
}
/** Puts on the strongest item in every slot. */
export function wearBest(g: Game): Game {
  const worn: Game['worn'] = {}
  for (const id of ownedItems(g)) { const i = ITEM[id], at = worn[i.slot]; if (!at || itemPower(i, g.forge[id]) > itemPower(ITEM[at], g.forge[at])) worn[i.slot] = id }
  return { ...g, worn }
}
