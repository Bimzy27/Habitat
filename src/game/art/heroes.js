import { form, oval } from './brush.js'
/* The hero, an anime chibi: a big head on a small, sturdy body, about two and a quarter heads tall. There is only this one hero, and his look
   never changes: white hair, a red feather, a dark blue scarf. Clothes, headgear, back and weapon come off, so gear can replace them.
   A(u, v): point on the head (1 = head size, right is forward, down is positive). B(u, v): point on the torso (from the hip, up is positive). */
const S = p => [...p, 1] // a point that stays sharp
const HAIR = {
  back: (A, s) => [A(0, -1.0), A(-.7, -.96), A(-1.08, -.56), S(A(-1.56, -.3 + s)), A(-1.14, -.02), S(A(-1.66, .42 + s * 1.5)), A(-1.08, .46), S(A(-1.34, 1.02 + s * 2)), A(-.78, .84), S(A(-.72, 1.2 + s * 2)), A(-.3, .8), A(0, .2)],
  top: (A, s) => [A(.98, -.36), A(1.1, -.74), S(A(1.02, -1.24 + s)), A(.6, -1.18), A(.42, -1.34), S(A(.12, -1.76 + s)), A(-.1, -1.36), A(-.34, -1.4), S(A(-.92, -1.62 + s)), A(-.8, -1.16), A(-1.02, -1.06), S(A(-1.66, -.98 + s)), A(-1.16, -.62), S(A(-1.76, -.28 + s)), A(-1.12, -.14), A(-.92, .16), S(A(-1.0, .52)), A(-.62, .24), A(-.36, -.2), A(.3, -.5)],
  fringe: A => [A(-.6, -.4), A(-.2, -.94), A(.4, -1.04), A(1.0, -.74), A(1.12, -.3), S(A(1.1, .2)), A(.96, -.2), S(A(.82, .02)), A(.7, -.34), A(.58, -.34), S(A(.44, .2)), A(.3, -.28), A(.12, -.32), S(A(-.1, .06)), A(-.2, -.2), A(-.38, .1), S(A(-.62, .56)), A(-.66, .04)],
  strands: (A, s) => [[A(.36, -.8), A(.46, -1.12), A(.22, -1.46 + s)], [A(-.24, -.76), A(-.42, -1.06), A(-.76, -1.36 + s)], [A(-.52, -.44), A(-.92, -.64), A(-1.34, -.8 + s)], [A(-.62, -.02), A(-.96, -.22), A(-1.4, -.24 + s)]]
}

