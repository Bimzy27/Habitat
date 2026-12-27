import { form, oval } from './brush.js'
/* The six peoples a hero can come from, all anime chibis: a big head on a small, sturdy body, about two and a quarter heads tall.
   The human (white hair, red feather, dark blue scarf) is the face of the game and the one everyone starts as. The Dawnsworn wear blue, the
   Ashmaw red. Clothes, headgear, back and weapon come off, so gear can replace them. rig: bone lengths. th: how thick the limbs are.
   A(u, v): point on the head (1 = head size, right is forward, down is positive). B(u, v): point on the torso (from the hip, up is positive). */
const S = p => [...p, 1] // a point that stays sharp
const HAIR = {
  back: (A, s) => [A(0, -1.0), A(-.7, -.96), A(-1.08, -.56), S(A(-1.56, -.3 + s)), A(-1.14, -.02), S(A(-1.66, .42 + s * 1.5)), A(-1.08, .46), S(A(-1.34, 1.02 + s * 2)), A(-.78, .84), S(A(-.72, 1.2 + s * 2)), A(-.3, .8), A(0, .2)],
  top: (A, s) => [A(.98, -.36), A(1.1, -.74), S(A(1.02, -1.24 + s)), A(.6, -1.18), A(.42, -1.34), S(A(.12, -1.76 + s)), A(-.1, -1.36), A(-.34, -1.4), S(A(-.92, -1.62 + s)), A(-.8, -1.16), A(-1.02, -1.06), S(A(-1.66, -.98 + s)), A(-1.16, -.62), S(A(-1.76, -.28 + s)), A(-1.12, -.14), A(-.92, .16), S(A(-1.0, .52)), A(-.62, .24), A(-.36, -.2), A(.3, -.5)],
  fringe: A => [A(-.6, -.4), A(-.2, -.94), A(.4, -1.04), A(1.0, -.74), A(1.12, -.3), S(A(1.1, .2)), A(.96, -.2), S(A(.82, .02)), A(.7, -.34), A(.58, -.34), S(A(.44, .2)), A(.3, -.28), A(.12, -.32), S(A(-.1, .06)), A(-.2, -.2), A(-.38, .1), S(A(-.62, .56)), A(-.66, .04)],
  strands: (A, s) => [[A(.36, -.8), A(.46, -1.12), A(.22, -1.46 + s)], [A(-.24, -.76), A(-.42, -1.06), A(-.76, -1.36 + s)], [A(-.52, -.44), A(-.92, -.64), A(-1.34, -.8 + s)], [A(-.62, -.02), A(-.96, -.22), A(-1.4, -.24 + s)]]
}

