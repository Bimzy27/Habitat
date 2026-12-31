import { locale } from '../../lib/words'

/**
 * Gold as a person reads it. The rules and the save count in purses of 500, because that is how every price and every bot was tuned, and a kill is worth
 * only a small part of one. On the screen it is whole coins, so every kill has some to give. Everything that shows gold goes through here, nothing that counts it does.
 */
export const COINS = 500
export const coins = (gold: number) => Math.floor(gold * COINS + 1e-6)
const small = new Map<string, Intl.NumberFormat>()
/** A number of coins, short from `from` on: the purse shows more of it than a price, because it has to be seen moving. */
export function say(n: number, from = 1e5): string {
  if (n < from) return n.toLocaleString(locale)
  const k = String(locale); let f = small.get(k); if (!f) small.set(k, f = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 2 }))
  return f.format(n)
}
/** Gold from the rules, written as coins. */
export const inCoins = (gold: number) => say(coins(gold))
export const inPurse = (n: number) => say(n, 1e7)

/**
 * What the fight still has to hand out (art/fight.js). The rules pay by the second, and each foe that falls carries off a part of what has come in since the
 * last one, never less than a coin. What a wave brings on top goes the same way. The last of a pack leaves as much behind as it takes, so a pack that
 * falls all at once, or right after the one before, still has something for each.
 */
export class Pot {
  private n = 0; private rate = 0; private at = 0; private given = NaN
  /** n: the coins he has, rate: how many come in a second, t: now, on the clock of the fight. fresh: he has them already, nothing is owed for them. */
  tell(n: number, rate: number, t: number, fresh = false) { if (fresh || !(this.given <= n + rate * 2)) this.given = n; this.n = n; this.rate = rate; this.at = t }
  /** One falls, and so many of its pack still stand. coins: what it drops. total: what he has with them. share: how much more of it than usual, for a kind he knows well. */
  take(t: number, left: number, share = 1): { coins: number; total: number } {
    const owed = Math.floor(this.n + this.rate * Math.min(1.5, Math.max(0, t - this.at)) - this.given), n = owed < 1 || Number.isNaN(owed) ? 0 : Math.ceil(Math.min(owed, owed / (left + 2) * share))
    this.given += n; return { coins: n, total: this.given }
  }
}
