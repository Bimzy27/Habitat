import { form, oval, stroke } from './brush.js'
/* The six peoples a hero can come from, all chibis with an attitude: a big egg of a head on a small, sturdy body, about two and a quarter heads tall.
   The face is almost empty on purpose: two slanted, glowing half-moon eyes without pupils, cut off by a long heavy brow, and next to no nose or mouth. The scowl does the talking.
   Hair is a few big, sharp locks with painted planes, outlined like everything else.
   The human (white hair) is the face of the game and the one everyone starts as. The Unbroken wear blue and green, the Relentless dark red.
   Each people is plain: build, face, hair and simple clothes say who it is. No scarves, feathers, jewels or gadgets, those are for gear to add. Clothes, headgear, back and weapon come off, so gear can replace them. rig: bone lengths. th: how thick the limbs are.
   A(u, v): point on the head (1 = head size, right is forward, down is positive). B(u, v): point on the torso (from the hip, up is positive). */
const S = p => [...p, 1] // a point that stays sharp
/** Strands: each is [points, width, 0 dark | 1 shade | 3 light]. Painted inside the shape, so they never spill over its line. */
const locks = (f, p, l, role = 'hair') => f.paint(role, p, C => { for (const [q, w, k] of l) { f.g.fillStyle = C[k]; f.g.fill(stroke(q, w * f.Z.rig.R / 26, .25, .04)) } })
/** The bare face, with the shadow that the hair throws on it. */
const skull = (f, A, p, hair) => f.paint('skin', p, C => { const g = f.g; if (hair) { g.save(); g.translate(-.6, 4.6); g.fillStyle = C[1]; g.fill(hair); g.restore() } g.fillStyle = C[1]; g.fill(form([A(-.8, .1), A(-.5, .5), A(0, .84), A(.6, .86), A(.9, .7), A(.5, 1.1), A(-.8, 1.1)])) })
/** Both eyes and brows. x, y, w, h of the near and the far eye. len: how far the brows reach past the eyes. heavy: how thick they are. */
const look = (f, A, o = {}) => {
  const { near = [.09, .3, .28, .29], far = [.8, .28, .19, .28], brow = f.shades('hair')[2], len = .5, heavy = 1, lash, I = f.Z.iris } = o; if (f.sil || f.emit) return
  const g = f.g, k = f.Z.rig.R / 26, m = f.angry ? 1 : .55, INK = f.INK
  for (const [[x, y, w, h], d] of [[far, -1], [near, 1]]) {
    const p = (u, v) => A(x + u * w * d, y + v * h), top = u => -.12 + u * .42 * m
    if (f.shut) f.pen([p(-1, .1), p(-.3, .5), p(.4, .5), p(1, .3)], 2.6 * k, .5, .5, INK)
    else {
      const e = form([S(p(-1.02, top(-1))), S(p(1.02, top(1))), p(.72, .84), p(.02, 1.04), p(-.7, .76), p(-1.02, .2)]), c = p(0, .4), rx = w * f.Z.rig.R, ry = h * f.Z.rig.R
      g.fillStyle = I[1]; g.fill(e); g.save(); g.clip(e); g.fillStyle = I[2]; g.fill(oval(c[0] + rx * .06 * d, c[1] + ry * .42, rx * .6, ry * .26)); g.fillStyle = I[0]; g.globalAlpha *= .55; g.fill(form([p(-1.2, top(-1) - .5), p(1.2, top(1) - .5), p(1.2, top(1) + .16), p(-1.2, top(-1) + .16)])); g.restore()
      g.strokeStyle = I[0]; g.lineWidth = 1 * k; g.lineJoin = 'round'; g.stroke(e); f.pen([p(-1.14, top(-1.1)), p(0, top(0) - .03), p(.98, top(1))], 2.8 * k, .7, .7, INK)
      if (lash) f.pen([p(-.8, top(-.8)), p(-1.3, top(-1) - .1), p(-1.62, top(-1) - .55)], 2.6 * k, .8, .1, INK)
    }
    const t = heavy, b = form([S(p(1.06, top(1.1) - .04)), S(p(.96, top(1) - .5 * t)), p(.1, top(0) - .72 * t), p(-.8, top(-.9) - .62 * t), S(p(-1.1 - len, top(-1.2 - len) - .5)), p(-.7, top(-.8) - .16)])
    g.strokeStyle = INK; g.lineWidth = 2.3 * k; g.lineJoin = 'round'; g.stroke(b); g.fillStyle = brow; g.fill(b)
  }
}
/** Hardly a mouth at all: a short set line, or clenched teeth while he strikes. */
const mouth = (f, A, x = .48, y = .74, w = .11) => { if (f.sil || f.emit) return; const k = f.Z.rig.R / 26; if (!f.angry) return f.pen([A(x - w, y + .02), A(x, y), A(x + w, y + .03)], 1.7 * k, .5, .5, f.INK); const m = form([S(A(x - w * 1.8, y + .1)), A(x, y - .02), S(A(x + w * 1.6, y + .07)), A(x, y + .1)]); f.g.fillStyle = '#fff8ea'; f.g.fill(m); f.g.strokeStyle = f.INK; f.g.lineWidth = 1.5 * k; f.g.stroke(m) }
/** A pointed ear. l: length, up: how far it lifts, y: where it sits. */
const ear = (f, A, l, up, y = .26, x = -.5) => { f.paint('skin', form([S(A(x + .14, y + .2)), A(x + .06, y - .22), A(x - l * .45, y - .28 - up * .5), S(A(x - l, y - .1 - up)), A(x - l * .62, y + .1 - up * .2), A(x - .2, y + .3)]), C => { f.g.fillStyle = C[1]; f.g.fill(form([A(x + .02, y + .1), A(x - .06, y - .1), S(A(x - l * .84, y - .12 - up * .86)), A(x - l * .5, y + .06 - up * .2)])); f.g.fillStyle = C[0]; f.g.globalAlpha *= .35; f.g.fill(form([A(x + .02, y + .1), A(x - .1, y - .02), S(A(x - l * .6, y - .1 - up * .56)), A(x - .2, y + .14)])) }) }
const FACE = A => form([A(-.74, -.3), A(-.4, -.96), A(.4, -1.04), A(.98, -.56), A(1.06, .06), A(.98, .52), A(.68, .86), A(.3, .97), A(-.16, .86), A(-.56, .52), A(-.74, .1)])

