import { createParting } from './parting.js'
import { jumpBeat } from './cues.js'
import { normalDensity, visibleDensity } from './modes.js'
import { pit, pitStairs } from './stairs.js'
import { ground, locations } from './walk.js'
import * as THREE from 'three'

// All measurements are in metres, with the figure facing local +Z. Each body
// is a single indexed surface set. A joint id links each patch to its pivot.
const SKIN = 0,
  TEE = 1,
  JEANS = 2,
  HAIR = 3,
  BLACK = 4,
  METAL = 5,
  IVORY = 6,
  BAND = 7,
  DISPLAY = 8,
  LIP = 9,
  CAP = 10,
  CLOTH = 11,
  GLASS = 12
const HEAD = 3,
  BODY = 0
const TAU = Math.PI * 2,
  { sin, cos, abs, PI, max, min } = Math
const styles = [
  // hair, top, bottoms, recording, gesture
  ['fade', 'tee', 'jeans', false, 0],
  ['cap', 'tee', 'shorts', false, 1],
  ['waves', 'tee', 'jeans', true, 1],
  ['reverse', 'tee', 'jeans', false, 0],
  ['long', 'tank', 'jeans', false, 1],
  ['ponytail', 'tank', 'shorts', true, 0],
  ['bob', 'tank', 'jeans', false, 1],
  ['locks', 'tank', 'shorts', false, 0],
  ['fade', 'tee', 'jeans', false, 1], // DJ
]
const DJ = styles.length - 1

