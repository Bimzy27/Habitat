import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { nonce, readReturn } from './google'

describe('signing in with Google', () => {
  it('reads what the browser brings back, and nothing else', () => {
    const at = 'com.bimzy27.streakbound://signed-in'
    expect(readReturn(`${at}?code=abc-1`)).toEqual({ code: 'abc-1' })
    expect(readReturn(`${at}?error=access_denied&error_description=No`)).toEqual({ error: '' })
    expect(readReturn(`${at}#error=server_error&error_description=It+broke`)).toEqual({ error: 'It broke' })
    expect(readReturn(at)).toBeNull()
    expect(readReturn('https://example.com/?code=abc')).toBeNull()
  })
  it('gives Google the hash and keeps the secret', async () => {
    const a = await nonce(), b = await nonce()
    expect(a.hashed).toBe(createHash('sha256').update(a.raw).digest('hex'))
    expect(a.raw).not.toBe(b.raw)
  })
})