/** One anime eye. I: iris from dark to light. small: a lid that sits lower, for the harder races. */
const eyeOf = (f, A, mood, shut, I = ['#10204f', '#2a6fe0', '#7fe3ff'], small = 0) => {
  const F = (c, ...l) => f.flat(c, l), skin = f.shades('skin'), line = '#2e1830', R = f.Z.rig.R, g = f.g
  return (x, y, w, h, far) => {
    const p = (u, v) => A(x + u * w, y + v * h)
    if (shut) { f.pen([p(-1.1, .2), p(-.4, .62), p(.4, .62), p(1.05, .24)], 2, .5, .5, line); return }
    const lid = (mood ? -.66 : -.9) + small, white = form([p(-1, -.02), p(-.66, lid + .12), p(.1, lid), p(.8, lid + .26), p(1, .04), p(.72, .78), p(.02, .98), p(-.66, .74)])
    F('#ffffff', white); if (!f.sil && !f.emit) {
      g.save(); g.clip(white); const c = p(.12, .06), rx = w * R * .76, ry = h * R * .92, q = g.createLinearGradient(0, c[1] - ry, 0, c[1] + ry); q.addColorStop(0, I[0]); q.addColorStop(.45, I[1]); q.addColorStop(1, I[2])
      g.fillStyle = '#0d1838'; g.fill(oval(c[0], c[1], rx, ry)); g.fillStyle = q; g.fill(oval(c[0], c[1] + ry * .05, rx * .86, ry * .88)); g.fillStyle = '#0a1230'; g.fill(oval(c[0], c[1] - ry * .02, rx * .42, ry * .44)); g.fillStyle = '#c9f7ff'; g.globalAlpha *= .75; g.fill(oval(c[0] + rx * .06, c[1] + ry * .62, rx * .46, ry * .16)); g.globalAlpha /= .75
      g.fillStyle = 'rgba(30,18,60,.28)'; g.fill(form([p(-1.3, -1.3), p(1.3, -1.3), p(1.3, lid + .44), p(0, lid + .32), p(-1.3, lid + .5)])); g.fillStyle = '#ffffff'; g.fill(oval(...p(-.18, -.34), rx * .36, ry * .27)); g.fill(oval(...p(.46, .4), rx * .17, ry * .13)); g.restore()
    }
    f.pen([p(-1.2, far ? -.04 : .06), p(-.66, lid + .02), p(.1, lid - .1), p(.84, lid + .2), p(1.12, .02)], 3, .5, .4, line); if (!far && small < .1) f.pen([p(-1.06, -.1), p(-1.42, -.3)], 2, .9, .1, line); f.pen([p(-.3, 1.0), p(.1, 1.04), p(.5, .93)], .9, .2, .2, skin[0])
  }
}
/** Face, seen three-quarters from the right. mood: 0 calm, 1 fighting. shut: eyes closed. */
const face = (f, A, mood, shut) => {
  const F = (c, ...l) => f.flat(c, l), skin = f.shades('skin'), R = f.Z.rig.R
  F(skin[1], form([A(-.7, -.5), A(1.0, -.5), A(1.0, -.02), A(.8, .1), A(.44, .02), A(.1, .06), A(-.3, .3), A(-.52, .66), A(-.7, .2)]))
  const g = f.g; if (!f.sil && !f.emit) { const a = g.globalAlpha; g.globalAlpha = a * .42; F('#ff7f86', oval(...A(-.1, .63), R * .17, R * .085), oval(...A(.9, .6), R * .09, R * .08)); g.globalAlpha = a }
  const eye = eyeOf(f, A, mood, shut, f.Z.iris)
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

// ---- the others share his coat, in their own colours
const like = (name, o) => { HEROES[name] = { ...HEROES.wanderer, ...o, rig: { ...HEROES.wanderer.rig, ...o.rig }, fit: { ...HEROES.wanderer.fit, ...o.fit }, col: { ...HEROES.wanderer.col, ...o.col }, lines: { ...HEROES.wanderer.lines, ...o.lines } } }
const collar = (f, A) => { f.part('scarf', form([A(-.86, .92), A(-.5, .82), A(.1, .97), A(.56, .92), A(.8, .98), A(.84, 1.2), A(.5, 1.36), A(-.2, 1.4), A(-.8, 1.26)])); f.pen([A(-.72, 1.08), A(-.2, 1.2), A(.6, 1.1)], 1.3, .2, .2, f.shades('scarf')[0]) }
const thick = (f, A, mood, c, w = 4.6, y = 0) => { f.pen(mood ? [A(-.12, -.16 + y), A(.18, -.14 + y), A(.46, .06 + y)] : [A(-.12, -.06 + y), A(.14, -.18 + y), A(.44, -.1 + y)], w, .3, .7, c); f.pen(mood ? [A(.6, .06 + y), A(.76, -.1 + y), A(.98, -.14 + y)] : [A(.62, -.1 + y), A(.78, -.17 + y), A(.98, -.06 + y)], w * .8, .7, .3, c) }
const shade = (f, A, l) => f.flat(f.shades('skin')[1], form(l.map(p => A(...p))))

// Dwarf: wide as a barrel, copper hair and a braided beard down to his belt
like('dwarf', {
  name: 'Dwarf', rig: { hip: 24, sp: 18, R: 27, leg: 11.5, arm: 12, bx: 1.12, by: .62, neck: -8, th: 1.22, z: .95 }, fit: { hat: [0, -.42, 1, -.02], wide: 1.06 }, iris: ['#2a1a10', '#8a5a2a', '#ffcf7a'],
  col: { skin: '#f6bd94', hair: '#d8692c', cloth: '#3f5f8c', cloth2: '#2c4468', trouser: '#54463c', scarf: '#2f5cc0', lining: '#c98a2e', feather: '#8a5a34' }, lines: { hi: 'Took you long enough.', gym: 'HEAVE!', boss: 'Finally, something my size.', food: 'Second breakfast!' },
  head(f, p, A) {
    const s = f.sway * 1.2, on = f.worn('head'), m = f.angry ? 1 : 0, eye = eyeOf(f, A, m, f.shut, f.Z.iris, .16)
    f.part('hair', form([A(0, -.96), A(-.8, -.9), S(A(-1.3, -.7 + s)), A(-1.12, -.3), S(A(-1.5, .1 + s)), A(-1.1, .3), S(A(-1.24, .82 + s)), A(-.6, .8), A(0, .2)])); collar(f, A)
    f.part('skin', form([A(-.7, -.4), A(-.1, -.98), A(.6, -.94), A(1.0, -.5), A(1.06, 0), A(1.04, .5), A(.7, .8), A(0, .86), A(-.6, .5)])); shade(f, A, [[-.66, -.5], [1.0, -.5], [1.02, -.06], [.5, .06], [-.2, .1], [-.6, .3]])
    eye(.2, .24, .2, .24, 0); eye(.76, .23, .14, .23, 1); f.part('skin', form([A(-.5, .02), A(-.68, -.08), A(-.84, .1), A(-.76, .4), A(-.54, .52), A(-.44, .32)]))
    // beard: one big shape with two braids, and a moustache over it
    f.part('hair', form([A(-.62, .3), A(-.3, .5), A(.2, .56), A(.62, .56), A(1.0, .36), A(1.12, .66), A(1.02, 1.14), S(A(.94, 1.44)), A(.74, 1.3), S(A(.56, 1.96 + s * .5)), A(.3, 1.44), S(A(.02, 1.84 + s * .6)), A(-.12, 1.4), S(A(-.42, 1.62 + s * .6)), A(-.5, 1.16), S(A(-.92, 1.2)), A(-.74, .74)]))
    for (const x of [-.18, .32, .74]) f.pen([A(x, .86), A(x + .06, 1.14), A(x + .02, 1.4)], 1.3, .2, .1, f.shades('hair')[0]); f.part('trim', [form([A(.4, 1.42), A(.68, 1.4), A(.64, 1.58), A(.44, 1.6)]), form([A(-.12, 1.36), A(.14, 1.36), A(.1, 1.52), A(-.08, 1.52)])])
    f.part('hair', form([A(.5, .56), S(A(.02, .54)), S(A(-.36, .82)), A(.1, .82), A(.5, .74), A(.86, .8), S(A(1.24, .74)), S(A(.96, .52))])); f.part('skin', form([A(.44, .34), A(.62, .3), A(.76, .44), A(.7, .6), A(.5, .62), A(.38, .5)]))
    if (!on) f.part('hair', form([A(1.02, -.34), A(1.08, -.78), S(A(.86, -1.16 + s)), A(.4, -1.12), S(A(.06, -1.44 + s)), A(-.3, -1.14), S(A(-.86, -1.3 + s)), A(-.92, -.8), S(A(-1.34, -.5 + s)), A(-.9, -.2), A(-.6, -.34), A(0, -.62), A(.6, -.6)])); else f.hat(A)
    thick(f, A, m, '#a8481c', 5.6)
  }
})
// Elf: slender, long ears, silver-gold hair to the waist and a leaf-green cloak pin
like('elf', {
  name: 'Elf', rig: { hip: 31, sp: 19, R: 24.5, leg: 15, bx: .78, by: .58, th: .9 }, fit: { hat: [0, -.42, .98, -.03] }, iris: ['#123a34', '#1fae7a', '#b6ffce'],
  col: { skin: '#ffe3cc', hair: '#f3dc9a', cloth: '#3c7a5c', cloth2: '#28573f', trouser: '#4d5a50', boot: '#6b4a30', scarf: '#3a5fc8', lining: '#e8c25a', feather: '#e8c25a', trim: '#d9e4ee' }, lines: { hi: 'The wind is with us.', gym: 'Strength is a kind of patience.', boss: 'It is only large.', stretch: 'Like water.' },
  head(f, p, A) {
    const s = f.sway * 1.4, on = f.worn('head'), m = f.angry ? 1 : 0
    f.part('hair', form([A(0, -1.0), A(-.76, -.94), A(-1.16, -.44), A(-1.2, .3), A(-1.3, 1.0 + s), A(-1.5, 1.7 + s * 2), S(A(-1.74, 2.3 + s * 3)), A(-1.1, 2.1 + s * 2), S(A(-1.0, 2.56 + s * 3)), A(-.6, 1.8 + s), A(-.4, 1.1), A(0, .2)])); f.pen([A(-.94, -.2), A(-1.0, .8 + s), A(-1.24, 1.9 + s * 2)], 1.4, .2, .1, f.shades('hair')[0]); collar(f, A)
    f.part('skin', form([A(-.62, -.4), A(-.1, -1.0), A(.55, -.98), A(.96, -.5), A(.98, 0), A(.94, .34), A(.8, .64), A(.56, .92), S(A(.42, 1.0)), A(.1, .9), A(-.3, .68), A(-.56, .36)])); face(f, A, m, f.shut)
    f.part('skin', form([S(A(-.42, .4)), A(-.4, .12), A(-.7, -.1), S(A(-1.72, -.62 + s * .4)), A(-1.2, .02), A(-.72, .34)])); f.pen([A(-.56, .16), A(-.9, -.04), A(-1.36, -.36)], 1.3, .4, .1, f.shades('skin')[0]); f.part('trim', oval(...A(-.5, .46), 2.4))
    if (!on) f.part('hair', form([A(.96, -.4), A(1.04, -.8), A(.7, -1.16), S(A(.3, -1.32 + s)), A(-.3, -1.18), A(-.86, -.96), A(-1.14, -.4), A(-1.0, -.1), A(-.66, -.3), A(-.3, -.7), A(.3, -.86), A(.7, -.7)]))
    f.part('hair', form([A(-.5, -.5), A(-.3, -.36), A(-.34, .3), A(-.4, .9), S(A(-.66, 1.5 + s)), A(-.62, .8), A(-.62, .1)])); fringe(f, A, form([A(-.56, -.42), A(-.1, -.96), A(.44, -1.0), A(.96, -.74), S(A(1.06, .1)), A(.86, -.36), A(.6, -.56), A(.2, -.5), S(A(-.3, .16)), A(-.5, .0)]))
    if (on) f.hat(A); else { f.part('trim', form([A(-.56, -.5), A(.1, -.68), A(.98, -.52), A(.98, -.42), A(.1, -.57), A(-.56, -.4)])); f.lit('#7dffc0', oval(...A(.5, -.58), 3, 3.8)) } brows(f, A, m)
  }
})
// Orc: a wall of olive muscle, two tusks and a proud topknot
like('orc', {
  name: 'Orc', rig: { hip: 29, sp: 20, R: 26, leg: 14, arm: 13, bx: 1.08, by: .62, neck: -8, th: 1.22, z: 1.08 }, fit: { hat: [.02, -.42, 1, -.02], wide: 1.06 }, iris: ['#3a1606', '#e07a1c', '#ffe07a'],
  col: { skin: '#8bab54', hair: '#2b2438', cloth: '#7a3a34', cloth2: '#562528', trouser: '#4c4038', boot: '#5c4030', leather: '#8a5a34', wrap: '#d9c69c', scarf: '#b8283a', lining: '#e0a63a', feather: '#3a2a30', trim: '#d9d2c0', metal: '#8e95a8' }, lines: { hi: 'Up. We ride.', gym: 'MORE!', boss: 'Good. A real fight.', focus: 'Even thunder waits.' },
  head(f, p, A) {
    const s = f.sway * 1.3, on = f.worn('head'), m = f.angry ? 1 : 0, eye = eyeOf(f, A, m, f.shut, f.Z.iris, .2)
    if (!on) { f.part('hair', form([A(-.3, -1.0), A(-.7, -1.3), A(-1.2, -1.36 + s), S(A(-1.86, -1.02 + s * 2)), A(-1.4, -.96 + s), S(A(-1.84, -.4 + s * 2)), A(-1.1, -.7), A(-.5, -.74)])); f.part('scarf', form([A(-.62, -1.28), A(-.4, -1.06), A(-.6, -.78), A(-.86, -.96)])) } collar(f, A)
    f.part('skin', form([A(-.76, -.3), A(-.6, -.82), A(0, -1.06), A(.6, -.98), A(1.0, -.56), A(1.06, -.1), A(1.12, .4), A(1.0, .84), A(.6, 1.02), A(0, .98), A(-.5, .74), A(-.72, .3)])); shade(f, A, [[-.74, -.3], [-.4, -.4], [.4, -.34], [1.04, -.4], [1.06, .02], [.5, .1], [-.2, .14], [-.4, .7], [-.68, .3]])
    if (!on) { f.part('hair', form([A(-.06, -1.12), A(-.6, -.92), A(-.94, -.5), A(-.84, -.1), A(-.62, -.3), A(-.5, -.6), A(-.1, -.86)])) }
    eye(.2, .26, .2, .24, 0); eye(.78, .25, .14, .23, 1); f.part('skin', form([S(A(-.44, .42)), A(-.44, .1), S(A(-1.02, -.2)), A(-.84, .26), A(-.62, .46)])); f.part('trim', oval(...A(-.74, .36), 2.6)); f.pen([A(.52, .42), A(.62, .52), A(.74, .44)], 2.2, .6, .6, f.shades('skin')[0])
    // underbite, with the tusks standing up out of it
    f.flat('#4a1a22', form([A(.12, .7), A(.5, .64), A(.98, .68), A(.9, .8), A(.5, .82), A(.2, .8)])); f.part('skin', form([A(.0, .78), A(.3, .74), A(.6, .76), A(1.02, .74), A(1.02, .92), A(.6, 1.06), A(.1, .98)])); f.part('wrap', [form([A(.12, .84), S(A(.14, .46)), A(.32, .84)]), form([A(.84, .82), S(A(1.0, .44)), A(1.02, .8)])])
    f.pen([A(.04, .02), A(.12, .4), A(.02, .56)], 1.6, .2, .2, '#5f7a34'); if (on) f.hat(A); thick(f, A, m, '#2b2438', 5)
  }
})
// Goblin: half the size, twice the ears, goggles and a plan
like('goblin', {
  name: 'Goblin', rig: { hip: 22, sp: 15.5, R: 27, leg: 10.5, arm: 10.5, bx: .84, by: .56, neck: -7, th: .92, z: .86 }, fit: { hat: [0, -.42, .96, -.03] }, iris: ['#4a2a04', '#e8b81c', '#fff79a'],
  col: { skin: '#9cc84a', hair: '#e0472c', cloth: '#6a5136', cloth2: '#4a3826', trouser: '#5a4a6c', boot: '#3f3444', leather: '#b06f3c', scarf: '#c43a34', lining: '#e8b23c', feather: '#e8b23c', trim: '#e8b23c', metal: '#c98a3a' }, lines: { hi: 'I have a great idea. Probably.', gym: 'Lever. It is all about the lever.', boss: 'How much is that thing worth?', food: 'Is anyone eating that?' },
  head(f, p, A) {
    const s = f.sway * 1.6, on = f.worn('head'), m = f.angry ? 1 : 0, eye = eyeOf(f, A, m, f.shut, f.Z.iris, .02), ear = (k, y) => { f.part('skin', form([S(A(-.44, .44)), A(-.36, .0), A(-.9, -.34), S(A(-2.1, -.74 + y)), A(-1.5, .14 + y * .4), A(-.9, .44)])); f.flat('#c46a6a', form([A(-.62, .22), A(-.9, -.1), S(A(-1.76, -.52 + y)), A(-1.3, .12), A(-.86, .3)])) }
    if (!on) f.part('hair', form([A(-.3, -.8), A(-.7, -1.2), S(A(-1.24, -1.5 + s)), A(-.7, -1.42), S(A(-.62, -1.94 + s)), A(-.24, -1.5), S(A(.14, -1.86 + s)), A(.14, -1.3), S(A(.62, -1.4 + s)), A(.36, -.86)])); collar(f, A)
    f.part('skin', form([S(A(.8, -.36)), A(1.14, -.62), S(A(1.86, -.86 + s * .4)), A(1.5, -.3), A(1.0, .02)])); f.part('skin', form([A(-.7, -.2), A(-.5, -.8), A(0, -1.02), A(.6, -.92), A(1.0, -.46), A(1.02, .1), A(.88, .62), A(.6, .94), S(A(.4, 1.02)), A(0, .9), A(-.46, .6)])); shade(f, A, [[-.66, -.3], [.98, -.4], [1.0, -.04], [.5, .06], [-.2, .1], [-.44, .56], [-.62, .2]])
    ear(1, s); f.part('trim', oval(...A(-1.02, .42), 3)); eye(.14, .22, .25, .31, 0); eye(.76, .2, .18, .3, 1)
    f.flat('#5a1c24', form([S(A(-.1, .6)), A(.4, .74), S(A(.96, .5)), A(.8, .82), A(.4, .92), A(.06, .82)])); f.flat('#fff8e0', [form([A(.04, .65), A(.22, .7), S(A(.14, .84))]), form([A(.3, .72), A(.48, .73), S(A(.4, .88))]), form([A(.58, .7), A(.76, .64), S(A(.7, .82))])])
    f.part('skin', form([A(.42, .26), A(.6, .14), A(1.06, .34), S(A(1.42, .56)), A(1.0, .6), A(.6, .56), A(.42, .44)]))
    if (on) f.hat(A); else { f.part('boot', form([A(-.72, -.5), A(0, -.74), A(1.0, -.6), A(1.0, -.44), A(0, -.56), A(-.72, -.34)])); f.part('trim', [oval(...A(.2, -.66), 8.4, 7.6), oval(...A(.78, -.62), 6.6, 7)]); f.lit('#9ff0ff', [oval(...A(.2, -.66), 5.4, 4.8), oval(...A(.78, -.62), 4.2, 4.6)]) } thick(f, A, m, '#5f7a24', 3.6, -.06)
  }
})
// Ogre: twice as wide as anyone, a small bun of hair and a very large jaw
like('ogre', {
  name: 'Ogre', rig: { hip: 30, sp: 24, R: 28, leg: 14.5, arm: 14.5, bx: 1.42, by: .76, neck: -13, th: 1.5, z: 1.2 }, fit: { hat: [0, -.46, .9, -.02], wide: 1.05 }, iris: ['#2a1420', '#a03a5c', '#ffb0c0'],
  col: { skin: '#d39a62', hair: '#3a2420', cloth: '#8a5a3c', cloth2: '#64402c', trouser: '#5c4a3e', boot: '#6b4a34', leather: '#a8763c', wrap: '#e4d0a4', scarf: '#a82c34', lining: '#d8b04a', feather: '#5c3a28', trim: '#d9d2c0', metal: '#9a8f86' }, lines: { hi: 'Hungry. Then smash.', gym: 'Heavy. Good.', food: 'YES.', boss: 'Him big. Me bigger.', focus: '...thinking...' },
  head(f, p, A) {
    const s = f.sway, on = f.worn('head'), m = f.angry ? 1 : 0, eye = eyeOf(f, A, m, f.shut, f.Z.iris, .22)
    if (!on) { f.part('hair', form([A(-.1, -.9), A(-.36, -1.16), S(A(-.5, -1.5 + s)), A(-.12, -1.34), S(A(.12, -1.66 + s)), A(.22, -1.3), S(A(.52, -1.42 + s)), A(.3, -.9)])); f.part('scarf', form([A(-.22, -1.12), A(.26, -1.14), A(.3, -.92), A(-.24, -.9)])) }
    f.part('skin', form([A(-.72, -.2), A(-.52, -.74), A(0, -.98), A(.6, -.9), A(.96, -.5), A(1.04, .0), A(1.24, .5), A(1.16, 1.0), A(.66, 1.26), A(-.1, 1.24), A(-.72, .96), A(-.86, .4)])); shade(f, A, [[-.7, -.2], [-.3, -.3], [1.0, -.34], [1.04, .0], [.5, .06], [-.2, .12], [-.44, .8], [-.2, 1.2], [-.7, .92], [-.8, .4]])
    eye(.22, .2, .16, .2, 0); eye(.74, .19, .12, .19, 1); f.part('skin', form([A(-.6, .08), A(-.82, -.02), A(-.98, .18), A(-.88, .5), A(-.66, .56), A(-.54, .34)])); f.part('trim', oval(...A(-.84, .62), 4.4, 5))
    f.part('skin', form([A(.36, .36), A(.52, .24), A(.7, .28), A(.84, .44), A(.76, .6), A(.5, .62), A(.34, .52)])); f.pen([A(.42, .54), A(.5, .57)], 2, .6, .6, f.shades('skin')[0]); f.pen([A(.68, .56), A(.76, .52)], 1.8, .6, .6, f.shades('skin')[0])
    f.flat('#4a1a22', form([A(-.1, .8), A(.5, .72), A(1.12, .74), A(1.04, .92), A(.5, .96), A(.02, .94)])); f.part('skin', form([A(-.26, .92), A(.2, .88), A(.6, .9), A(1.16, .84), A(1.2, 1.04), A(.7, 1.28), A(0, 1.24)])); f.part('wrap', [form([A(-.06, .96), S(A(-.04, .58)), A(.2, .95)]), form([A(.92, .93), S(A(1.1, .54)), A(1.16, .9)]), form([A(.38, .94), A(.4, .78), A(.56, .78), A(.58, .94)])])
    if (on) f.hat(A); thick(f, A, m, '#3a2420', 6)
  }
})
// A soldier of the watch, so that a human enemy is never mistaken for the hero himself.
like('guard', { name: 'Guard', iris: ['#2a1a10', '#7a4a24', '#e8b070'], col: { hair: '#6b4630', feather: '#6b4630', lining: '#54362a', quill: '#8a6248', scarf: '#3a5fc8', cloth: '#4a5f94', cloth2: '#34456e' } })
/** Race ids of the rules, and the figure that stands for each. */
const FIGURE = { human: 'wanderer', dwarf: 'dwarf', elf: 'elf', orc: 'orc', goblin: 'goblin', ogre: 'ogre' }
export { FIGURE, HEROES }
