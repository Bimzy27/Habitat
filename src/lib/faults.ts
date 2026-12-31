import { WEB_APP } from './cloudConfig'
import { LAB } from './lab'
import { isIOS } from './native'
import { PLAY, VERSION } from './update'

/**
 * Error reports: when something in the app breaks, a short technical note goes to Grafana, so it can be found and mended. It says what broke, where in the
 * code, the version and the kind of phone. Never who it was, and never anything a person typed: messages lose whatever stands in quotes, errors from the
 * server are cut down to their code, and what an API answered is left out. There is no lasting id, only a number made up each time the app opens.
 * Off in the test lab, in development and in the walks, and a simulated phone counts as 'test'. The switch is in Settings, About, and holds for this device.
 * Grafana takes these at an address that is meant to be public. What it knows is set up in supabase/errors.json (the dashboard).
 */
const TO = 'https://faro-collector-prod-au-southeast-1.grafana.net/collect/2cc71390616601671ea989bb10c6a734'
const MOST = 10, OFF = 'streakbound-no-reports'

export interface Frame { filename: string; function: string; lineno: number; colno: number }
export interface Fault { type: string; value: string; frames: Frame[] }

/** Leaves only the technical part of a message. Words in quotes may be somebody's own, except the name of a property, which is ours. */
export const clean = (text: string) => text.split('\n')[0]
  .replace(/\b(?:https?|file|blob|data|capacitor|content):\S*/gi, u => /react\.dev\/errors\/\d+/.exec(u)?.[0] ?? '[address]')
  .replace(/\S+@\S+/g, '[email]')
  .replace(/\((reading|setting) '([\w$]{1,40})'\)/g, '($1 $2)')
  .replace(/"[^"]*("|$)|“[^”]*(”|$)|‘[^’]*(’|$)|«[^»]*(»|$)|`[^`]*(`|$)|(?<!\w)'.*('(?!\w)|$)/g, '[…]')
  .replace(/\{.*/, '{…}').slice(0, 200).trim()

/** Where it happened, from Chrome's and from Firefox's and Safari's way of writing it down. Only names of our own files are kept. */
export const framesOf = (stack: string): Frame[] => stack.split('\n').flatMap(l => {
  const m = /^\s*at (?:(?:async )?(?:new )?([\w$.<>]+)(?: \[as [^\]]+\])? \(|async )?(\S+?):(\d+):(\d+)\)?$/.exec(l) ?? /^([\w$.<>/]*)@(\S+?):(\d+):(\d+)$/.exec(l)
  return m ? [{ function: m[1] || '?', filename: m[2].split(/[?#]/)[0].split('/').at(-1) || '?', lineno: +m[3], colno: +m[4] }] : []
}).slice(0, 20)

// No connection, a page that was left, or a browser's own chatter: nothing here to mend.
const NOISE = /^(TypeError: )?(Failed to fetch$|Load failed|NetworkError|network error)|AbortError|aborted|ResizeObserver loop|^Script error|The network connection was lost/i
/** What may be said about something that was thrown, or null when it is not worth a word. */
export function faultOf(e: unknown): Fault | null {
  const x = (e ?? {}) as { name?: unknown; message?: unknown; code?: unknown; stack?: unknown }, type = typeof x.name === 'string' && /^\w{1,40}$/.test(x.name) ? x.name : 'Error', said = typeof e === 'string' ? e : typeof x.message === 'string' ? x.message : ''
  if (type === 'AbortError' || NOISE.test(said)) return null
  const code = typeof x.code === 'string' && /^\w{1,40}$/.test(x.code) ? x.code : ''
  // Errors from the server can repeat what was sent to it, and those from an AI service what was asked. Text that was thrown bare could be anything.
  const value = code ? `code ${code}` : type === 'AiError' || /^(Postgrest|Auth|Storage|Functions)/.test(type) ? 'no code' : typeof e === 'string' ? 'text' : clean(said) || 'no message'
  return { type, value, frames: typeof x.stack === 'string' ? framesOf(x.stack) : [] }
}

/** The kind of phone and browser, and no more of what the browser says about itself. */
export function deviceOf(ua: string) {
  const chrome = /(?:Chrome|CriOS)\/(\d+)/.exec(ua), firefox = /Firefox\/(\d+)/.exec(ua), safari = /Version\/(\d+).*Safari/.exec(ua), droid = /Android (\d+)(?:[\d.]*)(?:; ([^;)]+?))?(?: Build\/[^;)]*)?[;)]/.exec(ua)
  return { browser: chrome ? 'Chrome' : firefox ? 'Firefox' : safari ? 'Safari' : 'other', version: (chrome ?? firefox ?? safari)?.[1] ?? '', os: droid ? `Android ${droid[1]}` : /iPhone|iPad/.exec(ua) ? 'iOS' : /Windows|Mac OS|Linux/.exec(ua)?.[0] ?? 'other', phone: droid?.[2]?.slice(0, 40) ?? '', mobile: /Mobi|Android/.test(ua) }
}

/** Alerts only look at 'production'. */
export const environmentOf = (ua: string, version: string) => /sdk_gphone|Emulator/i.test(ua) || version.endsWith('-dev') ? 'test' : 'production'

const session = Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.random() * 36 | 0]).join('')
/** One report, in the shape Grafana's collector takes (Faro). */
export function report(f: Fault, where: string, ua: string, at: number, app: boolean) {
  const d = deviceOf(ua)
  return {
    meta: { sdk: { name: 'streakbound', version: '1.0.0' } /* the collector insists on one */, app: { name: 'Streakbound', version: VERSION, environment: environmentOf(ua, VERSION) }, session: { id: session }, page: { id: where, url: app ? 'app' : 'web' }, browser: { name: d.browser, version: d.version, os: d.os, mobile: d.mobile } },
    exceptions: [{ type: f.type, value: f.value, timestamp: new Date(at).toISOString(), ...(f.frames.length ? { stacktrace: { frames: f.frames } } : {}), context: { where, phone: d.phone, from: PLAY ? 'play' : isIOS ? 'appstore' : app ? 'github' : 'web' } }]
  }
}

