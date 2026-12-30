// node tools/live.mjs <live.json> <cut|undo|note> <place> <version> <status> [share] [at]
// Keeps the file that says which version is live where. 'places' is now, 'log' is everything that happened, newest first. Public: nothing but versions and dates.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const PLACES = ['web', 'apk', 'play', 'play-testing', 'appstore', 'testflight']
const STATUS = ['live', 'review', 'rollout', 'rejected', 'halted']

/** `now` is what everybody gets there, `next` the version on its way, which may also have got stuck. */
export function note(was, { kind, place, version, status, share, at }) {
  if (!PLACES.includes(place)) throw new Error('There is no place called ' + place)
  if (!STATUS.includes(status)) throw new Error('There is no status called ' + status)
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('This is not a version: ' + version)
  if (Number.isNaN(Date.parse(at))) throw new Error('This is not a time: ' + at)
  const percent = status === 'rollout' ? Number(share) : undefined
  if (status === 'rollout' && !(percent > 0 && percent < 100)) throw new Error('A rollout needs its percent, between 1 and 99')
  at = new Date(at).toISOString()
  const here = { ...was.places?.[place] }
  if (status === 'live') { here.now = { version, at }; if (here.next?.version === version || kind !== 'note') delete here.next }
  else here.next = { version, status, at, ...(percent && { share: percent }) }
  const log = [{ at, kind, place, version, status, ...(percent && { share: percent }) }, ...(was.log ?? [])].sort((a, b) => b.at.localeCompare(a.at))
  return { places: { ...was.places, [place]: here }, log }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, kind, place, version, status, share, at] = process.argv.slice(2)
  const was = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  writeFileSync(file, JSON.stringify(note(was, { kind, place, version, status, share, at: at || new Date().toISOString() }), null, 1) + '\n')
}
