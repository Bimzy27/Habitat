import type { Game, Streak } from './types'
import { ownedItems } from './gear'
import { type ChaseId, CHASED, HUNTED, ITEM, LEFT_BY, STARTER } from './items'
import { chasedOf, chaseOf, GIFTS, isTurn } from './chase'
import { says } from './tree'
import { told, vowsKept } from './chapters'
import { DOORS, weekOf } from './dungeon'
import type { Facts } from './layers'
import { captainsOf, FORTRESSES } from './march'
import { PET, petOf, type Goal, type PetId, streak } from './pets'
import { gemsOf } from './purse'
import { rivalsOf } from './rivals'
import { bestiary, FOES } from './spoils'
import { tradeView } from './trades'
import { BARE, HIDES, lookOf } from './wardrobe'
import { bossesBefore } from './waves'
import { hasSigil, THEMES } from './weekly'
import { TUNING as T } from './tuning'
import { addDays } from '../../lib/dates'
import { num, pct, tr } from '../../lib/words'

/**
 * How the other chased items are found (chase.ts has those of the professions). Each goes by something that is counted anyway: a rank in the bestiary, a run behind a door, a level of a pet,
 * a streak, a fortress, a duel, an ascension, a sigil. Twelve are secret and give only a riddle. seek() looks a moment after anything changed and writes down what was reached (finds), so nothing is
 * lost with a streak or a habit. hints holds the little that secrets have to remember between two looks. 
 */
const Q = T.quests
/** What a finished set gives for good, in words. */
export const gives = (set: ChaseId) => [tr('+{p} all attributes', { p: pct(Q.all) }), says(...GIFTS[set])]
export interface Seeker { f: Facts; streaks: () => Streak[] }
export interface Quest { says: string; way: (k: Seeker) => Goal; /** Only a riddle until it is found. */ riddle?: string; /** A pet that has to be found before anything is told. */ pet?: PetId }
const upTo = (n: number, of: number): Goal => ({ n: Math.max(0, Math.min(n, of)), of }), yes = (b: boolean) => upTo(+b, 1), hint = (g: Game, k: string) => g.hints?.[k] ?? 0
const KIN: PetId[] = ['raven', 'boar', 'tortoise', 'mimic', 'mole', 'phoenix'], NINE = ['head', 'shoulder', 'back', 'body', 'wrist', 'hands', 'waist', 'legs', 'feet'] as const, foes = FOES.flat()
const petAt = ({ f }: Seeker, id: PetId) => petOf(f, id), ragged = (g: Game) => { const l = lookOf(g); return HIDES.every(h => !l[h]) && (['body', 'legs', 'feet'] as const).every(k => l[k] === STARTER[k]) }
/** Something better for each place waits in the bag, so the rags are a choice and not all he has. */
const dressed = (g: Game) => { const own = [...ownedItems(g)].map(id => ITEM[id]); return (['body', 'legs', 'feet'] as const).every(k => own.some(i => i?.slot === k && i.rarity !== 'poor')) }
/** Full days of rest from doing nothing at all, right before today. */
const silent = (g: Game, day: string) => { let n = 0; while (n < Q.silence && addDays(day, -n - 1) >= (g.start ?? '9') && !g.days[addDays(day, -n - 1)]?.e) n++; return n }

const ways: Record<string, Quest> = {}
const put = (set: keyof typeof CHASED, of: (i: number) => Quest) => CHASED[set].forEach((x, i) => { ways[x.id] = of(i) })
put('hunt', i => { const foe = foes.find(x => x.id === LEFT_BY[i])!, top = T.hunt.ranks.at(-1)!; return { says: tr('Highest rank: {foe}', { foe: foe.name }), way: ({ f }) => upTo(bestiary(f.g, foe.realm).find(x => x.foe.id === foe.id)!.n, top) } })
put('delve', i => { const d = Q.doors[i]; if (!d) { const n = i - Q.doors.length + 1; return { says: tr('Fight the boss of the week in {n} week|Fight the boss of the week in {n} different weeks', { n }), way: ({ f }) => upTo(hint(f.g, 'weeks'), n) } }
  const [days, score] = d, door = DOORS.find(x => x.days === days)!; return { says: tr('{place}: {p} of a perfect run', { place: door.name, p: pct(score / 100) }), way: ({ f }) => upTo(Math.max(0, ...(f.g.delve?.runs ?? []).filter(r => r.door === days).map(r => r.score)), score) } })
