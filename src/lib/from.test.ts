import { afterEach, expect, test, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import links from '../../.github/site/links.mjs'
import { due, readFrom, SOURCES } from './from'

afterEach(() => vi.unstubAllGlobals())
const Chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36', Droid = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36 musical_ly_2024 BytedanceWebview/d8a21c6', iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
async function open(path: string, init: RequestInit = {}) {
  const calls: [string, unknown][] = []; vi.stubGlobal('fetch', async (u: string | Request, o?: RequestInit) => { calls.push([typeof u === 'string' ? u : u.url, o?.body && JSON.parse(o.body as string)]); return new Response('the website') })
  const r = await links.fetch(new Request('https://streakbound.com' + path, { headers: { 'user-agent': Chrome }, ...init }), { CLOUD_URL: 'https://db', CLOUD_KEY: 'k' }, { waitUntil() {} })
  return { to: r.headers.get('location'), calls }
}
test('a link counts one click and leads to the game', async () => {
  const count = 'https://db/rest/v1/rpc/count_visit'
  expect(await open('/tiktok')).toEqual({ to: 'https://streakbound.com/?from=tiktok', calls: [[count, { source: 'tiktok', step: 'click', post: '' }]] })
  expect(await open('/YT/Day-One/?si=abc')).toEqual({ to: 'https://streakbound.com/?from=youtube&post=day-one', calls: [[count, { source: 'youtube', step: 'click', post: 'day-one' }]] })
  expect((await open('/x/%3Cb%3E')).to).toBe('https://streakbound.com/?from=x')
})
test('Android phones go to Google Play, which hears which link it was, and are counted as such', async () => {
  const at = async (path: string, ua: string) => { const x = await open(path, { headers: { 'user-agent': ua } }); return [x.to!.startsWith('https://play.google.com/store/apps/details?id=com.bimzy27.streakbound&') ? new URL(x.to!).searchParams.get('referrer') : x.to, x.calls.map(c => (c[1] as { step: string }).step).join()] }
  expect(await at('/tiktok', Droid)).toEqual(['utm_source=tiktok&utm_medium=social&utm_campaign=profile', 'click,store']); expect(await at('/x/day-one', Droid)).toEqual(['utm_source=x&utm_medium=social&utm_campaign=day-one', 'click,store'])
  expect(await at('/tiktok', iPhone)).toEqual(['https://streakbound.com/?from=tiktok', 'click'])
  for (const ua of [Droid, Chrome]) expect(await at('/play/day-one', ua)).toEqual(['utm_source=play&utm_medium=social&utm_campaign=day-one', 'click,store'])
  expect(await at('/play', iPhone)).toEqual(['https://streakbound.com/?from=play', 'click'])
})
test('previews and checks are sent on without being counted', async () => {
  for (const ua of ['Twitterbot/1.0', 'facebookexternalhit/1.1', 'Mozilla/5.0 (compatible; Bytespider; x)', 'TelegramBot (like TwitterBot)', 'curl/8', 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)']) expect(await open('/x', { headers: { 'user-agent': ua } })).toEqual({ to: 'https://streakbound.com/?from=x', calls: [] })
  expect((await open('/x', { method: 'HEAD' })).calls).toEqual([])
})
test('a link of a friend opens the app that is installed, and the game for everybody else', async () => {
  for (const ua of [Droid, iPhone, Chrome]) expect(await open('/join?friend=Lyra&invite=abcd2345', { headers: { 'user-agent': ua } })).toEqual({ to: 'https://streakbound.com/?friend=Lyra&invite=abcd2345', calls: [] })
  vi.stubGlobal('fetch', async () => new Response('the website')); const r = await links.fetch(new Request('https://streakbound.com/.well-known/assetlinks.json'), { CLOUD_URL: '', CLOUD_KEY: '' }, { waitUntil() {} }), [x] = await r.json()
  expect(r.headers.get('content-type')).toBe('application/json'); expect(x.target.package_name).toBe('com.bimzy27.streakbound'); expect(x.target.sha256_cert_fingerprints.length).toBe(4); for (const k of x.target.sha256_cert_fingerprints) expect(k).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
  const filter = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8').match(/<intent-filter android:autoVerify="true">[\s\S]*?<\/intent-filter>/)![0]; expect(filter).toContain('android:scheme="https" android:host="streakbound.com" android:path="/join"')
})
test('any other address is left to the website', async () => {
  for (const p of ['/joiner', '/xylophone', '/constructor', '/tiktok/a/b', '/']) expect(await open(p)).toEqual({ to: null, calls: [['https://streakbound.com' + p, undefined]] })
})
test('the platforms are the same everywhere, and no file of the website lies under one', () => {
  const read = (f: string) => readFileSync(f, 'utf8'), names = [...read('.github/site/links.mjs').match(/NAMES = \{(.*?)\}/)![1].matchAll(/(\w+): '(\w+)'/g)], sql = read('supabase/migrations/' + readdirSync('supabase/migrations').find(f => f.endsWith('_links_to_play.sql')))
  expect([...new Set(names.map(x => x[2]))]).toEqual([...SOURCES]); expect([...sql.match(/source in \((.*?)\)/)![1].matchAll(/'(\w+)'/g)].map(x => x[1])).toEqual([...SOURCES])
  const routes = [...read('.github/site/links.jsonc').matchAll(/streakbound\.com\/(\w+)\*/g)].map(x => x[1]); expect(routes).toEqual([...names.map(x => x[1]), 'join'])
  for (const f of ['assets', 'press', 'version.txt', 'index.html', ...readdirSync('public')]) expect(routes.filter(r => f.startsWith(r)), f).toEqual([])
})
test('who came through a link is counted once at each step', () => {
  const f = readFrom('?from=tiktok&post=day-one', '2026-12-31', 1e12)!
  expect(f).toEqual({ from: 'tiktok', post: 'day-one', day: '2026-12-31', at: 1e12, sent: [] }); expect(readFrom('?from=elsewhere', '', 0)).toBe(null); expect(readFrom('?from=x&post=<b>', '', 0)!.post).toBe('')
  expect(due(f, '', '2026-12-31', null)).toEqual([]); expect(due(f, 'elf', '2026-12-31', null)).toEqual(['hero']); expect(due({ ...f, sent: ['hero'] }, 'elf', '2027-01-01', 1e12 + 5)).toEqual(['account', 'back'])
  expect(due(f, 'elf', '2026-12-31', 1e12 - 9e8)).toBe(null) // an old account on a new device is nobody new
})
