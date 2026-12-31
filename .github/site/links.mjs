// streakbound.com/tiktok, /instagram and so on: the addresses for our profiles and posts. Counts the click and sends people on to the game, which counts how far they get (src/lib/from.ts).
// Something may follow, to tell posts apart: streakbound.com/youtube/day-one. Nothing about the visitor is kept, only a sum for each day (count_visit in supabase/migrations/*_visits.sql).
const NAMES = { tiktok: 'tiktok', tt: 'tiktok', instagram: 'instagram', ig: 'instagram', youtube: 'youtube', yt: 'youtube', x: 'x', twitter: 'x', facebook: 'facebook', fb: 'facebook', threads: 'threads', reddit: 'reddit', discord: 'discord' }
// Sites open a link by themselves to draw its preview. That is no visitor.
const ROBOT = /bot\b|bot\/|crawl|spider|facebookexternalhit|facebookcatalog|meta-external|preview|slurp|embedly|whatsapp|curl|wget|python|headless|monitor/i
export default {
  async fetch(r, env, ctx) {
    const u = new URL(r.url), [, name, post = '', more] = u.pathname.toLowerCase().split('/'), source = Object.hasOwn(NAMES, name) ? NAMES[name] : null
    if (!source || more) return fetch(r) // not one of ours: the website answers
    const what = /^[a-z0-9-]{1,40}$/.test(post) ? post : ''
    if (r.method === 'GET' && !ROBOT.test(r.headers.get('user-agent') ?? 'bot/') && !/prefetch|preview/i.test((r.headers.get('sec-purpose') ?? '') + (r.headers.get('purpose') ?? '')))
      ctx.waitUntil(fetch(env.CLOUD_URL + '/rest/v1/rpc/count_visit', { method: 'POST', headers: { apikey: env.CLOUD_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ source, step: 'click', post: what }) }).then(x => { if (!x.ok) console.error('Not counted: ' + x.status) }, () => {}))
    // Only for now (302) and never kept, or a second visit would not come past here.
    return new Response(null, { status: 302, headers: { location: `https://streakbound.com/?from=${source}${what && '&post=' + what}`, 'cache-control': 'no-store' } })
  }
}
