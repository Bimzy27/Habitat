import { peek } from './before'
import { LAB } from './lab'
import type { Meta } from './engine'
import type { State } from './types'

/**
 * The website used to live at bimzy27.github.io/Streakbound/. A browser keeps saves apart for each address, so the page left there (old-address/)
 * packs up what it finds and sends it along behind the #, which never reaches a server. This takes it in. It may go once nobody comes from there.
 */
export const OLD = 'https://bimzy27.github.io/Streakbound/'
interface Parcel { s: Partial<State>; m: Meta | null; notes: Record<string, string> }

export async function unpack(hash: string): Promise<Parcel | null> {
  const [, how, data] = hash.match(/^#move=([zp])\.([\w-]+)$/) ?? []; if (!data) return null
  const raw = Uint8Array.from(atob(data.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
  const j = JSON.parse(how === 'z' ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(raw))
  if (!Array.isArray(j?.s?.habits)) throw new Error('This parcel holds no save')
  return { s: j.s, m: j.m ?? null, notes: j.notes ?? {} }
}

export const arrival: { take?: Parcel; ask?: Partial<State>; lost?: unknown } = {}
/** Whether this really came from the page at the old address. Anybody can make a link with a parcel in it, so any other is asked about first and brings no sign-in. */
const fromOld = () => { try { return new URL(document.referrer).origin === new URL(OLD).origin } catch { return false } }
/** Before anything else, because the language comes along too. The parcel leaves the address at once, so that it stays in no history. */
export async function receive() {
  if (LAB || typeof location === 'undefined' || !/^#move(=|d$)/.test(location.hash)) return
  const hash = location.hash, known = fromOld()
  history.replaceState(null, '', location.pathname + location.search)
  try {
    const here = !!((await peek('streakbound'))?.s as Partial<State> | undefined)?.onboarded
    // The old page has sent this save before, but it is not here: it never arrived, or was cleared. So it is sent for once more.
    if (hash === '#moved') { if (known && !here) { location.replace(OLD + '?again'); await new Promise(() => {}) } return }
    const p = await unpack(hash); if (!p) return
    if (!known || here) { arrival.ask = p.s; return }
    // The small notes hold the language, the hints already read and the sign-in.
    for (const [k, v] of Object.entries(p.notes)) if (k.startsWith('streakbound') && typeof v === 'string') try { localStorage.setItem(k, v) } catch { /* the save matters more */ }
    arrival.take = p
  } catch (e) { arrival.lost = e }
}
