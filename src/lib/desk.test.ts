import { expect, test } from 'vitest'
import { fitOf } from './desk'

test('the page grows with the window, by the side that has less to give', () => {
  expect(fitOf(1440, 900)).toEqual({ ui: 1, docked: false })
  expect(fitOf(1920, 950).ui).toBeGreaterThan(1.04); expect(fitOf(3840, 1900).ui).toBeGreaterThan(2)
  expect(fitOf(5120, 1300).ui).toBe(fitOf(2600, 1300).ui); expect(fitOf(9000, 5000).ui).toBe(2.5)
})
test('the layout never gets narrower than its columns need, and the fight stands beside the page only where there is room', () => {
  for (let w = 1000; w < 5200; w += 37) for (const h of [600, 800, 950, 1263, 2100]) for (const zoom of [.8, 1, 1.25, 2]) { const { ui, docked } = fitOf(w, h, zoom); expect(ui).toBeGreaterThanOrEqual(1); if (ui > 1) expect(w / ui).toBeGreaterThanOrEqual(1210); expect(docked).toBe(w / ui >= 1590) }
  expect(fitOf(3322, 1263).docked).toBe(true); expect(fitOf(1366, 768).docked).toBe(false); expect(fitOf(1920, 1080).docked).toBe(true)
})
test('whoever zooms in the browser gets a larger page, not the same one again', () => {
  const plain = fitOf(2560, 1300).ui, zoomed = fitOf(2560 / 1.25, 1300 / 1.25, 1.25).ui * 1.25
  expect(zoomed).toBeGreaterThan(plain * 1.2); expect(fitOf(393, 852)).toEqual({ ui: 1, docked: false })
})
