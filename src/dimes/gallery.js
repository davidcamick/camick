import { metal, lit, face, workshop, graphic, stampMark } from './geometry.js'

// Booth positions, stair clearances and walkable surfaces share the same
// measurements. The south end of each side gallery opens onto its own flight.
const sides = [
  { s: -1, start: -22, end: -3.5, posts: [-20, -17, -13.5, -10.18] },
  { s: 1, start: -20, end: -6, posts: [-17, -13.5, -10.18] },
]
const mirrored = (s, a, b, c, d) => s > 0 ? [a, b, c, d] : [-b, -a, c, d]
const couches = []
export const galleryBlocks = []
export const stageBlocks = []

function booth(side, y, z) {
  const blocks = y > 3 ? galleryBlocks : stageBlocks
  const half = y > 3 ? 1.5 : 1
  blocks.push(mirrored(side, 10.98, 12, z-half, z+half))
  blocks.push(mirrored(side, 10.04, 10.72, z-.56, z+.56))
  couches.push({ side, y, z, half })
}

for (const {s, start, end, posts} of sides) {
  galleryBlocks.push(
    mirrored(s, 7.58, 7.72, start, end),
    mirrored(s, 7.6, 12, start, start+.11),
    mirrored(s, 7.6, 10, end-.11, end)
  )
  for (let z = end - 3.35; z > start + 1.5; z -= 3.44) booth(s, 3.6, z)
  for (const z of posts) stageBlocks.push(mirrored(s, 7.62, 7.89, z-.14, z+.14))
  booth(s, 1.25, -12.18)
  if (s < 0) booth(s, 1.25, -15.02)
}

