import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Table2, ChartColumn } from 'lucide-react'
import { locale, tr } from '../lib/words'
import { boxOf, spotOf } from '../lib/desk'

export interface Point { key: string; label: string; short: string; value: number | null }
interface Props { title: string; points: Point[]; unit: string; color: string; target?: { value: number; label: string }; height?: number; /** Where the scale ends, whatever the values: 100 for a share. */ top?: number; empty: ReactNode }
const f = (n: number) => (Math.round(n * 10) / 10).toLocaleString(locale)

function ticks(lo: number, hi: number, n = 3) {
  const raw = (hi - lo || 1) / n, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw)!
  const a = Math.floor(lo / step) * step, out = []
  for (let v = a; ; v += step) { out.push(+v.toFixed(6)); if (v >= hi) break }
  return out
}

function Frame({ title, points, unit, color, target, height = 150, top: ends, empty, kind }: Props & { kind: 'bar' | 'line' }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320), [at, setAt] = useState<number | null>(null), [table, setTable] = useState(false)
  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => el.clientWidth && setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth || 320)
    return () => ro.disconnect()
  }, [table])
  const vals = points.flatMap(p => p.value === null ? [] : [p.value])
  if (!vals.some(v => v > 0)) return <div className="empty">{empty}</div>

  const all = target ? [...vals, target.value] : vals
  const span = Math.max(...all) - Math.min(...all)
  const tk = kind === 'bar' ? ticks(0, ends ?? Math.max(...all), ends ? 2 : 3) : ticks(Math.min(...all) - span * 0.1 - 0.5, Math.max(...all) + span * 0.1 + 0.5)
  const lo = tk[0], hi = tk[tk.length - 1]
  const L = 8 + Math.max(...tk.map(t => f(t).length)) * 6.6, R = 8, T = target ? 18 : 8, B = 20
  const iw = w - L - R, ih = height - T - B, band = iw / points.length
  const x = (i: number) => L + band * (i + 0.5), y = (v: number) => T + ih - ((v - lo) / (hi - lo)) * ih
  const bw = Math.min(24, Math.max(3, band - 4))
  const every = Math.ceil(points.length / Math.max(2, Math.floor(iw / 44)))
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = boxOf(e.currentTarget)
    setAt(Math.max(0, Math.min(points.length - 1, Math.floor((spotOf(e).x - r.left - L) / band))))
  }
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault(); setAt(a => Math.max(0, Math.min(points.length - 1, (a ?? points.length) + (e.key === 'ArrowLeft' ? -1 : 1))))
  }
  const amount = (v: number) => unit === '%' ? `${f(v)}%` : `${f(v)} ${unit}`
  const seen = points.flatMap((p, i) => p.value === null ? [] : [{ i, v: p.value }])
  const path = seen.map((p, n) => `${n ? 'L' : 'M'}${x(p.i)},${y(p.v)}`).join('')
  const tip = at === null ? null : points[at]
  return (
    <div className="chart" style={{ ['--c' as string]: color }}>
      <button className="icon-btn chart-toggle" onClick={() => setTable(!table)} aria-label={table ? tr('Show {title} as a chart', { title }) : tr('Show {title} as a table', { title })}>{table ? <ChartColumn size={17} /> : <Table2 size={17} />}</button>
      {table ? (
        <div className="chart-table"><table><thead><tr><th>{tr('Day')}</th><th>{unit}</th></tr></thead><tbody>
          {target && <tr><td>{target.label}</td><td>{f(target.value)}</td></tr>}
          {[...points].reverse().filter(p => p.value !== null).map(p => <tr key={p.key}><td>{p.label}</td><td>{f(p.value!)}</td></tr>)}
        </tbody></table></div>
      ) : (
        <div ref={box} className="chart-box">
          <svg width={w} height={height} role="img" tabIndex={0} aria-label={`${title}. ${tip ? `${tip.label}: ${tip.value === null ? tr('nothing recorded') : amount(tip.value)}` : tr('Use the arrow keys to read each day.')}`}
            onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
            {tk.map(t => <g key={t}><line className={t === lo && kind === 'bar' ? 'base' : 'grid'} x1={L} x2={w - R} y1={y(t)} y2={y(t)} /><text className="tick" x={L - 6} y={y(t) + 4} textAnchor="end">{f(t)}</text></g>)}
            {points.map((p, i) => (points.length - 1 - i) % every === 0 && <text key={p.key} className="tick" x={x(i)} y={height - 4} textAnchor="middle">{p.short}</text>)}
            {kind === 'bar' && points.map((p, i) => {
              if (!p.value) return null
              const top = y(p.value), h = y(lo) - top, r = Math.min(4, h, bw / 2), a = x(i) - bw / 2
              return <path key={p.key} className="mark" opacity={at === null || at === i ? 1 : 0.45} d={`M${a},${y(lo)}v${-(h - r)}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}v${h - r}z`} />
            })}
            {target && <g><line className="ref" x1={L} x2={w - R} y1={y(target.value)} y2={y(target.value)} /><text className="ref-label" x={w - R} y={y(target.value) - 5} textAnchor="end">{target.label} {f(target.value)}</text></g>}
            {kind === 'line' && <>
              <path className="line" d={path} />
              {seen.map((p, n) => (seen.length < 20 || n === seen.length - 1 || at === p.i) && <circle key={p.i} className="dot" cx={x(p.i)} cy={y(p.v)} r={at === p.i ? 5.5 : 4} />)}
            </>}
            {at !== null && kind === 'line' && <line className="cross" x1={x(at)} x2={x(at)} y1={T} y2={T + ih} />}
          </svg>
          <div aria-live="polite">{tip && at !== null && <div className="tip" style={{ left: Math.max(56, Math.min(w - 56, x(at))) }}><b>{tip.value === null ? tr('Nothing recorded') : amount(tip.value)}</b><span>{tip.label}</span></div>}</div>
        </div>
      )}
    </div>
  )
}
export const Bars = (p: Props) => <Frame {...p} kind="bar" />
export const Line = (p: Props) => <Frame {...p} kind="line" />
