import { labelled } from './lab'
import { newer, VERSION } from './update'

/**
 * When somebody is told about a newer version on opening the app (components/Upgrade.tsx). Each copy asks the place it came from: the one from Google Play asks Play, because
 * a version can be out elsewhere for days before Play has it, the APK asks GitHub, and the website asks itself. The iPhone app says nothing: the App Store updates it.
 */
const KEY = labelled('streakbound-update-asked')
/** After an offer it is quiet for a day, however many versions come out meanwhile. A clock that was set back does not count. */
export const REST = 864e5
export const mayOffer = (asked: number, now: number) => now < asked || now - asked >= REST
export const offered = () => { try { localStorage.setItem(KEY, String(Date.now())) } catch { /* then it asks again next time */ } }
export const canOffer = () => { try { return mayOffer(Number(localStorage.getItem(KEY)) || 0, Date.now()) } catch { return true } }

/** The version in the answer, if it is one and newer than this. Where version.txt is missing some servers send the start page instead. */
export const newerIn = (text: string, mine: string) => { const v = text.trim(); return /^\d+\.\d+\.\d+$/.test(v) && newer(v, mine) ? v : null }
/** A page that was just loaded is always the newest, so this is for one that stayed open. */
export async function newerSite() { const r = await fetch('./version.txt', { cache: 'no-store' }); return r.ok ? newerIn(await r.text(), VERSION) : null }
