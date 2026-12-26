import type { DateKey } from '../../lib/types'
import { addDays, keyOf, range } from '../../lib/dates'
import type { Deed, Game, Kind, Loot, Rarity, Report, Reward, Slot, Streak, View } from './types'
import { ITEM, ITEMS, RARITIES, REALMS, RELICS, TOPICS, TRACKS } from './items'
import { type Facts, gather, gearOf, itemPower, ownedItems, powerOf } from './layers'
import { TUNING as T } from './tuning'
import { bossesBefore, fallsBefore, fight, isBoss, seconds } from './waves'
export { itemPower, ownedItems } from './layers'

export const blankGame = (): Game => ({ start: null, gold: 0, at: 0, acted: 0, worn: {}, look: { hair: 'mane', skin: 1, lock: 4 }, days: {}, loot: {}, forge: {}, run: { wave: 1, part: 0 }, climb: 0, tops: [], from: 0, feathers: 0, train: {}, study: {}, lab: null })
/** Fills in what a newer version added. Before there were waves the hero had dark hair by default: he gets his new look unless he was changed. */
export function fillGame(g: Partial<Game> | undefined): Game { const b = blankGame(), n = g && modern(g); return { ...b, ...n, look: { ...b.look, ...n?.look } } }
export const modern = <T extends Partial<Game>>(g: T): T => g.look && !g.run && g.look.lock === 0 ? { ...g, look: { ...g.look, lock: 4 } } : g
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
function kindsOf(deeds: Deed[]) {
  const w = worth(deeds), k: Partial<Record<Kind, number>> = {}
  for (const d of deeds) if (d.part) k[d.kind] = Math.round((k[d.kind] ?? 0) + d.part * w.get(d.id)!)
  return k
}
/**
 * Writes down what was done, and spends it: a finished habit pushes him ahead at once and shortens his study.
 * Today follows the ticks both ways, though a surge is only paid once. Earlier days can only grow, so editing or
 * deleting a habit never takes away what was earned. Returns the same object when nothing changed.
 */
export function settle(g: Game, deedsOn: (d: DateKey) => Deed[], today: DateKey, now: number): Game {
  if (!g.start) return g
  const from = addDays(today, -T.backfillDays), change: Game['days'] = {}
  let fresh = 0
  for (const d of range(from > g.start ? from : g.start, today)) {
    const deeds = deedsOn(d), e = effortOf(deeds), old = g.days[d], news = !old ? e > 0 : d === today ? e !== old.e : e > old.e
    if (!news && (!old || old.k || !e)) continue
    const paid = old?.b ?? 0, end = news ? e : old!.e
    fresh += Math.max(0, end - paid); change[d] = { e: end, p: old?.p ?? 0, b: Math.max(paid, end), k: kindsOf(deeds) }
  }
  if (!Object.keys(change).length) return g
  let n: Game = { ...bank(g, now).game }
  n = { ...n, days: { ...n.days, ...change }, lab: n.lab && fresh ? { ...n.lab, until: n.lab.until - fresh / T.fullDay * T.study.habitHours * HOUR } : n.lab }
  const f = gather(n, today), { power, boss } = powerOf(f)
  if (change[today]) n.days[today] = { ...n.days[today], p: power }
  return finishLab(fresh ? { ...n, ...push(n, surgeOf(f) * fresh / T.fullDay * 3600, power, boss, rateOf(f, power)) } : n, now)
}

// ---- the clock
const HOUR = 3600_000
const surgeOf = (f: Facts) => T.surgeHours * (1 + (f.relics.glass ?? 0) * .1 + (f.g.study.breath ?? 0) * .1)
const awayOf = (f: Facts) => T.gold.away + Math.min(24, (f.relics.lantern ?? 0) * 2)
const rateOf = (f: Facts, power: number) => T.gold.base * (power / 100) ** T.gold.power * (1 + (f.relics.coin ?? 0) * .1 + (f.g.study.trade ?? 0) * .1)
function push(g: Game, secs: number, power: number, boss: number, rate: number) {
  const r = fight(g.run, secs, power, boss)
  return { run: { wave: r.wave, part: r.part }, gold: g.gold + rate * (secs / 3600 + (r.waves - r.bosses) * T.gold.perWave + r.bosses * T.gold.perBoss) }
}
const finishLab = (g: Game, now: number): Game => g.lab && g.lab.until <= now ? { ...g, lab: null, study: { ...g.study, [g.lab.id]: (g.study[g.lab.id] ?? 0) + 1 } } : g
/**
 * Works out the fight up to now. It gives the same answer however often it is asked, so screens can call it every second
 * and nothing needs saving until the person does something. Each day is fought with that day's spirit.
 */
