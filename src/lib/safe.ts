import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'

/**
 * A second copy of everything, on iPhones. iOS may throw away what a web page stored when the phone runs out of space, and to iOS this app is one. A file
 * of the app itself is left alone. Two files take turns, so there is always a whole one, even when the phone goes off halfway. They stay out of iCloud,
 * because food and weight are in them, and API keys are left out. Data and sync notes stand in one file, as they do in the database.
 */
const FILES = ['save-0.json', 'save-1.json'], WHERE = { directory: Directory.LibraryNoCloud, encoding: Encoding.UTF8 }
export interface Copy { at: number; s: unknown; m: unknown }

/** The newest copy that can be read, out of what the files hold. */
export function newest(texts: (string | null)[]): (Copy & { file: number }) | null {
  let best: (Copy & { file: number }) | null = null
  texts.forEach((t, file) => {
    try { const c = JSON.parse(t ?? '') as Copy; if (typeof c?.at === 'number' && c.s && typeof c.s === 'object' && (!best || c.at > best.at)) best = { at: c.at, s: c.s, m: c.m ?? null, file } } catch { /* not whole, or not there yet */ }
  })
  return best
}
let last: number | null = null, busy: Promise<void> = Promise.resolve()
export async function readCopy(): Promise<Copy | null> {
  const c = newest(await Promise.all(FILES.map(path => Filesystem.readFile({ path, ...WHERE }).then(r => String(r.data), () => null))))
  last = c?.file ?? 1
  return c
}
/** Writes over the older of the two. One after the other, however often it is asked. */
export const writeCopy = (s: unknown, m: unknown): Promise<void> => busy = busy.catch(() => {}).then(async () => {
  if (last === null) await readCopy()
  const file = 1 - last!
  // iOS does not make this folder by itself: without `recursive` the first copy, and so every one, fails.
  await Filesystem.writeFile({ path: FILES[file], data: JSON.stringify({ at: Date.now(), s, m }), recursive: true, ...WHERE }); last = file
})