/** The plain coat everyone starts in: two skirts with a pale hem, a crossed front, a broad belt. c: which colour trims it. */
const coat = (f, B, trim = 'lining', long = 0) => {
  const w = f.sway * 5 + f.pace * 7, hem = (p, l) => f.paint('cloth', p, C => { f.g.fillStyle = f.shades(trim)[2]; for (const q of l) f.g.fill(q); void C })
  f.part('cloth2', form([B(-3, 6), B(-15, 5), S(B(-23 - w, -17 - long + w * .5)), B(-13 - w * .4, -20 - long), S(B(-4 - w * .2, -25 - long)), B(2, -8)]))
  hem(form([B(-13, 5), B(-1, 5), B(1, -8), S(B(-3 - w * .3, -23 - long)), B(-12 - w * .5, -18 - long), S(B(-20 - w * .8, -20 - long)), B(-17, -6)]), [form([B(-1 - w * .3, -20 - long), B(-12 - w * .5, -14 - long), B(-22 - w * .8, -16 - long), B(-22 - w * .8, -26 - long), B(0, -28 - long)])])
  hem(form([B(3, 5), B(14, 5), B(19, -8), S(B(20, -20 - long)), B(12, -18 - long), S(B(4, -23 - long))]), [form([B(2, -19 - long), B(12, -14 - long), B(23, -16 - long), B(23, -28 - long), B(2, -28 - long)])])
  f.paint('cloth', form([B(-13, 0), B(-15, 12), B(-17, 24), B(-15, 33), B(-7, 37.5), B(4, 38), B(14, 33), B(17, 24), B(14, 11), B(14, 0)]), C => { f.g.fillStyle = C[1]; f.g.fill(form([B(-20, 40), B(-6, 38), B(-9, 20), B(-7, 0), B(-20, 0)])); f.g.fillStyle = C[3]; f.g.fill(form([S(B(11, 32)), S(B(15, 25)), S(B(12, 13)), B(12, 24)])) })
  f.part('wrap', form([S(B(0, 38)), S(B(11, 36)), B(10, 24), S(B(5, 12)), B(2, 25)])); f.part(trim, [form([S(B(-3, 38)), S(B(1, 38)), B(4, 24), S(B(6.5, 9)), S(B(3, 9)), B(0, 24)])])
  f.paint('sash', form([B(-15, -1), B(0, -3), B(15.5, -1), B(15, 9.5), B(0, 8), B(-15, 10)]), C => { f.g.fillStyle = C[1]; f.g.fill(form([B(-18, 2), B(0, 0), B(18, 2), B(18, -6), B(-18, -6)])) }); f.part('trim', form([S(B(0, -3)), S(B(12, -3)), S(B(12, 10.5)), S(B(0, 10.5))])); f.flat(f.shades('sash')[0], form([S(B(3.2, 1.4)), S(B(8.8, 1.4)), S(B(8.8, 6.4)), S(B(3.2, 6.4))]))
}

