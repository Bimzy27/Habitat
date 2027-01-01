// Fights the clan battles that are due (supabase/migrations/*_clan_battles.sql) and writes down how they went. Any app that sees one waiting asks for it. Nothing that is sent along is read:
// who fights comes from the database, the fight follows from its seed, and a battle is settled only once. battle.ts beside this file is a copy of src/game/rules/battle.ts (tested).
import postgres from 'npm:postgres@3.4.7'
import { type Armies, FIGHT, whole } from './battle.ts'

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2, idle_timeout: 20 }), CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'content-type': 'application/json' }
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const say = (status: number, x: unknown) => new Response(JSON.stringify(x), { status, headers: CORS }), from = Date.now()
  try {
    let fought = 0
    for (const b of await sql<{ id: string; seed: number; armies: Armies }[]>`select id, seed, armies from private.war_due()`) {
      const w = whole(b.armies, b.seed); if ((await sql`select private.war_settle(${b.id}, ${FIGHT}, ${sql.json(b.armies as never)}, ${w.over}, ${sql.json(w.left)}) as yes`)[0].yes) fought++
      if (Date.now() - from > 1500) break // the next one who asks goes on
    }
    return say(200, { fought })
  } catch (e) { console.error(e); return say(500, { error: 'The battles have to wait' }) }
})
