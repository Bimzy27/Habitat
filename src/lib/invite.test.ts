import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { TUNING as T } from '../game/rules/tuning'
import { isCode, linkWith, playStore, readLink, readWords } from './invite'

describe('Links that bring somebody along', () => {
  it('takes only words of the right shape', () => {
    expect(readWords('?invite=abcd2345&clan=0123456789&friend=Lyra')).toEqual({ invite: 'abcd2345', clan: '0123456789', friend: 'Lyra' })
    expect(readWords('?invite=ABCD2345')).toEqual({}); expect(readWords('?invite=abc&clan=<b>&friend=1&debug')).toEqual({}); expect(readWords('')).toEqual({}); expect(readWords('utm_source=google-play&utm_medium=organic')).toEqual({})
  })
  it('comes back from Google Play as it went there', () => { const w = { invite: 'abcd2345', friend: 'Lyra' }, back = new URL(playStore(w)).searchParams.get('referrer')!; expect(readWords(back)).toEqual(w); expect(playStore({})).not.toContain('referrer') })
  it('has no code before the server gave one', () => expect(linkWith({ clan: '0123456789' })).toBe('https://streakbound.com/join?clan=0123456789'))
  it('knows a code from a name', () => { for (const t of ['abcd2345', 'WXYZ6789']) expect(isCode(t)).toBe(true); for (const t of ['Snikkitx', 'Lyra', 'abcd23456', '']) expect(isCode(t)).toBe(false) })
  it('reads a link that opened the app, and no other address', () => {
    expect(readLink('https://streakbound.com/join?friend=Lyra&invite=abcd2345')).toEqual({ friend: 'Lyra', invite: 'abcd2345' })
    for (const u of ['https://streakbound.com/join', 'https://streakbound.com.evil.example/join?friend=Lyra', 'com.bimzy27.streakbound://signed-in?code=c0de&friend=Lyra', 'nonsense']) expect(readLink(u), u).toBeNull()
  })
  // The marks stand twice: here and in the database.
  it('the database counts the same marks', () => {
    const sql = readFileSync('supabase/migrations/' + readdirSync('supabase/migrations').find(f => f.endsWith('_invites.sql')), 'utf8'); for (const m of Object.keys(T.invite.packs)) expect(sql).toContain(`streak >= ${m} and`)
  })
})