const HEROES = {
  wanderer: {
    name: 'The Wanderer', rig: { hip: 30, sp: 20.5, R: 27, leg: 15, arm: 13, st: 14, bx: 1.06, by: .62, neck: -7, th: 1.12 }, fit: { hat: [0, -.42, 1.02, -.03] }, iris: ['#0b4f9e', '#22b4f0', '#8ff4ff'],
    col: { skin: '#ffd2a8', hair: '#e9eef9', cloth: '#2f5fc4', cloth2: '#1f3f8c', trouser: '#45392f', boot: '#6b4128', leather: '#8a5630', wrap: '#f2e3c4', metal: '#bccae6', trim: '#f5b833', sash: '#6f4326', lining: '#b9c6e4', steel: '#a9b8d2', white: '#fbf4e6' },
    lines: { hi: 'You again. Good. Let’s move.', gear: 'Now that feels right.', stretch: 'Loose. Quick. Ready.', gym: 'Put your back into it!', food: 'Never fight hungry.', water: 'Better. Much better.', focus: 'Quiet now. I see it.', boss: 'Bigger they are. You know the rest.' },
    body(f, p, B) { coat(f, B) },
    head(f, p, A) {
      const s = f.sway * 1.2, on = f.worn('head')
      locks(f, form([A(.2, -1.1), A(-.74, -1.04), A(-1.2, -.5), A(-1.3, .04), S(A(-1.72, .4 + s)), A(-1.22, .5), S(A(-1.42, 1.04 + s * 1.5)), A(-.82, .9), S(A(-.66, 1.26 + s * 1.5)), A(-.26, .8), A(0, 0)]), [[[A(-.8, -.4), A(-1.1, .1), A(-1.5, .36 + s)], 7, 1], [[A(-.6, .1), A(-.9, .6), A(-1.24, .92 + s)], 7, 1], [[A(-.3, .3), A(-.46, .8), A(-.64, 1.14 + s)], 6, 1]])
      const front = form([A(1.12, .02), A(1.2, -.5), A(1.0, -1.0), A(.72, -1.22), S(A(.74, -1.6 + s)), A(.24, -1.34), S(A(-.1, -1.74 + s)), A(-.4, -1.32), S(A(-1.0, -1.5 + s)), A(-1.0, -1.0), S(A(-1.68, -.86 + s)), A(-1.24, -.42), A(-1.16, .06), A(-1.02, .5), S(A(-.92, 1.12 + s)), A(-.6, .62), A(-.52, .08), S(A(-.36, .28)), A(-.2, -.3), S(A(.1, .08)), A(.26, -.4), S(A(.56, .04)), A(.72, -.42), S(A(1.02, .26))])
      skull(f, A, FACE(A), on ? 0 : front); mouth(f, A)
      if (on) { locks(f, form([A(-.5, -.5), A(-.3, -.3), A(-.42, .1), A(-.54, .6), S(A(-.92, 1.12 + s)), A(-1.04, .5), A(-1.12, -.2)]), [[[A(-.8, -.3), A(-.86, .3), A(-.88, .96)], 6, 1]]); locks(f, form([A(-.7, -.6), A(1.06, -.6), S(A(1.04, .18)), A(.76, -.3), S(A(.56, .02)), A(.26, -.3), S(A(.08, .06)), A(-.2, -.24), S(A(-.36, .24)), A(-.6, -.1)]), []) } else locks(f, front, [
        [[A(-.1, -1.0), A(-.5, -.5), A(-.42, .2)], 8, 1], [[A(.1, -1.0), A(-.06, -.5), A(.08, .02)], 6, 1], [[A(.4, -1.0), A(.44, -.5), A(.54, 0)], 6, 1], [[A(.7, -.96), A(.92, -.5), A(1.02, .1)], 5, 1], [[A(-.5, -.9), A(-.98, -.3), A(-.98, .6), A(-.92, 1.0 + s)], 11, 1], [[A(-.3, -1.0), A(-.7, -1.06), A(-1.3, -.88 + s)], 7, 1],
        [[A(.3, -1.16), A(-.1, -1.2), A(-.52, -.94), A(-.74, -.5)], 6, 3], [[A(.42, -1.14), A(.72, -.98), A(.86, -.7)], 5, 3], [[A(-.02, -1.08), A(-.36, -.62), A(-.44, 0)], 1.5, 0], [[A(.22, -1.06), A(.18, -.7), A(.24, -.4)], 1.5, 0], [[A(.5, -1.02), A(.66, -.74), A(.7, -.44)], 1.5, 0], [[A(-.34, -1.06), A(-.72, -.7), A(-.86, -.1)], 1.5, 0]])
      look(f, A, { heavy: 1.1, len: .3, brow: '#c3cce4' }); if (on) f.hat(A)
    }
  }
}

// ---- the others share his build and coat, in their own colours
const like = (name, o) => { HEROES[name] = { ...HEROES.wanderer, ...o, rig: { ...HEROES.wanderer.rig, ...o.rig }, fit: { ...HEROES.wanderer.fit, ...o.fit }, col: { ...HEROES.wanderer.col, ...o.col }, lines: { ...HEROES.wanderer.lines, ...o.lines } } }

