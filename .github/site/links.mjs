// streakbound.com/tiktok, /instagram and so on: the addresses for our profiles and posts. Counts the click, then sends Android phones to Google Play
// and everybody else to the game, which counts how far they get (src/lib/from.ts). /play is for the end of videos and QR codes: it takes computers to Google Play as well, only an iPhone goes to the game.
// Something may follow, to tell posts apart: streakbound.com/youtube/day-one. Nothing about the visitor is kept, only a sum for each day (count_visit in supabase/migrations/*_visits.sql).
const NAMES = { tiktok: 'tiktok', tt: 'tiktok', instagram: 'instagram', ig: 'instagram', youtube: 'youtube', yt: 'youtube', x: 'x', twitter: 'x', facebook: 'facebook', fb: 'facebook', threads: 'threads', reddit: 'reddit', discord: 'discord', play: 'play' }
// Sites open a link by themselves to draw its preview. That is no visitor.
const ROBOT = /bot\b|bot\/|crawl|spider|facebookexternalhit|facebookcatalog|meta-external|preview|slurp|embedly|whatsapp|curl|wget|python|headless|monitor/i
const PACKAGE = 'com.bimzy27.streakbound'
// Links of friends and clans are streakbound.com/join?friend=… (src/lib/invite.ts). Android opens them in the app when its key is in this list, which it reads when the app is installed or updated.
// One for the download from GitHub, three for Google Play (Play Console, App signing): the key in use, the same for newer phones, and the one from before, which older phones still go by.
const KEYS = ['96:75:5E:3E:ED:FC:CB:77:D6:95:8A:C7:40:D6:C0:9B:04:D1:91:4B:3D:FA:C5:01:66:05:71:80:4D:82:3F:D8', '0D:A5:0C:56:35:C1:EA:99:29:6D:2D:D9:BF:7A:C6:CB:97:D3:6A:C2:03:34:E6:01:7B:B3:4A:DA:41:60:B9:1C', '3D:51:CE:6D:5B:73:41:F0:47:38:E0:C9:04:22:51:30:1E:B1:5C:1D:9A:54:60:57:EF:26:B4:09:E8:77:E8:5A', '6B:B0:0A:C5:92:67:C7:13:FF:56:16:32:B2:E0:D7:A0:EE:2E:15:B3:71:77:E6:87:DA:64:48:6F:CD:26:A6:2E']
const APPS = JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: PACKAGE, sha256_cert_fingerprints: KEYS } }])
export default {
  async fetch(r, env, ctx) {
    const u = new URL(r.url), [, name, post = '', more] = u.pathname.toLowerCase().split('/'), source = Object.hasOwn(NAMES, name) ? NAMES[name] : null
    if (u.pathname === '/.well-known/assetlinks.json') return new Response(APPS, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' } })
    // Whoever has no app: the game in the browser, with the same words. Nothing is counted.
    if (/^\/join\/?$/.test(u.pathname)) return new Response(null, { status: 302, headers: { location: 'https://streakbound.com/' + u.search, 'cache-control': 'no-store' } })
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
