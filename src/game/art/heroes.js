import { mix } from './util.js'
import { form, limb, oval, stroke } from './brush.js'
/* The hero: a young swordsman, a little over three heads tall, seen from the front right. Drawn in layers so any slot can be swapped:
   skin, hair, feather and scarf always stay, clothes, headgear, back and weapon come off.
   A(u, v): point on the head (1 = head size, right is forward, down is positive). B(u, v): point on the torso (from the hip, up is positive). */
const S = p => [...p, 1] // a point that stays sharp
const HAIR = {
  mane: {
    n: 'Wild',
    back: (A, s) => [A(0, -1.1), A(-.7, -1.0), A(-1.06, -.6), S(A(-1.62, -.42 + s)), A(-1.14, -.12), S(A(-1.7, .34 + s * 1.5)), A(-1.06, .4), S(A(-1.38, 1.0 + s * 2)), A(-.72, .86), S(A(-.72, 1.34 + s * 2)), A(-.3, .8), A(0, .2)],
    top: (A, s) => [A(.94, -.44), A(1.04, -.78), S(A(.94, -1.3 + s)), A(.52, -1.2), A(.36, -1.34), S(A(.04, -1.8 + s)), A(-.12, -1.36), A(-.34, -1.42), S(A(-.94, -1.66 + s)), A(-.78, -1.2), A(-1.0, -1.12), S(A(-1.66, -1.08 + s)), A(-1.14, -.72), S(A(-1.78, -.4 + s)), A(-1.1, -.24), A(-.9, .06), S(A(-.98, .4)), A(-.6, .12), A(-.36, -.3), A(.3, -.6)],
    strands: (A, s) => [[A(.3, -.84), A(.4, -1.14), A(.16, -1.5 + s)], [A(-.26, -.8), A(-.44, -1.1), A(-.78, -1.4 + s)], [A(-.5, -.5), A(-.9, -.72), A(-1.34, -.9 + s)], [A(-.6, -.1), A(-.94, -.32), A(-1.4, -.36 + s)]]
  },
  braid: {
    n: 'Braid', tail: 1,
    back: (A, s) => [A(0, -1.1), A(-.76, -.94), A(-1.04, -.4), A(-1.0, .3), A(-.86, .8), S(A(-.62, 1.12 + s)), A(-.4, .7), A(0, .2)],
    top: (A, s) => [S(A(.98, .1)), A(1.0, -.36), A(.8, -.66), A(.5, -.6), A(.24, -.36), A(0, -.02), S(A(-.3, .56)), A(-.5, .16), A(-.86, .12), A(-1.06, -.34), A(-.98, -.9), A(-.5, -1.26), A(.14, -1.32), A(.7, -1.16), A(1.02, -.76)],
    strands: (A, s) => [[A(.4, -.72), A(.3, -.98), A(-.1, -1.12)], [A(-.1, -.5), A(-.4, -.8), A(-.7, -.86)]]
  },
  knot: {
    n: 'Topknot', knot: 1,
    back: (A, s) => [A(0, -1.08), A(-.74, -.9), A(-.98, -.3), A(-.86, .3), S(A(-.7, .66)), A(-.4, .4), A(0, .1)],
    top: (A, s) => [S(A(.96, -.2)), A(.72, -.5), A(.36, -.56), A(0, -.4), A(-.24, -.02), S(A(-.4, .36)), A(-.56, .1), A(-.86, .06), A(-1.0, -.4), A(-.84, -.9), A(-.4, -1.18), A(.2, -1.2), A(.7, -1.02), A(.98, -.64)],
    strands: (A, s) => [[A(.4, -.72), A(.3, -.98), A(-.1, -1.12)], [A(-.1, -.5), A(-.4, -.8), A(-.7, -.86)]]
  },
  crop: {
    n: 'Cropped',
    back: (A, s) => [A(0, -1.08), A(-.72, -.9), A(-.94, -.3), A(-.82, .2), S(A(-.72, .5)), A(-.42, .3), A(0, .1)],
    top: (A, s) => [A(.96, -.5), A(1.04, -.8), S(A(.9, -1.2 + s)), A(.56, -1.12), S(A(.3, -1.42 + s)), A(.04, -1.2), S(A(-.36, -1.44 + s)), A(-.46, -1.12), S(A(-.98, -1.16 + s)), A(-.86, -.8), S(A(-1.24, -.62 + s)), A(-.98, -.3), S(A(-1.06, .06)), A(-.74, .06), A(-.4, -.2), A(.3, -.6)],
    strands: (A, s) => [[A(.4, -.72), A(.3, -.98), A(-.1, -1.12)], [A(-.1, -.5), A(-.4, -.8), A(-.7, -.86)]]
  }
}
// The fringe is the same for every style, so the brow and eyes are always clear.
const FRINGE = {
  mane: A => [A(-.56, -.5), A(-.2, -.96), A(.4, -1.04), A(.98, -.76), A(1.08, -.36), S(A(1.05, .06)), A(.9, -.36), S(A(.72, -.12)), A(.6, -.48), A(.46, -.5), S(A(.16, -.04)), A(.04, -.42), A(-.14, -.4), A(-.36, 0), S(A(-.62, .4)), A(-.62, -.06)],
  braid: A => [A(-.6, -.5), A(-.2, -1.0), A(.4, -1.06), A(1.0, -.7), S(A(1.04, .0)), A(.8, -.44), A(.44, -.52), A(.1, -.34), S(A(-.42, .36)), A(-.58, -.02)],
  knot: A => [A(-.6, -.5), A(-.2, -1.0), A(.4, -1.04), A(.94, -.72), S(A(.98, -.34)), A(.6, -.6), A(.2, -.56), A(-.16, -.36), S(A(-.46, .24)), A(-.6, -.06)],
  crop: A => [A(-.6, -.5), A(-.2, -1.0), A(.4, -1.04), A(.96, -.72), S(A(1.0, -.28)), A(.8, -.5), S(A(.66, -.24)), A(.48, -.52), S(A(.3, -.24)), A(.06, -.48), A(-.2, -.36), S(A(-.46, .2)), A(-.6, -.08)]
}
const SKINS = ['#ffdcc0', '#f6c49c', '#d99a68', '#a86b45', '#74482f'], LOCKS = ['#3a3658', '#7a4528', '#d0642a', '#e6b964', '#eef0f8']

