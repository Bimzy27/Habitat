import type { DayLine } from '../game/rules/dayline'
import type { State } from '../lib/types'
import { keyOf } from '../lib/dates'
import { CLOUD_URL } from '../lib/cloudConfig'
import { type Change, freshMeta, type Meta, type Row, type Server, syncOnce } from '../lib/engine'
import { flatten, print } from '../lib/records'
import { blank } from '../lib/store'
import { settleRaid, weekOf } from '../game/rules/dungeon'
import { lead } from '../game/rules/purse'
import { standing } from '../game/rules/standing'
import { type Bot, BOTS } from './people'
import { become, freeSwap } from '../game/rules/game'
import { bornAs } from '../game/rules/races'
import { catchUp, newBot } from './play'
import type { Played } from './report'

/** Moves the real bot accounts on to now, over the same sync that the app uses. Runs in .github/workflows/bots.yml, see supabase/functions/bots. */
type Ask = (bot: string, op: string, x?: object) => Promise<unknown>
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env
/** GitHub gives a run a signed token that says which workflow it is. It lasts a few minutes, so a new one is fetched now and then. */
let pass: { at: number; token: Promise<string> } | null = null
function token() {
  if (pass && Date.now() - pass.at < 120_000) return pass.token
  const url = env.ACTIONS_ID_TOKEN_REQUEST_URL; if (!url) throw new Error('Only the bots workflow can move the live bots.')
  pass = { at: Date.now(), token: fetch(`${url}&audience=streakbound-bots`, { headers: { authorization: `Bearer ${env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } }).then(async r => { if (!r.ok) throw new Error(`GitHub gave no token: ${r.status}`); return (await r.json() as { value: string }).value }) }
  return pass.token
}
const ask: Ask = async (bot, op, x = {}) => {
  for (let n = 0; ; n++) {
    const r = await fetch(`${CLOUD_URL}/functions/v1/bots`, { method: 'POST', headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' }, body: JSON.stringify({ ...x, bot, op }), signal: AbortSignal.timeout(60_000) }).catch(e => { if (n < 3) return null; throw e })
    if (r?.ok) return r.json(); if (r && r.status < 500 || n >= 3) throw new Error(`${op}: ${r?.status} ${(await r?.text() ?? '').slice(0, 200)}`)
    await new Promise(ok => setTimeout(ok, 2000 * (n + 1)))
  }
}
/** The bot's account, read into an empty device. */
async function device(ask: Ask, bot: string, user: string) {
  const server: Server = { pull: after => ask(bot, 'pull', { after }) as Promise<Row[]>, push: async (changes: Change[]) => { await ask(bot, 'push', { changes }) } }
  const d = { s: blank(), m: freshMeta(user) as Meta, sync: () => syncOnce({ get: () => d.s, meta: () => d.m, save: (s, m) => { d.s = s; d.m = m } }, server) }
  await d.sync(); return d
}
const same = (a: State, b: State) => { const x = flatten(a), y = flatten(b); return [...new Set([...x.keys(), ...y.keys()])].filter(k => print(x.get(k)) !== print(y.get(k))) }

async function move(ask: Ask, b: Bot, now: number, app: string, check: boolean, notes: string[]): Promise<Played> {
  const { who, days } = await ask(b.id, 'start') as { who: string; days: DayLine[] }, d = await device(ask, b.id, who)
  if (!d.s.onboarded) d.s = newBot(b); else if (!d.s.game.as) d.s = { ...d.s, game: { ...d.s.game, as: b.as ?? bornAs(b.race) } }
  // Some of them took their one free change when the six new peoples came.
  if (d.s.game.race !== b.race && freeSwap(d.s.game)) d.s = { ...d.s, game: become(d.s.game, b.race, Date.now(), b.as) }
  const r = catchUp(b, d.s, now, app), today = keyOf(new Date(now))
  if (r.visits) {
    // The days go first. If anything after them fails, the next run plays these visits again and comes to the same lines.
    for (let i = 0; i < r.lines.length; i += 100) await ask(b.id, 'days', { days: r.lines.slice(i, i + 100) })
    try { await ask(b.id, 'hero', { name: b.name, hero: standing(r.s, today, now) }) } catch (e) { notes.push(`${b.name} is not on the leaderboard: ${(e as Error).message}`) }
    // What it did in the dungeons counts for its side, and a week that is over leaves it a chest.
    if (r.s.game.delve) try {
      const runs = r.s.game.delve.runs.filter(x => weekOf(x.at) === weekOf(now)); if (runs.length) await ask(b.id, 'strike', { hero: { ...standing(r.s, today, now), held: lead(r.s, today) }, runs: runs.slice(-100) })
      const raid = await ask(b.id, 'raid') as { past?: { week: string; share: number; won: boolean }[] } | null; r.s = { ...r.s, game: settleRaid(r.s.game, raid?.past ?? []) }
    } catch (e) { notes.push(`${b.name} could not join the raid: ${(e as Error).message}`) }
    d.s = r.s; await d.sync()
  }
  if (check) { const other = await device(ask, b.id, who), diff = same(d.s, other.s); if (diff.length) notes.push(`A second device of ${b.name} sees ${diff.length} records differently, such as ${diff[0]}.`) }
  const lines = new Map(days.map(l => [l.day, l])); for (const l of r.lines) lines.set(l.day, l)
  return { bot: b, s: d.s, lines: [...lines.values()].sort((x, y) => x.day < y.day ? -1 : 1) }
}
export async function runLive(now: number, app: string, how: Ask = ask, bots = BOTS): Promise<{ all: Played[]; notes: string[]; failed: boolean }> {
  const all: (Played | null)[] = bots.map(() => null), notes: string[] = [], left = bots.map((b, i) => ({ b, i })); let failed = false
  // Every fifth bot is also read on a second, empty device: another five each day.
  const one = async () => { for (let x; (x = left.shift());) try { all[x.i] = await move(how, x.b, now, app, x.i % 5 === new Date(now).getDate() % 5, notes) } catch (e) { failed = true; notes.push(`${x.b.name} could not play: ${(e as Error).message}`) } }
  await Promise.all([one(), one(), one(), one()])
  const here = all.filter(p => !!p)
  if (here.length) try {
    const { rows } = await how(here[0].bot.id, 'board') as { rows: { name: string; bot?: boolean }[] }, seen = new Map(rows.map(r => [r.name, r]))
    if (rows.some(r => r.bot)) for (const p of here) if (p.lines.length && rows.length < 100 && !seen.get(p.bot.name)?.bot) notes.push(`${p.bot.name} is missing from the leaderboard, or not marked as a bot.`)
    notes.push(rows.some(r => r.bot) ? `The leaderboard shows ${rows.filter(r => r.bot).length} bots.` : 'The leaderboard hides the bots at the moment.')
  } catch (e) { failed = true; notes.push(`The leaderboard could not be read: ${(e as Error).message}`) }
  return { all: here, notes, failed }
}