/** Only the real app reports: the one on a phone, which Capacitor serves as https://localhost on Android and capacitor://localhost on an iPhone, and the one on our own page. */
const APP = ['https://localhost', 'capacitor://localhost'], real = typeof location !== 'undefined' && !LAB && [...APP, new URL(WEB_APP).origin].includes(location.origin)
/** Whether this copy counts as a player's (opens.ts): never a test build, a simulated phone or the test lab. */
export const counted = real && environmentOf(navigator.userAgent, VERSION) === 'production'
const kept = (f: () => boolean) => { try { return f() } catch { return false } }
export const reporting = () => !kept(() => localStorage.getItem(OFF) === '1')
export const setReporting = (on: boolean) => { if (!on) wait.length = 0; kept(() => { if (on) localStorage.removeItem(OFF); else localStorage.setItem(OFF, '1'); return true }) }

const told = new Set<string>(), wait: string[] = []
let sending = false
async function send() {
  if (sending || !wait.length || !navigator.onLine) return
  sending = true
  try { while (wait.length) { await fetch(TO, { method: 'POST', body: wait[0], headers: { 'content-type': 'application/json', 'x-faro-session-id': session }, credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true }); wait.shift() } } catch { /* once there is a connection again */ }
  sending = false
}
/** Reports that something broke. The same fault counts once each time the app is open, and it never gets in anyone's way. where: the part of the app. */
export function fault(where: string, e: unknown) {
  try {
    if (!real || told.size >= MOST || !reporting()) return
    const f = faultOf(e); if (!f) return
    const key = `${where} ${f.type} ${f.value} ${f.frames[0]?.lineno}:${f.frames[0]?.colno}`; if (told.has(key)) return
    told.add(key); wait.push(JSON.stringify(report(f, where, navigator.userAgent, Date.now(), APP.includes(location.origin)))); void send()
  } catch { /* a report is never worth a second fault */ }
}
/** Listens for whatever nobody else caught. */
export function catchFaults() {
  if (!real) return
  addEventListener('error', e => { if (e.error || e.message) fault('page', e.error ?? { name: 'Error', message: e.message }) })
  addEventListener('unhandledrejection', e => fault('promise', e.reason)); addEventListener('online', () => void send())
}
