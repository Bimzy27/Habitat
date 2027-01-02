import { expect, it } from 'vitest'
import { coins, COINS, inPurse, Pot } from './coin'
import { TUNING } from './tuning'

it('every kill pays, also for a new hero, and never more than came in', () => {
  // The least a hero earns: Power 60, no waves cleared. Packs of three, a pack every four seconds, falling almost at once.
  const rate = TUNING.gold.base * .6 ** TUNING.gold.power * COINS / 3600, pot = new Pot(); let paid = 0, had = 0; pot.tell(0, rate, 0, true)
  for (let s = 1; s < 600; s++) {
    had = coins(rate * s / COINS); pot.tell(had, rate, s)
    if (s % 4 === 0) for (const [i, left] of [2, 1, 0].entries()) { const { coins: n, total } = pot.take(s + i * .3, left); expect(n).toBeGreaterThan(0); paid += n; expect(total).toBe(paid); expect(paid).toBeLessThanOrEqual(had + rate + 1) }
  }
  expect(paid).toBeGreaterThan(had * .95)
})
it('nothing flies when nothing came in, and gold from elsewhere or gold spent is not paid twice', () => {
  const pot = new Pot(); expect(pot.take(0, 0).coins).toBe(0); pot.tell(1000, 0, 0); expect(pot.take(1, 0).coins).toBe(0)
  pot.tell(9000, 0, 2, true); expect(pot.take(2, 0).coins).toBe(0); pot.tell(200, 0, 3); expect(pot.take(3, 0).coins).toBe(0); pot.tell(210, 0, 4); expect(pot.take(4, 0)).toEqual({ coins: 5, total: 205 })
})
it('the purse still moves with a fortune in it', () => { expect(inPurse(145_120)).not.toBe(inPurse(145_170)); expect(inPurse(1_450_000)).not.toBe(inPurse(1_451_000)); for (let n = 1; n < 1e60; n *= 7.3) expect(inPurse(n).length).toBeLessThan(8) })