put('pets', i => { const pet = KIN[i >> 1], name = PET[pet].name; return i % 2 ? { pet, says: tr('{name} in its last form', { name }), way: k => upTo(petAt(k, pet).form, T.pets.forms.length) } : { pet, says: tr('{name} at level {n}', { name, n: Q.pet }), way: k => upTo(petAt(k, pet).level, Q.pet) } })
put('streak', i => { const n = Q.streak[i]; return { says: tr('Keep one habit for {n} days in a row', { n }), way: k => streak(k.streaks(), n, Math.ceil(n / 7)) } })
put('march', i => { const n = (i >> 1) + 1; return i % 2 ? { says: tr('Take {place}', { place: FORTRESSES[n - 1].name }), way: ({ f }) => yes((f.g.march?.fort ?? 0) >= n) } : { says: tr('Beat a captain on {n} march|Beat a captain on {n} marches', { n }), way: ({ f }) => upTo(captainsOf(f.g), n) } })
put('rivals', i => { const at = i >> 1; return i % 2 ? { says: '', way: ({ f }) => yes((f.g.rivals?.beat ?? 0) > at) } : { says: '', way: ({ f }) => { const r = f.g.rivals; return yes(!!r && (r.beat > at || r.beat === at && r.wins > 0)) } } })
put('feathers', i => { const n = i + 1, v = Q.vows[i - 9]; return v ? { says: tr('Keep {n} vow|Keep {n} different vows', { n: v }), way: ({ f }) => upTo(vowsKept(f.g).size, v) } : { says: tr('{n} full ascension|{n} full ascensions', { n }), way: ({ f }) => upTo(told(f.g), n) } })
put('weekly', i => { const n = (i + 1) * 2; return { says: tr('{n} different sigils', { n }), way: ({ f }) => upTo(THEMES.filter(x => hasSigil(f.g, x.id)).length, n) } })
const secrets: Record<string, Quest> = {
  'cl-beggar': { riddle: tr('Kings fear an army. They laugh at rags.'), says: tr('You beat a boss dressed in rags'), way: ({ f: { g } }) => yes(g.hints?.rags !== undefined && ragged(g) && bossesBefore(g.run.wave) > g.hints.rags) },
  'of-dented': { riddle: tr('Fall. Fall. Fall. And then?'), says: tr('You beat a boss that had thrown you back {n} times', { n: Q.downs }), way: ({ f: { g } }) => yes(hint(g, 'downs') >= Q.downs && g.run.wave > hint(g, 'downAt')) },
  'st-tides': { riddle: tr('The same water, twice in one day: when it turns gold, and when it turns gold again.'), says: tr('You fished at dawn and at dusk on the same day'), way: ({ f: { g } }) => yes(!!g.hints?.dawn && g.hints.dawn === g.hints.dusk) },
  'ne-mirror': { riddle: tr('Put away everything you hide behind.'), says: tr('You hid your helmet, shoulders and cape'), way: ({ f: { g } }) => yes(HIDES.every(h => g.looks?.on[h] === BARE)) },
  'ax-trade': { riddle: tr('Stone, wood and water, and none of them ahead of the others.'), says: tr('You had all three professions on the same level'), way: ({ f }) => { const l = tradeView(f); return yes(l.every(t => t.open && t.level === l[0].level && t.level >= Q.trades)) } },
  'of-lantern': { riddle: tr('Somebody kept a light on for the one who was gone.'), says: tr('You came back after a quiet week and had a full day'), way: ({ f }) => yes((f.g.days[f.day]?.e ?? 0) >= T.fullDay && silent(f.g, f.day) >= Q.silence) },
  'ne-coin': { riddle: tr('The face in the mirror is not the one you were born with.'), says: tr('You became someone else'), way: ({ f }) => yes((f.g.remade ?? 0) > 0) },
  'wd-owl': { riddle: tr('It only grows on days when nothing has to.'), says: tr('You took {n} days of rest', { n: Q.rest }), way: ({ f }) => upTo(Object.values(f.g.days).filter(d => d.r).length, Q.rest) },
  'bo-root': { riddle: tr('A tree of stars, and a hand that pulls it out.'), says: tr('You started the skill tree over'), way: ({ f }) => yes((f.g.uprooted ?? 0) > 0) },
  'ma-nine': { riddle: tr('From head to toe of one mind.'), says: tr('You wore the look of a whole set'), way: ({ f }) => { const l = lookOf(f.g), kin = (id?: string) => id?.slice(id.indexOf('-') + 1); return yes(!!l.head && NINE.every(k => !!l[k] && kin(l[k]) === kin(l.head))) } },
  'of-hoard': { riddle: tr('It wants you to have everything and use nothing.'), says: tr('You held {n} gems', { n: num(Q.gems) }), way: ({ f }) => upTo(gemsOf(f.g), Q.gems) },
  'ne-bells': { riddle: tr('Six of them walk behind you, and you hear each one.'), says: tr('You found every pet'), way: ({ f }) => upTo(KIN.filter(p => f.g.pets?.own[p]).length, KIN.length) }
}
Object.assign(ways, secrets)
export const QUESTS = HUNTED.filter(x => ways[x.id])
/** What one of them asks for, in words and in numbers. */
export function questOf(k: Seeker, id: string): { says: string; goal: Goal; riddle?: string; veiled: boolean } | null {
  const q = ways[id], g = k.f.g; if (!q) return null; const has = !!g.finds?.[id], c = chaseOf(id)!, goal = q.way(k)
  const rival = c.set === 'rivals' ? rivalsOf(g.race)[c.n >> 1].name : '', says = rival ? c.n % 2 ? tr('Beat {name} for good', { name: rival }) : tr('Win a duel against {name}', { name: rival }) : q.says
  return { says, goal: has ? { n: goal.of, of: goal.of } : goal, riddle: has ? undefined : q.riddle ?? (q.pet && !g.pets?.own[q.pet] ? PET[q.pet].riddle : undefined), veiled: veiled(g, id) }
}
/** Nothing is told about it yet, not even what it looks like: a secret one, or the gift of a pet he has not met and may not know of. */
export const veiled = (g: Game, id: string) => { const q = ways[id]; return !!q && !g.finds?.[id] && (!!q.riddle || !!q.pet && !!PET[q.pet].secret && !g.pets?.own[q.pet]) }

