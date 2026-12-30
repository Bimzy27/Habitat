/**
 * Moves what this device saved under the app's first name over to the name it has now. This is the only file that still knows the old one.
 * Without it, everybody would open an empty app after the rename. It can go once nobody still has a copy from 2026.
 */
const WAS = 'habitat', NOW = 'streakbound'

// Small notes and the sign-in. This has to happen before anything reads them, so `lab.ts`, which every part of the app loads first, imports this file.
try {
  for (const k of Object.keys(localStorage)) if (k.startsWith(WAS)) {
    const to = NOW + k.slice(WAS.length)
    if (localStorage.getItem(to) === null) localStorage.setItem(to, localStorage.getItem(k)!)
    localStorage.removeItem(k)
  }
} catch { /* no storage here */ }

/** What the database of this name holds, or null when there is none. A failure to read it is thrown: starting empty would look like everything was lost. */
export const peek = (name: string) => new Promise<{ s: unknown; m: unknown } | null>((ok, no) => {
  const r = indexedDB.open(name, 1)
  let none = false
  r.onupgradeneeded = () => { none = true; r.transaction!.abort() } // it never existed, and this keeps it that way
  r.onerror = () => none ? ok(null) : no(r.error)
  r.onsuccess = () => {
    const d = r.result, t = d.transaction('kv'), o = t.objectStore('kv'), s = o.get('state'), m = o.get('meta')
    t.oncomplete = () => { d.close(); ok(s.result ? { s: s.result, m: m.result ?? null } : null) }
    t.onerror = () => { d.close(); no(t.error) }
  }
})
export const oldSave = () => peek(WAS)
/** Once the new database is known to hold the save, the old copy only takes up room. */
export const forgetOld = () => { for (const n of [WAS, `${WAS}-lab`]) indexedDB.deleteDatabase(n) }
/** Backups made before the rename still open. */
export const isOurs = (mark: unknown) => mark === NOW || mark === WAS
