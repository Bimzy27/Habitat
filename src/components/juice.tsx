import { useEffect, useId, useRef, type CSSProperties } from 'react'
import { sfx } from '../lib/sound'
import { touch } from '../lib/touch'
/* Sparkle and bounce for the whole app. Everything here is decoration: it never takes a tap, never moves the layout,
   and does nothing at all when the person or their phone asks for less motion. */

/** True when nothing should move. The app's own switch is mirrored onto the page by Keeper. */
export const isStill = () => document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion: reduce)').matches
const STAR = 'M12 0c1.100 7.300 4.700 10.900 12 12-7.300 1.100-10.900 4.700-12 12-1.100-7.300-4.700-10.900-12-12C7.300 10.900 10.900 7.300 12 0z', r = (a: number, b: number) => a + Math.random() * (b - a)
export const Sparkle = ({ size = 16, className, style }: { size?: number; className?: string; style?: CSSProperties }) => <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" aria-hidden><path d={STAR} fill="currentColor" /></svg>

const piece = (shape: string, size: number, color: string) => {
  const e = document.createElement('i'); e.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;margin:${-size / 2}px;color:${color};will-change:transform,opacity`
  e.innerHTML = shape === 'star' ? `<svg width="100%" height="100%" viewBox="0 0 24 24" style="display:block"><path d="${STAR}" fill="currentColor"/></svg>` : ''; if (shape !== 'star') { e.style.background = 'currentColor'; e.style.borderRadius = shape === 'dot' ? '50%' : '2px' } return e
}
/** A see-through layer over the page, or over the open sheet. It clips itself, so nothing can cause scrolling. */
const layer = (near: Element | null, ms: number) => { const l = document.createElement('div'); l.className = 'fx'; l.setAttribute('aria-hidden', 'true'); (near?.closest('dialog') ?? document.body).append(l); setTimeout(() => l.remove(), ms + 80); return l }

export interface BurstOptions { colors?: string[]; n?: number; reach?: number; ring?: boolean; ms?: number; up?: boolean; size?: number }
/** Sparkles that fly out of an element, with an optional wave around it. */
export function burst(el: Element | null, { colors = ['#ffd45c', '#fff6d0', '#5ff0da'], n = 12, reach = 58, ring, ms = 700, up, size = 15 }: BurstOptions = {}) {
  if (!el || isStill()) return
  const b = el.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > innerHeight) return
  const l = layer(el, ms), o = l.getBoundingClientRect(), x = b.left - o.left + b.width / 2, y = b.top - o.top + b.height / 2, from = Math.min(b.width, b.height) * .34
  if (ring) for (const [k, w] of [[0, 5], [90, 2.5]]) { const c = piece('dot', b.height, colors[0]); c.style.background = 'none'; c.style.border = `${w}px solid`; c.style.boxSizing = 'border-box'; l.append(c); c.animate([{ transform: `translate(${x}px, ${y}px) scale(.8)`, opacity: .95 }, { transform: `translate(${x}px, ${y}px) scale(${1.9 + k / 200})`, opacity: 0 }], { duration: ms * .75, delay: k, easing: 'cubic-bezier(.1, .7, .3, 1)', fill: 'both' }) }
  for (let i = 0; i < n; i++) {
    const a = up ? r(-Math.PI * .92, -Math.PI * .08) : (i + r(-.3, .3)) / n * Math.PI * 2, d = reach * r(.6, 1.15), s = size * r(.6, 1.25), p = piece(i % 4 === 3 ? 'dot' : 'star', i % 4 === 3 ? s * .45 : s, colors[i % colors.length]); l.append(p)
    const at = (k: number, z: number, t: number, drop = 0) => `translate(${x + Math.cos(a) * (from + d * k)}px, ${y + Math.sin(a) * (from + d * k) + drop}px) rotate(${t}deg) scale(${z})`, t = r(-140, 140)
    p.animate([{ transform: at(0, .5, 0), opacity: 1 }, { transform: at(.72, 1.2, t * .7), opacity: 1, offset: .4 }, { transform: at(1, 0, t, 10), opacity: .9 }], { duration: ms * r(.75, 1), easing: 'cubic-bezier(.12, .75, .3, 1)', fill: 'both' })
  }
}
/** Lets the light run over bars, main buttons and the dots that call for attention: all at once, then a pause in which the screen can rest. */
export function useGlints() {
  useEffect(() => {
    const root = document.documentElement; let off: ReturnType<typeof setTimeout> | undefined
    const h = setInterval(() => { if (document.hidden || isStill()) return; root.dataset.glint = ''; off = setTimeout(() => { delete root.dataset.glint }, 2000) }, 5000)
    return () => { clearInterval(h); clearTimeout(off); delete root.dataset.glint }
  }, [])
}
/** A quick squash and bounce. */
export const punch = (el: Element | null, to = 1.14, ms = 380) => { if (el && !isStill()) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93)', offset: .16 }, { transform: `scale(${to})`, offset: .46 }, { transform: 'scale(.98)', offset: .74 }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' }) }
export const flash = (el: Element | null, ms = 620) => { if (el && !isStill()) el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(2.3) saturate(1.2)', offset: .2 }, { filter: 'brightness(1)' }], { duration: ms, easing: 'ease-out' }) }
/** Everything for today is done: a shower of stars and confetti over the page. */
export function party(near: Element | null = null) {
  if (isStill()) return
  const l = layer(near, 2500), W = innerWidth, H = innerHeight, C = ['#ffd45c', '#5ff0da', '#93a0e0', '#ff6f8c', '#ffffff', '#ff9a3a'], n = Math.min(90, 46 + W / 18)
  for (let i = 0; i < n; i++) {
    const star = i % 3 === 0, s = star ? r(14, 28) : r(7, 12), p = piece(star ? 'star' : i % 3 === 1 ? 'chip' : 'dot', s, C[i % C.length]), side = i % 2 ? 1 : -1, x0 = side > 0 ? -20 : W + 20, x1 = W / 2 + r(-.52, .52) * W, y1 = r(.04, .42) * H; if (!star && i % 3 === 1) p.style.height = `${s * .6}px`; l.append(p)
    p.animate([{ transform: `translate(${x0}px, ${H * .8}px) rotate(0) scale(.6)`, opacity: 1, easing: 'cubic-bezier(.1, .75, .4, 1)' }, { transform: `translate(${x1}px, ${y1}px) rotate(${r(-300, 300)}deg) scale(1.1)`, opacity: 1, offset: .36, easing: 'cubic-bezier(.45, .05, .8, .6)' }, { transform: `translate(${x1 + r(-60, 60)}px, ${H * r(.75, 1.05)}px) rotate(${r(-900, 900)}deg) scale(.7)`, opacity: 0 }], { duration: r(1700, 2400), delay: r(0, 160), fill: 'both' })
  }
}
/** Runs the shower once, at the moment the last habit of the day is ticked. */
export function useParty(all: boolean, day: string) { const was = useRef({ all, day }); useEffect(() => { if (all && !was.current.all && was.current.day === day) { party(); touch('proud'); setTimeout(() => { if (!document.querySelector('.milestone')) sfx('allday') }, 350) /* a milestone has a sound of its own */ } was.current = { all, day } }, [all, day]) }

// Places round the edge of a square, the same ones every time, so a redraw does not make them jump.
const spot = (i: number) => { const a = i * 2.4, d = 40 + (i * 37 % 17); return { left: `${50 + Math.cos(a) * d}%`, top: `${50 + Math.sin(a) * d}%`, animationDelay: `${-(i * .61 % 2.2)}s` } }
/** Turning rays of light. A plain drawing on purpose: masks and blurs here are hard work for weak graphics chips. */
export const Rays = () => { const id = useId(); return <svg className="rays" viewBox="0 0 100 100" aria-hidden><radialGradient id={id} gradientUnits="userSpaceOnUse" cx="50" cy="50" r="50"><stop offset=".1" stopColor="currentColor" /><stop offset=".95" stopColor="currentColor" stopOpacity="0" /></radialGradient><path fill={`url(#${id})`} d="M50 50L99.7 44.8L99.7 55.2zM50 50L95.7 70.3L90.5 79.4zM50 50L79.4 90.5L70.3 95.7zM50 50L55.2 99.7L44.8 99.7zM50 50L29.7 95.7L20.6 90.5zM50 50L9.5 79.4L4.3 70.3zM50 50L0.3 55.2L0.3 44.8zM50 50L4.3 29.7L9.5 20.6zM50 50L20.6 9.5L29.7 4.3zM50 50L44.8 0.3L55.2 0.3zM50 50L70.3 4.3L79.4 9.5zM50 50L90.5 20.6L95.7 29.7z" /></svg> }
/** Slowly turning light and twinkling stars behind a prize. Rarer things get more of both. level: 0 for plain things to 4 for legends. */
export const Glory = ({ color, level }: { color: string; level: number }) => <span className={`glory g${level}`} style={{ color }} aria-hidden><Rays /><i className="halo" />{Array.from({ length: [4, 6, 9, 14, 22][level] }, (_, i) => <Sparkle key={i} className="twinkle" size={[13, 19, 10, 15][i % 4]} style={spot(i)} />)}</span>