// Dwarf: wide as a barrel, copper hair and a braided beard down to his belt
like('dwarf', {
  name: 'Dwarf', rig: { hip: 24, sp: 18.5, R: 28, leg: 12, arm: 12.5, bx: 1.32, by: .64, neck: -9, th: 1.34, z: .95, pad: .86 }, fit: { hat: [0, -.42, 1.04, -.02], wide: 1.06 }, iris: ['#7a3a08', '#ffb32e', '#fff0a0'],
  col: { skin: '#f3b184', hair: '#e06a22', cloth: '#3c5a86', cloth2: '#28405f', trouser: '#4b3b30', lining: '#e0a63a', sash: '#5e3820' }, lines: { hi: 'Took you long enough.', gym: 'HEAVE!', boss: 'Finally, something my size.', food: 'Second breakfast!' },
  head(f, p, A) {
    const s = f.sway * 1.2, on = f.worn('head')
    locks(f, form([A(0, -1.0), A(-.8, -.92), S(A(-1.4, -.62 + s)), A(-1.18, -.24), S(A(-1.6, .24 + s)), A(-1.14, .4), S(A(-1.3, .96 + s)), A(-.6, .9), A(0, .2)]), [[[A(-.6, -.2), A(-1.0, .2), A(-1.4, .22 + s)], 7, 1], [[A(-.5, .3), A(-.9, .6), A(-1.16, .86 + s)], 6, 1]])
    skull(f, A, form([A(-.76, -.4), A(-.2, -1.0), A(.6, -.98), A(1.04, -.5), A(1.1, .1), A(1.04, .6), A(.6, .9), A(-.2, .86), A(-.7, .5)]), form([A(-.8, -.9), A(1.1, -.9), A(1.1, -.28), A(.4, -.3), A(-.3, -.2), A(-.8, .2)]))
    f.part('skin', form([A(-.46, .1), A(-.62, -.02), A(-.84, .1), A(-.82, .38), A(-.58, .5), A(-.46, .32)]))
    // beard: one great shape with two plaits, and a moustache over it
    locks(f, form([A(-.72, .2), A(-.42, .5), A(-.1, .6), A(.4, .62), A(.86, .56), A(1.1, .3), A(1.24, .74), A(1.12, 1.18), S(A(1.04, 1.52)), A(.8, 1.4), S(A(.6, 2.0 + s * .5)), A(.3, 1.54), S(A(-.02, 1.9 + s * .6)), A(-.18, 1.46), S(A(-.52, 1.66 + s * .6)), A(-.6, 1.2), S(A(-1.02, 1.22)), A(-.84, .74)]), [[[A(-.5, .5), A(-.4, 1.0), A(-.5, 1.56)], 8, 1], [[A(.1, .7), A(.06, 1.2), A(0, 1.8)], 7, 1], [[A(.66, .7), A(.6, 1.3), A(.6, 1.9)], 7, 1], [[A(-.2, .7), A(-.16, 1.0), A(-.2, 1.4)], 1.6, 0], [[A(.36, .7), A(.34, 1.1), A(.32, 1.5)], 1.6, 0], [[A(.82, .7), A(.86, 1.0), A(.82, 1.36)], 1.6, 0], [[A(.2, .8), A(.24, 1.1), A(.2, 1.3)], 4, 3], [[A(.98, .6), A(1.06, .9), A(1.0, 1.2)], 4, 3]])
    if (!on) locks(f, form([A(1.1, -.14), A(1.18, -.7), S(A(1.02, -1.24 + s)), A(.52, -1.2), S(A(.18, -1.6 + s)), A(-.26, -1.22), S(A(-.9, -1.4 + s)), A(-.96, -.88), S(A(-1.44, -.6 + s)), A(-1.04, -.2), S(A(-.94, .4)), A(-.62, .06), A(-.54, -.36), A(-.1, -.44), S(A(.18, -.16)), A(.4, -.46), A(.76, -.46), S(A(.96, -.12))]), [[[A(.1, -1.1), A(-.4, -.8), A(-.8, -.1)], 8, 1], [[A(.5, -1.0), A(.3, -.6), A(.2, -.24)], 6, 1], [[A(.8, -.96), A(.94, -.6), A(1.0, -.2)], 5, 1], [[A(.4, -1.12), A(-.06, -1.06), A(-.5, -.8)], 5, 3], [[A(-.1, -1.1), A(-.6, -.8), A(-.84, -.3)], 1.5, 0]])
    look(f, A, { near: [.06, .2, .25, .25], far: [.84, .19, .18, .24], heavy: 1.7, len: .5, brow: f.shades('hair')[2] })
    locks(f, form([A(.52, .5), S(A(.0, .46)), S(A(-.5, .86)), A(.04, .88), A(.5, .74), A(.94, .84), S(A(1.36, .72)), S(A(1.0, .46))]), [[[A(.4, .62), A(.1, .7), A(-.3, .8)], 3, 1], [[A(.4, .55), A(.16, .57), A(-.1, .66)], 2.4, 3]]); f.part('skin', form([A(.4, .34), A(.58, .24), A(.78, .36), A(.76, .56), A(.56, .62), A(.38, .52)])); if (on) f.hat(A)
  }
})
// Elf: slender, long ears, golden hair to the waist and leaf-green clothes
like('elf', {
  name: 'Elf', rig: { hip: 32, sp: 20.5, R: 25.5, leg: 16, bx: .98, by: .62, th: 1.0 }, fit: { hat: [0, -.42, 1.02, -.03] }, iris: ['#0c6a4a', '#27d98a', '#c8ffd8'],
  col: { skin: '#ffdcbc', hair: '#f3c64e', cloth: '#2f8a54', cloth2: '#1d5c3a', trouser: '#4b4334', boot: '#6b4a2a', lining: '#e9c65a', sash: '#6a4a28', trim: '#d9e4ee' }, lines: { hi: 'The wind is with us.', gym: 'Strength is a kind of patience.', boss: 'It is only large.', stretch: 'Like water.' },
  head(f, p, A) {
    const s = f.sway * 1.4, on = f.worn('head')
    locks(f, form([A(0, -1.04), A(-.8, -.96), A(-1.2, -.4), A(-1.26, .4), A(-1.36, 1.0 + s), A(-1.5, 1.6 + s * 2), S(A(-1.86, 2.2 + s * 3)), A(-1.2, 2.06 + s * 2), S(A(-1.1, 2.5 + s * 3)), A(-.66, 1.9 + s), S(A(-.36, 2.0 + s)), A(-.3, 1.1), A(0, .2)]), [[[A(-.9, -.2), A(-1.0, .9 + s), A(-1.5, 2.0 + s * 2)], 9, 1], [[A(-.5, .4), A(-.6, 1.2 + s), A(-.98, 2.2 + s * 2)], 8, 1], [[A(-1.1, .2), A(-1.18, 1.1 + s), A(-1.44, 1.8 + s * 2)], 4, 3], [[A(-.76, .2), A(-.84, 1.2 + s), A(-1.16, 2.1 + s * 2)], 1.6, 0]])
    const front = form([A(1.14, .0), A(1.18, -.6), A(.84, -1.14), A(.2, -1.34), A(-.46, -1.24), A(-1.0, -.8), A(-1.24, -.1), A(-1.1, .6), S(A(-1.0, 1.36 + s)), A(-.72, .9), A(-.56, .3), A(-.46, -.1), A(-.16, -.44), S(A(.36, -.72)), A(.8, -.4), A(.96, 0), S(A(1.06, .62))])
    skull(f, A, FACE(A), on ? 0 : front); mouth(f, A, .48, .76, .09); ear(f, A, 1.22, .42, .3)
    if (!on) locks(f, front, [[[A(.34, -.8), A(-.3, -.5), A(-.6, .1), A(-.9, 1.1)], 10, 1], [[A(.4, -.8), A(.86, -.4), A(1.04, .4)], 6, 1], [[A(.2, -1.2), A(-.4, -1.06), A(-.86, -.6), A(-1.04, 0)], 7, 3], [[A(.5, -1.16), A(.82, -.94), A(1.02, -.56)], 4.5, 3], [[A(.36, -.96), A(-.2, -.84), A(-.72, -.36), A(-.86, .4)], 1.6, 0], [[A(.42, -1.0), A(.8, -.7), A(1.0, -.2)], 1.6, 0]])
    else locks(f, form([A(-.4, -.5), A(-.46, .1), A(-.6, .7), S(A(-1.0, 1.36 + s)), A(-1.1, .5), A(-1.1, -.3)]), [[[A(-.8, -.3), A(-.84, .4), A(-.94, 1.1)], 7, 1]])
    look(f, A, { len: 1.05, heavy: .85, brow: '#f3c64e' }); if (on) f.hat(A)
  }
})
// Orc: a wall of olive muscle, two tusks and a proud topknot
like('orc', {
  name: 'Orc', rig: { hip: 29, sp: 22, R: 26.5, leg: 14.5, arm: 14, bx: 1.38, by: .68, neck: -10, th: 1.42, z: 1.06 }, fit: { hat: [.02, -.42, 1.03, -.02], wide: 1.06 }, iris: ['#7a0c10', '#ff3b2a', '#ffb08a'],
  col: { skin: '#83b43c', hair: '#2e2a30', cloth: '#8a2f26', cloth2: '#5a1e1c', trouser: '#4a3a30', boot: '#54382a', leather: '#7a4a2a', wrap: '#e3d2a8', lining: '#e3d2a8', sash: '#3a2a26', trim: '#c9c2b4', metal: '#8e95a8' }, lines: { hi: 'Up. We ride.', gym: 'MORE!', boss: 'Good. A real fight.', focus: 'Even thunder waits.' },
  head(f, p, A) {
    const s = f.sway * 1.3, on = f.worn('head')
    if (!on) { locks(f, form([A(-.2, -1.1), A(-.56, -1.5), A(-1.0, -1.72 + s), S(A(-1.7, -1.6 + s * 2)), A(-1.36, -1.3 + s), S(A(-2.0, -.94 + s * 2)), A(-1.4, -.92 + s), S(A(-1.66, -.4 + s * 2)), A(-1.0, -.72), A(-.6, -.8)]), [[[A(-.5, -1.1), A(-1.0, -1.2), A(-1.7, -.98 + s)], 7, 1], [[A(-.5, -1.3), A(-.94, -1.52), A(-1.4, -1.5 + s)], 4, 3]]); f.part('leather', form([A(-.56, -1.4), A(-.32, -1.16), A(-.5, -.84), A(-.8, -1.0)])) }
    skull(f, A, form([A(-.8, -.3), A(-.62, -.84), A(0, -1.08), A(.6, -1.02), A(1.02, -.6), A(1.1, -.06), A(1.18, .44), A(1.04, .86), A(.6, 1.06), A(0, 1.02), A(-.56, .78), A(-.78, .3)]), form([A(-.9, -1.2), A(.5, -1.2), A(.3, -.8), A(-.3, -.5), A(-.5, .3), A(-.9, .3)]))
    if (!on) locks(f, form([A(.7, -1.04), A(0, -1.22), A(-.6, -1.06), A(-1.0, -.56), A(-1.02, .1), S(A(-.86, .74 + s)), A(-.66, .2), A(-.56, -.3), S(A(.1, -.72)), A(.5, -.84)]), [[[A(.2, -1.0), A(-.4, -.8), A(-.78, -.2), A(-.84, .6)], 8, 1], [[A(0, -1.12), A(-.5, -.94), A(-.84, -.5)], 4, 3]])
    ear(f, A, .72, .26, .28, -.56)
    // the heavy lower jaw, set forward, with two tusks standing out of it
    f.flat(f.INK, form([A(.02, .6), A(.5, .54), A(1.08, .56), A(1.04, .7), A(.5, .7), A(.06, .74)])); f.part('skin', form([A(-.1, .7), A(.24, .64), A(.6, .64), A(1.1, .62), A(1.12, .9), A(.66, 1.12), A(.04, 1.02)])); f.part('wrap', [form([A(.0, .78), S(A(.02, .32)), A(.24, .74)]), form([A(.86, .72), S(A(1.1, .3)), A(1.08, .74)])])
    look(f, A, { near: [.06, .22, .27, .25], far: [.84, .21, .19, .25], heavy: 1.5, len: .35, brow: '#2e2a30' }); if (on) f.hat(A)
  }
})
// Goblin: half the size, twice the ears, a mohawk and a plan
like('goblin', {
  name: 'Goblin', rig: { hip: 23, sp: 17, R: 28, leg: 11.5, arm: 11.5, bx: 1.02, by: .6, neck: -8, th: 1.04, z: .86, pad: .74 }, fit: { hat: [0, -.42, 1, -.03] }, iris: ['#9a5a00', '#ffd21f', '#fffbb0'],
  col: { skin: '#9fd03a', hair: '#e8402a', cloth: '#7a5230', cloth2: '#4f3520', trouser: '#54426a', boot: '#3f3040', leather: '#a8662e', lining: '#e8b23c', sash: '#4a3020', trim: '#e8b23c', metal: '#c98a3a' }, lines: { hi: 'I have a great idea. Probably.', gym: 'Lever. It is all about the lever.', boss: 'How much is that thing worth?', food: 'Is anyone eating that?' },
  head(f, p, A) {
    const s = f.sway * 1.6, on = f.worn('head')
    if (!on) locks(f, form([A(-.5, -.7), A(-1.0, -.96), S(A(-1.6, -1.06 + s)), A(-1.0, -1.34), S(A(-1.2, -1.86 + s)), A(-.5, -1.54), S(A(-.36, -2.14 + s)), A(.02, -1.58), S(A(.42, -1.96 + s)), A(.5, -1.3), S(A(.94, -1.3 + s)), A(.56, -.8)]), [[[A(-.3, -1.0), A(-.7, -1.2), A(-1.1, -1.7 + s)], 6, 1], [[A(0, -1.0), A(-.1, -1.5), A(-.32, -2.0 + s)], 5, 1], [[A(.3, -1.1), A(.3, -1.5), A(.4, -1.8 + s)], 4, 3], [[A(-.14, -1.1), A(-.3, -1.4), A(-.4, -1.8 + s)], 1.5, 0]])
    f.paint('skin', form([S(A(.8, -.2)), A(1.2, -.5), S(A(2.0, -.8 + s * .4)), A(1.6, -.12), A(1.0, .2)]), C => { f.g.fillStyle = C[1]; f.g.fill(form([S(A(1.0, -.1)), S(A(1.84, -.68)), A(1.4, 0)])) })
    skull(f, A, form([A(-.76, -.2), A(-.54, -.82), A(0, -1.06), A(.6, -.96), A(1.02, -.48), A(1.06, .1), A(.92, .64), A(.62, .94), S(A(.42, 1.06)), A(0, .94), A(-.5, .62)]), form([A(-.9, -1.2), A(.5, -1.2), A(.1, -.86), A(-.36, -.5), A(-.5, .3), A(-.9, .3)]))
    ear(f, A, 1.72, .52 - s * .4, .22, -.44)
    f.part('foeV', form([S(A(-.06, .62)), A(.4, .72), S(A(1.0, .52)), A(.86, .84), A(.44, .94), A(.08, .84)])); f.flat('#fff8e0', [form([S(A(.06, .66)), S(A(.26, .7)), S(A(.18, .86))]), form([S(A(.32, .72)), S(A(.52, .72)), S(A(.44, .88))]), form([S(A(.62, .7)), S(A(.8, .64)), S(A(.74, .82))])])
    look(f, A, { near: [.06, .2, .32, .32], far: [.84, .18, .2, .3], heavy: 1, len: .3, brow: '#4f6a1c' })
    f.paint('skin', form([A(.42, .28), A(.62, .2), A(1.1, .36), S(A(1.48, .62)), A(1.0, .62), A(.6, .58), A(.42, .46)]), C => { f.g.fillStyle = C[3]; f.g.fill(form([A(.6, .26), A(1.0, .38), A(.96, .44), A(.6, .36)])) }); if (on) f.hat(A)
  }
})
// Dark elf: a tall, grown woman with a sharp face, long swept ears, raven hair to the waist and glowing red eyes, in fitted black and dark red
like('darkelf', {
  name: 'Dark elf', rig: { hip: 34.5, sp: 21.5, R: 25, leg: 17.5, arm: 13.5, bx: .94, by: .64, neck: -5, th: .96, z: 1.03 }, fit: { hat: [0, -.42, 1.02, -.03] }, iris: ['#8a0a24', '#ff3152', '#ffb8b8'],
  col: { skin: '#b996dc', hair: '#352c58', cloth: '#3a2f4c', cloth2: '#261e36', trouser: '#30283e', boot: '#2f2638', leather: '#6a2436', wrap: '#54465f', lining: '#b02a44', sash: '#8e2238', trim: '#e0b04a', metal: '#8a8498' }, lines: { hi: 'Do try to keep up.', gym: 'Is that all it weighs?', boss: 'Kneel. Or fall. I am not fussy.', stretch: 'Smooth as a knife.', food: 'Even I get hungry.', water: 'Cold. Perfect.', focus: 'Hush. I am choosing.', gear: 'It suits me. Everything does.' },
  // A long split coat, a bodice drawn in at the waist and closed up to the neck, and a red belt.
  body(f, p, B) {
    const w = f.sway * 5 + f.pace * 7, L = (c, l) => f.flat(f.shades(c)[2], l)
    f.part('cloth2', form([B(-4, 5), B(-14, 2), B(-20 - w * .5, -12), S(B(-27 - w, -32 + w * .5)), B(-15 - w * .4, -26), B(-4, -13)])); L('lining', form([B(-7, -6), B(-12 - w * .4, -12), S(B(-21 - w * .7, -27)), B(-12 - w * .3, -23), B(-5, -13)]))
    f.paint('cloth', form([B(-3, 5), B(12, 5), B(17, -9), S(B(18, -27)), B(9, -20), B(1, -9)]), () => { f.g.fillStyle = f.shades('lining')[2]; f.g.fill(form([B(0, -7), B(9, -16), B(20, -23), B(20, -32), B(6, -26)])) })
    f.paint('cloth', form([B(-13, 0), B(-9.6, 9), B(-13.6, 21), B(-14, 30), B(-6, 37), B(-3, 41), B(7, 41), B(8, 36), B(14, 30), B(15.500, 22), B(10, 9), B(13, 0)]), C => { f.g.fillStyle = C[1]; f.g.fill(form([B(-16, 40), B(-6, 36), B(-8, 22), B(-5, 9), B(-9, 0), B(-16, 0)])); f.g.fillStyle = C[3]; f.g.fill(form([S(B(9, 32)), S(B(14, 25)), S(B(9.500, 14)), B(10, 23)])) }); f.part('lining', form([S(B(2.8, 41)), S(B(6.8, 41)), B(8.6, 24), S(B(7, 8)), S(B(3.4, 8)), B(5, 24)]))
    f.part('sash', form([B(-13, 0), B(0, -2), B(13.400, 0), B(11.400, 8), B(0, 7), B(-11.400, 8)])); f.part('trim', form([S(B(5, -3)), S(B(9.500, 3)), S(B(5, 9)), S(B(.5, 3))]))
  },
  head(f, p, A) {
    const s = f.sway * 1.4, on = f.worn('head')
    locks(f, form([A(0, -1.08), A(-.78, -1.02), A(-1.22, -.5), A(-1.26, .3), A(-1.4, 1.1 + s), S(A(-1.94, 1.8 + s * 2)), A(-1.46, 1.8 + s * 2), S(A(-1.72, 2.66 + s * 3)), A(-1.1, 2.2 + s * 2), S(A(-1.0, 2.8 + s * 3)), A(-.6, 1.9 + s), A(-.36, 1.1), A(0, .2)]), [[[A(-.9, -.2), A(-1.0, .9 + s), A(-1.6, 2.3 + s * 2)], 9, 1], [[A(-.5, .5), A(-.7, 1.3 + s), A(-.96, 2.4 + s * 2)], 7, 1], [[A(-1.1, 0), A(-1.2, 1.0 + s), A(-1.46, 1.8 + s * 2)], 4, 3], [[A(-.76, .5), A(-.86, 1.3 + s), A(-1.14, 2.1 + s * 2)], 3, 3]])
    const front = form([A(1.12, -.1), A(1.16, -.66), A(.8, -1.2), A(.16, -1.38 + s * .3), A(-.5, -1.26), A(-1.02, -.86), A(-1.26, -.2), A(-1.14, .6), S(A(-1.02, 1.56 + s)), A(-.7, .9), A(-.58, .24), A(-.5, -.12), S(A(-.3, .16)), A(-.02, -.3), A(.34, -.62), S(A(.66, -.82)), A(.88, -.4), A(.98, .1), S(A(1.0, .9 + s))])
    skull(f, A, form([A(-.72, -.3), A(-.4, -.96), A(.4, -1.04), A(.96, -.56), A(1.03, .06), A(.94, .5), A(.72, .8), S(A(.44, 1.06)), A(.04, .9), A(-.42, .56), A(-.7, .1)]), on ? 0 : front)
    if (!f.sil && !f.emit) { f.flat('#a01f45', form([S(A(.34, .73)), A(.45, .69), A(.52, .71), A(.58, .69), S(A(.7, .72)), A(.58, .82), A(.46, .83)])); f.pen([A(.34, .73), A(.52, .745), A(.7, .715)], 1.1, .4, .4, f.INK) }
    ear(f, A, 1.4, .6, .28)
    if (!on) locks(f, front, [[[A(.6, -.9), A(0, -.6), A(-.44, 0)], 8, 1], [[A(-.3, -.9), A(-.84, -.2), A(-.9, .8), A(-1.0, 1.4)], 8, 1], [[A(.7, -.9), A(.98, -.4), A(1.0, .6)], 5, 1], [[A(.5, -1.2), A(-.1, -1.12), A(-.66, -.8), A(-.96, -.2)], 6, 3], [[A(.72, -1.12), A(.94, -.84), A(1.06, -.4)], 4, 3], [[A(.5, -1.04), A(-.14, -.8), A(-.56, -.2)], 1.5, 0]])
    else locks(f, form([A(-.4, -.5), A(-.46, .1), A(-.6, .8), S(A(-1.02, 1.56 + s)), A(-1.14, .5), A(-1.1, -.3)]), [[[A(-.8, -.3), A(-.84, .5), A(-.98, 1.3)], 7, 1]])
    look(f, A, { near: [.09, .28, .28, .26], far: [.79, .26, .18, .25], len: 1.0, heavy: .7, brow: '#352c58', lash: 1 }); if (on) f.hat(A)
  }
})
// A soldier of the watch, so that a human enemy is never mistaken for the hero himself.
like('guard', { name: 'Guard', iris: ['#7a4a08', '#ffb52e', '#fff0a8'], col: { hair: '#6b4630', sash: '#6b4630', lining: '#54362a', cloth: '#3f5896', cloth2: '#2b3d6c' } })
/** Race ids of the rules, and the figure that stands for each. 'ogre' is the saved id of the people that are now dark elves. */
const FIGURE = { human: 'wanderer', dwarf: 'dwarf', elf: 'elf', orc: 'orc', goblin: 'goblin', ogre: 'darkelf' }
export { FIGURE, HEROES }