// ---- keeping them
/** What the secrets remember: bosses beaten when the rags went on, how often this boss threw him back, the day of a catch at dawn and at dusk, and the weeks in which he fought a boss of the week. */
function watch(g: Game, now: number): Game {
  const h: Record<string, number> = { ...g.hints }, { wave, down } = g.run, at = new Date(now), day = at.getFullYear() * 1e4 + (at.getMonth() + 1) * 100 + at.getDate()
  if (!ragged(g) || !dressed(g)) delete h.rags; else { const n = bossesBefore(wave); if (h.rags === undefined || n < h.rags) h.rags = n }
  if (h.downAt && wave !== h.downAt && !(wave > h.downAt && h.downs >= Q.downs && !g.finds?.['of-dented'])) { delete h.downs; delete h.downAt; delete h.isDown }
  if (down && !h.isDown) { h.downs = (h.downAt === wave ? h.downs ?? 0 : 0) + 1; h.downAt = wave; h.isDown = 1 } else if (!down) delete h.isDown
  if (g.water) { if (h.pulls !== undefined && g.water.spent > h.pulls && isTurn(at.getHours())) h[at.getHours() < 12 ? 'dawn' : 'dusk'] = day; h.pulls = g.water.spent }
  for (const r of [...g.delve?.runs ?? []].sort((a, b) => a.at - b.at)) { const w = +weekOf(r.at).replace(/-/g, ''); if (w > (h.week ?? 0)) { h.week = w; h.weeks = (h.weeks ?? 0) + 1 } }
  const was = g.hints ?? {}, keys = new Set([...Object.keys(h), ...Object.keys(was)]); return [...keys].some(k => h[k] !== was[k]) ? { ...g, hints: h } : g
}
/** Looks whether anything brought a new one. What was found stays. Returns the same object when nothing changed. */
export function seek(f: Facts, streaks: () => Streak[], now: number): Game {
  if (!f.g.start) return f.g
  let list: Streak[] | null = null; const g = watch(f.g, now), k: Seeker = { f: { ...f, g }, streaks: () => list ??= streaks() }, news = QUESTS.filter(x => { if (g.finds?.[x.id]) return false; const { n, of } = ways[x.id].way(k); return n >= of })
  return news.length ? { ...g, finds: { ...g.finds, ...Object.fromEntries(news.map(x => [x.id, now])) } } : g
}
/** Two devices: everything either of them found. */
export const joinFinds = (own: Game, other: Game): Partial<Game> => { const all = { ...other.finds, ...own.finds }, h = { ...other.hints, ...own.hints }; for (const id in all) all[id] = Math.min(own.finds?.[id] ?? Infinity, other.finds?.[id] ?? Infinity); for (const k of ['weeks', 'week']) { const n = Math.max(own.hints?.[k] ?? 0, other.hints?.[k] ?? 0); if (n) h[k] = n } return { ...((own.finds || other.finds) && { finds: all }), ...((own.hints || other.hints) && { hints: h }) } }
/** For the test lab: the next one of every set. */
export const seekOn = (g: Game): Game => { const has = chasedOf(g); return { ...g, finds: { ...g.finds, ...Object.fromEntries(Object.values(CHASED).flatMap(l => { const x = l.find(i => ways[i.id] && !has.has(i.id)); return x ? [[x.id, g.at]] : [] })) } } }