/** Face, seen three-quarters from the right. mood: 0 calm, 1 fighting. shut: eyes closed. */
const face = (f, A, mood, shut) => {
  const F = (c, ...l) => f.flat(c, l), skin = f.shades('skin'), line = '#2e1830', R = f.Z.rig.R
  F(skin[1], form([A(-.7, -.5), A(1.0, -.5), A(1.0, -.02), A(.8, .1), A(.44, .02), A(.1, .06), A(-.3, .3), A(-.52, .66), A(-.7, .2)]))
  const g = f.g; if (!f.sil && !f.emit) { const a = g.globalAlpha; g.globalAlpha = a * .42; F('#ff7f86', oval(...A(-.1, .63), R * .17, R * .085), oval(...A(.9, .6), R * .09, R * .08)); g.globalAlpha = a }
  const eye = (x, y, w, h, far) => {
    const p = (u, v) => A(x + u * w, y + v * h)
    if (shut) { f.pen([p(-1.1, .2), p(-.4, .62), p(.4, .62), p(1.05, .24)], 2, .5, .5, line); return }
    const lid = mood ? -.66 : -.9, white = form([p(-1, -.02), p(-.66, lid + .12), p(.1, lid), p(.8, lid + .26), p(1, .04), p(.72, .78), p(.02, .98), p(-.66, .74)])
    F('#ffffff', white); if (!f.sil && !f.emit) {
      g.save(); g.clip(white); const c = p(.12, .06), rx = w * R * .76, ry = h * R * .92, q = g.createLinearGradient(0, c[1] - ry, 0, c[1] + ry); q.addColorStop(0, '#10204f'); q.addColorStop(.45, '#2a6fe0'); q.addColorStop(1, '#7fe3ff')
      g.fillStyle = '#0d1838'; g.fill(oval(c[0], c[1], rx, ry)); g.fillStyle = q; g.fill(oval(c[0], c[1] + ry * .05, rx * .86, ry * .88)); g.fillStyle = '#0a1230'; g.fill(oval(c[0], c[1] - ry * .02, rx * .42, ry * .44)); g.fillStyle = '#c9f7ff'; g.globalAlpha *= .75; g.fill(oval(c[0] + rx * .06, c[1] + ry * .62, rx * .46, ry * .16)); g.globalAlpha /= .75
      g.fillStyle = 'rgba(30,18,60,.28)'; g.fill(form([p(-1.3, -1.3), p(1.3, -1.3), p(1.3, lid + .44), p(0, lid + .32), p(-1.3, lid + .5)])); g.fillStyle = '#ffffff'; g.fill(oval(...p(-.18, -.34), rx * .36, ry * .27)); g.fill(oval(...p(.46, .4), rx * .17, ry * .13)); g.restore()
    }
    f.pen([p(-1.2, far ? -.04 : .06), p(-.66, lid + .02), p(.1, lid - .1), p(.84, lid + .2), p(1.12, .02)], 3, .5, .4, line); if (!far) f.pen([p(-1.06, -.1), p(-1.42, -.3)], 2, .9, .1, line); f.pen([p(-.3, 1.0), p(.1, 1.04), p(.5, .93)], .9, .2, .2, skin[0])
  }
  eye(.2, .3, .225, .3, 0); eye(.775, .29, .15, .285, 1); f.pen([A(.54, .55), A(.575, .585)], 1.3, .6, .5, skin[0])
  if (mood) { F('#6a1c2a', form([S(A(.34, .7)), A(.5, .665), S(A(.7, .68)), A(.63, .8), A(.47, .82)])); F('#fffdf8', form([S(A(.38, .7)), A(.5, .682), S(A(.665, .69)), A(.61, .735), A(.47, .745)])) } else f.pen([A(.4, .715), A(.52, .755), A(.66, .7)], 1.4, .4, .4, '#7a3038')
}
// Brows sit on top of the fringe, so his mood always reads.
const brows = (f, A, mood) => { const c = '#6470a0'; f.pen(mood ? [A(-.06, -.13), A(.2, -.13), A(.44, .02)] : [A(-.06, -.05), A(.16, -.15), A(.4, -.12)], 2.9, .15, .6, c); f.pen(mood ? [A(.64, .02), A(.76, -.09), A(.92, -.12)] : [A(.66, -.12), A(.78, -.15), A(.92, -.06)], 2.2, .6, .2, c) }
// Drawn without a line where it grows out of the head, so it reads as hair and not as a cap.
const fringe = (f, A, p) => { if (f.emit) return; if (f.sil) return f.edge(p); const g = f.g, C = f.shades('hair'); g.fillStyle = C[2]; g.fill(p); const low = form([A(-1.4, -.34), A(0, -.54), A(1.4, -.34), A(1.4, 2), A(-1.4, 2)]); g.save(); g.clip(p); g.clip(low); const o = new Path2D(); o.rect(-3000, -3000, 6000, 6000); o.addPath(p, new DOMMatrix([1, 0, 0, 1, 1.5, -5])); g.fillStyle = C[1]; g.fill(o, 'evenodd'); g.restore(); g.save(); g.clip(low); g.strokeStyle = C[0]; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke(p); g.restore() }

