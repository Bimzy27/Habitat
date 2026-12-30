import type { SupabaseClient } from '@supabase/supabase-js'
import { nonce } from './google'
import { AppleAccount } from './native'

/**
 * Signing in with an Apple account, only in the iPhone app: Apple asks for it wherever Google can be used. The phone shows its own sheet and hands back a
 * token, as Google does on Android. Whoever hides their email gets an address from Apple, so Supabase cannot join them to an account they already have.
 * True once signed in, false when the person changed their mind.
 */
export async function withApple(db: SupabaseClient): Promise<boolean> {
  const n = await nonce()
  let token: string
  try { token = (await AppleAccount.choose({ nonce: n.hashed })).token } catch (e) { if ((e as { code?: string }).code === 'cancelled') return false; throw e }
  const { error } = await db.auth.signInWithIdToken({ provider: 'apple', token, nonce: n.raw })
  if (error) throw error
  return true
}