/** Face, seen three-quarters from the right. mood: 0 calm, 1 fighting. shut: eyes closed. */
const face = (f, A, mood, shut) => {
  const F = (c, ...l) => f.flat(c, l), skin = f.shades('skin'), line = '#3a1d2b', iris = f.Z.eye
  // soft shade under the fringe and along the jaw
  F(skin[1], form([A(-.6, -.6), A(.96, -.6), A(.95, -.2), A(.7, -.12), A(.3, -.16), A(0, -.02), A(-.3, .2), A(-.44, .5), A(-.62, .2)]))
  F(skin[1], form([A(-.5, .34), A(-.2, .72), A(.22, .96), A(.5, 1.0), A(.74, .92), A(.56, 1.12), A(.2, 1.1), A(-.2, .86), A(-.6, .5)]))
  const eye = (x, y, w, h, far) => {
    const p = (u, v) => A(x + u * w, y + v * h)
    if (shut) { f.pen([p(-1.05, .1), p(-.4, .5), p(.3, .52), p(1, .16)], 1.5, .5, .4, line); return }
    const lid = mood ? -.56 : -.76, white = form([p(-1, .08), p(-.62, lid + .1), p(.1, lid), p(.78, lid + .3), p(1, .14), p(.62, .72), p(-.06, .84), p(-.7, .62)])
    F('#ffffff', white); const g = f.g; if (!f.sil && !f.emit) { g.save(); g.clip(white); const c = p(.16, .06), rx = Math.abs(w * f.Z.rig.R) * (far ? .82 : .7), ry = h * f.Z.rig.R * .82
      g.fillStyle = '#17304f'; g.fill(oval(c[0], c[1], rx, ry)); g.fillStyle = iris; g.fill(oval(c[0], c[1] + ry * .16, rx * .82, ry * .78)); g.fillStyle = '#8fd0ff'; g.fill(oval(c[0], c[1] + ry * .5, rx * .56, ry * .34)); g.fillStyle = '#0c1424'; g.fill(oval(c[0], c[1] + ry * .02, rx * .42, ry * .46))
      g.fillStyle = 'rgba(40,24,60,.3)'; g.fill(form([p(-1.2, -1.2), p(1.2, -1.2), p(1.2, lid + .42), p(0, lid + .3), p(-1.2, lid + .5)])); g.fillStyle = '#ffffff'; const q = p(-.12, -.34); g.fill(oval(q[0], q[1], rx * .32, ry * .22)); const r = p(.42, .48); g.fill(oval(r[0], r[1], rx * .15, ry * .11)); g.restore() }
    f.pen([p(-1.14, far ? -.02 : .1), p(-.62, lid + .04), p(.1, lid - .06), p(.84, lid + .28), p(1.08, .16)], 1.7, .5, .4, line)
  }
  eye(.25, .15, .19, .215, 0); eye(.765, .14, .115, .2, 1)
  f.pen([A(.665, .34), A(.715, .43), A(.65, .465)], .95, .2, .5, skin[0])
  if (mood) { F('#6a1c2a', form([S(A(.4, .72)), A(.56, .665), S(A(.78, .67)), A(.72, .775), A(.52, .815)])); F('#fffdf8', form([S(A(.43, .72)), A(.57, .685), S(A(.75, .685)), A(.7, .735), A(.54, .76)])) } else f.pen([A(.45, .73), A(.6, .75), A(.76, .69)], .95, .5, .3, '#7a3a3c')
  f.pen([A(.5, .9), A(.6, .92), A(.68, .9)], .7, .3, .3, skin[1])
}
// Brows sit on top of the fringe, so his mood always reads.
const brows = (f, A, mood) => { const c = f.style.lock === 4 ? '#6f78a2' : f.shades('hair')[0], w = 1.7; f.pen(mood ? [A(.0, -.25), A(.22, -.23), A(.44, -.09)] : [A(.0, -.16), A(.18, -.255), A(.43, -.225)], w, .15, .6, c); f.pen(mood ? [A(.66, -.09), A(.76, -.18), A(.9, -.21)] : [A(.66, -.225), A(.76, -.255), A(.89, -.18)], w * .9, .6, .2, c) }
// Drawn without a line where it grows out of the head, so it reads as hair and not as a cap.
const fringe = (f, A, p) => { if (f.emit) return; if (f.sil) return f.edge(p); const g = f.g, C = f.shades('hair'); g.fillStyle = C[2]; g.fill(p); g.save(); g.clip(p); const o = new Path2D(); o.rect(-3000, -3000, 6000, 6000); o.addPath(p, new DOMMatrix([1, 0, 0, 1, 1.5, -4.2])); g.fillStyle = C[1]; const low = form([A(-1.4, -.42), A(0, -.62), A(1.4, -.42), A(1.4, 2), A(-1.4, 2)]); g.clip(low); g.fill(o, 'evenodd'); g.restore(); g.save(); g.clip(low); g.strokeStyle = C[0]; g.lineWidth = 1.35; g.lineJoin = 'round'; g.stroke(p); g.restore() }