export function bank(g: Game, now: number): { game: Game; report: Report } {
  const none = { hours: 0, waves: 0, bosses: 0, gold: 0 }
  if (!g.start || !g.at || now <= g.at) return { game: g, report: none }
  let n = g, t = g.at
  const end = Math.min(now, g.at + awayOf(gather(g, keyOf(new Date(g.at)))) * HOUR)
  while (t < end) {
    const day = new Date(t), midnight = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime(), stop = Math.min(end, midnight, n.lab && n.lab.until > t ? n.lab.until : Infinity)
    const f = gather(n, keyOf(day)), { power, boss } = powerOf(f)
    n = finishLab({ ...n, ...push(n, (stop - t) / 1000, power, boss, rateOf(f, power)) }, stop); t = stop
  }
  n = finishLab({ ...n, at: now }, now)
  return { game: n, report: { hours: (end - g.at) / HOUR, waves: n.run.wave - g.run.wave, bosses: bossesBefore(n.run.wave) - bossesBefore(g.run.wave), gold: Math.floor(n.gold - g.gold) } }
}

// ---- costs
/** The highest upgrade his level allows. */
export const capOf = (g: Game, what: keyof typeof T.cap) => T.cap[what](gather(g, Object.keys(g.days).sort().pop() ?? g.start ?? '2000-01-01').level)
/** The level that allows the upgrade after the n-th one, or null when there is none. */
export const levelFor = (what: keyof typeof T.cap, n: number) => { for (let l = 1; l < 200; l++) if (T.cap[what](l) > n) return l; return null }
export const forgeCost = (i: { rarity: Rarity }, forge: number) => Math.round(T.forgeCost[i.rarity] * T.forgeGrowth ** forge / 5) * 5
export const trainCost = (n: number) => Math.round(T.train.cost * T.train.grows ** n)
export const studyCost = (n: number) => Math.round(T.study.gold * T.study.grows ** n / 5) * 5
export const studyHours = (n: number) => T.study.hours[Math.min(n, T.study.hours.length - 1)]

// ---- rewards. Each source lists what has been earned. Add a source to layer in a new kind of reward.
type Source = (f: Facts, streaks: Streak[]) => Reward[]
const effortChests: Source = f => f.effort <= 0 ? [] : Array.from({ length: 1 + Math.floor(f.effort / T.effortPerChest) }, (_, i) => ({ id: `chest-${i}`, grade: 'chest' as const, title: i ? 'Chest' : 'First chest', why: i ? 'For the habits you kept' : 'For your first habit' }))
const streakChests: Source = (_, streaks) => streaks.flatMap(s => (s.unit === 'day' ? T.streakDays : T.streakWeeks).filter(n => s.best >= n).map(n => ({ id: `streak-${s.id}-${n}`, grade: 'streak' as const, title: 'Streak chest', why: `${s.name}: ${n} ${s.unit}s in a row` })))
/** Every boss that falls for good. The third boss of a realm carries the weapon and the cape. */
const bossChests: Source = f => [...f.g.tops, f.g.run.wave].flatMap((wave, climb) => Array.from({ length: fallsBefore(wave) }, (_, i) => ({ id: `b${climb}-${i + 1}`, grade: 'boss' as const, title: bossAt(i + 1), why: `Wave ${(i + 1) * T.wave.perFall}` })))
export const SOURCES: Source[] = [bossChests, effortChests, streakChests]
const PER = T.wave.fallsPerRealm
export const realmAt = (n: number) => Math.floor((n - 1) / PER) % REALMS.length
export const bossAt = (n: number) => REALMS[realmAt(n)].bosses[(n - 1) % PER]
const PIECES: Slot[][] = [['head'], ['body'], ['weapon', 'back']]

