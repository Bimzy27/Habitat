import { describe, expect, it } from 'vitest'
import { clean, deviceOf, environmentOf, faultOf, framesOf, report } from './faults'

const thrown = (f: () => unknown) => { try { f() } catch (e) { return e } }
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36'

describe('error reports', () => {
  it('leave out what a person typed', () => {
    const mine = 'Call Grandma'
    for (const e of [
      thrown(() => JSON.parse(`${mine}, 82 kg`)), thrown(() => JSON.parse(`{"habit": "${mine}"`)), new Error(`No habit "${mine}"`), new Error(`No habit '${mine}' here`), new Error(`No habit “${mine}”`), new Error(`Bad row {"name":${mine}}`), new Error(`First line\n${mine}`),
      new Error(`https://react.dev/errors/31?args[]=${encodeURIComponent(mine)}`), { name: 'PostgrestError', code: '23505', message: `Key (name)=(${mine}) already exists.`, details: mine }, { name: 'AuthApiError', message: `${mine} is not allowed` }, { name: 'AiError', message: `You ate ${mine}` }, mine, { name: mine, message: '' }
    ]) expect(JSON.stringify(report(faultOf(e)!, 'page', PIXEL, 0, true))).not.toMatch(/Grandma|82 kg/)
    expect(clean('Could not reach dana@example.com')).toBe('Could not reach [email]')
    expect(clean("Don't stop at 'Call Grandma', it's 'Bob's'")).not.toMatch(/Grandma|Bob/)
  })
  it('keep what is needed to find the fault', () => {
    expect(clean("Cannot read properties of undefined (reading 'wave')")).toBe('Cannot read properties of undefined (reading wave)')
    expect(clean('Minified React error #31; visit https://react.dev/errors/31?args[]=x for the full message')).toBe('Minified React error #31; visit react.dev/errors/31 for the full message')
    expect(faultOf({ name: 'PostgrestError', code: '23505', message: 'x' })).toMatchObject({ type: 'PostgrestError', value: 'code 23505' })
    expect(faultOf(undefined)).toEqual({ type: 'Error', value: 'no message', frames: [] })
  })
  it('know where it happened, without the address', () => {
    expect(framesOf('TypeError: x\n    at bank (https://localhost/assets/open-Bx1.js?v=2:12:345)\n    at async https://localhost/assets/open-Bx1.js:1:2\n    at new Show (https://localhost/assets/show.js:3:4)')).toEqual([
      { function: 'bank', filename: 'open-Bx1.js', lineno: 12, colno: 345 }, { function: '?', filename: 'open-Bx1.js', lineno: 1, colno: 2 }, { function: 'Show', filename: 'show.js', lineno: 3, colno: 4 }])
    expect(framesOf('bank@https://bimzy27.github.io/Streakbound/assets/open.js:12:345\n@https://bimzy27.github.io/a.js:1:2')).toEqual([{ function: 'bank', filename: 'open.js', lineno: 12, colno: 345 }, { function: '?', filename: 'a.js', lineno: 1, colno: 2 }])
  })
  it('stay silent about a lost connection, but not about a missing file', () => {
    for (const m of ['Failed to fetch', 'Load failed', 'ResizeObserver loop completed with undelivered notifications.', 'Script error.']) expect(faultOf(new TypeError(m))).toBeNull()
    expect(faultOf(new DOMException('The user aborted a request.', 'AbortError'))).toBeNull()
    expect(faultOf(new TypeError('Failed to fetch dynamically imported module: https://x.y/z.js'))?.value).toBe('Failed to fetch dynamically imported module: [address]')
  })
  it('say which kind of phone, and carry nothing beyond what the privacy policy lists', () => {
    expect(deviceOf(PIXEL)).toEqual({ browser: 'Chrome', version: '131', os: 'Android 14', phone: 'SM-S918B', mobile: true })
    const r = report(faultOf(new Error('x'))!, 'game', PIXEL, 0, true)
    expect(Object.keys(r.meta).sort()).toEqual(['app', 'browser', 'page', 'sdk', 'session']); expect(Object.keys(r.exceptions[0].context).sort()).toEqual(['from', 'phone', 'where'])
    expect(environmentOf(PIXEL, '1.31.80')).toBe('production'); expect(environmentOf(PIXEL, '0.0.0-dev')).toBe('test'); expect(environmentOf(PIXEL.replace('SM-S918B', 'sdk_gphone64_x86_64'), '1.31.80')).toBe('test')
  })
})
