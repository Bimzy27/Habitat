import { beforeEach, expect, it, vi } from 'vitest'
import { Trail } from './trail'

/** A history like the browser's: a list, a place in it, and popstate when one moves. */
function browser() {
  let list: unknown[] = [null], i = 0; const on = new Set<() => void>()
  const h = { get state() { return list[i] }, scrollRestoration: 'auto', replaceState(x: unknown) { list[i] = structuredClone(x) }, pushState(x: unknown) { list = [...list.slice(0, i + 1), structuredClone(x)]; i++ }, go(n: number) { i = Math.max(0, Math.min(list.length - 1, i + n)); on.forEach(f => f()) }, back() { h.go(-1) } }
  vi.stubGlobal('history', h); vi.stubGlobal('addEventListener', (k: string, f: () => void) => { if (k === 'popstate') on.add(f) }); vi.stubGlobal('removeEventListener', () => {})
  return { h, at: () => i }
}
let y = 0, open = 0, seen: string[] = []
const make = (web: boolean) => { const t = new Trail({ open: () => open, close: () => { open-- } }, web, () => y); t.begin({ tab: 'home', y: 0 }, (to, back) => { seen.push(`${back ? '<' : ''}${to.tab}@${to.y}`); y = to.y }); return t }
beforeEach(() => { y = 0; open = 0; seen = [] })

it('in the phone app Back leads to the page before, where one was reading', () => {
  const t = make(false); t.go('stats'); y = 300; t.go('book'); y = 50; expect(t.back('home')).toBe(true); expect(seen.pop()).toBe('<stats@300'); expect(t.back('home')).toBe(true); expect(seen.pop()).toBe('<home@0'); expect(t.back('home')).toBe(false)
})
it('and both front pages start the way over', () => {
  const t = make(false); t.go('food'); t.go('hero'); t.go('gear'); t.back('hero'); t.back('home'); expect(seen.slice(-2)).toEqual(['<hero@0', '<home@0']); expect(t.back('home')).toBe(false)
})
it('in a browser its own Back does the same', () => {
  const { h } = browser(), t = make(true); t.go('stats'); y = 300; t.go('book'); h.back(); expect(seen.pop()).toBe('<stats@300'); h.go(1); expect(seen.pop()).toContain('book'); t.back('home'); expect(seen.pop()).toBe('<stats@300')
})
it('a browser closes a sheet first and stays on the page', () => {
  const { h } = browser(), t = make(true); t.go('gear'); open = 1; t.opened(); h.back(); expect(open).toBe(0); expect(seen.pop()).toBe('gear@0'); h.back(); expect(seen.pop()).toBe('<home@0')
})
it('a sheet closed by its button leaves nothing behind', () => {
  const { h } = browser(), t = make(true); t.go('gear'); open = 1; t.opened(); open = 0; h.back(); expect(seen.pop()).toBe('<home@0')
  t.go('gear'); open = 1; t.opened(); open = 0; t.go('book'); t.back('home'); expect(seen.pop()).toBe('<gear@0')
})
it('a link that starts the app may ask for its page before the way begins', () => {
  const { h } = browser(), t = new Trail({ open: () => open, close: () => { open-- } }, true, () => y); open = 1; t.opened(); t.go('friends'); t.begin({ tab: 'home', y: 0 }, to => { seen.push(to.tab) })
  expect(seen).toEqual(['friends']); h.back(); expect(open).toBe(0); expect(seen).toEqual(['friends']); h.back(); expect(seen.pop()).toBe('home')
})
it('stays on the page when signing in empties the address', () => {
  const { h, at } = browser(); h.pushState(null); const t = make(true), is = at(); h.pushState(null); h.go(0); expect(at()).toBe(is + 1); expect(seen).toEqual([]); t.go('stats'); t.back('home'); expect(seen.pop()).toBe('<home@0'); expect(at()).toBe(is + 1)
})