const seed = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
/** Decides what is inside. The same reward gives the same thing on every device. Always something new until everything is found. */
export function roll(r: Reward, g: Game, now: number): Loot {
  const owned = ownedItems(g), rnd = seed(`${r.id}/${g.start}`)
  if (r.grade === 'boss') {
    const n = +r.id.split('-')[1], items = n > REALMS.length * PER ? [] : ITEMS.filter(i => i.realm === realmAt(n) && PIECES[(n - 1) % PER].includes(i.slot) && !owned.has(i.id)).map(i => i.id)
    return { items, relic: RELICS[r.id === 'b0-1' ? 0 : Math.floor(rnd() * RELICS.length)].id, gold: Math.round(T.bossGold * T.bossGoldGrows ** n), at: now }
  }
  const pool = ITEMS.filter(i => i.realm === undefined && !owned.has(i.id)), gold = r.grade === 'streak' ? T.streakGold : T.chestGold
  if (!pool.length) return { items: [], gold: gold * T.nothingNew, at: now }
  if (r.id === 'chest-0' && !owned.has(T.firstItem)) return { items: [T.firstItem], gold, at: now }
  const luck = Object.values(g.loot).filter(l => l.relic === 'clover').length
  const odds = RARITIES.map((k, i) => pool.some(x => x.rarity === k) ? T.odds[r.grade as 'chest' | 'streak'][k] * (1 + luck * .08 * i) : 0), total = odds.reduce((a, b) => a + b, 0)
  let x = rnd() * total, pick: Rarity | null = null
  RARITIES.forEach((k, i) => { if (!pick && odds[i] && (x -= odds[i]) < 0) pick = k })
  const from = pick ? pool.filter(i => i.rarity === pick) : pool
  return { items: [from[Math.floor(rnd() * from.length)].id], gold, at: now }
}

// ---- everything the screens need
function readyOf(g: Game, f: Facts, ascend: number): Record<string, boolean> {
  const best = wearBest(g)
  return {
    gear: (Object.keys(best.worn) as Slot[]).some(k => best.worn[k] !== g.worn[k]) || Object.values(g.worn).some(id => id && upgrade(g, id) !== g),
    train: TRACKS.some(t => train(g, t.id) !== g), study: f.best >= T.opens.study && TOPICS.some(t => study(g, t.id, 0) !== g), feathers: ascend >= T.feathers.worthIt
  }
}
export function view(g: Game, streaks: Streak[], today: DateKey): View {
  const f = gather(g, today), { power, boss, layers } = powerOf(f), { gear, set } = gearOf(f), { wave, part } = g.run, next = Math.ceil(wave / T.wave.perFall), tier = T.swordDays.filter(n => f.active >= n).length
  const ascend = f.best >= T.opens.feathers ? Math.floor((f.effort - g.from) / T.fullDay * wave / T.feathers.per) : 0
  return {
    level: f.level, into: f.into, need: T.xpToNext(f.level), power, layers, gear, setBonus: set, flame: f.flame, boost: f.flame * T.flame.perDay + (f.relics.quill ?? 0) * .04, effort: g.days[today]?.e ?? 0, active: f.active, tier, nextTier: T.swordDays[tier] ?? null,
    wave, part, best: f.best, boss: isBoss(wave), secs: seconds(wave, isBoss(wave) ? boss : power), realm: realmAt(next), lap: Math.floor((next - 1) / (PER * REALMS.length)), foe: bossAt(next),
    rewards: SOURCES.flatMap(x => x(f, streaks)).filter(r => !g.loot[r.id]), toChest: T.effortPerChest - f.effort % T.effortPerChest, rate: Math.round(rateOf(f, power)), away: awayOf(f), surge: surgeOf(f),
    combos: T.combos.filter(([, l]) => f.level >= l).map(([n]) => n), owned: f.owned, relics: f.relics, mastery: f.mastery, ascend, ready: readyOf(g, f, ascend)
  }
}