const HEROES = {
  wanderer: {
    name: 'The Wanderer', rig: { hip: 29, sp: 18.5, R: 26, leg: 14, arm: 12, st: 14, bx: .86, by: .58, neck: -6 }, fit: { hat: [0, -.42, .98, -.03] },
    col: { skin: '#ffd6b4', hair: '#eef1fb', cloth: '#4d4e7c', cloth2: '#363660', trouser: '#3d3c5c', boot: '#8a4f30', leather: '#b06f3c', wrap: '#f4e7cb', metal: '#bccae6', trim: '#ffc83c', scarf: '#2450b8', feather: '#f0344c', quill: '#ffe0d6', lining: '#c42338', steel: '#a9b8d2', white: '#fbf4e6' },
    lines: { hi: 'You again. Good. Let’s move.', gear: 'Now that feels right.', stretch: 'Loose. Quick. Ready.', gym: 'Put your back into it!', food: 'Never fight hungry.', water: 'Better. Much better.', focus: 'Quiet now. I see it.', boss: 'Bigger they are. You know the rest.' },
    // A split coat with a red lining over a cream shirt, a red sash and a gold buckle.
    body(f, p, B) {
      const w = f.sway * 5 + f.pace * 7, L = (c, l) => f.flat(f.tone(c), l)
      f.part('cloth2', form([B(-5, 5), B(-14, 3), B(-20 - w * .5, -9), S(B(-26 - w, -22 + w * .5)), B(-17 - w * .5, -21), S(B(-10 - w * .3, -26)), B(-4, -13)])); L('lining', form([B(-8, -6), B(-13 - w * .4, -12), S(B(-19 - w * .6, -20)), S(B(-11 - w * .3, -25)), B(-6, -13)]))
      f.part('cloth', form([B(-4, 5), B(13, 5), B(16, -8), S(B(18, -20)), B(10, -18), S(B(3, -21)), B(-2, -11)])); L('lining', form([S(B(3, -20)), B(8, -17), B(7, -7), B(3, -4), B(1, -11)]))
      f.part('cloth', form([B(-12, 0), B(-13, 12), B(-15, 24), B(-14, 32), B(-7, 36), B(4, 36.5), B(13, 32), B(15, 23), B(13, 11), B(13, 0)])); f.part('wrap', form([S(B(0, 37)), S(B(10.5, 35)), B(10.5, 22), S(B(7, 9)), B(3, 22)]))
      f.part('feather', form([B(-13.4, -.5), B(0, -2), B(14, -.5), B(13.8, 8.5), B(0, 7.6), B(-13.4, 9)])); f.part('trim', oval(...B(6, 3.6), 4.2, 5.4))
    },
    // A shoulder guard of three steel feathers.
    over(f, s) {
      const q = (u, v) => [s[0] + u, s[1] + v], plate = (dy, l) => f.part('metal', form([S(q(12, -4 + dy)), q(5, -9 + dy), q(-5, -9 + dy), S(q(-15 - l, 2 + dy)), q(-5, 3 + dy), S(q(9, 4 + dy))]))
      plate(9, 0); plate(3, 3); plate(-3, 6); f.part('trim', oval(...q(4, -5), 3.4))
    },
    head(f, p, A) {
      const s = f.sway * 1.2, on = f.worn('head')
      f.part('hair', form(HAIR.back(A, s)))
      f.part('skin', form([A(-.66, -.4), A(-.1, -1.0), A(.55, -.98), A(.98, -.5), A(1.02, 0), A(1.0, .34), A(.88, .64), A(.62, .88), A(.4, .98), A(.1, .93), A(-.32, .72), A(-.6, .38), A(-.68, 0)]))
      face(f, A, f.angry ? 1 : 0, f.shut)
      f.part('skin', form([A(-.46, .06), A(-.62, -.04), A(-.78, .12), A(-.72, .4), A(-.52, .54), A(-.42, .36)])); f.pen([A(-.66, .14), A(-.56, .2), A(-.6, .36)], 1.1, .3, .3, f.shades('skin')[0])
      if (!on) { f.part('hair', form(HAIR.top(A, s))) }
      // one long lock in front of the ear, tied with a gold bead
      f.part('hair', form([A(-.54, -.4), A(-.26, -.4), A(-.24, .1), A(-.32, .56), A(-.38, .9 + s * .2), S(A(-.66, 1.36 + s)), A(-.58, .9 + s * .2), A(-.56, .44)])); f.part('trim', form([A(-.62, .72), A(-.33, .74), A(-.36, .9), A(-.63, .88)]))
      fringe(f, A, form(HAIR.fringe(A))); if (on) f.hat(A); else for (const l of HAIR.strands(A, s)) f.pen(l, 1.2, .1, .1, f.shades('hair')[0])
      brows(f, A, f.angry)
      // his red feather, tucked behind the ear and pointing back
      { const t = s * 1.4, a = 3.36 - t * .8, c = Math.cos(a), n = Math.sin(a), k = .9, Q = (u, v) => A(-.5 + (c * u + n * v) * k, .02 + (n * u - c * v + u * u * .1) * k), F = (k, l) => f.flat(f.tone(k), l), top = [S(Q(0, 0)), Q(.5, -.24), Q(1.1, -.35), Q(1.7, -.26), S(Q(2.2, .02))], low = [Q(1.8, .22), S(Q(1.55, .42)), Q(1.3, .28), S(Q(1.06, .48)), Q(.6, .28), Q(.24, .13)]
        f.part('feather', form([...top, ...low])); F('lining', form([S(Q(.1, .02)), Q(1.1, .02), S(Q(2.2, .02)), ...low])); f.pen([Q(.04, 0), Q(.8, -.03), Q(1.7, .0)], 1.6, .9, .1, f.tone('quill')) }
      // scarf, wound high round the neck
      f.part('scarf', form([A(-.86, .92), A(-.5, .82), A(.1, .97), A(.56, .92), A(.8, .98), A(.84, 1.2), A(.5, 1.36), A(-.2, 1.4), A(-.8, 1.26)])); f.pen([A(-.72, 1.08), A(-.2, 1.2), A(.6, 1.1)], 1.3, .2, .2, f.shades('scarf')[0])
    }
  }
}
export { HEROES }