const HEROES = {
  wanderer: {
    name: 'The Wanderer', rig: { hip: 42, sp: 28, R: 18.5, leg: 19.6, arm: 16.5, st: 21, bx: .9, by: .84, neck: 5 }, fit: { hat: [-.02, -.46, .92, -.04] }, eye: '#2f7fe0',
    col: { cloth: '#4a4a70', cloth2: '#35345a', trouser: '#3d3c5c', boot: '#7d4a30', leather: '#a8683a', wrap: '#f0e2c4', metal: '#b4c1dc', trim: '#ffc545', scarf: '#24459c', feather: '#e8334a', quill: '#ffd9cf', lining: '#b3202f', steel: '#a9b8d2', white: '#fbf4e6' },
    lines: { hi: 'You again. Good. Let’s move.', gear: 'Now that feels right.', stretch: 'Loose. Quick. Ready.', gym: 'Put your back into it!', food: 'Never fight hungry.', water: 'Better. Much better.', focus: 'Quiet now. I see it.', boss: 'Bigger they are. You know the rest.' },
    // A long split coat with a red lining over a cream shirt, a red sash and a gold buckle.
    body(f, p, B) {
      const w = f.sway * 5 + f.pace * 7, L = (c, l) => f.flat(f.tone(c), l)
      f.part('cloth2', form([B(-6, 4), B(-13, 2), B(-19 - w * .5, -11), S(B(-25 - w, -27 + w * .5)), B(-17 - w * .5, -25), S(B(-10 - w * .3, -30)), B(-5, -14)])); L('lining', form([B(-8, -7), B(-13 - w * .4, -14), S(B(-18 - w * .6, -25)), S(B(-11 - w * .3, -29)), B(-6, -14)]))
      f.part('cloth', form([B(-4, 4), B(12, 4), B(14, -8), S(B(16, -22)), B(9, -20), S(B(3, -23)), B(-2, -12)])); L('lining', form([S(B(3, -22)), B(8, -19), B(7, -8), B(3, -4), B(1, -12)]))
      f.part('cloth', form([B(-10, 1), B(-10.5, 11), B(-14, 22), B(-14, 30), B(-7, 35), B(4, 35.5), B(12.5, 31), B(13.5, 22), B(10.5, 11), B(10.8, 1)])); f.part('wrap', form([S(B(0, 36)), S(B(9.5, 34)), B(9.5, 22), S(B(6.5, 10)), B(3, 22)])); f.pen([B(6.4, 30), B(6.6, 20), B(6, 12)], .9, .3, .3, f.shades('wrap')[0])
      f.part('feather', form([B(-11.4, .5), B(0, -1), B(11.8, .5), B(11.6, 7.5), B(0, 6.6), B(-11.4, 8)])); f.part('trim', oval(...B(5.4, 3.6), 3.6, 4.4))
      f.pen([B(-9, 27), B(-4, 20), B(-3, 12)], 1, .3, .2, f.shades('cloth')[0])
    },
    // A shoulder guard of three steel feathers.
    over(f, s) {
      const q = (u, v) => [s[0] + u, s[1] + v], plate = (dy, l) => f.part('metal', form([S(q(12, -4 + dy)), q(5, -9 + dy), q(-5, -9 + dy), S(q(-15 - l, 2 + dy)), q(-5, 3 + dy), S(q(9, 4 + dy))]))
      plate(9, 0); plate(3, 3); plate(-3, 6); f.part('trim', oval(...q(4, -5), 3.4))
    },
    head(f, p, A) {
      const s = f.sway * 1.2, on = f.worn('head'), Z = HAIR[f.style.hair] || HAIR.mane, R = this.rig.R
      if (Z.tail) { const c = f.tail, o = A(-.86, .4), at = i => [mix(o[0], c[i].x, i / 8), mix(o[1], c[i].y, i / 8) + i * 3]; for (let i = 5; i >= 0; i--) { const a = at(i), b = at(i + 1); f.part('hair', oval((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 5.6 - i * .4, 4.2 - i * .3, Math.atan2(b[1] - a[1], b[0] - a[0]))) } }
      f.part('hair', form(Z.back(A, s)))
      if (Z.knot && !on) { f.part('hair', form([A(-.42, -1.0), A(-.34, -1.36), S(A(-.6, -1.76 + s)), A(-.9, -1.6), S(A(-1.36, -1.56 + s * 2)), A(-1.06, -1.22), A(-.78, -.94)])); f.part('scarf', form([A(-.86, -1.1), A(-.4, -1.24), A(-.34, -1.04), A(-.78, -.9)])) }
      // neck, then the head itself
      f.part('skin', form([A(-.42, .5), A(.24, .7), A(.22, 1.3), A(.1, 1.6), A(-.5, 1.6), A(-.52, 1.1)])); f.flat(f.shades('skin')[1], form([A(-.44, .6), A(.24, .8), A(.24, 1.3), A(-.1, 1.24), A(-.5, 1.0)]))
      f.part('skin', form([A(-.6, -.5), A(-.1, -1.0), A(.5, -.98), A(.92, -.56), A(.95, -.14), A(.905, .08), A(.93, .32), A(.86, .66), A(.74, .98), A(.52, 1.1), A(.26, 1.06), A(-.12, .84), A(-.42, .5), A(-.58, .1)]))
      face(f, A, f.angry ? 1 : 0, f.shut)
      f.part('skin', form([A(-.42, -.06), A(-.6, -.16), A(-.74, .02), A(-.66, .3), A(-.46, .44), A(-.36, .26)])); f.pen([A(-.62, .02), A(-.52, .08), A(-.56, .24)], 1, .3, .3, f.shades('skin')[0])
      // one long lock in front of the ear, tied with a gold bead
      f.part('hair', form([A(-.5, -.5), A(-.24, -.5), A(-.2, 0), A(-.27, .5), A(-.33, .92 + s * .2), S(A(-.6, 1.46 + s)), A(-.53, .9 + s * .2), A(-.52, .4)])); f.part('trim', form([A(-.57, .72), A(-.27, .74), A(-.3, .9), A(-.58, .88)]))
      if (on) { fringe(f, A, form(FRINGE.mane(A))); f.hat(A) }
      else { f.part('hair', form(Z.top(A, s))); fringe(f, A, form((FRINGE[f.style.hair] || FRINGE.mane)(A))); for (const l of Z.strands(A, s)) f.pen(l, 1.1, .1, .1, f.shades('hair')[0]) }
      brows(f, A, f.angry)
      // his red feather, tucked behind the ear and pointing back
      { const t = s * 1.4, a = 3.36 - t * .8, c = Math.cos(a), n = Math.sin(a), Q = (u, v) => A(-.46 + c * u + n * v, -.1 + n * u - c * v + u * u * .1), F = (k, l) => f.flat(f.tone(k), l), top = [S(Q(0, 0)), Q(.5, -.22), Q(1.1, -.32), Q(1.7, -.24), S(Q(2.2, .02))], low = [Q(1.8, .2), S(Q(1.55, .4)), Q(1.3, .27), S(Q(1.06, .46)), Q(.6, .26), Q(.24, .12)]
        f.part('feather', form([...top, ...low])); F('lining', form([S(Q(.1, .02)), Q(1.1, .02), S(Q(2.2, .02)), ...low])); f.pen([Q(.04, 0), Q(.8, -.03), Q(1.7, .0)], 1.5, .9, .1, f.tone('quill')) }
      // scarf, wound round the neck
      f.part('scarf', form([A(-.86, 1.24), A(-.5, 1.06), A(.1, 1.16), A(.56, 1.08), A(.78, 1.26), A(.7, 1.6), A(.2, 1.78), A(-.5, 1.76), A(-.92, 1.56)])); f.pen([A(-.74, 1.42), A(-.2, 1.5), A(.5, 1.34)], 1.2, .2, .2, f.shades('scarf')[0]); void R
    }
  }
}
export { HAIR, SKINS, LOCKS, HEROES }
