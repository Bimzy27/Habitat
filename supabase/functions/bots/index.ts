// The only door to the bot accounts (src/bots). It opens for one caller: the workflow bots.yml on the main branch of this repository, which proves
// itself with a token that GitHub signs for each run. So there is no key to keep anywhere. Everything a bot does goes through the same functions,
// with the same rights, as for a real player. Deploy it with verify_jwt off, because the check below takes its place.
import postgres from 'npm:postgres@3.4.7'
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@6.1.0'

const GITHUB = 'https://token.actions.githubusercontent.com', REPO_ID = '1511989641' // stays the same when the repository is renamed
const keys = createRemoteJWKSet(new URL(`${GITHUB}/.well-known/jwks`))
async function trusted(req: Request) {
  const { payload: p } = await jwtVerify((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''), keys, { issuer: GITHUB, audience: 'streakbound-bots' })
  if (String(p.repository_id) !== REPO_ID || p.ref !== 'refs/heads/main' || !/\/\.github\/workflows\/bots\.yml@refs\/heads\/main$/.test(String(p.workflow_ref)) || !['schedule', 'workflow_dispatch'].includes(String(p.event_name))) throw new Error('not the bots workflow')
}

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 4, idle_timeout: 20 })
type Row = Record<string, unknown>
/** What can be asked for. who is always the account of a bot, never of a person. */
const OPS: Record<string, (tx: postgres.TransactionSql, x: Row) => Promise<unknown>> = {
  pull: async (tx, x) => (await tx`select key, data, edited_at, seq from public.records where seq > ${Number(x.after) || 0} order by seq limit 1000`).map(r => ({ ...r, seq: Number(r.seq) })), // the size of PAGE in engine.ts
  push: (tx, x) => tx`select public.push_records(${tx.json(x.changes as never)})`,
  days: (tx, x) => tx`select public.log_days(${tx.json(x.days as never)})`,
  hero: (tx, x) => tx`select public.claim_name(${String(x.name)}, ${tx.json(x.hero as never)})`,
  strike: (tx, x) => tx`select public.raid_strike(${tx.json(x.hero as never)}, ${tx.json(x.runs as never)})`,
  raid: async tx => (await tx`select public.raid() as raid`)[0].raid,
  board: async tx => (await tx`select public.leaderboard() as board`)[0].board
}

Deno.serve(async req => {
  const say = (status: number, x: unknown) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } })
  try { await trusted(req) } catch { return say(401, { error: 'Only the bots workflow may ask.' }) }
  try {
    const x = await req.json() as Row, bot = String(x.bot)
    if (x.op === 'start') {
      const [{ who }] = await sql`select private.bot(${bot}) as who`
      return say(200, { who, days: await sql`select to_char(day, 'YYYY-MM-DD') as day, n, due, done, effort, flame, streak, level, power::float8, wave, climb, rank, items, opened, waiting, gold::float8, app, platform from private.days where user_id = ${who} order by private.days.day` })
    }
    const op = Object.hasOwn(OPS, String(x.op)) ? OPS[String(x.op)] : null; if (!op) return say(400, { error: 'Unknown request' })
    const [b] = await sql`select user_id from private.bots where id = ${bot}`; if (!b) return say(404, { error: 'No such bot' })
    // From here on with the rights of a signed-in player.
    const out = await sql.begin(async tx => { await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: b.user_id, role: 'authenticated' })}, true)`; await tx`set local role authenticated`; return await op(tx, x) })
    return say(200, ['pull', 'board', 'raid'].includes(String(x.op)) ? out : null)
  } catch (e) { return say(400, { error: String((e as Error).message ?? e) }) }
})
