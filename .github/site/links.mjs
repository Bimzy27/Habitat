// streakbound.com/tiktok, /instagram and so on: the addresses for our profiles and posts. Counts the click, then sends Android phones to Google Play
// and everybody else to the game, which counts how far they get (src/lib/from.ts). /play is for the end of videos and QR codes: it takes computers to Google Play as well, only an iPhone goes to the game.
// Something may follow, to tell posts apart: streakbound.com/youtube/day-one. Nothing about the visitor is kept, only a sum for each day (count_visit in supabase/migrations/*_visits.sql).
const NAMES = { tiktok: 'tiktok', tt: 'tiktok', instagram: 'instagram', ig: 'instagram', youtube: 'youtube', yt: 'youtube', x: 'x', twitter: 'x', facebook: 'facebook', fb: 'facebook', threads: 'threads', reddit: 'reddit', discord: 'discord', play: 'play' }
// Sites open a link by themselves to draw its preview. That is no visitor.
const ROBOT = /bot\b|bot\/|crawl|spider|facebookexternalhit|facebookcatalog|meta-external|preview|slurp|embedly|whatsapp|curl|wget|python|headless|monitor/i
const PACKAGE = 'com.bimzy27.streakbound'
export default {
  async fetch(r, env, ctx) {
    const u = new URL(r.url), [, name, post = '', more] = u.pathname.toLowerCase().split('/'), source = Object.hasOwn(NAMES, name) ? NAMES[name] : null
    if (!source || more) return fetch(r) // not one of ours: the website answers
    const what = /^[a-z0-9-]{1,40}$/.test(post) ? post : ''
    const ua = r.headers.get('user-agent') ?? 'bot/', robot = ROBOT.test(ua), store = !robot && (/Android/.test(ua) || source === 'play' && !/iPhone|iPad|iPod/.test(ua))
    const count = step => ctx.waitUntil(fetch(env.CLOUD_URL + '/rest/v1/rpc/count_visit', { method: 'POST', headers: { apikey: env.CLOUD_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ source, step, post: what }) }).then(x => { if (!x.ok) console.error('Not counted: ' + x.status) }, () => {}))
    if (r.method === 'GET' && !robot && !/prefetch|preview/i.test((r.headers.get('sec-purpose') ?? '') + (r.headers.get('purpose') ?? ''))) { count('click'); if (store) count('store') }
    // Play Console shows how many installed it for each of these words. The same are made in src/lib/invite.ts.
    const to = store ? `https://play.google.com/store/apps/details?id=${PACKAGE}&referrer=${encodeURIComponent(`utm_source=${source}&utm_medium=social&utm_campaign=${what || 'profile'}`)}` : `https://streakbound.com/?from=${source}${what && '&post=' + what}`
    // Only for now (302) and never kept, or a second visit would not come past here.
    return new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store' } })
  }
}
