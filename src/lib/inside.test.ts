import { expect, test } from 'vitest'
import { isInside, wayOut } from './inside'

const url = 'https://bimzy27.github.io/Streakbound/', droid = 'Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36', phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
test('knows the browsers inside other apps, and leaves real browsers and crawlers alone', () => {
  for (const x of [droid + ' Instagram 400.0.0', droid + ' musical_ly_2024 BytedanceWebview/d8a21c6', phone + ' [FBAN/FBIOS;FBAV/500.0]', phone + ' Snapchat/13.0']) expect(isInside(x)).toBe(true)
  for (const x of [droid, phone + ' Version/19.1 Safari/604.1', 'facebookexternalhit/1.1', 'Twitterbot/1.0', 'LinkedInBot/1.0', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36']) expect(isInside(x)).toBe(false)
})
test('offers a way out only where one is known to work', () => {
  expect(wayOut(droid + ' Instagram 400', url)).toBe('intent://bimzy27.github.io/Streakbound/#Intent;scheme=https;end')
  expect(wayOut(phone + ' Instagram 400', url)).toBe('instagram://extbrowser/?url=https%3A%2F%2Fbimzy27.github.io%2FStreakbound%2F')
  expect(wayOut(phone + ' [FBAN/FBIOS]', url)).toBe('x-safari-' + url)
  expect(wayOut(droid + ' BytedanceWebview', url)).toBe(null); expect(wayOut(phone + ' musical_ly', url)).toBe(null)
})
