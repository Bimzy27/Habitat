/**
 * A short description of how a photo looks: which colours it has and roughly where they sit.
 * It cannot recognise food. It only finds earlier photos that look alike, for the person to confirm.
 */
const HUES = 12, BINS = HUES * 3 + 6, GRID = 4
const hex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')

export function signature(px: ArrayLike<number>, w: number, h: number): string {
  const hist = new Array(BINS).fill(0), grid = Array.from({ length: GRID * GRID }, () => [0, 0, 0, 0])
  // Even out exposure and lamp colour first, so breakfast light and dinner light compare fairly.
  const mean = [0, 0, 0], n = w * h
  for (let i = 0; i < n * 4; i += 4) for (let c = 0; c < 3; c++) mean[c] += px[i + c] / n
  const gain = mean.map(m => 0.5 + 0.5 * Math.min(2, Math.max(0.5, 118 / (m || 1))))
  let total = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = Math.min(255, px[i] * gain[0]), g = Math.min(255, px[i + 1] * gain[1]), b = Math.min(255, px[i + 2] * gain[2])
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b), sat = max ? d / max : 0
    const cx = (x / w - 0.5) * 2, cy = (y / h - 0.5) * 2, weight = Math.max(0.15, 1 - (cx * cx + cy * cy) * 0.7) // food is usually in the middle
    let bin: number
    if (sat < 0.14 || max < 28) bin = HUES * 3 + Math.min(5, Math.floor(max / 43))
    else {
      let hue = max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d
      hue = ((hue * 60 + 360) % 360) / (360 / HUES)
      bin = (Math.floor(hue + 0.5) % HUES) * 3 + (max < 90 ? 0 : sat < 0.5 ? 1 : 2)
    }
    hist[bin] += weight; total += weight
    const cell = grid[Math.min(GRID - 1, Math.floor((y / h) * GRID)) * GRID + Math.min(GRID - 1, Math.floor((x / w) * GRID))]
    cell[0] += r; cell[1] += g; cell[2] += b; cell[3]++
  }
  return hist.map(v => hex(Math.sqrt(v / total) * 255)).join('') + grid.flatMap(c => [c[0], c[1], c[2]].map(v => hex(v / (c[3] || 1)))).join('')
}
const read = (s: string) => Array.from({ length: s.length / 2 }, (_, i) => parseInt(s.slice(i * 2, i * 2 + 2), 16))
/** 0 to 1. The colour mix counts most, because the same meal is rarely framed the same way twice. */
export function likeness(a: string, b: string): number {
  if (!a || a.length !== b.length) return 0
  const x = read(a), y = read(b)
  let mix = 0
  for (let i = 0; i < BINS; i++) mix += (x[i] * y[i]) / 65025
  let far = 0
  for (let i = BINS; i < x.length; i++) far += Math.abs(x[i] - y[i])
  const place = 1 - Math.min(1, far / (x.length - BINS) / 90)
  return 0.75 * Math.min(1, mix) + 0.25 * place
}
