/* What keeps people out: text too faint to read, and whatever a screen reader stumbles over. Used by smoke.mjs with --access. */
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
// Off: contrast is measured below on the picture itself, because most of our text stands on paintings and cut metal. A list that scrolls can be reached with keys in Chrome as it is. The rest are matters of order, not barriers.
const OFF = ['color-contrast', 'region', 'page-has-heading-one', 'landmark-one-main', 'heading-order', 'landmark-unique', 'landmark-no-duplicate-banner', 'label-content-name-mismatch', 'scrollable-region-focusable']
const HIDE = 'a11y-hide-text'

/** Everything on the open page or sheet that breaks a rule for screen readers. */
export async function spoken(page) {
  if (!await page.evaluate(() => !!window.axe)) await page.evaluate(AXE)
  return page.evaluate(off => axe.run([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body, { resultTypes: ['violations'], rules: Object.fromEntries(off.map(id => [id, { enabled: false }])) }).then(r => r.violations.flatMap(v => v.nodes.map(n => `${v.id}: ${n.html.replace(/\s+/g, ' ').slice(0, 110)}`))), OFF)
}
/** Text that is too faint against what is really behind it: 4.5 to 1, or 3 to 1 for large letters. Compares the colour of the letters with a picture of the page without any. */
export async function faint(page) {
  const over = () => page.evaluate(() => document.querySelectorAll('dialog[open]').length), was = await over()
  const texts = await page.evaluate(() => {
    for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) try { a.finish() } catch { /* it never ends */ }
    const out = [], top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body
    for (const e of top.querySelectorAll('*')) {
      if (e.closest('[disabled], [aria-disabled=true], .toasts, .fx, .powerpop, .lab-dock, .sign') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
      const t = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()); if (!t.length) continue
      const c = getComputedStyle(e), r = document.createRange(); r.selectNode(t[0]); const b = r.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2
      if (b.width < 3 || b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight || !e.contains(document.elementFromPoint(x, y)) && getComputedStyle(e).pointerEvents !== 'none') continue
      if ([b.top + 2, b.bottom - 2].some(y => { const at = document.elementFromPoint(x, y); return at && !at.contains(e) && !e.contains(at) })) continue // half under the belt: it is read once it is scrolled out from there
      let cut = false; for (let p = e.parentElement; p && !cut; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); cut = b.top < q.top - 1 || b.bottom > q.bottom + 1 } if (cut) continue // the same at the edge of a list that scrolls
      let alpha = 1; for (let p = e; p; p = p.parentElement) alpha *= +getComputedStyle(p).opacity
      out.push({ text: t[0].data.trim().slice(0, 30), at: (e.className?.baseVal ?? e.className) || `${e.parentElement?.className} > ${e.tagName}`, box: [b.left, b.top, b.width, b.height], ink: e.closest('svg') ? c.fill : c.color, alpha, size: parseFloat(c.fontSize), bold: +c.fontWeight >= 700 || /Lilita/.test(c.fontFamily.split(',')[0]), lined: c.textShadow !== 'none' || parseFloat(c.webkitTextStrokeWidth) > 0 })
    }
    return out
  })
  await page.evaluate(id => document.head.append(Object.assign(document.createElement('style'), { id, textContent: '.lab-dock, .toasts { display: none !important } *, *::before, *::after { color: transparent !important; -webkit-text-stroke-color: transparent !important; text-shadow: none !important; transition: none !important } svg text { fill: transparent !important; stroke: transparent !important }' })), HIDE)
  const shot = (await page.screenshot({ scale: 'css' })).toString('base64'); await page.evaluate(id => document.getElementById(id).remove(), HIDE)
  if (await over() !== was) return faint(page) // something opened or closed in between, so the picture shows another page than the one that was read
  return page.evaluate(async ([shot, texts]) => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob()), cv = new OffscreenCanvas(img.width, img.height), g = cv.getContext('2d', { willReadFrequently: true }), one = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0)
    const lum = c => { const [r, gr, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * gr + .0722 * b }, bad = []
    for (const t of texts) {
      one.clearRect(0, 0, 1, 1); one.fillStyle = t.ink; one.fillRect(0, 0, 1, 1); const ink = [...one.getImageData(0, 0, 1, 1).data], a = ink[3] / 255 * t.alpha, d = g.getImageData(...t.box.map(Math.round).map((v, i) => i > 1 ? Math.max(1, v) : v)).data, all = []
      for (let i = 0; i < d.length; i += 4) { const back = [d[i], d[i + 1], d[i + 2]], A = lum(back.map((v, k) => v + (ink[k] - v) * a)), B = lum(back); all.push((Math.max(A, B) + .05) / (Math.min(A, B) + .05)) }
      all.sort((x, y) => x - y); const is = all[all.length >> 2], need = t.size >= 24 || t.bold && t.size >= 18.66 ? 3 : 4.5
      if (is < need - .05 && !t.lined) bad.push({ says: `"${t.text}" ${is.toFixed(1)} of ${need}`, at: String(t.at), size: t.size })
    }
    return bad
  }, [shot, texts])
}
/** Both, for all of the open page or sheet: it is read from top to bottom, a screen at a time. */
export async function reach(page) {
  const out = await spoken(page), at = y => page.evaluate(y => { const e = [...document.querySelectorAll('dialog[open] .sheet-body')].at(-1) ?? document.scrollingElement; e.scrollTo({ top: y, behavior: 'instant' }); return [e.scrollHeight, e.clientHeight] }, y), y0 = await page.evaluate(() => ([...document.querySelectorAll('dialog[open] .sheet-body')].at(-1) ?? document.scrollingElement).scrollTop)
  const faults = new Map()
  for (let y = 0, n = 0; n < 8; n++) { const [all, seen] = await at(y); await page.waitForTimeout(40); for (const x of await faint(page)) faults.set(x.at, x); y += seen * .75; if (y + seen * .25 >= all) break }
  await at(y0); return { out, faint: [...faults.values()] }
}