export function createGallery(scene, tex, marks) {
  const { box, rod, orb, finish } = workshop(scene)
  const iron = metal(0x17171a, .42, .54)
  const rail = metal(0x272528, .66, .32)
  const bright = metal(0xb4afaa, .84, .28)
  const grain = tex(0, 1.2, .63, 0xd5b08a, .58, .52)
  const fascia = tex(0, 6.5, .1, 0xffc585, .73, .44)
  const saddle = metal(0x40211f, .025, .52)
  const claret = metal(0x5b2425, .035, .43)
  const brass = metal(0x9b7650, .74, .32)
  const paper = metal(0xd8cfc5, .04, .65)
  const amber = lit(0xff8539, 1.44)
  const warm = lit(0xffbe75, 3.66)

  // Painted steel with narrow vertical pickets, base plates and a double
  // edge to the top rail. The walking surface is 3.6 m above the dance floor.
  function fence(x, z, x2, z2) {
    const spans = Math.ceil(Math.hypot(x2-x, z2-z) / 1.61)
    const dx = (x2-x) / spans, dz = (z2-z) / spans
    const bars = Math.ceil(Math.hypot(dx, dz) / .117)
    for (let i = 0; i <= spans; i++) {
      const a = x + dx*i, b = z + dz*i
      box(iron, a, 4.14, b, .063, 1.08, .063)
      box(rail, a, 3.618, b, .142, .036, .142)
      for (const offset of [-1,1]) box(bright, a + .049*offset, 3.64, b + .049, .017, .009, .017)
      if (i < spans) {
        for (let j = 1; j < bars; j++)
          box(iron, a+dx*j/bars, 4.187, b+dz*j/bars, .016, .95, .016)
      }
    }
    box(rail, (x+x2)/2, 3.706, (z+z2)/2, Math.abs(x2-x)||.041, .041, Math.abs(z2-z)||.041)
    box(rail, (x+x2)/2, 4.68, (z+z2)/2, Math.abs(x2-x)||.083, .056, Math.abs(z2-z)||.083)
    rod(rail, x, 4.7, z, x2, 4.7, z2, .034)
  }

  const plaque = metal(0xffffff, .09, .54)
  plaque.map = graphic(768, 256, (c) => {
    c.fillStyle = '#261e1c'
    c.fillRect(0,0,768,256)
    c.strokeStyle = '#b99366'
    c.lineWidth = 4
    c.strokeRect(12,12,744,232)
    stampMark(c, marks.word, 384, 97, 620, 112)
    c.fillStyle = '#efdbc1'
    c.font = 'bold 39px sans-serif'
    c.textAlign = 'center'
    c.fillText('V  I  P',384,211)
  })

  for (const { s, start, end, posts } of sides) {
    const center = (start+end)/2, length = end-start
    const deck = tex(2, 1.8, length*.36, 0xcab193, .68, .52)
    box(iron, 9.8*s, 3.452, center, 4.4, .284, length)
    face(scene, deck, 9.8*s, 3.6, center, 4.4, length, 0, -Math.PI/2)
    box(fascia, 7.61*s, 3.447, center, .12, .295, length)
    box(grain, 9.8*s, 3.447, end-.01, 4.4, .295, .10)
    box(rail, 7.6*s, 3.58, center, .16, .037, length)
    box(rail, 7.6*s, 3.311, center, .158, .043, length)
    box(rail, 9.8*s, 3.58, end, 4.4, .037, .096)
    fence(7.67*s, start+.07, 7.67*s, end-.07)
    fence(7.67*s, start+.07, 11.92*s, start+.07)
    fence(7.67*s, end-.07, 9.965*s, end-.07)
    box(rail, 11.87*s, 5.16, end-3.35, .075, .56, 1.51)
    face(scene, plaque, 11.829*s, 5.16, end-3.35, 1.47, .49, -s*Math.PI/2)

    // The stage side is held by steel supports. Crossing beams toward the
    // stairs leave the low bar and the access lane underneath unobstructed.
    for (const z of posts) {
      box(iron, 7.75*s, 2.28, z, .185, 2.06, .2)
      box(rail, 7.75*s, 1.388, z, .235, .276, .235)
      for (const y of [1.27, 3.278]) {
        box(rail, 7.75*s, y, z, .27, .04, .27)
        for (const d of [-1,1]) box(bright, 7.75*s, y+.026, z+d*.113, .02, .012, .02)
      }
      rod(rail, 7.75*s, 2.87, z, 8.24*s, 3.29, z, .042)
    }
    for (let z = start+.45; z < end-.1; z += 1.27)
      box(rail, 9.86*s, 3.27, z, 4.25, .082, .079)
    for (let z = start+1; z < end; z += 2.54) {
      rod(iron, 8.82*s, 3.31, z, 8.82*s, 3.228, z, .123)
      orb(warm, 8.82*s, 3.226, z, .095, .027)
    }
  }

  // Channel-stitched banquettes, fluted bronze table stems and dark
  // stained tabletops. Low booths leave the greenroom passage open.
  for (const [i, { side:s, y, z, half }] of couches.entries()) {
    box(iron, 11.48*s, y+.21, z, .91, .41, 2*half-.04)
    box(saddle, 11.815*s, y+.64, z, .255, .93, 2*half)
    const panels = half*6
    for (let j = 0; j < panels; j++) {
      const mid = z-half+(j+.5)/3
      box(claret, 11.66*s, y+.792, mid, .119, .58, .324, 0, 0, -.072*s)
      orb(saddle, 11.598*s, y+.8, mid, .02)
    }
    for (let j = .5-half; j < half; j++)
      box(claret, 11.408*s, y+.459, z+j, .785, .15, .986)
    rod(saddle, 11.02*s, y+.505, z-half+.02, 11.02*s, y+.505, z+half-.02, .017)
    rod(claret, 11.683*s, y+1.084, z-half, 11.683*s, y+1.084, z+half, .028)
    for (const d of [-1,1]) {
      const b = z+d*(half-.065)
      box(saddle, 11.43*s, y+.55, b, .86, .34, .117)
      box(claret, 11.43*s, y+.73, b, .86, .045, .119)
    }
    const x = 10.38*s
    rod(rail, x, y+.01, z, x, y+.043, z, .248)
    rod(brass, x, y+.045, z, x, y+.694, z, .049)
    for (const h of [.045, .634]) rod(rail, x, y+h, z, x, y+h+.06, z, .077)
    box(rail, x, y+.694, z, .646, .048, 1.09)
    box(grain, x, y+.74, z, .668, .053, 1.105)
    for (let n = 0; n < (i*7+1)%4; n++) {
      const cx = x + .147*Math.sin(i+n*1.3), cz = z + n*.223 - .312
      box(paper, cx, y+.769, cz, .135, .004, .135, 0, n*.72+.32)
      rod(paper, cx, y+.771, cz, cx, y+.898, cz, .042)
      rod(saddle, cx, y+.898, cz, cx, y+.9, cz, .038)
      if (n % 2) rod(paper, cx, y+.899, cz, cx+.031, y+.96, cz+.011, .003)
    }
    rod(brass, x, y+.767, z+.378, x, y+.79, z+.378, .054)
    rod(amber, x, y+.79, z+.378, x, y+.87, z+.378, .046)
    orb(warm, x, y+.88, z+.378, .014, .024)
  }
  finish()
}