function model(style, lod) {
  const [hair, top, pants, phone, pointing] = styles[style]
  const woman = top === 'tank',
    artist = style === DJ
  const near = lod === 0,
    high = near || artist,
    far = lod === 2
  const detail = artist ? 24 : [14, 8, 6][lod]
  const limb = artist ? 14 : [9, 6, 4][lod]
  const sx = woman ? 0.178 : 0.202
  const position = [],
    surface = [],
    index = []
  let bone = BODY
  function vertex(x, y, z, mat, ao) {
    position.push(x, y, z)
    surface.push(bone, mat, ao)
  }
  function stitch(first, n) {
    for (let i = 0; i < n; i++) {
      const a = first + i,
        b = first + ((i + 1) % n)
      index.push(a, b, a + n, b, b + n, a + n)
    }
  }
  // Rings are [y, radius X, radius Z, centre Z, baked occlusion, centre X].
  function loft(mat, rings, n = detail, deform) {
    for (let j = 0; j < rings.length; j++) {
      const [y, w, d, z = 0, ao = 1, x = 0] = rings[j]
      const first = position.length / 3
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n
        const p = [x + w * sin(a), y, z + d * cos(a), ao]
        if (deform) deform(p, a, j)
        vertex(p[0], p[1], p[2], mat, p[3])
      }
      if (j) stitch(first - n, n)
    }
  }
  function oval(mat, x, y, z, w, h, d, ao = 1, n = limb, m = high ? 5 : 3) {
    const rings = []
    for (let j = 0; j <= m; j++) {
      const a = (j / m - 0.5) * PI
      rings.push([y + h * sin(a), w * cos(a), d * cos(a), z, ao * (0.88 + 0.12 * sin(a)), x])
    }
    loft(mat, rings, n)
  }
  function tube(mat, pts, radius, n = 5, ao = 1) {
    const points = pts.map((p) => new THREE.Vector3(...p))
    let side = new THREE.Vector3(0, 0, 1)
    for (let j = 0; j < points.length; j++) {
      const d = points[min(j + 1, pts.length - 1)]
        .clone()
        .sub(points[max(0, j - 1)])
        .normalize()
      if (abs(side.dot(d)) > 0.975) side.set(1, 0, 0)
      const a = d.clone().cross(side).normalize()
      side = a.clone().cross(d).normalize()
      const first = position.length / 3
      for (let i = 0; i < n; i++) {
        const t = (TAU * i) / n,
          r = Array.isArray(radius) ? radius[j] : radius
        const p = points[j]
          .clone()
          .addScaledVector(a, r * sin(t))
          .addScaledVector(side, r * cos(t))
        vertex(p.x, p.y, p.z, mat, ao)
      }
      if (j) stitch(first - n, n)
    }
  }
  // Rounded rectangular phone housing and lens/screen in the local hand.
  function slab(mat, x, y, z, w, h, d, r) {
    const outline = []
    for (const [cx, cz] of [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ]) {
      for (let j = 0; j <= 2; j++) {
        const a = PI * 0.5 * (outline.length / 3 - j / 3 + j / 2)
        outline.push([(w * 0.5 - r) * cx + r * sin(a), (d * 0.5 - r) * cz + r * cos(a)])
      }
    }
    const first = position.length / 3,
      n = outline.length
    for (const sign of [-1, 1]) {
      for (const [u, v] of outline) vertex(x + u, y + sign * h * 0.5, z + v, mat, 1)
    }
    stitch(first, n)
    for (let j = 1; j < n - 1; j++)
      index.push(first, first + j, first + j + 1, first + n, first + n + j + 1, first + n + j)
  }

  // Torso shaping and sleeve seams are retained across levels of detail.
  const tee = [
    [0.865, 0.143, 0.1, -0.008, 0.55],
    [0.883, 0.185, 0.124, -0.01, 0.8],
    [0.968, 0.184, 0.121, 0.003, 0.95],
    [1.026, 0.178, 0.117, 0.007, 0.8],
    [1.058, 0.173, 0.122, 0.008, 1],
    [1.095, 0.168, 0.112, 0.008, 0.82],
    [1.186, 0.171, 0.115, 0.01, 0.95],
    [1.3, 0.185, 0.128, 0.012, 1],
    [1.385, 0.202, 0.124, 0.008, 1],
    [1.453, 0.214, 0.101, -0.004, 1],
    [1.496, 0.176, 0.076, -0.015, 1],
    [1.526, 0.084, 0.073, -0.01, 0.74],
    [1.513, 0.045, 0.045, -0.01, 0.44],
  ]
  function folds(p, a, j) {
    // Fine undulations on areas where cloth bunches around the waist.
    const t = p[1]
    const r = sin(7 * a + 3 * t) * 0.53 + sin(12 * a - 5 * t) * 0.32 + cos(15 * a + 12 * t) * 0.15
    const amp = 0.009 * max(0, 1 - abs(t - 1.07) * 2.25)
    p[1] += sin(3 * a + j * 0.55) * amp
    p[2] += r * amp * cos(a)
    p[0] += r * amp * sin(a)
    p[3] *= 0.92 + r * 0.11
  }
  if (far && woman) {
    // Distant crop top and shoulders retain their silhouette in three rings.
    loft(SKIN,[[.96,.146,.105],[1.208,.126,.09]])
    loft(CLOTH,[[1.154,.134,.096,.009],[1.332,.156,.125,.026],[1.465,.177,.083]])
    loft(SKIN,[[1.434,.179,.086],[1.515,.065,.06]])
  } else if (woman) {
    loft(SKIN, [
      [0.96, 0.145, 0.103, 0, 0.62],
      [1.088, 0.126, 0.087, 0.003, 0.85],
      [1.174, 0.122, 0.085, 0.008, 0.8],
      [1.24, 0.136, 0.099, 0.008, 0.4],
    ])
    loft(
      CLOTH,
      [
        [1.154, 0.115, 0.082, 0.009, 0.65],
        [1.162, 0.134, 0.096, 0.009, 0.9],
        [1.238, 0.142, 0.108, 0.01, 1],
        [1.332, 0.156, 0.125, 0.026, 1],
        [1.398, 0.165, 0.104, 0.012, 1],
        [1.44, 0.176, 0.084, 0, 0.98],
        [1.483, 0.138, 0.065, -0.004, 0.94],
        [1.51, 0.055, 0.054, 0, 0.75],
      ],
      detail,
      (p, a, j) => {
        if (j >= 5) {
          const k = (j - 4) / 3
          p[1] -= k * 0.065 * (0.6 + 0.4 * cos(a))
          p[0] *= 0.93
        }
      },
    )
    loft(SKIN, [
      [1.348, 0.125, 0.071, 0.018, 0.5],
      [1.424, 0.166, 0.092, 0.004, 0.88],
      [1.465, 0.183, 0.074, 0, 0.97],
      [1.496, 0.106, 0.056, -0.004, 1],
      [1.522, 0.053, 0.048, 0, 0.63],
    ])
    for (const s of [-1, 1])
      tube(
        CLOTH,
        [
          [s * 0.115, 1.366, 0.079],
          [s * 0.116, 1.445, 0.073],
          [s * 0.12, 1.497, 0.018],
          [s * 0.117, 1.492, -0.043],
          [s * 0.116, 1.4, -0.082],
        ],
        0.011,
        4,
      )
  } else {
    const chosen = far ? [1, 3, 7, 9, 11] : high ? tee.map((_, i) => i) : [0, 1, 3, 5, 7, 9, 10, 11, 12]
    loft(
      TEE,
      chosen.map((i) => tee[i]),
      artist ? 36 : high ? 20 : detail,
      folds,
    )
    if (high)
      loft(
        CLOTH,
        [
          [1.494, 0.103, 0.087, -0.01, 0.55],
          [1.501, 0.102, 0.086, -0.01, 0.97],
          [1.524, 0.08, 0.071, -0.01, 0.83],
          [1.527, 0.061, 0.064, -0.01, 0.46],
        ],
        detail,
        (p, a) => {
          p[1] -= 0.019 * cos(a)
        },
      )
  }
  loft(
    SKIN,
    [
      [1.432, 0.075, 0.068, -0.007, 0.4],
      [1.495, 0.064, 0.059, -0.009, 0.75],
      [1.548, 0.052, 0.055, 0.002, 0.62],
      [1.626, 0.055, 0.066, 0.008, 0.35],
    ],
    limb,
  )
  if (high && (woman || artist)) {
    const chain = []
    for (let i = -10; i <= 10; i++) {
      const t = i * 0.1
      chain.push([
        t * 0.101,
        (artist ? 1.3 : 1.427) + (artist ? 0.212 : 0.078) * abs(t) ** 1.4,
        (artist ? 0.154 : 0.099) - (artist ? 0.024 : 0.071) * t * t - (artist ? 0.087 : 0) * t ** 6,
      ])
    }
    tube(METAL, chain, artist ? 0.0036 : 0.0019, 5)
    if (artist) oval(METAL, 0, 1.294, 0.155, 0.012, 0.015, 0.004)
  }
  const waist = woman ? 1.052 : 1.014
  loft(
    JEANS,
    [
      [0.767, 0.119, 0.085, -0.008, 0.47],
      [0.853, 0.183, 0.121, -0.013, 0.8],
      [0.927, 0.178, 0.126, -0.013, 0.94],
      [waist, 0.147, 0.104, 0, 0.72],
    ],
    detail,
  )
  for (const s of [-1, 1]) {
    bone = BODY
    const leg = [
      [0.055, 0.061, 0.065, -0.013, 0.48, 0.148],
      [0.095, 0.071, 0.081, -0.022, 0.92, 0.147],
      [0.125, 0.066, 0.076, -0.017, 0.76, 0.145],
      [0.16, 0.071, 0.084, -0.021, 0.98, 0.145],
      [0.297, 0.073, 0.086, -0.016, 0.95, 0.133],
      [0.406, 0.071, 0.078, 0.007, 0.98, 0.129],
      [0.461, 0.073, 0.077, 0.023, 0.78, 0.127],
      [0.488, 0.078, 0.089, 0.028, 1, 0.126],
      [0.539, 0.075, 0.089, 0.023, 0.91, 0.122],
      [0.636, 0.087, 0.106, 0.006, 0.94, 0.112],
      [0.738, 0.095, 0.112, 0.002, 0.86, 0.099],
      [0.847, 0.1, 0.113, -0.012, 0.78, 0.086],
      [0.94, 0.081, 0.091, -0.012, 0.6, 0.077],
    ]
    if (!far) {
      const shorts = pants === 'shorts'
      const ids = high ? leg.map((_, i) => i) : [0, 2, 4, 7, 9, 11, 12]
      function offset(r) {
        const [y, w, d, z, ao, x] = r
        const taper = shorts ? (y < 0.24 ? 0.63 : y < 0.55 ? 0.83 : 0.91) : woman ? 0.93 : 1
        return [y, w * taper, d * taper, z + s * 0.047 * (1 - y), ao, s * x]
      }
      loft(
        shorts ? SKIN : JEANS,
        ids.map((i) => offset(leg[i])),
        limb,
        (p, a) => {
          p[3] *= 0.85 + 0.15 * sin(a) * s
        },
      )
      if (shorts) {
        const y = woman ? 0.737 : 0.56
        loft(
          JEANS,
          [
            [y, 0.092, 0.101, 0.019, 0.55, s * 0.102],
            [y + 0.01, 0.103, 0.12, 0.013, 0.92, s * 0.102],
            [0.8, 0.108, 0.124, -0.004, 0.97, s * 0.091],
            [0.928, 0.087, 0.106, -0.012, 0.78, s * 0.082],
          ],
          limb,
        )
      }
      const shoesZ = s * 0.047
      loft(
        IVORY,
        [
          [0.005, 0.064, 0.144, 0.054 + shoesZ, 0.31, s * 0.156],
          [0.029, 0.068, 0.148, 0.054 + shoesZ, 0.9, s * 0.156],
          [0.046, 0.065, 0.142, 0.053 + shoesZ, 0.8, s * 0.154],
          [0.073, 0.059, 0.124, 0.042 + shoesZ, 0.86, s * 0.153],
          [0.114, 0.056, 0.068, -0.017 + shoesZ, 0.74, s * 0.148],
        ],
        limb,
        (p) => {
          p[0] += s * (p[2] - shoesZ) * 0.16
        },
      )
      if (high) {
        for (const f of [0, 1, 2])
          tube(
            IVORY,
            [
              [s * 0.13, 0.107 - f * 0.008, 0.041 + shoesZ + f * 0.022],
              [s * 0.165, 0.11 - f * 0.008, 0.05 + shoesZ + f * 0.022],
              [s * 0.181, 0.097 - f * 0.008, 0.059 + shoesZ + f * 0.022],
            ],
            0.004,
            4,
          )
      }
    } else
      loft(
        JEANS,
        [
          [0, 0.065, 0.09, 0.04, 0.58, s * 0.149],
          [0.489, 0.073, 0.091, 0.016, 0.96, s * 0.123],
          [0.876, 0.096, 0.111, 0, 0.8, s * 0.091],
        ],
        4,
      )

    bone = s
    const x = s * sx,
      w = woman ? 0.84 : 1
    const rows = [
      [1.09, 0.026, 0.031, 0, 0.55, x],
      [1.131, 0.05, 0.052, 0, 0.78, x],
      [1.185, 0.046, 0.052, 0, 0.91, x],
      [1.298, 0.061, 0.065, 0, 1, x],
      [1.375, 0.057, 0.066, 0, 0.83, x],
      [1.443, 0.062, 0.071, 0, 0.97, x],
      [1.492, 0.047, 0.04, 0, 0.95, x],
      [1.504, 0.008, 0.008, 0, 0.75, x],
    ]
    loft(
      SKIN,
      (far ? (woman ? [rows[1],rows[4],rows[7]] : [rows[1],rows[3]]) :
        woman ? (high ? rows : [rows[1], rows[3], rows[5], rows[7]]) : rows.slice(0, 4)).map(
        ([y, a, b, z, o, x]) => [y, w * a, w * b, z, o, x],
      ),
      limb,
    )
    if (!woman && far) {
      loft(CLOTH,[[1.24,.074,.082,0,.86,x],[1.428,.076,.087,0,1,x],
        [1.498,.025,.022,-.014,.82,x-s*.039]],limb)
    } else if (!woman) {
      loft(
        CLOTH,
        [
          [1.24, 0.061, 0.064, 0, 0.41, x],
          [1.246, 0.079, 0.082, 0, 0.76, x],
          [1.339, 0.076, 0.084, -0.002, 0.94, x],
          [1.428, 0.076, 0.083, -0.004, 0.95, x],
          [1.477, 0.062, 0.063, -0.01, 1, x - s * 0.013],
          [1.498, 0.014, 0.019, -0.014, 1, x - s * 0.039],
        ],
        limb,
        (p, a, j) => {
          p[1] -= 0.018 * sin(a) * s
          p[3] *= 0.84 + 0.16 * sin(a) * s
        },
      )
    }
    bone = 2 * s
    const forearm = [
      [0.844, 0.028, 0.023, 0.004, 0.86, x],
      [0.865, 0.033, 0.027, 0.001, 0.9, x],
      [0.94, 0.036, 0.037, 0, 1, x],
      [1.035, 0.053, 0.05, 0, 1, x],
      [1.098, 0.051, 0.055, 0, 0.98, x],
      [1.139, 0.05, 0.048, 0, 0.93, x],
      [1.171, 0.027, 0.029, 0, 0.68, x],
    ]
    if (artist) {
      // One continuous surface across the wrist, with rings for blending
      // from the palm to the radius just beneath the watch or wristband.
      loft(SKIN, [
        [.754,.034,.010,.001,.84,x], [.766,.042,.013,0,.97,x],
        [.783,.044,.019,0,1,x], [.811,.039,.022,0,1,x],
        [.830,.034,.022,.001,.98,x], [.841,.032,.022,.001,.96,x],
        [.851,.032,.023,.001,.95,x], [.858,.032,.025,.001,.92,x],
        ...forearm.slice(1),
      ], 20, p => { bone = s*(p[1] < .851 ? 4 : 2) })
      bone = s*2
    } else loft(
      SKIN,
      (high ? forearm : far ? [forearm[0],forearm[4],forearm[5]] : [forearm[0], forearm[3], forearm[5], forearm[6]]).map(([y, a, b, z, o, x]) => [
        y,
        a * w,
        b * w,
        z,
        o,
        x,
      ]),
      limb,
    )
    if (!far && (s === 1 || artist)) {
      const mat = artist && s === 1 ? BLACK : BAND
      loft(
        mat,
        [
          [0.862, 0.031 * w, 0.027 * w, 0, 0.49, x],
          [0.864, 0.037 * w, 0.032 * w, 0, 0.96, x],
          [0.886, 0.038 * w, 0.034 * w, 0, 0.96, x],
          [0.888, 0.033 * w, 0.03 * w, 0, 0.5, x],
        ],
        limb,
      )
      if (mat === BLACK) {
        // The watch rides on top when the palm faces the console.
        oval(METAL, x, 0.875, 0.032, 0.024, 0.024, 0.009)
        oval(GLASS, x, 0.875, 0.038, 0.021, 0.021, 0.007)
      }
    }
    bone = s * 4
    if (artist) {
      // The index finger is the touch reference. Separate patches for the
      // other three fingers allow their middle and distal joints to flex.
      for (let f = 0; f < 4; f++) {
        bone = s*(5+f)
        const dx = s*(f-1.5)*.019
        const end = [.685,.681,.689,.705][f]
        const arch = f===0 ? -.011 : .002 + .001*f
        const base = x + dx
        const tip = x + dx*1.13
        const scale = [1,1,.92,.82][f]
        tube(SKIN,[
          [base,.798,0], [base,.77,.001], [base,.76,0],
          [base+dx*.065,.731,.002], [base+dx*.073,.726,.001],
          [base+dx*.084,.72,.0004], [tip,end+.019,arch*.56],
          [tip,end+.009,arch], [tip,end+.004,arch-.0008], [tip,end,arch],
        ],[.012,.0107,.0098,.0093,.0098,.009,.0085,.008,.0067,.0008].map(r=>r*scale),10)
        oval(IVORY,tip,end+.012,arch+.0075*scale,.0056*scale,.0064,.0018,.89,10,5)
        oval(SKIN,base,.765,.006,.008,.012,.006,.985,10,5)
      }
      bone = s*9
      tube(SKIN,[
        [x-.014*s,.829,-.005], [x-.031*s,.806,-.009],
        [x-.047*s,.779,-.017], [x-.057*s,.76,-.023],
        [x-.061*s,.747,-.024], [x-.06*s,.739,-.025],
      ],[.012,.019,.015,.013,.011,.003],12)
      oval(IVORY,x-.067*s,.753,-.02,.003,.008,.005,.95,10,5)
      continue
    }
    const recording = phone && s === 1
    const clenched = recording || (!artist && !pointing)
    oval(SKIN, x, 0.808, 0, 0.043, high ? 0.057 : 0.071, 0.026, 1, limb, high ? 5 : 3)
    if (high) {
      for (let f = 0; f < 4; f++) {
        const dx = s * (f - 1.5) * 0.0185
        const length = [0.073, 0.08, 0.074, 0.056][f]
        const curl = clenched || (!artist && f !== 0 && !woman)
        const ext = 0.765 - length * (curl ? 0.5 : 1)
        tube(
          SKIN,
          [
            [x + dx, 0.799, 0],
            [x + dx, 0.76, 0.002],
            [x + dx * 1.13, (0.76 + ext) * 0.5, curl ? 0.018 : 0.005],
            [x + dx * 1.2, ext, curl ? 0.038 : 0.016],
            [x + dx * 1.22, ext + (curl ? 0.028 : -0.008), curl ? 0.041 : 0.018],
          ],
          [0.011, 0.01, 0.009, 0.0075, 0.002],
          artist ? 8 : 5,
        )
      }
      tube(
        SKIN,
        [
          [x - 0.018 * s, 0.837, 0.006],
          [x - 0.039 * s, 0.81, 0.014],
          [x - 0.045 * s, 0.789, 0.027],
          [x - 0.037 * s, 0.771, 0.039],
        ],
        [0.022, 0.016, 0.013, 0.009],
        6,
      )
    }
    if (recording && far) {
      const i=position.length/3
      for(const sign of [-1,1]){
        vertex(x-.04,.731+sign*.08,.027,DISPLAY,1)
        vertex(x+.04,.731+sign*.08,.027,DISPLAY,1)
      }
      index.push(i,i+1,i+2,i+2,i+1,i+3,i+1,i,i+2,i+1,i+2,i+3)
    } else if (recording) {
      slab(BLACK, x, 0.731, 0.027, 0.081, 0.159, 0.013, 0.005)
      slab(DISPLAY, x, 0.731, 0.034, 0.073, 0.144, 0.002, 0.001)
      if (high) oval(GLASS, x - s * 0.022, 0.674, 0.019, 0.011, 0.011, 0.004)
    }
  }
  bone = HEAD
  // The scalp is asymmetric in profile. Taper the jaw toward the chin,
  // keep cheekbones broad and recess the eyes beneath the brow.
  const face = [
    [1.547, 0.021, 0.031, 0.062, 0.46],
    [1.555, 0.041, 0.056, 0.043, 0.76],
    [1.575, 0.058, 0.072, 0.027, 0.89],
    [1.61, 0.068, 0.09, 0.006, 0.92],
    [1.64, 0.077, 0.096, 0.001, 1],
    [1.664, 0.075, 0.092, 0.001, 0.72],
    [1.684, 0.078, 0.103, 0.001, 0.98],
    [1.712, 0.079, 0.1, -0.004, 0.89],
    [1.752, 0.068, 0.086, -0.012, 0.78],
    [1.782, 0.037, 0.047, -0.012, 0.8],
  ]
  const faceIds = high ? face.map((_, i) => i) : far ? [0, 3, 6, 8] : [0, 2, 4, 6, 7, 9]
  loft(
    SKIN,
    faceIds.map((i) => face[i]),
    artist ? 32 : high ? 24 : detail,
    (p, a, j) => {
      if (cos(a) > 0) {
        const x = abs(p[0]), y = p[1]
        // Round the cheeks, then sink the sockets into the brow.
        p[2] += 0.009 * abs(sin(2 * a)) * cos(a)
        p[2] -= 0.005 * Math.exp(-(((x - 0.031) / 0.016) ** 2 + ((y - 1.663) / 0.011) ** 2))
        p[2] += 0.003 * Math.exp(-(((x - 0.039) / 0.017) ** 2 + ((y - 1.634) / 0.014) ** 2))
      }
      if (woman) p[0] *= 0.94
      if (woman || hair === 'waves') p[0] *= 1 - 0.07 * max(0, min(1, (1.63 - p[1]) / 0.06))
    },
  )
  if (!far) {
    loft(
      SKIN,
      [
        [1.61, 0.009, 0.009, 0.1, 0.48],
        [1.617, 0.017, 0.013, 0.106, 0.73],
        [1.623, 0.012, 0.015, 0.111, 1],
        [1.656, 0.009, 0.009, 0.099, 0.87],
        [1.688, 0.009, 0.007, 0.094, 0.86],
      ],
      artist ? 10 : 6,
    )
    if (high) {
      tube(
        LIP,
        [
          [-0.026, 1.592, 0.09],
          [-0.009, 1.595, 0.098],
          [0, 1.593, 0.098],
          [0.009, 1.595, 0.098],
          [0.026, 1.592, 0.09],
        ],
        [0.001, 0.0039, 0.004, 0.0039, 0.001],
      )
      tube(
        SKIN,
        [
          [-0.025, 1.59, 0.091],
          [0, 1.587, 0.098],
          [0.025, 1.59, 0.091],
        ],
        [0.001, 0.005, 0.001],
        6,
        0.66,
      )
      if (!woman && (hair === 'fade' || artist))
        loft(
          HAIR,
          [
            [1.542, 0.025, 0.037, 0.064, 0.35],
            [1.553, 0.049, 0.065, 0.046, 0.72],
            [1.573, 0.064, 0.08, 0.027, 0.96],
            [1.586, 0.07, 0.095, 0.008, 0.62],
          ],
          detail,
          (p, a, j) => {
            if (j > 1) p[1] += 0.038 * (j - 1) * sin(a) ** 2 * 0.63
          },
        )
    }
    for (let s of [-1, 1]) {
      oval(SKIN, s * 0.076, 1.634, -0.006, 0.015, 0.031, 0.019, 0.78, limb, 4)
      if (high) {
        oval(SKIN, s * 0.085, 1.634, -0.008, 0.007, 0.019, 0.012, 0.42, 6, 4)
        if (woman) oval(METAL, s * 0.081, 1.604, 0, 0.004, 0.005, 0.004)
        tube(
          HAIR,
          [
            [s * 0.009, 1.673, 0.101],
            [s * 0.028, 1.677, 0.1],
            [s * 0.044, 1.677, 0.09],
            [s * 0.06, 1.669, 0.075],
          ],
          [0.003, 0.005, 0.004, 0.001],
          5,
        )
        oval(IVORY, s * 0.031, 1.657, 0.09, 0.015, 0.005, 0.0065, 0.32, 10, 4)
        oval(GLASS, s * 0.031, 1.657, 0.096, 0.005, 0.005, 0.002, 0.86, 8, 4)
        oval(IVORY, s * 0.031 + 0.0015, 1.658, 0.098, 0.00095, 0.00095, 0.00075, 1, 5, 3)
        tube(SKIN, [
          [s * 0.011, 1.656, 0.096], [s * 0.028, 1.652, 0.095],
          [s * 0.041, 1.653, 0.092], [s * 0.049, 1.658, 0.086],
        ], [0.001, 0.0021, 0.002, 0.001], 4, 0.7)
        oval(SKIN, s * 0.012, 1.617, 0.108, 0.007, 0.005, 0.007, 0.86, 6, 4)
        oval(LIP, s * 0.01, 1.614, 0.112, 0.003, 0.0018, 0.003, 0.27, 5, 3)
        // Rim and inner fold of the helix are visible when looking past someone's shoulder.
        tube(SKIN, Array.from({ length: 10 }, (_, i) => {
          const a = i * 0.52
          return [s * (0.085 + 0.004 * sin(a)), 1.635 + 0.024 * sin(a), -0.006 + 0.015 * cos(a)]
        }), 0.0038, 5, 0.92)
        if (hair === 'bob' || hair === 'ponytail') {
          const hoop = []
          for (let k = 0; k <= 15; k++) {
            const a = k * TAU / 15
            hoop.push([s * (0.081 + 0.009 * sin(a)), 1.591 + 0.016 * cos(a), 0.014 * sin(a)])
          }
          tube(METAL, hoop, 0.00135, 4)
        }
        tube(
          HAIR,
          [
            [s * 0.015, 1.655, 0.097],
            [s * 0.028, 1.663, 0.097],
            [s * 0.047, 1.663, 0.088],
            [s * 0.056, 1.658, 0.08],
          ],
          0.0025,
          4,
          0.59,
        )
      } else oval(HAIR, s * 0.031, 1.66, 0.09, 0.017, 0.007, 0.007, 0.68, 5, 3)
    }
  }
  // Scalp hairline, then optional swept locks or a trucker cap.
  const cap = artist || hair === 'cap' || hair === 'reverse'
  const curls = hair === 'waves' || hair === 'locks'
  const lift = curls ? 0.014 : woman ? 0.009 : 0.001
  loft(
    HAIR,
    [
      [1.64, 0.077, 0.112, -0.007, 0.63],
      [1.7, 0.085 + lift, 0.11 + lift, -0.008, 1],
      [1.745, 0.082 + lift, 0.1 + lift, -0.012, 1],
      [1.78 + lift, 0.054, 0.069, -0.009, 0.9],
      [1.793 + lift, 0.002, 0.002, -0.009, 0.75],
    ],
    artist ? 24 : detail,
    (p, a, j) => {
      const l = cos(a)
      if (j === 0) {
        p[1] += 0.071 * l + max(0, l) * 0.008 * sin(5 * a)
        p[2] += 0.004 * l - 0.028 * min(0, l)
      } else if (j === 1) p[1] += 0.032 * l
      if (curls) p[1] += 0.01 * sin(13 * a + j * 2)
    },
  )
  if (cap) {
    const sign = hair === 'cap' ? 1 : -1
    loft(
      CAP,
      [
        [1.694, 0.087, 0.112, -0.012, 0.52],
        [1.701, 0.091, 0.117, -0.012, 1],
        [1.751, 0.091, 0.112, -0.012, 1],
        [1.785, 0.072, 0.09, -0.01, 1],
        [1.8, 0.009, 0.012, 0, 0.88],
      ],
      artist ? 24 : detail,
    )
    // A curved, stitched bill casts a narrow profile rather than a flat disk.
    loft(CAP, [
      [1.691, 0.084, 0.079, sign * 0.11 - 0.008, 0.4],
      [1.694, 0.088, 0.086, sign * 0.11 - 0.008, 0.73],
      [1.699, 0.088, 0.086, sign * 0.11 - 0.008, 1],
      [1.702, 0.068, 0.066, sign * 0.11 - 0.008, 1],
      [1.702, 0, 0, sign * 0.11 - 0.008, 0.92],
    ], detail, (p) => {
      p[1] += 0.009 - 2.55 * p[0] ** 2 - 0.064 * p[2] * sign
    })
    if (high) {
      oval(CAP, 0, 1.8, 0, 0.009, 0.005, 0.009, 0.98)
      loft(
        BLACK,
        [
          [1.696, 0.091, 0.118, -0.012, 0.44],
          [1.705, 0.092, 0.119, -0.012, 0.88],
        ],
        detail,
      )
      for (let j = 0; j < 6; j++) {
        const a = (j + .5) * PI / 3
        tube(CAP, [
          [0.092 * sin(a), 1.704, 0.118 * cos(a) - .012],
          [0.092 * sin(a), 1.751, 0.113 * cos(a) - .012],
          [0.073 * sin(a), 1.785, 0.091 * cos(a) - .01],
          [0, 1.802, 0],
        ], 0.0017, 4, 0.72)
      }
      if (sign < 0) {
        oval(BLACK, 0, 1.721, 0.103, 0.04, 0.017, 0.004, 0.41)
        tube(CAP, [[-.04,1.707,.096],[0,1.707,.109],[.04,1.707,.096]], .006, 5)
        for (let k = -2; k <= 2; k++)
          oval(METAL, k * 0.009, 1.707, .115 - .0014 * abs(k), .0019,.0019,.0013, .55, 5, 3)
      }
      // Embroidered two-bar peak.
      for (const k of [-1,1])
        tube(IVORY, [[k*.022,1.735,sign*.111-.012],[k*.011,1.76,sign*.111-.012],[0,1.735,sign*.115-.012]],.0025,5,.81)
    }
  }
  if (curls && high) {
    for (let i = 0; i < 15; i++) {
      const a = (TAU * i) / 15
      oval(
        HAIR,
        0.082 * sin(a),
        1.721 + 0.023 * sin(7 * a) - 0.017 * cos(a),
        0.103 * cos(a) - 0.009,
        0.028,
        0.032,
        0.032,
        0.92,
        6,
        4,
      )
    }
  }
  if (woman) {
    if (far && hair==='ponytail') {
      tube(HAIR,[[0,1.74,-.085],[.012,1.66,-.184],[.048,1.414,-.161]],[.045,.053,.021],4)
    } else if (hair === 'ponytail') {
      oval(HAIR, 0, 1.736, -0.124, 0.044, 0.044, 0.047, 0.88)
      tube(
        HAIR,
        [
          [0, 1.735, -0.119],
          [0, 1.728, -0.165],
          [0.02, 1.64, -0.19],
          [0.037, 1.527, -0.178],
          [0.049, 1.429, -0.163],
          [0.068, 1.39, -0.171],
        ],
        [0.027, 0.044, 0.054, 0.041, 0.022, 0.001],
        limb,
      )
    } else {
      const length = hair === 'bob' ? 0.21 : hair === 'locks' ? 0.44 : 0.54
      const count = high ? 19 : far ? 3 : 9
      for (let i = 0; i < count; i++) {
        const a = 1.94 * (i / (count - 1) - 0.5)
        const x = sin(a) * 0.084,
          z = -0.097 * cos(a) - 0.018,
          end = 1.719 - length + 0.079 * sin(a) ** 2 + 0.027 * cos(5 * i)
        const k = high ? 0.024 : far ? 0.069 : 0.047
        const strand = [
          [x * 0.57, 1.762, z * 0.58],
          [x, 1.7, z],
          [x * 1.07, 1.58, z * 1.08],
          [x * 1.26, 1.485, z * 1.23 - 0.015],
          [x * 1.47, end + 0.062, z * 1.39 - 0.034],
          [x * 1.36 + 0.02 * sin(i), end, z * 1.51 - 0.028],
        ]
        if (hair === 'bob') strand.splice(3, 1)
        if (hair === 'locks') strand.forEach((p, n) => (p[0] += 0.018 * sin(n * 4 + i)))
        const rad = (hair === 'bob' ? [0.72, 1, 1, 0.68, 0.08] : [0.72, 1, 1, 1.12, 0.71, 0.04]).map(
          (s) => s * k,
        )
        if(far)tube(HAIR,[strand[0],strand[2],strand.at(-2),strand.at(-1)],
          [k*.76,k,k*.9,k*.09],4,.81+.14*cos(i))
        else tube(HAIR, strand, rad, high ? 6 : 4, 0.8 + 0.17 * cos(i))
      }
    }
  }
  if (high && !cap) {
    // Wisps break the smooth silhouette around temples and crown.
    for (let j = 0; j < (woman ? 17 : 11); j++) {
      const a = j * 2.39996
      const x = sin(a), z = cos(a)
      const len = (woman ? .046 : .021) * (1 + .43 * sin(j * 2.1))
      const dx = .006 * sin(j * 5)
      tube(HAIR, [
        [x * .036, 1.778 + lift, z * .054 - .009],
        [x * (.068 + lift), 1.772 + lift + dx, z * (.085 + lift) - .009],
        [x * (.084 + lift) + dx, 1.738 + .013 * z, z * (.105 + lift) - .009],
        [x * (.092 + lift), 1.716 + .022 * z - len, z * (.114 + lift) - .01],
      ], [.003,.006,.0045,.0004],4,.92)
    }
    if (woman) for (const sign of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const side = sign * (.079 + .004 * j)
        const len = hair === 'long' ? .257 : .137
        tube(HAIR, [
          [side * .73,1.758,.048], [side,1.701,.043],
          [side * .94,1.635,.04 + j*.008], [side * 1.12,1.584,.029 + j*.009],
          [side * 1.32,1.59 - len*.74,.046 + j*.022], [side * 1.44,1.59-len+j*.017,.071+j*.021]
        ], [.012,.015,.009,.006,.004,.0007],5,.97-.1*j)
      }
    }
  }
  if (artist) {
    // Closed-back cans and tinted glasses on the DJ.
    const arch = []
    for (let j = 0; j <= 24; j++) {
      const a = (j / 24 - 0.5) * PI
      arch.push([0.109 * sin(a), 1.657 + 0.16 * cos(a), -0.007])
    }
    tube(BLACK, arch, 0.012, 12)
    tube(
      METAL,
      arch.map(([x, y, z]) => [x, y + 0.006, z + 0.007]),
      0.003,
      6,
    )
    for (let s of [-1, 1]) {
      oval(BLACK, 0.096 * s, 1.642, -0.005, 0.029, 0.066, 0.055, 0.91, 20, 10)
      oval(METAL, 0.117 * s, 1.642, -0.005, 0.015, 0.054, 0.047, 0.83, 20, 10)
      oval(BLACK, 0.126 * s, 1.642, -0.005, 0.014, 0.048, 0.042, 0.91, 20, 10)
      tube(
        IVORY,
        [
          [0.14 * s, 1.631, -0.012],
          [0.14 * s, 1.655, 0.002],
          [0.14 * s, 1.631, 0.012],
        ],
        0.0025,
      )
      for (let i = 0; i < 5; i++) {
        tube(BLACK, [[s*.104,1.68+i*.008,-.014],[s*.112,1.68+i*.008,.004]],.0028,5)
      }
      tube(METAL, [[s*.112,1.702,-.022],[s*.123,1.676,-.029],[s*.135,1.643,-.029]],.004,6)
      oval(GLASS, 0.036 * s, 1.655, 0.1, 0.036, 0.024, 0.009, 0.96, 20, 8)
      tube(
        BLACK,
        [
          [0, 1.667, 0.111],
          [s * 0.043, 1.678, 0.106],
          [s * 0.074, 1.671, 0.092],
          [s * 0.082, 1.659, 0],
        ],
        0.005,
        7,
      )
    }
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('aPatch', new THREE.Float32BufferAttribute(surface, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  g.userData.pivot = sx
  return g
}

// Generate a small one-channel ink atlas. All marks are drawn from strokes
// here, so clothing prints remain available without a font or asset server.
function makePrints() {
  const size = 512,
    data = new Uint8Array(size * size)
  let ox = 0,
    oy = 0
  function point(x, y, r) {
    x += ox
    y += oy
    for (let ix = Math.floor(x - r); ix <= x + r; ix++)
      for (let iy = Math.floor(y - r); iy <= y + r; iy++)
        if ((ix - x) ** 2 + (iy - y) ** 2 <= r * r) data[ix + iy * size] = 255
  }
  function path(pts, r) {
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i - 1],
        [x2, y2] = pts[i],
        n = Math.ceil(Math.hypot(x2 - x, y2 - y) * 1.4)
      for (let j = 0; j <= n; j++) point(x + ((x2 - x) * j) / n, y + ((y2 - y) * j) / n, r)
    }
  }
  function oval(x, y, w, h, r) {
    path(
      Array.from({ length: 75 }, (_, i) => [x + cos((TAU * i) / 74) * w, y + sin((TAU * i) / 74) * h]),
      r,
    )
  }
  const strokes = {
    A: ['002640', '1131'],
    C: ['451606001040'],
    D: ['00062644422000'],
    E: ['46060040', '0333'],
    I: ['0646', '2620', '0040'],
    L: ['060040'],
    M: ['0006234640'],
    O: ['100105163645413010'],
    S: ['4506040343400001'],
    T: ['0646', '2620'],
    U: ['060110304146'],
    W: ['0601234146'],
    2: ['050616364544020040'],
    5: ['4606034341301001'],
  }
  function lettering(word, y, left, width, h, r) {
    const dx = width / word.length
    Array.from(word).forEach((letter, i) => {
      for (const str of strokes[letter] ?? []) {
        const pts = str
          .match(/../g)
          .map(([a, b]) => [left + dx * (i + 0.17 + 0.165 * +a), y + (h * +b) / 6])
        path(pts, r)
      }
    })
  }
  function star(x, y, r) {
    const pts = []
    for (let i = 0; i <= 10; i++) {
      const rr = i % 2 ? r * 0.43 : r
      pts.push([x + sin(PI * 0.2 * i) * rr, y + cos(PI * 0.2 * i) * rr])
    }
    path(pts, 1.7)
  }
  // First tile reserved for the DJ's original, full-color Two Dimes insignia.
  ox = 256
  lettering('25', 54, 43, 170, 126, 8.3)
  lettering('TIDE', 202, 64, 128, 26, 3.6)
  path(
    [
      [60, 33],
      [196, 33],
    ],
    2.3,
  )
  ox = 0
  oy = 256
  oval(128, 128, 94, 94, 4)
  oval(128, 128, 82, 82, 1.7)
  lettering('AL', 95, 69, 118, 67, 6)
  star(128, 190, 12)
  star(128, 68, 12)
  ox = 256
  for (let i = 0; i < 6; i++) {
    const f = i * 6
    path(
      [
        [30 + f, 43 + f],
        [176 - f, 43 + f],
        [222 - f, 136],
        [176 - f, 222 - f],
        [30 + f, 222 - f],
        [88 + f, 136],
        [30 + f, 43 + f],
      ],
      1.8,
    )
  }
  star(143, 136, 31)
  let seed = 713
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    if (data[i]) data[i] = seed % 15 === 0 ? 0 : 154 + (seed % 101)
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

const spotLimit = 6
const vertexShader = /* glsl */ `
attribute vec3 aPatch;
attribute float altitude;
attribute vec4 sidestep;
attribute vec4 place, shape, shirt, denim, dance, leftArm, rightArm, motion;
uniform vec3 wash, fill;
uniform int spotCount;
uniform vec4 followOrigin[${spotLimit}], followAxis[${spotLimit}];
uniform vec3 followFlux[${spotLimit}];
uniform float flood;
uniform bool djLive;
uniform mat4 djBones[6];
uniform float pulse, power, clockT;
varying vec3 litColor;
varying vec2 displayUV;
varying float monitor;
varying vec4 printUV;
varying vec3 ink;
varying vec4 localPatch;
varying vec4 surfaceDir;
varying vec4 toLens;
#include <common>
#include <fog_pars_vertex>

mat2 turn(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, s, -s, c);
}
void main(){
  vec3 p = position, n = normal;
  float joint=abs(aPatch.x), side=sign(aPatch.x), mat=aPatch.y;
  bool artist = shape.w > 2.;
  float hair = artist ? .03 : shape.w;
  float seed=denim.w;
  // Small differences in shoulder fit, torso depth and cranial proportions
  // keep guests in the same outfit from repeating the exact same silhouette.
  if (!artist) {
    if (joint==3.) {
      p.x*=1.+.069*sin(seed*3.04);
      p.z*=1.+.065*cos(seed*2.74);
      if (mat==3.) {
        float loose=1.-smoothstep(1.38,1.73,p.y);
        p.x+=loose*.025*sin(seed+clockT*3.8+position.y*7.);
        p.z+=loose*.012*cos(seed-clockT*2.2+position.y*11.);
        p.y-=loose*.064*cos(seed*4.4);
      }
    }
    if (joint==0. && p.y>.84 && p.y<1.52) {
      float weight=smoothstep(.84,1.16,p.y)*(1.-smoothstep(1.19,1.49,p.y));
      p.z+=weight*.039*(.32+sin(seed*3.))*(.5+.5*sign(p.z));
      p.x*=1.+weight*(.048+.11*sin(seed*3.));
    }
  }
  // Segment rotations are evaluated in local space from wrist to shoulder.
  if(joint==3.){
    if (!artist && (mat==6. || mat==12.) && abs(position.y-1.657)<.008) {
      // The lids close on separate cadences, independently of looking around.
      float blink=1.-smoothstep(.006,.021,abs(fract(clockT*(.204+.018*seed)+seed)-.5));
      p.y=mix(p.y,1.657,blink);
      p.z-=.011*blink;
    }
    vec3 base=vec3(0.,1.535,0.);
    float k=clamp((p.y-1.305)*4.25,0.,1.);
    p-=base;
    mat2 nod=turn(k*dance.w), gaze=turn(k*dance.z);
    p.yz=nod*p.yz; n.yz=nod*n.yz;
    p.xz=gaze*p.xz; n.xz=gaze*n.xz;
    p+=base;
  } else if (artist && djLive && joint>0.) {
    if(joint>=6.){
      float flex=side<0.?motion.x:motion.z;
      if(joint==9.){
        // Oppose the thumb to the index pad on the active encoder.
        float tip=smoothstep(.79,.85,1.6-p.y);
        p.x+=side*tip*flex*.018;
        p.y-=tip*flex*.014;
        p.z-=tip*flex*.006;
      } else {
        // Hinge the interphalangeal joints before the base knuckle.
        float digit=joint-6.;
        float distal=.700+.012*digit;
        mat2 dip=turn(flex*.59*(1.-smoothstep(distal-.005,distal+.003,p.y)));
        p.yz=dip*(p.yz-vec2(distal,.0015))+vec2(distal,.0015);
        n.yz=dip*n.yz;
        mat2 pip=turn(flex*(1.36+.15*digit)*(1.-smoothstep(.719,.732,p.y)));
        p.yz=pip*(p.yz-vec2(.726,.001))+vec2(.726,.001);
        n.yz=pip*n.yz;
        mat2 base=turn(-flex*.32*(1.-smoothstep(.753,.776,p.y)));
        p.yz=base*(p.yz-vec2(.76,0.))+vec2(.76,0.);
        n.yz=base*n.yz;
      }
    }
    int arm=side<0.?0:3;
    mat4 bone=djBones[arm+(joint==1.?0:joint==2.?1:2)];
    if(mat==0. && (joint==4. || joint==2.) && p.y>.810 && p.y<.865){
      float w=smoothstep(.810,.865,p.y);
      bone=djBones[arm+1]*w+djBones[arm+2]*(1.-w);
    }
    p=(bone*vec4(p,1.)).xyz;
    n=mat3(bone)*n;
  } else if (joint>0.){
    vec4 pose=side<0.?leftArm:rightArm;
    p.x-=side*shirt.w;
    if(joint>3.){
      if (artist) {
        float flex=side<0.?motion.x:motion.z;
        float knuckle=smoothstep(0.,.044,.765-p.y);
        float finger=smoothstep(-.023,.011,p.x*side);
        float curl=knuckle*flex*(.18+.82*finger);
        mat2 grip=turn(-curl);
        p.yz=grip*(p.yz-vec2(.765,0.))+vec2(.765,0.);
        n.yz=grip*n.yz;
        mat2 roll=turn(side*(flex-.45)*.35);
        p.xy=roll*(p.xy-vec2(0.,.851))+vec2(0.,.851);
        n.xy=roll*n.xy;
      } else if (side<0.) {
        float twist=side*.11*sin(seed+pose.x*2.2);
        mat2 roll=turn(twist);
        p.xy=roll*(p.xy-vec2(0.,.851))+vec2(0.,.851);
        n.xy=roll*n.xy;
      }
      mat2 wrist=turn(pose.w);
      p.y-=.851; p.yz=wrist*p.yz; p.y+=.851; n.yz=wrist*n.yz;
    }
    if(joint>=2.){
      mat2 elbow=turn(-pose.y);
      p.y-=1.13; p.yz=elbow*p.yz; p.y+=1.13; n.yz=elbow*n.yz;
    }
    mat2 pitch=turn(-pose.x);
    p.y-=1.442;
    if (artist) {
      // Articulated shoulder yaw puts the forearm in the plane of the chosen control.
      mat2 aim=turn(pose.z);
      p.yz=pitch*p.yz; n.yz=pitch*n.yz;
      p.xz=aim*p.xz; n.xz=aim*n.xz;
    } else {
      mat2 spread=turn(pose.z*side);
      p.xy=spread*p.xy; n.xy=spread*n.xy;
      p.yz=pitch*p.yz; n.yz=pitch*n.yz;
    }
    p.y+=1.442; p.x+=side*shirt.w;
  }
  float upper=joint==0.?smoothstep(.15,1.18,position.y):1.;
  if(!artist) {
    // Absorb the downbeat with flexed knees and rock onto alternate toes.
    // The shoulder rotation follows the ribcage even when an arm is lowered.
    if(joint==0. && position.y<.94){
      float leg=sign(p.x);
      float foot=leg*(1.-smoothstep(.1,.94,position.y));
      float knee=sin(p.y*3.34);
      float weight=max(0.,(motion.w-3.*step(1.,motion.w))*leg);
      p.y+=weight*.059*(1.-smoothstep(.09,.73,position.y))*(1.-smoothstep(.02,.19,p.z));
      // Flex the knees in front of planted feet, sweep the heels back
      // and point the toes down as the airborne body nears its apex.
      float up=smoothstep(.0,.19,altitude);
      float curl=(1.-smoothstep(.15,.48,position.y))*up;
      p.y+=curl*(.037-.26*p.z);
      p.z+=foot*sin(seed*5.)*.145+knee*(abs(dance.x)*1.08+weight*.053)
        +.064*knee*up-.086*curl;

      p.x+=foot*cos(seed*3.)*.054 + knee*leg*weight*.024;
    }
    float rib=joint==0.?smoothstep(.79,1.43,position.y):1.;
    mat2 shoulder=turn(motion.x*rib), tilt=turn(motion.y*rib), lean=turn(motion.z*rib);
    if(joint==3. && mat==3.)p.y+=smoothstep(0.,.23,altitude)*.042*(1.-smoothstep(1.37,1.69,p.y));
    p.y-=.99;
    p.xz=shoulder*p.xz; n.xz=shoulder*n.xz;
    p.xy=tilt*p.xy; n.xy=tilt*n.xy;
    p.yz=lean*p.yz; n.yz=lean*n.yz;
    p.y+=.99;
    p.z+=upper*(seed*.017-.018);
  } else {
    p.z+=motion.y*(joint==0.?smoothstep(.94,1.44,position.y):1.);
  }
  p.y+=dance.x*upper;
  p.x+=dance.y*upper;
  if(mat==1. || mat==2. || mat==11.){
    float wrinkle=sin(position.y*47.+position.x*18.+seed*3.);
    n.z+=.095*wrinkle;
    n.y+=.069*cos(position.x*44.-position.y*9.+seed)*wrinkle;
  }
  n/=vec3(shape.x,shape.y,shape.x);
  n*=inversesqrt(max(dot(n,n),.0001));

  p*=vec3(shape.x,shape.y,shape.x);
  mat2 facing=turn(place.w);
  p.xz=facing*p.xz; n.xz=facing*n.xz;
  // The trailing foot plants as the other passes it. sidestep.xy is the
  // step direction in world space, independent of the dancer's orientation.
  if(joint==0. && position.y<.91 && sidestep.w>.001){
    float gait=sign(position.x)*(1.-smoothstep(.10,.86,position.y));
    p.xz+=sidestep.xy*(.091*sin(sidestep.z)*gait);
    p.y+=.087*sidestep.w*max(0.,gait*cos(sidestep.z));
  }
  p+=place.xyz;
  vec3 viewDir=normalize(cameraPosition-p);
  localPatch=vec4(position,mat);
  surfaceDir=vec4(n,seed);
  toLens=vec4(cameraPosition-p,artist?1.:0.);
  vec3 keyDir=normalize(vec3(-p.x*.5,5.,-14.-p.z));
  vec3 fillDir=normalize(vec3(sin(.91*clockT+seed)*.62,.48,1.));
  float dotL=dot(n,keyDir);
  float rim=pow(1.-clamp(dot(n,viewDir),0.,1.),3.);
  float high=pow(max(0.,dot(n,normalize(keyDir+viewDir))),14.);
  float skin=shape.z;
  vec3 flesh=mix(vec3(.106,.041,.024),vec3(.78,.433,.287),skin);
  vec3 albedo=flesh;
  float gloss=.19;
  if(mat==1. || mat==11.){
    albedo=shirt.rgb;
    gloss=.035;
    if(mat==1. && !artist && seed>4.6){
      float stripe=fract((position.y+position.x*.16)*7.5);
      albedo=mix(albedo,vec3(.4,.44,.46),.22*step(.76,stripe));
    }
  } else if(mat==2.){albedo=denim.rgb;gloss=.018;}
  else if(mat==3.){albedo=mix(vec3(.013,.008,.006),vec3(.62,.376,.168),hair*hair);gloss=.21;}
  else if(mat==4.){albedo=vec3(.012);gloss=.18;}
  else if(mat==5.){albedo=vec3(.69,.51,.29);gloss=1.5;}
  else if(mat==6. && artist && joint>4.){albedo=flesh*vec3(1.09,1.1,1.18);gloss=.31;}
  else if(mat==6.){albedo=vec3(.73,.717,.694);gloss=.07;}
  else if(mat==7.){albedo=vec3(1.,.095,.22);gloss=.4;}
  else if(mat==8.){albedo=vec3(.008);}
  else if(mat==9.){albedo=flesh*vec3(.66,.34,.38);}
  else if(mat==10.){albedo=artist?vec3(.019):mix(denim.rgb,vec3(.8),step(3.8,seed)); gloss=.058;}
  else if(mat==12.){albedo=vec3(.004,.007,.014);gloss=.77;}
  // Wrapped key light and a grazing backlight keep silhouettes separated.
  float level=.38+.62*smoothstep(.23,1.75,position.y);
  float sideLight=max(0.,dot(n,fillDir)*.75+.25);
  float glint=pow(max(0.,cos(dot(p.xz,vec2(.49,.29))-clockT*1.89)),15.);
  float arc=max(0.,dot(n,normalize(vec3(.48*sin(clockT*.94),.72,-.6))));
  float hotSpot=.47+.53*pow(.5+.5*cos(p.x*.87+p.z*.58-clockT*2.73),3.);
  vec3 key=wash*(power*(.56+.18*pulse)*hotSpot);
  vec3 bounce=fill*(power*(.11+.15*pulse));
  vec3 ambient=mix(vec3(.023,.013,.033),vec3(.079,.063,.093),n.y*.5+.5);
  // House practicals catch crowns and shoulders. A moving pool of wash runs
  // across successive rows, so highlights remain in world space during turns.
  float sweep=pow(max(0.,cos(dot(p.xz,vec2(.6,-.28))+2.8*sin(clockT*.86))),16.);
  float overhead=smoothstep(-.22,1.,n.y);
  ambient+=vec3(.58,.4,.245)*(.17+.56*(1.-power))*overhead;
  ambient+=power*(.18+fill)*sweep*(.12+.65*overhead);
  vec3 light=key*max(0.,dotL*.81+.19)+bounce*sideLight+ambient;
  vec3 spec=key*(high+.83*rim*max(0.,dotL+.32))+bounce*rim*sideLight;
  light+=(wash+.16)*arc*glint*power*.54;
  spec+=power*rim*arc*(wash+.26)*(.39+2.8*glint);
  if(artist){
    // Console screens kick a cyan edge onto the hands and underside of the chin.
    vec3 deck=vec3(.07,2.345,-12.68)-p;
    float nearPanel=max(0.,dot(n,normalize(deck))+.32)/(1.+8.*dot(deck,deck));
    light+=vec3(.18,.143,.119)+fill*(.33*sideLight)+vec3(.048,.13,.18)*max(0.,-n.y);
    light+=vec3(.09,.43,.78)*nearPanel;
    light+=vec3(.69,.47,.35)*max(0.,dot(n,normalize(vec3(-.57,.5,.9))));
    spec+=key*rim*.73+vec3(.04,.21,.33)*nearPanel;
    spec+=vec3(.25,.21,.19)*pow(max(0.,dot(n,normalize(viewDir+vec3(.4,1.,.3)))),14.);
  }
  // Follow the actual moving heads above FOH and the crowd. Falloff matches the
  // physical fixtures, with a soft cap close to their lenses on the balcony.
  for(int i=0;i<spotCount;i++) {
    vec3 toSpot=followOrigin[i].xyz-p;
    float d2=max(1.,dot(toSpot,toSpot));
    vec3 dir=toSpot*inversesqrt(d2);
    float aperture=dot(dir,followAxis[i].xyz);
    float edge=smoothstep(followOrigin[i].w,followAxis[i].w,aperture);
    vec3 lit=min(vec3(3.2),followFlux[i]*(edge/d2));
    light+=lit*(.13+.87*max(0.,dot(n,dir)));
    spec+=lit*rim*.46;
  }
  light+=vec3(flood*(.52+.7*overhead));
  litColor=(albedo*light+spec*(.072+gloss)+key*rim*max(0.,dotL+.22)*.23)*aPatch.z*level;
  // Expose for the LED wall. People between the lens and the screen
  // fall into shadow, except the light wrapping around their shoulders.
  if(!artist) {
    float backlit=smoothstep(-.28,.67,-dot(viewDir,keyDir));
    float art=pow(max(0.,1.-abs(dot(n,viewDir))),2.);
    float occl=mix(1.,.34+.09*max(0.,n.y),backlit*power);
    litColor*=occl;
    litColor+=power*(wash+.035)*max(0.,dotL+.14)*art*(.25+.37*glint);
  }
  // LED spill from raised phones and the nearest bar. Keep the floor
  // darker than the shoulders, especially when the rig is blacked out.
  float bar=max(smoothstep(7.2,11.9,abs(p.x)),smoothstep(12.2,20.4,p.z));
  litColor+=albedo*bar*vec3(.24,.073,.018)*level*
    (.37+max(dot(n,normalize(vec3(sign(p.x),.4,.5))),0.));
  if(!artist){
    float spill=.13*max(0.,sin(denim.w*5.67))+.87*step(1.,motion.w);
    float face=pow(max(0.,normal.z),3.)*smoothstep(1.5,1.61,position.y);
    litColor+=albedo*vec3(.105,.213,.383)*spill*face;
  }
  if(artist && mat==0. && joint!=0.){
    // Local skin response at the wrist and sleeve. Soft contact coloration
    // prevents loss of knuckle detail in the console backlight.
    float contact=1.-smoothstep(2.345,2.403,p.y);
    float cuff=joint==1.?smoothstep(1.175,1.255,position.y):0.;
    litColor*=vec3(.76,.69,.64)*(1.-.43*cuff-.29*contact);
  }
  if(artist && mat==5.)litColor*=.66;
  if(mat==7.)litColor+=vec3(.111,.001,.018);
  monitor=mat==8.?1.:0.;
  float design=artist?0.:1.+floor(mod(seed*3.2,3.));
  float part=(mat==1. && (artist || seed<3.2))?1.:0.;
  vec2 decal=vec2(.5-position.x*3.57,.5+(position.y-1.277)*2.99);
  printUV=vec4(decal,position.z,part*(design+1.));
  ink=(dot(shirt.rgb,vec3(.33))>.38?vec3(.013,.018,.029):vec3(.73,.64,.52))*light*level*aPatch.z;
  displayUV=(position.xy-vec2(shirt.w,.731))/vec2(.073,.144);
  vec4 mvPosition=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}
`
const fragmentShader = /* glsl */ `
varying vec3 litColor;
varying vec2 displayUV;
varying float monitor;
varying vec4 printUV;
varying vec3 ink;
varying vec4 localPatch;
varying vec4 surfaceDir;
varying vec4 toLens;
uniform sampler2D prints,shirtBadge;
uniform vec3 wash,fill;
uniform float pulse, power, clockT;
#include <common>
#include <fog_pars_fragment>

// Textile and skin response stay attached to the undeformed surface.
// Keep the expensive high-frequency terms on the nearest people only.
float fleck(vec3 q) {
  vec3 h=fract(q*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
vec3 detailColor(vec3 color) {
  vec3 r=localPatch.xyz;
  float mat=floor(localPatch.w+.5);
  float seed=surfaceDir.w;
  float fade=1.-smoothstep(2.1,6.2,length(toLens.xyz));
  if(fade<=.001) return color;
  vec3 n=surfaceDir.xyz*inversesqrt(max(.0001,dot(surfaceDir.xyz,surfaceDir.xyz)));
  vec3 v=normalize(toLens.xyz);
  float facing=max(0.,dot(n,v));
  float edge=pow(1.-min(1.,facing),3.);
  vec3 spill=mix(fill,wash,.61);
  vec3 key=normalize(vec3(.23,.47,-1.));
  float arc=max(0.,dot(n,key));
  float lit=power*(.54+.46*pulse);
  float texel=fleck(floor(r*710.));
  float micro=fade*(texel-.5);
  vec3 c=color;
  if (mat==1. || mat==11. || mat==2. || mat==10.) {
    // Webbing, fine ribbing, seams, and slanted compression folds above the hips.
    float waist=1.-smoothstep(.02,.39,abs(r.y-1.014));
    float theta=atan(r.x,r.z+.0001);
    float phase=theta*7.+seed*5.+.79*sin(theta*4.+r.y*5.);
    float ridges=sin(phase+3.*r.y+sin(24.*r.y+phase*.76));
    float band=r.y*119.+r.x*26.+sin(r.x*27.+seed)*1.74;
    float pleat=sin(band+.7*sin(phase*1.5))*.62+cos(band*.52)*.38;
    float knit=sin((r.x+r.z*.72)*1357.)*sin(r.y*904.);
    float folds=(.14+.14*waist)*ridges+.21*waist*pleat;
    if (mat==10.) folds*=.24;
    if (mat==2.) folds*=.53;
    c*=1.+folds+.22*micro+.068*knit*fade;
    c+=(spill*lit+.018)*(.025+.06*arc)*edge*(.79+.21*ridges);
    if(mat==1.) {
      float seam=1.-smoothstep(.0008,.0026,abs(r.y-.904-.006*sin(r.x*18.)));
      c*=1.-seam*(.31+.14*sin(r.x*1470.));
    }
  } else if(mat==3.) {
    // Fibres follow the parting at the crown and fan out at shoulder level.
    float angle=atan(r.x,r.z+.009);
    float lock=angle*18.+sin(21.*r.y+angle*4.+seed)*.68;
    float strand=sin(lock*8.3+.8*sin(lock*3.1)+seed);
    float broad=sin(lock+.8*cos(20.*r.y+angle*2.));
    float sheen=pow(max(0.,1.-abs(n.y-.37)),5.);
    c*=.91+.22*broad+.12*strand+.17*micro;
    c+=(.018+spill*.19*lit)*(sheen*.52+edge*arc)*(.71+.23*broad+.17*strand);
  } else if(mat==0. || mat==9.){
    float ear=smoothstep(.065,.081,abs(r.x))*(1.-smoothstep(.025,.051,abs(r.y-1.635)));
    float hand=step(abs(r.y-.77),.08)*step(.135,abs(r.x));
    float sss=.033+.061*ear+.042*hand;
    c+=vec3(1.,.17,.085)*sss*(.3+lit)*edge*max(.15,arc);
    float shine=pow(max(dot(n,normalize(v+key)),0.),43.);
    c+=lit*(.11+spill*.09)*shine*(.75+micro*.5);
    float warmth=.14*max(0.,n.y+.3);
    c*=vec3(1.+warmth,1.+.26*warmth,1.-.23*warmth)*(1.+.082*micro);
    if(r.y>1.545 && r.y<1.613 && r.z>.05){
      // Shadow from the nose, the philtrum and the underside of the lower lip.
      vec2 shade=(vec2(r.x,r.y)-vec2(0.,1.605))*vec2(44.,97.);
      c*=1.-.28*(1.-smoothstep(.1,1.,length(shade)));
      c*=1.-.21*(1.-smoothstep(.001,.007,abs(r.y-1.581)))*(1.-smoothstep(.012,.03,abs(r.x)));
    }
    if(r.y>1.55 && r.y<1.69 && r.z>.048 && abs(r.x)<.074) {
      vec2 eye=(vec2(abs(r.x),r.y)-vec2(.032,1.657))*vec2(42.,73.);
      float socket=1.-smoothstep(.46,1.33,length(eye));
      float cheek=1.-smoothstep(.18,1.,length((eye-vec2(.32,-1.7))*.89));
      c*=1.-socket*.44;
      c*=mix(vec3(1.),vec3(1.08,.88,.91),cheek);
    }
  } else if(mat==12. || mat==5.){
    // Hard reflections on tinted lenses, watch glass, chains and earrings.
    vec3 q=reflect(-v,n);
    float strip=pow(max(0.,1.-abs(q.y-.26-.16*q.x)),15.);
    c+=lit*(.25+fill*.38)*strip;
    c+=lit*(.28+wash*.5)*pow(max(0.,dot(q,key)),80.);
  }
  return mix(color,c,fade);
}
void main(){
  vec3 c=litColor;
  if(printUV.w>.5 && printUV.z<-.044 && max(abs(printUV.x-.5),abs(printUV.y-.5))<.485){
    float design=floor(printUV.w-.5);
    vec2 tile=vec2(mod(design,2.),floor(design*.5));
    if (design < .5) {
      // Match the physical ratio of the fabric patch to the supplied round logo.
      vec2 uv=(printUV.xy-.5)*vec2(1.075,1.341)+.5;
      vec4 badge=texture2D(shirtBadge,uv);
      if(max(abs(uv.x-.5),abs(uv.y-.5))<.5)c=mix(c,badge.rgb*ink*1.6,badge.a);
    } else {
      float mask=texture2D(prints,(tile+printUV.xy)*.5).r;
      c=mix(c,ink,mask*.88);
    }
  }
  if(monitor<.5) c=detailColor(c);
  if(monitor>.5){
    vec2 uv=displayUV;
    c=vec3(.13,.24,.45)+mix(wash,fill,uv.x+.5)*(.63+pulse);
    float ray=abs(uv.y+.19-.23*abs(uv.x)-.06*sin(clockT*2.+surfaceDir.w*3.));
    c*=.47+.38*smoothstep(-.33,-.03,uv.y);
    c+=vec3(.72,1.,1.3)*pow(max(0.,1.-ray),90.);
    if(abs(uv.x)<.37 && abs(uv.y+.047)<.112)c=.63*wash+vec3(.16,.13,.15);
    if(abs(uv.x)<.31 && abs(uv.y+.042)<.039 && fract(uv.x*17.)>.23)c=vec3(2.,2.3,2.7);
    if(uv.y>.111+.041*sin(39.*uv.x)+.026*sin(67.*uv.x))c*=.094;
    if(abs(uv.y)>.346)c=vec3(.02,.025,.03);
    if(length((uv-vec2(0.,.414))*vec2(1.,1.96))<.083)c=vec3(3.,.03,.04);
  }
  gl_FragColor=vec4(c,1.);
  #include <fog_fragment>
}
`

export function roster(slammed = false) {
  let seed = 317
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const choose = (a) => a[Math.floor(rnd() * a.length)]
  const tops = [
    0x1a191c, 0x151518, 0x21242d, 0x262430, 0x293554, 0x2e3d47, 0x8f263b, 0x8d1b25, 0x604334, 0x966462,
    0xd0c8b7, 0xf3eee2, 0xe8ded5, 0x626d8b, 0x44403d, 0x484835,
  ]
  const bottoms = [
    0x517496, 0x8496ac, 0x465371, 0x282332, 0x151922, 0x273441, 0x15151b, 0x625545, 0x39363b, 0x8c8173,
  ]
  const guests = []
  function guest(x, y, z, rot, artist = false) {
    const style = artist ? DJ : Math.floor(rnd() * DJ)
    const lady = styles[style][1] === 'tank',
      phone = styles[style][3]
    const shirt = new THREE.Color(artist ? 0x1a191d : choose(tops))
    const denim = new THREE.Color(artist ? 0x2c3344 : choose(bottoms))
    const skin = artist ? 0.77 : 0.15 + 0.85 * (1 - rnd() ** 1.83)
    const blond = (lady ? 0.39 : 0.12) > rnd() && skin > 0.42
    const rate = 0.66 + rnd() * 0.38,
      phase = TAU * rnd()
    const pose = () => {
      const high = rnd() < 0.31 + 0.28 * max(0, -z / 9)
      const mid = !high && rnd() < 0.31
      return [
        high ? 1.49 + rnd() * 1.19 : mid ? 0.38 + rnd() * 0.65 : rnd() * 0.45 - 0.19,
        high ? 0.41 + rnd() * 0.73 : mid ? 0.69 + rnd() * 0.91 : 0.19 + rnd() * 0.73,
        high ? 0.16 + rnd() * 0.42 : mid ? 0.09 + rnd() * 0.27 : 0.09 + rnd() * 0.14,
      ]
    }
    guests.push({
      x,
      y,
      z,
      rot,
      style,
      shirt,
      denim,
      skin,
      phase,
      rate,
      hair: artist ? 3 : blond ? 0.69 + rnd() * 0.3 : rnd() ** 1.51 * 0.49,
      w: artist ? 1.06 : 0.91 + rnd() * 0.22,
      h: artist ? 1 : (lady ? 0.89 : 0.945) + rnd() * 0.119,
      sl: pose(),
      sr: phone ? [1.64 + rnd() * 0.51, 0.56 + rnd() * 0.41, 0.09 + rnd() * 0.11] : pose(),
      density: rnd(),
      timing: rnd() < 0.6 ? 0.5 : 1,
    })
  }
  guest(0, 1.25, -13.3, 0, true)
  // People dance on the flat lower deck. Keep the stairs, their landings,
  // and subwoofers clear, filling right up to the central rail.
  for(let row=0;row<11;row++){
    const rowZ=pit.front+1.28+row*.688
    for(let j=0;j<23;j++){
      const x=pit.left+.57+j*.68+(row%2)*.29+(rnd()-.5)*.29
      const z=rowZ+(rnd()-.5)*.285
      if(x>pit.right-.5 || z>pit.rear-.5)continue
      if(z>pit.landing-.83&&pitStairs.some(s=>x>s.lo-.47&&x<s.hi+.47))continue
      if(Math.hypot(x+.68,z+3.86)<.91)continue
      if(rnd()<(row<6?.085:.14))continue
      const turn=rnd()<.21 ? (j%2 ? 1.05 : -1.05) : 0
      guest(x,pit.y,z,Math.atan2(x,-(z+13.3))+(rnd()-.5)*1.11+turn)
    }
  }
  // Staggered rows tighten near the rail. Leave an irregular sightline
  // from the entrance to the booth, without fencing off the floor.
  for (let row = 0; row < 20; row++) {
    const z = pit.rear + .78 + row * .665
    for (let col = 0; col < 21; col++) {
      const x = -6.58 + col * 0.638 + (row % 2) * 0.312 + 0.23 * (rnd() - 0.5)
      if (z<pit.rear+1.2 && pitStairs.some(s=>x>s.lo-.3&&x<s.hi+.3)) continue
      const lane = abs(x + 0.6 - 0.19 * sin(z * 1.19))
      if (z > .2 && z < 3.6 && lane < 0.52 + rnd() * 0.3) continue
      if (abs(x) > 5.35 && z > 3.4) continue
      if (z > 4.4 && abs(x) < 1.64 && rnd() < 0.68) continue
      if (z > 0 && rnd() < (z > 3.8 ? 0.46 : 0.245)) continue
      const turned = rnd() < (z > 0 ? 0.22 : 0.06)
      guest(
        x,
        0,
        z + (rnd() - 0.5) * 0.26,
        Math.atan2(x, -(z + 13.3)) +
          (rnd() - 0.5) * 0.84 +
          (turned ? (rnd() > 0.5 ? 1 : -1) * 1.25 : 0),
      )
    }
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 18; i++) {
      const z = -18.5 + 0.805 * i + rnd() * 0.25
      if(z>(s>0?-6.4:-4.95))continue
      const x = s * (8.21 + rnd() * 0.33)
      if (rnd() > 0.11) guest(x, 3.6, z, Math.atan2(x, -(z + 12.8)) - 0.08 * s + (rnd() - 0.5) * 0.88)
    }
  for (let i = 0; i < 16; i++) {
    const x = -6.55 + 0.854 * i + rnd() * 0.3
    if (abs(x)>2.5 && abs(x+4)>.88 && rnd() > 0.18) guest(x, 3.6, 17.56 + rnd() * 0.67, Math.atan2(x, -25) + (rnd() - 0.5) * 0.59)
  }
  for(const sign of [-1,1]){
    for(let j=0;j<8;j++){
      const x=sign*(2.86+j*.655)
      guest(x,0,20.42+rnd()*.25,(rnd()-.5)*1.5)
    }
    for(let j=0;j<18;j++){
      const x=sign*(6.87+rnd()*1.83)
      guest(x,0,.49+j*.72,Math.atan2(x,-15)+(rnd()-.5)*1.2)
    }
  }
  if (!slammed) return guests

  // Build the rush once, after the regulars. Changing the occupancy never
  // randomizes a returning guest's position, outfit or animation phase.
  const cells = new Map()
  const key = (x,y,z) => (y + 2) * 32768 + z * 128 + x
  function index(g) {
    const k = key(Math.floor(g.x), g.y, Math.floor(g.z))
    if (!cells.has(k)) cells.set(k, [])
    cells.get(k).push(g)
  }
  for (const g of guests) index(g)
  function available(x,y,z,gap) {
    if (ground(x,y,z,.285) !== y) return false
    // Leave space for stepping off a stair and walking through the door.
    if(y===0 && z>31.4 && abs(x-25)<.78)return false
    if(y===0 && abs(x)>9.65 && abs(x)<12.18 &&
      (abs(z-10)<.78 || abs(z-(x<0?3.5:1))<.78 || abs(z+6.8)<.68))return false
    if(y===3.6 && abs(x)>9.65 &&
      (abs(z-17)<.8 || abs(z+(x<0?3.5:6))<.8))return false
    if (y === 3.6 && abs(x) < 2.35 && z < 18.86) return false
    // Preserve the heads-up view at entry points, including the lens behind
    // the decks. Keep a clear line from that camera to the DJ's hands.
    for (const [,cx,cy,cz] of locations) {
      if (cy === y && (cx-x)**2 + (cz-z)**2 < (y===1.25 ? 1.05 : .76)**2) return false
    }
    if (y === 1.25 && z > -14.65 && z < -13.15 && abs(x - (z+13.3)*1.16) < .76) return false
    if (y === pit.y && z > pit.landing - .73 &&
        pitStairs.some(s => x > s.lo - .44 && x < s.hi + .44)) return false
    if (y === 0 && z < pit.rear + .7 && z > pit.rear &&
        pitStairs.some(s => x > s.lo - .38 && x < s.hi + .38)) return false
    for (let j=Math.floor(z-gap);j<=Math.floor(z+gap);j++) {
      for (let i=Math.floor(x-gap);i<=Math.floor(x+gap);i++) {
        const nearby = cells.get(key(i,y,j))
        if (nearby && nearby.some(g => (g.x-x)**2 + (g.z-z)**2 < gap*gap)) return false
      }
    }
    return true
  }
  // Jittered staggered cells with local spacing leave irregular clusters
  // around the rail and much tighter queues where the counters face out.
  const stageFacing = (x,z) => Math.atan2(x, -(z+13.3))
  function fill(y,x0,x1,z0,z1,spacing,face=stageFacing,social=false) {
    const gap = max(.424,min(.64, spacing * .81))
    for (let row=0;z0+row*spacing*.89<z1;row++) {
      for (let xx=x0+(row%2)*spacing*.5;xx<x1;xx+=spacing) {
        const x = xx + (rnd()-.5)*spacing*.25
        const z = z0 + (row*.89+(rnd()-.5)*.26)*spacing
        if (!available(x,y,z,gap)) continue
        const turn = rnd() < (social ? .4 : .12) ? (rnd()-.5)*TAU : (rnd()-.5)*1.2
        guest(x,y,z,face(x,z)+turn)
        const g = guests[guests.length-1]
        g.extra = true
        g.social = social
        if (social || (y===1.25 && abs(x)>7.1)) {
          // Conversation at the bars, and low ceilings under the VIP decks.
          if (styles[g.style][3]) g.style = g.style === 5 ? 4 : 0
          g.sl = [.12+rnd()*.44,.58+rnd()*.84,.12]
          g.sr = [.12+rnd()*.44,.58+rnd()*.84,.12]
        }
        index(g)
      }
    }
  }
  // Tightly stagger the dance floor first. Offset passes then
  // plug gaps between the regulars and the new rows, including the full
  // space behind the rail where guests used to leave an aisle.
  for(const [x,z] of [[0,0],[.25,.21],[.23,0],[0,.22]]) {
    fill(pit.y,pit.left+.395+x,pit.right-.305,pit.front+.415+z,pit.rear-.26,.483)
    fill(0,-9.61+x,9.68,pit.rear+.39+z,16.95,.519)
  }
  // The stage apron and the sightline over the CDJs remain clear.
  const danceOut = x => Math.atan2(x,8)
  fill(1.25,-7.16,7.19,-15.23,-13.41,.554,danceOut)
  for (const side of [-1,1]) {
    fill(1.25,side<0?-10.76:2.56,side<0?-2.43:10.75,-15.25,-11.54,.596,danceOut)
    fill(3.6,side<0?-11.57:8.09,side<0?-7.98:11.67,side<0?-21.48:-19.48,side<0?-3.84:-6.34,.533)
    fill(0,side<0?-11.53:9.63,side<0?-9.56:11.58,side<0?4.25:1.75,9.44,.575)
  }
  const rear = () => 0, right = () => -PI/2
  fill(0,7.89,9.53,-9.6,-6.9,.509,right,true)
  fill(0,7.93,11.6,-6.42,-1.42,.571,right,true)
  fill(0,-11.47,-9.32,-6.08,-1.52,.606,stageFacing)
  // The primary arcade spans both L-shaped counters. Wrap around the
  // short returns and carry the crowd to the side bar and washroom lobby.
  fill(0,-11.52,11.67,16.98,21.34,.552,x=>abs(x)>6.68?-Math.sign(x)*PI/2:0,true)
  fill(0,-1.64,1.7,21.5,24.4,.634,stageFacing,true)
  fill(0,10.41,11.7,21.49,24.4,.71,stageFacing,true)
  fill(0,-11.57,-10.28,21.49,24.4,.71,stageFacing,true)
  fill(0,12.43,19.4,17.5,21.24,.56,rear,true)
  fill(0,15.34,30.02,14.61,17.49,.798,stageFacing,true)
  fill(0,19.5,30.03,17.55,24.3,.705,stageFacing,true)
  // Shop aisles, check-in desks, and the concourse to the bar. Stop at
  // the front of each display table, rather than filling the staff side.
  fill(0,-11.55,12.3,24.46,28.57,.651,rear,true)
  fill(0,12.49,30.04,24.44,31.61,.723,stageFacing,true)
  fill(0,20.47,29.56,32.31,36.13,.633,stageFacing,true)
  // Both upper galleries, the upper bar, and the public seating area
  // behind it. The production deck and offices are working spaces.
  fill(3.6,-11.48,11.51,17.41,20.07,.536)
  fill(3.6,2.37,11.61,20.1,22.76,.534,rear,true)
  fill(3.6,-11.55,2.2,20.12,21.63,.604,stageFacing,true)
  fill(3.6,-11.5,2.6,22.62,31.39,.735,stageFacing,true)
  fill(3.6,11.53,14.21,19.29,25.59,.707,right,true)
  // Keep the service lane and the view over the decks clear even when
  // the house is at capacity. Place those ticket holders into natural
  // gaps on the floor and along the sides under the upper gallery. This
  // happens once at load so guests never pop away as the lens approaches.
  const lane=guests.filter(g=>g.y===1.25 && g.extra && g.x> -1.58 &&
    (g.z< -13.39 || (g.x<3.78 && g.z< -12.96)))
  function occupy(x,y,z,gap){
    if(!lane.length || !available(x,y,z,gap))return
    const g=lane.pop()
    g.x=x; g.y=y; g.z=z
    g.rot=stageFacing(x,z)+sin(g.phase)*.39
    if(y===1.25){
      g.rot+=PI
      g.sl[0]=Math.min(g.sl[0],.49)
      g.sr[0]=Math.min(g.sr[0],.49)
    }
    index(g)
  }
  for(let row=0;row<3;row++)for(const side of [-1,1])for(let i=0;i<7;i++)
    occupy(side*(8.21+.533*i+.18*(row%2)),1.25,-16.16-row*.61,.497)
  for(let row=0;row<101&&lane.length;row++)for(let col=0;col<128;col++){
    const x=-9.44+.148*col+.04*(row%3)
    occupy(x,0,16.71-row*.161,.429)
  }
  return guests
}

function batch(scene, material, geometry, capacity) {
  const attrs = {}
  for (const key of ['place', 'shape', 'shirt', 'denim', 'dance', 'leftArm', 'rightArm', 'motion']) {
    attrs[key] = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
    attrs[key].setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute(key, attrs[key])
  }
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'Dance floor • instanced silhouettes'
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  return { attrs, mesh, count: 0 }
}

function contactShadows(scene, capacity) {
  const p = new THREE.PlaneGeometry(0.98, 0.89).rotateX(-PI * 0.5)
  const m = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 vUV;
      void main(){
        vUV=(uv-.5)*2.;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vUV;
      void main(){
        float a=max(0.,1.-dot(vUV,vUV));
        gl_FragColor=vec4(0.,0.,.001,.65*a*a);
      }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const mesh = new THREE.InstancedMesh(p, m, capacity)
  mesh.frustumCulled = false
  mesh.renderOrder = -3
  mesh.count = 0
  mesh.name = 'Dance floor • contact shadows'
  scene.add(mesh)
  return mesh
}

// Two-link inverse kinematics. Solve once per hand for the current fader,
// trim knob or jog wheel. Preserve fingertip height as the DJ bends his knees.
function playDeck(attr, index, side, width, sway, bounce, lean, x, z, lift, cue, accent) {
  const fingerAngle = .84
  const dx = (x - sway) / width - side * .202
  const dz = z / width - lean
  const reach = Math.hypot(dx, dz) - .137
  const drop = 1.442 + bounce - (1.198 + lift)
  const elbow = Math.acos(THREE.MathUtils.clamp(
    (reach * reach + drop * drop - .312 ** 2 - .279 ** 2) / (2 * .312 * .279), -.995, .995,
  ))
  const shoulder = Math.atan2(reach, drop) - Math.atan2(.279 * sin(elbow), .312 + .279 * cos(elbow))
  const bearing = Math.atan2(-dx, dz)
  const wrist = shoulder + elbow - fingerAngle
  const mix = THREE.MathUtils.lerp
  attr.setXYZW(index, mix(shoulder, 2.26 + .32 * accent, cue),
    mix(elbow, .45 - .12 * accent, cue), mix(bearing, -side * (.52 + .17 * accent), cue),
    mix(wrist, -.035 + .17 * accent, cue))
}

// Only the DJ requires independent elbow poles and wrist orientation. Solve
// his six rigid transforms on the CPU, leaving every guest on the existing
// compact instance path. Coordinates here precede the figure's size and sway.
function artistRig(scene) {
  const {shadow,lobes}=handShadows(scene)
  const center=new THREE.Vector3()
  const bones = Array.from({length:6},()=>new THREE.Matrix4())
  const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3()
  const wrist = new THREE.Vector3(), fingertip = new THREE.Vector3()
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3()
  const direction = new THREE.Vector3(), pole = new THREE.Vector3()
  const euler = new THREE.Euler(0,0,0,'YXZ')
  const rest = new THREE.Matrix4()
  const mix = THREE.MathUtils.lerp
  function segment(m,start,end,pivotX,pivotY,yaw) {
    y.subVectors(start,end).normalize()
    x.set(cos(yaw),0,-sin(yaw))
    z.crossVectors(x,y).normalize()
    x.crossVectors(y,z)
    m.makeBasis(x,y,z).setPosition(start).multiply(rest.makeTranslation(-pivotX,-pivotY,0))
  }
  function reach(index,hand,g,sway,bounce,lean,phase) {
    const s=index===0 ? -1 : 1, pivotX=s*.202
    const base=index*3
    const raise=hand.raise, grip=hand.curl
    shoulder.set(pivotX,1.442,0)
    // Pitch the wrist to spread over a jog or pinch the edge of an EQ knob.
    fingertip.set((hand.x-g.x)/g.w-sway, (hand.y-g.y)/g.h-bounce, (hand.z-g.z)/g.w-lean)
    const azimuth=Math.atan2(fingertip.x-pivotX,max(.10,fingertip.z))
    const yaw=mix(.71*azimuth + hand.twist, s*.32+.23*sin(phase*.25), raise)
    const pitch=mix(-1.32+.24*grip, -2.84-.14*sin(phase*.5), raise)
    const palm=bones[base+2]
    palm.makeRotationFromEuler(euler.set(pitch,yaw,mix(s*.042,s*.27,raise)))
    // Midpoint of the index pad in the rest mesh, relative to the wrist.
    wrist.set(-.0322*s,-.160,-.019).applyMatrix4(palm)
    wrist.subVectors(fingertip,wrist)
    wrist.x=mix(wrist.x,s*(.39+.083*sin(phase*.25)),raise)
    wrist.y=mix(wrist.y,1.94+.047*sin(phase-.82),raise)
    wrist.z=mix(wrist.z,.21+.049*cos(phase*.5),raise)+.36*raise*(1-raise)
    direction.subVectors(wrist,shoulder)
    const distance=THREE.MathUtils.clamp(direction.length(),.075,.589)
    direction.normalize()
    wrist.copy(shoulder).addScaledVector(direction,distance)
    // The pole follows a slightly flared elbow. Both links keep their length,
    // even when the hand crosses the mixer's center line or stretches overhead.
    pole.set(s*(.45+.28*raise),-1,-.36)
    pole.addScaledVector(direction,-pole.dot(direction)).normalize()
    const along=(.312**2-.279**2+distance**2)/(2*distance)
    elbow.copy(shoulder).addScaledVector(direction,along)
      .addScaledVector(pole,Math.sqrt(max(0,.312**2-along**2)))
    segment(bones[base],shoulder,elbow,pivotX,1.442,.25*yaw)
    segment(bones[base+1],elbow,wrist,pivotX,1.13,.65*yaw)
    palm.setPosition(wrist).multiply(rest.makeTranslation(-pivotX,-.851,0))
    if (shadow.visible) {
      center.set(pivotX,.788,0).applyMatrix4(palm)
      const height=max(0,hand.y-2.355)
      const contact=1-THREE.MathUtils.smoothstep(height,.0,.074)
      const falloff=(1-raise)*.86
      lobes[index*2].set(hand.x,hand.z,19+11*contact,.64*contact*falloff)
      lobes[index*2+1].set((center.x+sway)*g.w+g.x,(center.z+lean)*g.w+g.z,
        8.7,.33*falloff*(1-THREE.MathUtils.smoothstep(height,.015,.125)))
    }
  }
  function perform(attrs,i,g,state,time) {
    const view=state.camera.position
    const distance=view.distanceTo(shadow.position)
    shadow.visible=distance<4 && (view.y-2.355)>distance*.17
    const live=state.performance
    const [left,right]=live.hands
    const build=state.production?.build??0, impact=state.production?.impact??0
    const raise=max(left.raise,right.raise)
    const phase=live.beat*TAU
    const attention=left.focus+right.focus
    const look=(left.focus*left.x+right.focus*right.x)/(attention+.08)
    const focus=min(1,attention)
    const practice=state.gentle ? .50 : 1
    const energy=practice*(.65+.22*build+.31*impact+.14*raise)
    const bob=sin(phase*.5-.78)
    const bounce=(.019*bob-.009*cos(phase-.6))*energy-.022+.014*raise
    const sway=.077*look+(.046*sin(time*1.25)+.015*sin(phase*.25))*energy
    const lean=.089+.052*focus+.008*bob-.043*raise+.009*sin(time*1.39)
    const gaze=mix(-.96*look+.058*sin(time*1.55),.41*sin(time*1.9),raise)
    const nod=mix(.352+.212*focus+.088*bob*energy,-.082+.089*bob,raise)
    attrs.dance.setXYZW(i,bounce,sway,gaze,nod)
    attrs.motion.setXYZW(i,left.curl,lean,right.curl,0)
    reach(0,left,g,sway,bounce,lean,phase)
    reach(1,right,g,sway,bounce,lean,phase)
  }
  return {bones,perform,shadow}
}

// A contact lobe for the finger pad and a softer shadow beneath each palm.
// The work surface is only visible from above. Fade at grazing angles where
// its raised switches and narrow fader slots would break a flat projection.
function handShadows(scene) {
  const lobes=Array.from({length:4},()=>new THREE.Vector4())
  const material=new THREE.ShaderMaterial({
    uniforms:{lobes:{value:lobes}},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 surface;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        surface=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform vec4 lobes[4];
      varying vec2 surface;
      void main(){
        float a=0.;
        for(int i=0;i<4;i++){
          vec4 l=lobes[i];
          vec2 d=(surface-l.xy)*l.z;
          float occlusion=max(0.,1.-dot(d,d));
          a+=l.w*occlusion*occlusion;
        }
        gl_FragColor=vec4(.001,.002,.004,min(.75,a));
      }`,
  })
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.61).rotateX(-PI/2),material)
  shadow.name='DJ hand contact'
  shadow.position.set(0,2.3552,-12.81)
  shadow.visible=false
  scene.add(shadow)
  return {shadow,lobes}
}

// The apex follows the kick by a fraction of a beat. Choose a height in
// metres, derive the hang time from gravity, then leave the rest of the
// beat for the push-off and landing. No state to integrate after a tab sleeps.
function reaction(out,g,drop,beatClock,bpm) {
  const smooth=THREE.MathUtils.smoothstep
  out.air=out.knees=out.hands=out.throw=0
  if(g.social || g.y===0 && g.z>16 || g.y===1.25 && abs(g.x)>7.1)return
  const front=g.y<0 || g.y===1.25
  const strength=front?1:g.y>3?.62:1-.38*smooth(g.z,1,16)
  const group=g.phase/(2*PI)
  const lag=(.055+.072*group-.058*g.rate)+.006*max(-7,min(g.z,12))
  const big=Number.isFinite(drop)
  let b=big?drop-lag:beatClock-lag
  const participation=.65+.35*strength
  if(!big) {
    // A few keen dancers still hop on an occasional downbeat. Stagger the
    // groups so a small accent never sets the whole room off.
    if(g.rate<.90 || g.y>3 || g.z>9 || beatClock<4)return
    b=(b+1+4*Math.floor(group*4))%16-1
    if(b<-.65 || b>1)return
  } else {
    const reach=smooth(b,-3.7,-.15)*(1-smooth(b,4.8,8.6))
    out.hands=reach*strength*(.82+.18*g.rate)
    if(b<-.86 || b>8.6)return
  }
  const speed=g.timing===1 && group>.18?1:2
  const period=big?speed:4
  const count=big ? (group<.29 ? 2 : group<.75 ? 4 : 8) : 1
  if(group>participation)return
  const first=Math.max(0,Math.ceil((b-1.5)/period))
  for(let k=first;k*period<count && k*period<=b+.9;k++) {
    const local=b-k*period
    const height=(big ? (k===0 ? .186+.112*group : speed===1 ? .063+.047*g.rate : .144+.068*group) : .075+.04*group)*strength
    const apex=k===0 && big?.30:.245
    const halfFlight=Math.sqrt(2*height/9.81)*(bpm/60)
    const elapsed=local-apex
    out.air=max(out.air,height-4.905*(elapsed*60/bpm)**2)
    const launch=apex-halfFlight, land=apex+halfFlight
    const flex=big&&k===0?.157:.097
    const pre=big&&k>0&&speed===1?.29:.61
    const loading=smooth(local,launch-pre,launch-pre*.44)*(1-smooth(local,launch-pre*.44,launch))
    const landing=smooth(local,land,land+.15)*(1-smooth(local,land+.15,land+.45))
    out.knees=max(out.knees,flex*loading,.102*landing)
    out.throw=max(out.throw,smooth(local,launch-.23,apex-.1)*(1-smooth(local,apex+.14,land+.21)))
  }
  out.knees*=1.-smooth(out.air,0,.058)
}

export function createCrowd(scene, marks = {}) {
  const dj=artistRig(scene)
  const guests = roster(true)
  const parting=createParting(guests)
  const normalCount = guests.findIndex(g => g.extra)
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    djLive: { value: false },
    djBones: { value: dj.bones },
    spotCount: { value: 0 },
    followOrigin: { value: Array.from({length:spotLimit},()=>new THREE.Vector4()) },
    followAxis: { value: Array.from({length:spotLimit},()=>new THREE.Vector4()) },
    followFlux: { value: Array.from({length:spotLimit},()=>new THREE.Color()) },
    flood: { value: 0 },
    wash: { value: new THREE.Color() },
    fill: { value: new THREE.Color() },
    prints: { value: makePrints() },
    shirtBadge: { value: marks.cowgirls ?? null },
    pulse: { value: 0 },
    power: { value: 1 },
    clockT: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, fog: true })
  const groups = styles.map((_, style) => {
    const cap = guests.filter((g) => g.style === style).length
    return Array.from({ length: style === DJ ? 1 : 3 }, (_, lod) =>
      batch(scene, material, model(style, lod), cap),
    )
  })
  const all = groups.flat()
  const jump={air:0,knees:0,hands:0,throw:0}
  for(const b of all){
    b.attrs.altitude=new THREE.InstancedBufferAttribute(new Float32Array(b.attrs.place.count),1)
    b.attrs.altitude.setUsage(THREE.DynamicDrawUsage)
    b.mesh.geometry.setAttribute('altitude',b.attrs.altitude)
    b.attrs.sidestep=new THREE.InstancedBufferAttribute(new Float32Array(b.attrs.place.count*4),4)
    b.attrs.sidestep.setUsage(THREE.DynamicDrawUsage)
    b.mesh.geometry.setAttribute('sidestep',b.attrs.sidestep)
  }
  const shadows = contactShadows(scene, guests.length)
  const cameraPos = new THREE.Vector3(),
    frustum = new THREE.Frustum(),
    matrix = new THREE.Matrix4()
  for (const g of guests) g.shadow = new THREE.Matrix4().makeTranslation(g.x, g.y + 0.012, g.z)
  function update(t, dt, state) {
    const q = state.crowdQuality ?? 1
    const cam = state.camera
    cam.getWorldPosition(cameraPos)
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    const beat = state.beat ?? 0
    dj.shadow.visible=false
    uniforms.djLive.value = !!state.performance?.hands && !state.closed
    uniforms.flood.value = state.energy * Math.max(state.production?.whiteout ?? 0,state.production?.strobe ?? 0)
    uniforms.spotCount.value = state.followSpots?.[0]?.intensity ? Math.min(spotLimit,state.followSpots.length) : 0
    for (let i=0;i<uniforms.spotCount.value;i++) {
      const spot=state.followSpots[i], flux=uniforms.followFlux.value[i]
      const origin=uniforms.followOrigin.value[i], axis=uniforms.followAxis.value[i]
      const {position:pos, target:{position:hit},angle,penumbra} = spot
      const length=pos.distanceTo(hit)
      origin.set(pos.x,pos.y,pos.z,cos(angle))
      axis.set((pos.x-hit.x)/length,(pos.y-hit.y)/length,(pos.z-hit.z)/length,cos(angle*(1-penumbra)))
      flux.copy(spot.color).multiplyScalar(.82*spot.intensity)
    }
    uniforms.wash.value.copy(state.color)
    uniforms.fill.value.copy(state.secondary || state.color)
    uniforms.pulse.value = beat
    uniforms.power.value = state.energy
    uniforms.clockT.value = t
    for (const b of all) b.count = 0
    shadows.count = 0
    const perf=state.performance
    const liveDance=!state.gentle && state.lights!==false && !state.closed
    const bpm=perf?.bpm??128
    const beatClock=perf ? (perf.serial??0)*64+perf.beat : t*128/60
    const drop=jumpBeat(perf)
    jump.air=jump.knees=jump.hands=jump.throw=0
    const rhythm = beatClock * TAU
    const smooth = THREE.MathUtils.smoothstep
    const mix = THREE.MathUtils.lerp
    // Bodies don't freeze on a blackout. People anticipate the next phrase
    // and settle back gradually, with most energy at the front.
    const build=state.production?.build??0
    const hit=state.production?.impact??0
    const groove=state.lights===false ?.24 : state.gentle ?.47 :
      1-.31*build + .12*hit+.13*(1-smooth(abs(drop),2,7))
    // The cutoffs are stable across frames. Fill the regular crowd first,
    // then add the overflow without moving anyone already on the floor.
    const value = visibleDensity(state)
    // At peak occupancy trim distant geometry, not people. Performance
    // mode can simplify expressions without punching holes in the line.
    const quality = mix(.32+.68*q,1,smooth(value,normalDensity,92))
    const regular = quality * min(1, value / normalDensity)
    const overflow = quality * ((value - normalDensity) / (100 - normalDensity))
    const count = state.closed ? 0 : !state.crowd ? 1 : value > normalDensity ? guests.length : normalCount
    parting.update(cameraPos,dt,count,regular,overflow)
    const planes=frustum.planes
    const outside=cameraPos.z>37.1
    const upper=cameraPos.y>3.66
    const detailScale=1-.32*smooth(value,normalDensity,100)
    people:for (let k = 0; k < count; k++) {
      const g = guests[k]
      const artist = g.style === DJ
      if (!artist && g.density > (g.extra ? overflow : regular)) continue
      const person=parting.people[k]
      const gx=person.x, gz=person.z, pressure=person.pressure
      // Ignore crowds beyond opaque walls and deck slabs. Keep the
      // door opening, main floor and both galleries visible from the room.
      if (outside && (gz<14 || g.y>0 || cameraPos.z>43.32)) continue
      if (gz>17 && cameraPos.z>17 && upper!==(g.y>3.5)) continue
      // The solid wall at x=12 and the lobby door at z=32 separate
      // hundreds of guests. Test a padded sightline before animating.
      if ((cameraPos.z-32)*(gz-32)<0) {
        const u=(32-cameraPos.z)/(gz-cameraPos.z)
        if (abs(mix(cameraPos.x,gx,u)-25)>2.16+u) continue
      }
      if ((cameraPos.x-12)*(gx-12)<0) {
        const u=(12-cameraPos.x)/(gx-cameraPos.x)
        const cross=mix(cameraPos.z,gz,u)
        const pad=1+u*abs((gz-cameraPos.z)/(gx-cameraPos.x))
        if(cross> -13.4+pad && cross<17-pad) continue
      }
      // Cull a standing capsule, including high hands and a jump. This
      // trims the corners a simple view cone would overdraw in widescreen.
      for(let j=0;j<6;j++) {
        const plane=planes[j], n=plane.normal
        if(n.x*gx+n.y*(g.y+1.29)+n.z*gz+plane.constant<-.92-.8*abs(n.y))continue people
      }
      const dx = gx - cameraPos.x,
        dy = g.y + 1 - cameraPos.y,
        dz = gz - cameraPos.z
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      const detail = (g.extra ? .78 : 1)*q*detailScale
      const lod = artist || d < 3.37 * detail ? 0 : d < 10.95 * detail ? 1 : 2
      const batch = groups[g.style][lod],
        i = batch.count++,
        a = batch.attrs
      const wave = sin(t * 1.72 * g.rate + g.phase)
      const attention = sin(t * .71 * g.rate + g.phase * 7.3)
      const shoulder = sin(rhythm * .125 + g.phase * 4.08)
      const pulsePhase = rhythm * g.timing + .12*(g.phase-PI) + .16 * shoulder
      const nod = sin(pulsePhase)
      a.place.setXYZW(i, gx, g.y, gz, g.rot + person.body + (artist ? 0 : .079 * wave))
      a.sidestep.setXYZW(i,person.stepX,person.stepZ,person.stride,person.effort)
      a.shape.setXYZW(i, g.w, g.h, g.skin, g.hair)
      a.shirt.setXYZW(i, g.shirt.r, g.shirt.g, g.shirt.b, batch.mesh.geometry.userData.pivot)
      a.denim.setXYZW(i, g.denim.r, g.denim.g, g.denim.b, g.phase)
      if (artist && uniforms.djLive.value) {
        dj.perform(a,i,g,state,t)
      } else if (artist) {
        const phrase = (beatClock + 2.3) % 32
        const cue = smooth(phrase, .2, 1.8) * (1 - smooth(phrase, 4.9, 6.15))
        const scan = sin(rhythm / 16 + .3)
        const lift = smooth(phrase, 13, 14.8) * (1 - smooth(phrase, 17.4, 18.75))
        const bob = sin(rhythm * .5 - .75)
        const bounce = (.017 * bob + .006 * sin(rhythm) - .021) * (.46 + groove*.54)
        const sway = .046 * scan + .022 * wave
        const lean = .122 + .019 * wave - .072 * max(cue,lift)
        const focus = .495 + .088 * bob + .046 * wave
        a.dance.setXYZW(i, bounce, sway, .29 * scan + cue * .24 * wave,
          mix(focus, -.088 + .072 * bob, max(cue, lift)))
        // Slide between the channel faders and wheels, lifting the hand in
        // transit and curling the last three fingers to leave the index free.
        const L = smooth(sin(rhythm / 16 + .83), -.22, .49)
        const R = smooth(cos(rhythm / 16 - .17), -.31, .42)
        const scratch = .037 * sin(rhythm * .5) + .017 * sin(rhythm * 1.5)
        const tap = smooth(sin(rhythm + .13), -.64, .54)
        const roll = sin(rhythm * .5 + .2)
        a.motion.setXYZW(i, .69 - L * .55 + .24 * cue, lean, .67 - R * .52 + .29 * lift, 0)
        playDeck(a.leftArm,i,-1,g.w,sway,bounce,lean,
          mix(-.091,-.347 + scratch,L), mix(.49 + .036 * scan,.54 + .029 * roll,L),
          .14 * L * (1-L) + .012 * tap, cue, roll)
        playDeck(a.rightArm,i,1,g.w,sway,bounce,lean,
          mix(.088,.349 - scratch,R), mix(.524 + .053 * wave,.532 - .025 * roll,R),
          .16 * R * (1-R) + .015 * (1-tap), lift, cos(rhythm*.5))
      } else {
        const phone = styles[g.style][3]
        const expressive = g.social ? .29 : .65 + .35 * (1 - smooth(g.z,-5,15))
        const level = groove * expressive * (.65 + .35 * g.rate) * (1-.74*pressure)
        if(liveDance)reaction(jump,g,drop,beatClock,bpm)
        const space=1-pressure
        const air=jump.air*space, knees=jump.knees*space, hands=jump.hands*space
        const thrust=jump.throw*space
        // On every kick the body loads through the hips. Groups step in
        // opposite directions while their shoulders and heads follow late.
        const direction=g.phase<PI?1:-1
        const weight = sin(rhythm * .25 + g.phase)
        const step = direction*sin(rhythm*.5-.52+.18*attention)
        const sway = (.054 * weight + .049 * wave + .055*step) * level*(1.-.62*thrust)
        const lift = (.226*nod+.09*step) * level
        const settle = (.62 + .33*nod+.12*sin(pulsePhase*2+.12))*(.079+.022*shoulder)*level
        const bounce=-settle*(1-thrust)-knees-.039*person.effort
        const phase = g.phase * 3.67 + rhythm / 16 + .38 * attention
        const cheer = max(smooth(cos(phase), .61, .957) * level,hands*.93,thrust)
        const pump = sin(pulsePhase - .51)
        const glance = smooth(attention,.52,.96) * (g.style%2 ? .57 : -.57)
        if(air>0)a.place.setY(i,g.y+air)
        a.dance.setXYZW(i, bounce, sway, (.14 * wave + .16 * attention + glance)*space+person.gaze,
          -.054 + (.101 + .089 * g.rate) * nod * level + .061 * shoulder - .09 * cheer - .084*thrust+.43*knees)
        a.motion.setXYZW(i,
          (.227 * shoulder + .105 * weight-.125*step) * level+.22*person.body,
          (.058 * wave + .058 * weight + .044 * pump+.026*step) * level+.106*person.gaze,
          (.075 + .090 * nod + .057 * attention) * level+1.05*knees-.118*thrust-.116*pressure,
          (.54 * weight+.37*step) * level * (1-thrust) + (phone ? 3 : 0))
        const [lp, lb, ls] = g.sl, [rp, rb, rs] = g.sr
        const rest = smooth(-cos(phase), .52, .92)
        const left = mix(lp, .28, rest * .74)
        const right = mix(rp, .36, rest * .53)
        const rightCue = max(cheer * smooth(wave, -.67, .3),hands*(.83+.14*direction),thrust*.87)
        const swing=person.effort*.13*sin(person.stride)
        a.leftArm.setXYZW(i,
          mix(min(2.98,mix(left,2.32 + .27 * pump,cheer) + lift + .13 * wave+.29*thrust-1.64*knees),-.11+swing,pressure),
          max(.11,mix(lb,.384,cheer) + .165 * wave - .16 * pump * level-.18*thrust),
          mix(ls + .092 * wave + .159 * cheer + .081 * shoulder,.105,pressure),
          -.044 + .19 * shoulder + .14 * pump * level)
        const up = phone ? rp - .34 * rest + .031 * wave+.27*hands+.14*thrust :
          min(2.94,mix(right,2.32 - .23 * pump,rightCue) - lift * .69 - .112 * wave+.25*thrust-1.4*knees)
        const bend = phone ? rb + .17 * rest - .057 * nod - .19*thrust :
          max(.14,mix(rb,.41,rightCue) + .17 * wave + .12 * pump * level-.18*thrust)
        const rightLift=mix(up,(phone?.11:-.10)-swing,pressure)
        const rightBend=mix(bend,phone?1.05:.42,pressure)
        a.rightArm.setXYZW(i,rightLift,rightBend,mix(rs - .09 * wave + .105 * rightCue,.11,pressure),
          phone ? rightLift + rightBend - 3.04+1.18*pressure : .07 - .151 * shoulder + .106 * wave)
      }
      const flight=artist?0:jump.air*(1-pressure)
      a.altitude.setX(i,flight)
      if ((person.active || flight>0) && !artist) {
        const fade = 1-.41*smooth(flight,0,.31)
        shadows.setMatrixAt(
          shadows.count++,
          matrix.makeScale(fade, 1, fade).setPosition(gx, g.y + 0.012, gz),
        )
      } else shadows.setMatrixAt(shadows.count++, g.shadow)
    }
    for (const b of all) {
      b.mesh.visible = b.count > 0
      b.mesh.geometry.instanceCount = b.count
      if (b.count) for (const attr of Object.values(b.attrs)) {
        // Upload the visible prefix, not the space reserved for the full club.
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, b.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    shadows.instanceMatrix.clearUpdateRanges()
    if(shadows.count)shadows.instanceMatrix.addUpdateRange(0,shadows.count*16)
    shadows.instanceMatrix.needsUpdate = true
    shadows.visible = shadows.count > 0
  }
  return { update, count: normalCount - 1, slammedCount: guests.length - 1 }
}
export { model as guestGeometry, makePrints as guestPrints, fragmentShader as guestFragment, batch as guestBatch, contactShadows as guestShadows }
