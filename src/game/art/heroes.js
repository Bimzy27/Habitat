import { mix } from './util.js'
import { form, limb } from './brush.js'
/* The wanderer. Drawn in layers so any slot can be swapped: skin and scarf always stay, clothes, headgear, back and weapon come off.
   A(u, v): point on the head (1 = head size, right is forward, down is positive). B(u, v): point on the torso (px from the hip, up is positive). */
const HAIR = {
  mane: { n: 'Wild', back: (A, s) => [A(-.2, -1.05), A(-.95, -1.0), A(-1.1, -.72), [...A(-1.86, -.7 + s), 1], A(-1.24, -.3), [...A(-2.02, .1 + s * 1.6), 1], A(-1.2, .2), [...A(-1.72, .86 + s * 2), 1], A(-.86, .62), [...A(-1.02, 1.18 + s * 2), 1], A(-.3, .5)], top: (A, s) => [[...A(1.12, .02), 1], A(.88, -.44), [...A(.84, .2), 1], A(.52, -.4), [...A(.4, .1), 1], A(.14, -.5), A(-.06, -.3), A(-.46, -.22), A(-.86, -.1), [...A(-1.5, -.16 + s), 1], A(-1.14, -.58), [...A(-1.7, -1.02 + s), 1], A(-1.0, -1.08), [...A(-1.24, -1.62 + s), 1], A(-.44, -1.36), [...A(-.34, -1.9 + s), 1], A(.22, -1.4), [...A(.72, -1.66 + s), 1], A(.84, -1.1), [...A(1.26, -.98 + s), 1], A(1.08, -.56)] },
  braid: { n: 'Braid', back: (A, s) => [A(-.2, -1.0), A(-.9, -.8), A(-1.02, -.2), A(-.86, .4), A(-1.0, .8), [...A(-.86, 1.2 + s), 1], A(-.5, .7), A(-.2, .3)], tail: 1, top: (A, s) => [[...A(1.0, .02), 1], A(.98, -.5), A(.74, -.62), [...A(.52, -.5), 1], A(.3, -.4), A(.02, -.1), [...A(-.22, .52), 1], A(-.46, .0), A(-.84, .16), A(-1.04, -.34), A(-.98, -.86), A(-.5, -1.24), A(.14, -1.32), A(.72, -1.16), A(1.06, -.72)] },
  knot: { n: 'Topknot', back: (A, s) => [A(-.2, -1.0), A(-.82, -.7), A(-.92, -.1), [...A(-.8, .5), 1], A(-.5, .4), A(-.2, .1)], knot: 1, top: (A, s) => [[...A(.92, -.42), 1], A(.66, -.6), A(.3, -.58), A(-.06, -.34), [...A(-.34, .3), 1], A(-.56, .02), A(-.86, .1), A(-.96, -.4), A(-.82, -.9), A(-.4, -1.18), A(.2, -1.2), A(.72, -1.02), A(.98, -.68)] },
  crop: { n: 'Cropped', back: (A, s) => [A(-.2, -1.0), A(-.8, -.7), A(-.86, -.1), [...A(-.7, .42), 1], A(-.44, .2), A(-.2, .1)], top: (A, s) => [[...A(.94, -.5), 1], A(.72, -.56), [...A(.56, -.42), 1], A(.3, -.6), A(-.1, -.46), [...A(-.36, .16), 1], A(-.58, .02), A(-.84, .04), A(-.92, -.46), [...A(-1.02, -.88), 1], A(-.66, -1.06), [...A(-.4, -1.34), 1], A(-.02, -1.18), [...A(.4, -1.4), 1], A(.62, -1.12), [...A(1.02, -1.14), 1], A(.98, -.78)] }
}
const SKINS = ['#ffd0a8', '#eeb083', '#c98652', '#96593a', '#6b402c'], LOCKS = ['#3a3658', '#7a4528', '#d0642a', '#e6b964', '#e9ecf6']
const HEROES = {
  wanderer: {
    name: 'The Wanderer', rig: { hip: 34, sp: 23, R: 25, leg: 17.5, arm: 15, st: 19, bx: .98, by: .72 }, fit: { hat: [-.04, -.58, .96, -.04] }, eye: '#ffb13a',
    col: { cloth: '#454362', cloth2: '#35334f', trouser: '#5a4a5e', boot: '#8a4f2e', leather: '#b06a34', wrap: '#f0dfb6', metal: '#aab6cc', trim: '#ffc545', scarf: '#24459c', feather: '#e62e3e', quill: '#ffd9c8', lining: '#b3202f', steel: '#a9b8d2', white: '#fbf4e6' },
    lines: { hi: 'You again. Good. Let’s move.', gear: 'Now that feels right.', stretch: 'Loose. Quick. Ready.', gym: 'Put your back into it!', food: 'Never fight hungry.', water: 'Better. Much better.', focus: 'Quiet now. I see it.', boss: 'Bigger they are. You know the rest.' },
    // A long split coat with a red lining, a sash, and a shoulder guard of three steel feathers.
    body(f, p, B) {
      const w = f.sway * 5 + f.pace * 7, L = (c, l) => f.flat(f.tone(c), l)
      f.part('cloth2', form([B(-6, 4), [...B(-13, 2), 1], B(-19 - w * .5, -10), [...B(-27 - w, -25 + w * .5), 1], B(-19 - w * .7, -21), [...B(-13 - w * .4, -27), 1], B(-6, -14)])); L('lining', form([B(-8, -5), B(-14 - w * .4, -13), [...B(-19 - w * .7, -21), 1], [...B(-13 - w * .4, -27), 1], B(-6, -14)]))
      f.part('cloth', form([B(-4, 4), B(12, 4), B(13, -6), [...B(15, -18), 1], B(8, -14), [...B(3, -19), 1], B(-3, -10)])); L('lining', form([[...B(3, -19), 1], B(8, -14), B(6, -6), B(2, -4), B(0, -12)]))
      f.part('cloth', form([B(-9.5, 2), B(-10, 11), B(-13, 22), B(-13, 29), B(-6, 33), B(4, 33.5), B(12, 29), B(12.5, 21), B(10, 11), B(10.5, 2)])); f.part('wrap', form([B(0, 34), B(9.5, 32), B(8.5, 20), [...B(6, 12), 1], B(3, 21)]))
      f.part('leather', form([B(-13, 27), B(-10, 32), B(10.5, 13), B(9, 8)])); f.part('feather', form([B(-11, 1), B(11.5, 1), B(11.5, 8), B(-11, 8)])); f.part('trim', form([B(1.5, -.5), B(8, -.5), B(8, 9), B(1.5, 9)]))
    },
    over(f, s) {
      const q = (u, v) => [s[0] + u, s[1] + v], plate = (dy, l) => { f.part('metal', form([[...q(11, -5 + dy), 1], q(4, -9 + dy), q(-6, -8 + dy), [...q(-14 - l, 1 + dy), 1], q(-6, 2 + dy), [...q(8, 4 + dy), 1]])); f.flat(f.shades('metal')[3], form([[...q(9, -5 + dy), 1], q(3, -7.5 + dy), q(-5, -6 + dy), q(-4, -4 + dy), q(4, -5 + dy)])) }
      plate(9, 1); plate(3, 5); plate(-3, 9); f.part('trim', form([q(1, -9), q(7, -8), q(7, -2), q(1, -2)]))
    },
    head(f, p, A) {
      const s = f.sway * 1.6, on = f.worn('head'), Z = HAIR[f.style.hair] || HAIR.mane, a = f.angry, sh = p.sh
      if (Z.tail) { const c = f.tail, o = A(-.9, .35); for (let i = 1; i < 6; i++) f.part('hair', limb([mix(o[0], c[i].x, i / 8), mix(o[1], c[i].y, i / 8) + i * 2], [mix(o[0], c[i + 1].x, i / 8) - 2, mix(o[1], c[i + 1].y, i / 8) + i * 2 + 6], 6 - i * .5, 4.6 - i * .4)) }
      f.part('hair', form(Z.back(A, s)))
      if (Z.knot && !on) { f.part('hair', form([A(-.4, -1.0), A(-.3, -1.4), [...A(-.62, -1.8 + s), 1], A(-.92, -1.6), [...A(-1.5, -1.62 + s * 2), 1], A(-1.12, -1.26), A(-.8, -.96)])); f.part('scarf', form([A(-.88, -1.1), A(-.38, -1.24), A(-.32, -1.02), A(-.8, -.9)])) }
      f.part('skin', form([A(-.62, -.5), A(0, -.95), A(.6, -.86), A(.92, -.4), A(.94, .1), A(.88, .5), A(.62, .84), A(.2, .98), A(-.3, .86), A(-.62, .5), A(-.7, 0)]))
      f.wash('skin', [form([A(-.7, -.6), A(.95, -.7), A(.95, -.14), A(.6, -.04), A(.2, -.08), A(-.2, .1), A(-.3, .62), A(0, 1), A(-.4, 1), A(-.75, .4)])]); f.part('skin', form([A(-.66, .1), A(-.44, .04), A(-.36, .3), A(-.5, .48), A(-.64, .4)]))
      f.face(A, a)
      const fr = [[...A(1.08, .04), 1], A(.98, -.42), [...A(.78, .02), 1], A(.6, -.42), [...A(.3, .06), 1], A(.1, -.36), [...A(-.22, .5), 1], A(-.48, -.02), [...A(-.8, .34), 1], A(-1.02, -.3), A(-.8, -.86), A(.2, -1.04), A(1.0, -.72)]
      if (on) { f.part('hair', form(fr)); f.hat(A) }
      else { f.part('hair', form(Z.top(A, s))); f.shine('hair', [form([A(-.74, -.74), A(-.42, -.98), A(-.1, -1.0), [...A(-.36, -.78), 1], [...A(-.5, -.62), 1], A(-.7, -.5)]), form([A(.7, -.98), A(.92, -.74), [...A(.86, -.58), 1], A(.66, -.76)])]) }
      // his red feather, tucked behind the ear
      { const t = s * 1.5, a = 3.34 - t * .9, c = Math.cos(a), n = Math.sin(a), Q = (u, v) => A(-.4 + c * u + n * v, -.12 + n * u - c * v + u * u * .1), F = (k, l) => f.flat(f.tone(k), l), e = [[...Q(0, .0), 1], Q(.5, -.24), Q(1.2, -.36), [...Q(2.15, -.1), 1]], b = [Q(1.6, .22), [...Q(1.5, .42), 1], Q(1.18, .24), [...Q(1.0, .46), 1], Q(.5, .24)]; f.part('feather', form([...e, ...b])); F('lining', form([[...Q(.1, .02), 1], [...Q(2.15, -.1), 1], ...b])); F('quill', form([[...Q(.1, -.03), 1], [...Q(1.9, -.12), 1], [...Q(.1, .07), 1]])) }
      // one long lock in front of the ear, tied with a gold bead
      f.part('hair', form([A(-.42, -.3), A(-.06, -.3), A(-.02, .4), A(-.1, .86 + s * .2), [...A(-.3, 1.42 + s), 1], A(-.42, .8 + s * .2), A(-.46, .3)]))
      f.part('scarf', form([A(-.6, .8), A(.1, 1.0), A(.7, .82), A(.84, 1.06), A(.5, 1.34), A(-.2, 1.38), A(-.74, 1.14)])); f.part('hair', form([A(-.44, .7), A(-.1, .74), A(-.16, 1.1 + s * .3), [...A(-.34, 1.62 + s), 1], A(-.46, 1.1 + s * .3)])); f.part('trim', form([A(-.48, .84), A(-.08, .86), A(-.1, 1.08), A(-.48, 1.06)]))
    }
  }
}
export { HAIR, SKINS, LOCKS, HEROES }