// ---- what the person can do. Call bank() first, so time already fought is not paid at the new strength.
export const open = (g: Game, r: Reward, now: number): Game => { if (g.loot[r.id]) return g; const l = roll(r, g, now); return { ...g, gold: g.gold + l.gold, loot: { ...g.loot, [r.id]: l } } }
export const wear = (g: Game, slot: Slot, id: string | null): Game => { const worn = { ...g.worn }; if (id) worn[slot] = id; else delete worn[slot]; return { ...g, worn } }
export function upgrade(g: Game, id: string): Game {
  const n = g.forge[id] ?? 0, cost = forgeCost(ITEM[id], n)
  return n >= capOf(g, 'forge') || g.gold < cost || !ownedItems(g).has(id) ? g : { ...g, gold: g.gold - cost, forge: { ...g.forge, [id]: n + 1 } }
}
export function train(g: Game, id: string): Game { const n = g.train[id] ?? 0, cost = trainCost(n); return n >= capOf(g, 'train') || g.gold < cost ? g : { ...g, gold: g.gold - cost, train: { ...g.train, [id]: n + 1 } } }
/** Spends gold on whichever track is cheapest, as long as there is any. */
export function trainAll(g: Game): Game {
  for (let i = 0; i < 400; i++) { const t = [...TRACKS].sort((a, b) => (g.train[a.id] ?? 0) - (g.train[b.id] ?? 0))[0], n = train(g, t.id); if (n === g) break; g = n }
  return g
}
export function study(g: Game, id: string, now: number): Game {
  const n = g.study[id] ?? 0, cost = studyCost(n)
  return g.lab || n >= capOf(g, 'study') || g.gold < cost || !TOPICS.some(t => t.id === id) ? g : { ...g, gold: g.gold - cost, lab: { id, until: now + studyHours(n) * HOUR } }
}
/** Sets out again from the first wave with more feathers. Training starts over. Everything else stays. */
export function ascend(g: Game, today: DateKey): Game {
  const n = view(g, [], today).ascend
  return n < 1 ? g : { ...g, feathers: g.feathers + n, tops: [...g.tops, g.run.wave], climb: g.climb + 1, run: { wave: 1, part: 0 }, train: {}, from: gather(g, today).effort }
}
/** Puts on the strongest item in every slot. */
export function wearBest(g: Game): Game {
  const worn: Game['worn'] = {}
  for (const id of ownedItems(g)) { const i = ITEM[id], at = worn[i.slot]; if (!at || itemPower(i, g.forge[id]) > itemPower(ITEM[at], g.forge[at])) worn[i.slot] = id }
  return { ...g, worn }
}

// ---- two devices
type Hero = Partial<Omit<Game, 'days' | 'loot' | 'forge'>>
const most = (a: Record<string, number>, b: Record<string, number>) => { const m = { ...a }; for (const k in b) m[k] = Math.max(m[k] ?? 0, b[k]); return m }
/**
 * Both devices changed the hero. Keeps the choices of the one the person used last, and the progress of whichever got further.
 * Opening the app on a second device is not a choice, so it can never undo an outfit. Either device comes to the same answer.
 */
export function reconcile(mine: Game, remote: Hero): Hero {
  const now = Math.max(mine.at, remote.at ?? 0), a = bank(mine, now).game, b = bank({ ...fillGame(remote), days: mine.days, loot: mine.loot, forge: mine.forge }, now).game
  const order = (x: Game, y: Game) => (x.start ?? '9').localeCompare(y.start ?? '9') || y.acted - x.acted || y.climb - x.climb || y.run.wave - x.run.wave || y.run.part - x.run.part || JSON.stringify(x.look).localeCompare(JSON.stringify(y.look))
  const further = (x: Game, y: Game) => y.climb - x.climb || y.run.wave - x.run.wave || y.run.part - x.run.part
  const [own, other] = order(a, b) <= 0 ? [a, b] : [b, a], far = further(own, other) <= 0 ? own : other, study = most(own.study, other.study)
  const { days: _d, loot: _l, forge: _f, ...hero } = own
  return { ...hero, gold: own.acted === other.acted && own.start === other.start ? Math.max(own.gold, other.gold) : own.gold, run: far.run, climb: far.climb, tops: far.tops, from: far.from, feathers: far.feathers, train: own.climb === other.climb ? most(own.train, other.train) : far.train, study, lab: own.lab && (study[own.lab.id] ?? 0) > (own.study[own.lab.id] ?? 0) ? null : own.lab }
}
