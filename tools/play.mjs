// Google Play without Play Console, in GitHub Actions only. PLAY_KEY is the key of a service account that may release this app (RUNBOOK.md, Google Play key).
//   node tools/play.mjs send <app.aab> <version> <version there now> <subjects.txt>   to internal testing and to everybody, and in for review
//   node tools/play.mjs ask <version>                                                 prints how far that version is: review, live or rejected
//   node tools/play.mjs key <version>                                                 prints the fingerprint of the key Google signs the app with (ANDROID in .github/site/links.mjs)
import { createSign } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const APP = 'com.bimzy27.streakbound', API = 'https://androidpublisher.googleapis.com'
const codeOf = (version) => Number(version.split('.')[2])
// Part by part, because notes are often written before their build has a number: 1.50.0 comes after 1.49.480.
const order = (a, b) => { const x = a.split('.'), y = b.split('.'), i = [0, 1, 2].find((i) => x[i] !== y[i]); return i === undefined ? 0 : x[i] - y[i] }, newer = (a, b) => order(a, b) > 0

/** What is new, as Google wants it: from the newest file in store/notes that belongs to this update, or else the subjects of the changes, in English. */
export function notes(files, read, version, from, subjects, languages) {
  const file = files.map((f) => f.replace(/\.txt$/, '')).filter((v) => /^\d+\.\d+\.\d+$/.test(v) && !newer(v, version) && (!from || newer(v, from))).sort((a, b) => order(b, a))[0]
  if (file) return [...read(file + '.txt').matchAll(/<([\w-]+)>\s*([\s\S]*?)\s*<\/\1>/g)].map(([, language, text]) => ({ language, text })).filter((n) => languages.includes(n.language))
  let text = ''
  for (const s of subjects.map((s) => '• ' + s.replace(/ \(#\d+\)$/, '').trim())) if (s.length > 2 && (text + '\n' + s).length <= 500) text += (text && '\n') + s
  return text && languages.includes('en-US') ? [{ language: 'en-US', text }] : []
}

const STATES = { IN_REVIEW: 'review', QUEUED: 'review', PUBLISHED: 'live', NOT_APPROVED: 'rejected' }
/** Google's word for how far a release is, in ours. Nothing for a state that needs somebody to look. */
export const stateOf = (releases, version) => STATES[releases?.find((r) => r.activeArtifacts?.some((a) => a.versionCode === codeOf(version)))?.releaseLifecycleState?.replace('RELEASE_LIFECYCLE_STATE_', '')] ?? ''

async function open() {
  const key = JSON.parse(process.env.PLAY_KEY), b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url'), t = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3000 })}`
  const assertion = `${body}.${createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url')}`
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) })
  if (!r.ok) throw new Error(`Google does not take the key in PLAY_KEY (${r.status})`)
  const { access_token } = await r.json()
  return async (method, path, data, type = 'application/json') => {
    const r = await fetch(API + path, { method, headers: { authorization: `Bearer ${access_token}`, ...(data && { 'content-type': type }) }, body: data && (type === 'application/json' ? JSON.stringify(data) : data), signal: AbortSignal.timeout(6e5) })
    const text = await r.text(), json = text ? JSON.parse(text) : {}
    if (!r.ok) throw new Error(`Google Play said no: ${json.error?.message ?? r.status}`)
    return json
  }
}

async function send(call, aab, version, from, subjects) {
  const root = `/androidpublisher/v3/applications/${APP}/edits`, { id } = await call('POST', root, {}), edit = `${root}/${id}`, code = codeOf(version)
  const there = (await call('GET', `${edit}/tracks/production`)).releases ?? []
  if (there.some((r) => r.status !== 'draft' && r.versionCodes?.some((c) => Number(c) > code))) throw new Error('Google Play already has a newer version than ' + version)
  if (!(await call('GET', `${edit}/bundles`)).bundles?.some((b) => b.versionCode === code)) {
    const got = await call('POST', `/upload${edit}/bundles?uploadType=media`, readFileSync(aab), 'application/octet-stream')
    if (got.versionCode !== code) throw new Error(`The file holds build ${got.versionCode}, not ${code}`)
  }
  const languages = ((await call('GET', `${edit}/listings`)).listings ?? []).map((l) => l.language)
  const releaseNotes = notes(readdirSync('store/notes'), (f) => readFileSync('store/notes/' + f, 'utf8'), version, from, existsSync(subjects) ? readFileSync(subjects, 'utf8').split('\n') : [], languages)
  console.log(`Release notes in: ${releaseNotes.map((n) => n.language).join(', ') || 'no language'}`)
  for (const track of ['internal', 'production']) await call('PUT', `${edit}/tracks/${track}`, { track, releases: [{ name: version, versionCodes: [String(code)], status: 'completed', releaseNotes }] })
  // Nothing has changed there until this. A version still in review is replaced by this one.
  await call('POST', `${edit}:commit`)
  console.log(`${version} is on internal testing and in review for everybody`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, ...rest] = process.argv.slice(2)
  try {
    const call = await open()
    if (what === 'send') await send(call, ...rest)
    else if (what === 'key') console.log([...new Set((await call('GET', `/androidpublisher/v3/applications/${APP}/generatedApks/${codeOf(rest[0])}`)).generatedApks?.map((a) => a.certificateSha256Hash))].join('\n'))
    else console.log(stateOf((await call('GET', `/androidpublisher/v3/applications/${APP}/tracks/production/releases`)).releases, rest[0]))
  } catch (e) { console.error(`::error title=Google Play::${e.message}`); process.exit(1) }
}
