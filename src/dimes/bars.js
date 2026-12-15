import { stampMark } from './geometry.js'
import { sampleMap } from '../world/textureCanvas.js'
// Coordinates in a bar bay are in metres from the back wall, with the guest at +Z.
// A shared albedo/emission atlas keeps the shelf lights, labels, signs and TVs
// on the same three opaque draws. Real geometry provides their specular response.
import * as THREE from 'three'

function randomStream(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

const W = 2048,
  H = 1024
function barTextures(marks) {
  const rand = randomStream(1989)
  const create = () => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const g = canvas.getContext('2d', { alpha: false })
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    return g
  }
  const base = create(),
    light = create(),
    tiles = {}
  const rect = (g, c, x, y, w, h) => {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  const gradient = (g, x, y, u, v, colors) => {
    const grad = g.createLinearGradient(x, y, u, v)
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
    return grad
  }
  function tile(key, x, y, w, h, paint) {
    tiles[key] = [(x + 3) / W, 1 - (y + h - 3) / H, (w - 6) / W, (h - 6) / H]
    for (const g of [base, light]) {
      g.save()
      g.translate(x, y)
      g.beginPath()
      g.rect(0, 0, w, h)
      g.clip()
      paint(g, g === light, w, h)
      g.restore()
    }
  }
  const print = (g, words, x, y, font, color, width) => {
    g.font = font
    g.fillStyle = color
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(words, x, y, width)
  }

  // Two original designs for the video displays, plus the channel-letter sign.
  tile('screen', 0, 0, 512, 288, (g, lit, w, h) => {
    if (!lit) return
    rect(g, gradient(g, 0, 0, w, h, ['#1c2b45', '#365e87', '#313656']), 0, 0, w, h)
    g.strokeStyle = '#5076a5'
    g.lineWidth = 1.5
    for (let i = 0; i < 100; i++) {
      const a = (i * 2 * Math.PI) / 100
      g.beginPath()
      g.moveTo(256, 144)
      g.lineTo(256 + 330 * Math.cos(a), 144 + 330 * Math.sin(a))
      g.stroke()
    }
    stampMark(g, marks.cowgirls, 256, 144, 244, 232)
    for (const x of [61, 451]) {
      g.fillStyle = '#b5c5e2'
      g.beginPath()
      for (let j = 0; j < 10; j++) {
        const angle = j * 0.2 * Math.PI,
          r = j % 2 ? 10 : 25
        g.lineTo(x + r * Math.sin(angle), 144 - r * Math.cos(angle))
      }
      g.closePath()
      g.fill()
    }
    for (let y = 0; y < h; y += 3) rect(g, '#05050255', 0, y, w, 1)
  })
  tile('screenBlue', 512, 0, 512, 288, (g, lit, w, h) => {
    if (!lit) return
    rect(g, gradient(g, 0, 0, w, h, ['#170623', '#154397', '#180e38']), 0, 0, w, h)
    g.strokeStyle = '#4e8dad'
    g.lineWidth = 2
    for (let i = -28; i <= 28; i++) {
      g.beginPath()
      g.moveTo(256 + i * 18, 0)
      g.lineTo(256 + i * 3, 144)
      g.lineTo(256 + i * 18, 288)
      g.stroke()
    }
    rect(g, '#0b1228', 0, 82, w, 122)
    stampMark(g, marks.title, 256, 144, 395, 107)
    for (let y = 0; y < h; y += 3) rect(g, '#05050255', 0, y, w, 1)
  })
  tile('sign', 1024, 0, 1024, 288, (g, lit, w, h) => {
    if (!lit) {
      rect(g, '#271516', 0, 0, w, h)
      for (let i = 0; i < w; i += 7) rect(g, '#110c0b', i, 0, 2, h)
      return
    }
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.shadowColor = '#f58330'
    for (const blur of [32, 13, 3]) {
      g.shadowBlur = blur
      stampMark(g, marks.word, 512, 114, 811, 152, (2.92 / .84) / (1024 / 288))
    }
    g.strokeStyle='#aa9d66'
    g.lineWidth=3
    g.beginPath()
    g.moveTo(114,230); g.lineTo(327,230)
    g.moveTo(697,230); g.lineTo(910,230)
    g.stroke()
    print(g, 'E S T.   2 0 2 5', 512, 231, 'bold 34px sans-serif', '#c2bfb0', 300)
  })

  function timber(g, lit, w, h, front) {
    // Warped earlywood/latewood grain with knots, edge wear and small pits.
    if (lit) {
      rect(
        g,
        gradient(
          g,
          0,
          0,
          0,
          h,
          front
            ? ['#0e0703', '#221205', '#180a03', '#120804', '#0b0503', '#050304']
            : ['#0c0704', '#1b0d07', '#261109', '#0f0805'],
        ),
        0,
        0,
        w,
        h,
      )
      // Timber still has a grain when its only light comes from the strip LEDs.
      g.globalCompositeOperation = 'multiply'
      g.globalAlpha = 0.69
      g.drawImage(base.canvas, front ? 1024 : 0, 288, w, h, 0, 0, w, h)
      return
    }
    if (front) {
      g.drawImage(g.canvas, 0, 288, w, h, 0, 0, w, h)
      rect(g, '#00000038', 0, 0, w, h)
      for (let y = 0; y < h; y += 64) {
        rect(g, '#241109', 0, y, w, 3)
        rect(g, '#9b6e4a', 0, y + 3, w, 1)
      }
      return
    }
    const pixels = g.createImageData(w, h),
      data = pixels.data
    const knots = [
      [101, 53, 32],
      [689, 139, 51],
      [810, 28, 13],
      [359, 222, 28],
    ]
    for (let y = 0, offset = 0; y < h; y++) {
      for (let x = 0; x < w; x++, offset += 4) {
        let p = y + 2.7 * Math.sin(0.007 * x + 0.047 * y) + 0.72 * Math.sin(0.034 * x + 0.081 * y)
        let value = 0
        for (const [kx, ky, r] of knots) {
          const dx = (x - kx) / r,
            dy = ((y - ky) * 2.8) / r
          const d = dx * dx + dy * dy
          if (d < 8) {
            p += (0.19 * r * dy) / (0.1 + d)
            value += Math.min(1, Math.max(0, 1 - d)) * (19 * Math.cos(32 * d) - 31)
          }
        }
        value +=
          6 * Math.sin(0.3 * p + 0.004 * x) +
          5 * Math.sin(2 * p) +
          6 * Math.sin(0.027 * x + 0.12 * p) +
          7 * Math.sin(p * 0.08) +
          Math.sin(p * 6) * 5 +
          (rand() - 0.5) * 24
        data[offset] = 145 + value
        data[offset + 1] = 88 + value * 0.83
        data[offset + 2] = 48 + value * 0.62
        data[offset + 3] = 255
      }
    }
    // putImageData ignores a canvas's current transform.
    g.putImageData(pixels, 0, 288)
    for (let i = 0; i < 2500; i++) {
      rect(
        g,
        rand() > 0.5 ? '#16090044' : '#deb78c3f',
        rand() * w,
        rand() * h,
        rand() ** 4 * 87 + 0.6,
        rand() * 1.3,
      )
    }
  }
  tile('wood', 0, 288, 1024, 256, (...p) => timber(...p, false))
  tile('face', 1024, 288, 1024, 256, (...p) => timber(...p, true))

  // Painted-through highlights and absorption at the edges of the bottle wall.
  // The labels follow the cylindrical UV seam hidden on the wall-facing side.
  const spirits = [
    ['RYE', '#ae5e19', '#e0c892', '#3a1708'],
    ['DRY GIN', '#276d65', '#e1ddcc', '#19312d'],
    ['BOURBON', '#9d4310', '#221917', '#e2b36e'],
    ['VODKA', '#6791a0', '#dededd', '#23499f'],
    ['SILVER', '#91a49c', '#dbd2ab', '#6e3d22'],
    ['WHISKEY', '#b96417', '#eacf90', '#391605'],
    ['ANEJO', '#75542a', '#40171a', '#e9b27a'],
    ['RESERVE', '#332417', '#1c1010', '#d1a05e'],
  ]
  spirits.forEach(([word, glass, paper, ink], i) => {
    tile('b' + i, i * 128, 544, 128, 256, (g, lit, w, h) => {
      rect(g, glass, 0, 0, w, h)
      rect(
        g,
        gradient(g, 0, 0, w, 0, [
          '#000000a8',
          '#150609b0',
          '#050809ba',
          '#ffffff36',
          '#00000057',
          '#000000dc',
          '#ffffff52',
          '#000000c9',
          '#040402a1',
        ]),
        0,
        0,
        w,
        h,
      )
      rect(
        g,
        gradient(g, 0, 0, 0, h, [
          '#00000055',
          '#02020468',
          '#ffeb9f76',
          '#1609056e',
          '#15120438',
          '#ffbd8396',
        ]),
        0,
        0,
        w,
        h,
      )
      rect(g, ink, 0, 0, w, 25)
      for (const y of [5, 21, 27, 68, 235]) rect(g, '#ecd8c569', 0, y, w, 2)
      const top = 106 + (i % 3) * 5
      rect(g, paper, 38, top, 52, 91)
      g.lineWidth = 1
      g.strokeStyle = ink
      g.strokeRect(41, top + 4, 46, 83)
      print(g, '✦', 64, top + 21, 'bold 16px serif', ink, 21)
      print(g, word, 64, top + 41, 'bold 14px serif', ink, 45)
      rect(g, ink, 53, top + 54, 22, 1)
      print(g, '750 ML', 64, top + 70, 'bold 7px serif', ink, 37)
      for (const x of [39, 47, 83, 89]) rect(g, '#fff2de5a', x, 32, 1.4, 202)
      if (lit) {
        rect(g, '#000000ad', 0, 0, w, h)
        rect(g, '#ffe8ab60', 41, 85, 1.5, 131)
        rect(g, '#ffc17a5b', 72, 229, 11, 4)
      }
    })
  })
  for (let i = 0; i < 2; i++)
    tile(i ? 'fire' : 'ice', 1024 + 512 * i, 544, 512, 256, (g, lit, w, h) => {
      if (!lit) {
        rect(g, '#191717', 0, 0, w, h)
        return
      }
      rect(
        g,
        gradient(
          g,
          0,
          0,
          0,
          h,
          i
            ? ['#1c1316', '#291517', '#3b2524', '#9f6948']
            : ['#080813', '#161a29', '#27364a', '#718293'],
        ),
        0,
        0,
        w,
        h,
      )
      for (let x = -10; x < w; x += 33 + rand() * 8) {
        const height = 104 + rand() * 91
        rect(g, '#05020798', x, h - height * 0.74, 29, height)
        rect(g, '#02080881', x + 8, h - height, 12, height * 0.28)
        rect(g, '#eed7a431', x + 4, h - height * 0.72, 3, height * 0.68)
      }
      for (let x = 0; x < w; x += 16) rect(g, '#0000002b', x, 0, 3, h)
    })

  tile('mat', 0, 800, 512, 224, (g, lit, w, h) => {
    if (lit) return
    rect(g, '#19161a', 0, 0, w, h)
    for (let y = 9; y < h; y += 10) for (let x = 9; x < w; x += 10) rect(g, '#414046', x, y, 6, 5)
    rect(g, '#100d0e', 42, 57, 428, 110)
    stampMark(g, marks.word, 256, 112, 357, 97, (.69 / .275) / (512 / 224))
  })
  tile('welcome', 768, 800, 256, 224, (g, lit, w, h) => {
    rect(g, lit ? '#18130c' : '#d7c7af',0,0,w,h)
    if(lit) return
    for(let y=1; y<h; y++) rect(g,'#46261212',0,y,rand()*w,1)
    for(let j=0;j<1050;j++) rect(g,'#25160628',rand()*w,rand()*h,1+rand()*4,1)
    g.strokeStyle='#3c241c'
    g.lineWidth=3
    g.strokeRect(10,10,w-20,h-20)
    print(g,'W E L C O M E   T O',128,48,'bold 18px serif','#2d1d16',210)
    stampMark(g,marks.dark,128,105,206,72)
    print(g,'TUSCALOOSA',128,164,'bold 25px serif','#2d1d16',209)
    print(g,'A L A B A M A',128,191,'bold 13px serif','#2d1d16',161)
  })
  tile('cooler', 512, 800, 256, 224, (g, lit, w, h) => {
    g.scale(.5,1)
    w *= 2
    rect(g, lit ? '#050509' : '#242327', 0, 0, w, h)
    for (let x = 4; x < 512; x += 128) {
      for (let y = 11; y < 158; y += 69)
        for (let j = 0; j < 5; j++) {
          const col = ['#aeb5c7', '#a7341c', '#376892', '#bfa362'][Math.floor(x / 128)]
          rect(g, lit ? '#191b25' : col, x + 5 + 22 * j, y, 19, 61)
          rect(g, lit ? '#080a0f' : '#788299', x + 16 + 22 * j, y, 6, 61)
          rect(g, lit ? '#27232a' : '#bab4b5', x + 5 + 22 * j, y + 9, 19, 3)
        }
      rect(g, '#08080b', x + 118, 0, 11, h)
    }
    for (let y = 171; y < h; y += 7) rect(g, '#040405', 0, y, w, 3)
  })
  tile('cup', 1024, 800, 256, 224, (g, lit, w, h) => {
    rect(
      g,
      gradient(g, 0, 0, w, 0, [
        '#471018',
        '#86141b',
        '#d22a26',
        '#5f0c19',
        '#ed4428',
        '#741123',
        '#8c0a0f',
      ]),
      0,
      0,
      w,
      h,
    )
    for (const y of [6, 10, 13, 197, 204]) rect(g, '#f1e8d7', 0, y, w, 4)
    stampMark(g, marks.coin, 128, 110, 90, 111)
    if (lit) rect(g, '#000000d0', 0, 0, w, h)
  })
  tile('tray', 1280, 800, 256, 224, (g, lit, w, h) => {
    if (lit) return
    rect(g, '#97979d', 0, 0, w, h)
    for (let x = 6; x < w; x += 10) rect(g, '#1f1e23', x, 12, 4, 200)
  })
  const palette = [
    ['plain', '#ffffff', '#000000'],
    ['amber', '#000000', '#fa6324'],
    ['red', '#000000', '#ee1f0e'],
    ['blue', '#000000', '#438cce'],
    ['cream', '#000000', '#ffefd8'],
    ['warm', '#ffffff', '#4a2111'],
    ['litMetal', '#ffffff', '#231418'],
    ['dim', '#ffffff', '#161010'],
  ]
  palette.forEach(([name, d, e], i) =>
    tile(name, 1536 + (i % 4) * 128, 800 + (i >> 2) * 112, 128, 112, (g, lit, w, h) =>
      rect(g, lit ? e : d, 0, 0, w, h),
    ),
  )
  const texture = (g) => {
    // Timber uses direct pixel copies until the entire atlas is complete.
    const image = sampleMap(g.canvas,1024)
    if (image !== g.canvas) g.canvas.width = 0
    const t = new THREE.CanvasTexture(image)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }
  return { tiles, map: texture(base), emissiveMap: texture(light) }
}

// Build one indexed geometry per finish. The two lobby counters and the side counter share their detail meshes.
class Batch {
  constructor(atlas, roughness, metalness) {
    this.tiles = atlas.tiles
    this.geometry = new THREE.BufferGeometry()
    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: atlas.map,
      emissive: 0xffffff,
      emissiveIntensity: 3.5,
      emissiveMap: atlas.emissiveMap,
      roughness,
      metalness,
    })
    this.vertices = []
    this.normals = []
    this.colors = []
    this.uv = []
    this.indices = []
  }
  add(geo, matrix, tint, key = 'plain') {
    const { position, normal, uv } = geo.attributes
    const [u, v, w, h] = this.tiles[key]
    const color = new THREE.Color(tint)
    const vec = new THREE.Vector3(),
      nm = new THREE.Matrix3().getNormalMatrix(matrix)
    const offset = this.vertices.length / 3
    for (let i = 0; i < position.count; i++) {
      vec.fromBufferAttribute(position, i).applyMatrix4(matrix)
      this.vertices.push(vec.x, vec.y, vec.z)
      vec.fromBufferAttribute(normal, i).applyNormalMatrix(nm)
      this.normals.push(vec.x, vec.y, vec.z)
      this.uv.push(u + uv.getX(i) * w, v + uv.getY(i) * h)
      this.colors.push(color.r, color.g, color.b)
    }
    for (const index of geo.index.array) this.indices.push(offset + index)
  }
  finish() {
    const g = this.geometry
    for (const [name, array, size] of [
      ['position', this.vertices, 3],
      ['normal', this.normals, 3],
      ['uv', this.uv, 2],
      ['color', this.colors, 3],
    ]) {
      g.setAttribute(name, new THREE.Float32BufferAttribute(array, size))
    }
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    this.vertices = this.normals = this.uv = this.colors = this.indices = null
    return this
  }
}

function buildBay(atlas, compact = false) {
  const half = compact ? 1.82 : 5.49
  const centers = compact ? [0] : [-3.61, 0, 3.61]
  const rand = randomStream(291)
  const body = new Batch(atlas, 0.54, 0.06)
  const glossy = new Batch(atlas, 0.21, 0.16)
  const steel = new Batch(atlas, 0.26, 0.74)
  const boxGeo = new THREE.BoxGeometry()
  const cylinderCache = new Map()
  const matrix = new THREE.Matrix4(),
    scale = new THREE.Vector3(),
    pos = new THREE.Vector3()
  const rot = new THREE.Quaternion(),
    axis = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0)
  const black = 0x171519,
    iron = 0x353033,
    chrome = 0xb9c0c6,
    brass = 0xcf9762,
    white = 0xffffff
  function box(batch, x, y, z, w, h, d, tint, key, rx = 0, ry = 0, rz = 0) {
    matrix.compose(pos.set(x, y, z), rot.setFromEuler(new THREE.Euler(rx, ry, rz)), scale.set(w, h, d))
    batch.add(boxGeo, matrix, tint, key)
  }
  function pipe(batch, a, b, r, tint, key, n = 8, open = false) {
    const id = n + (open ? 100 : 0)
    if (!cylinderCache.has(id)) cylinderCache.set(id, new THREE.CylinderGeometry(1, 1, 1, n, 1, open))
    axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const length = axis.length()
    pos.set(...a).addScaledVector(axis, 0.5)
    matrix.compose(pos, rot.setFromUnitVectors(up, axis.normalize()), scale.set(r, length, r))
    batch.add(cylinderCache.get(id), matrix, tint, key)
  }
  function turned(points, n) {
    const geo = new THREE.LatheGeometry(
      points.map(([r, y]) => new THREE.Vector2(r, y)),
      n,
      -Math.PI,
    )
    // Use height instead of row number so the label does not stretch over the neck.
    for (let i = 0; i < geo.attributes.position.count; i++) {
      geo.attributes.uv.setY(i, geo.attributes.position.getY(i))
    }
    return geo
  }
  function place(batch, geo, x, y, z, r, h, tint, key, yaw = 0) {
    matrix
      .makeRotationY(yaw)
      .scale(scale.set(r, h, r))
      .setPosition(x, y, z)
    batch.add(geo, matrix, tint, key)
  }
  const spiritShapes = [
    turned(
      [
        [0, 0],
        [0.93, 0],
        [1, 0.06],
        [1, 0.65],
        [0.42, 0.73],
        [0.35, 0.94],
        [0.41, 1],
        [0, 1],
      ],
      8,
    ),
    turned(
      [
        [0, 0],
        [0.91, 0],
        [1, 0.38],
        [0.94, 0.6],
        [0.34, 0.72],
        [0.33, 0.94],
        [0.38, 1],
        [0, 1],
      ],
      7,
    ),
    turned(
      [
        [0, 0],
        [1, 0],
        [1, 0.69],
        [0.41, 0.75],
        [0.38, 0.91],
        [0.46, 1],
        [0, 1],
      ],
      6,
    ),
  ]
  function bottle(x, y, z, i, r, h) {
    const shape = spiritShapes[i % spiritShapes.length]
    place(glossy, shape, x, y, z, r, h, white, 'b' + i, rand() * 0.6 - 0.3)
  }
  const cup = turned(
    [
      [0.74, 0],
      [0.76, 0.08],
      [1, 0.96],
      [1.01, 1],
      [0.94, 1],
      [0.9, 0.72],
    ],
    10,
  )
  const bell = turned(
    [
      [1, 0],
      [1, 0.11],
      [0.5, 0.74],
      [0.24, 0.86],
      [0.24, 1],
      [0, 1],
    ],
    12,
  )

  // Service wall, cabinetry, inset glass fridges and twin illuminated shelves.
  box(body, 0, 1.61, 0.06, 2 * half, 3.22, 0.1, iron, 'wood')
  box(body, 0, 3.14, 0.385, 2 * half - 0.01, 0.2, 0.74, 0x693e30, 'wood')
  box(body, 0, 3.27, 1.03, 2 * half - 0.01, 0.083, 2.02, iron, 'wood')
  box(steel, 0, 3.256, 2.046, 2 * half - 0.01, 0.11, 0.029, iron)
  box(body, 0, 3.04, 0.71, 2 * half - 0.08, 0.023, 0.03, white, 'red')
  box(body, 0, 0.5, 0.36, 2 * half - 0.02, 1, 0.63, iron)
  box(steel, 0, 1, 0.384, 2 * half - 0.02, 0.052, 0.75, chrome, 'litMetal')
  for (let k = 0; k <= centers.length; k++) {
    const x = (k - centers.length / 2) * 3.61
    box(body, x, 1.57, 0.34, 0.125, 3.14, 0.54, 0x986b4a, 'wood')
    box(steel, x, 1.6, 0.62, 0.064, 3, 0.03, iron)
  }
  for (const x of centers) {
    const bay = Math.sign(x)
    box(body, x, 0.5, 0.68, 3.27, 0.81, 0.02, white, 'cooler')
    for (let layer = 0; layer < 2; layer++) {
      const y = 1.035 + layer * 0.435
      for (let pane = -1; pane <= 1; pane++) {
        box(body, x + pane * 1.14, y + 0.215, 0.163, 1.14, 0.43, 0.015, white, layer ? 'fire' : 'ice')
      }
      box(body, x, y + 0.397, 0.345, 3.49, 0.065, 0.454, 0xcdb5a0, 'wood')
      box(steel, x, y + 0.395, 0.579, 3.47, 0.023, 0.017, chrome, 'litMetal')
      box(body, x, y + 0.352, 0.496, 3.43, 0.012, 0.014, white, layer ? 'amber' : 'blue')
      for (let i = 0; i < 14; i++) {
        const dx = (i - 6.5) * 0.236 + (rand() - 0.5) * 0.052
        const flavor = (i + layer * 3 + bay + 1 + Math.floor(rand() * 2)) % 8
        const radius = 0.046 + rand() * 0.013
        bottle(x + dx, y, 0.421 + (rand() - 0.5) * 0.096, flavor, radius, 0.256 + 0.084 * rand())
      }
    }

    // Wiring, flanking screens and the recessed center sign.
    const sw = bay === 0 ? 2.92 : 1.77,
      sh = bay === 0 ? 0.84 : 0.992
    box(steel, x, 2.472, 0.33, sw + 0.079, sh + 0.085, 0.152, black)
    box(
      body,
      x,
      2.472,
      0.41,
      sw,
      sh,
      0.013,
      white,
      bay === 0 ? 'sign' : bay === 1 ? 'screenBlue' : 'screen',
    )
    for (const end of [-1, 1]) {
      const dx = x + end * 1.53
      if (bay !== 0) {
        box(body, dx, 2.47, 0.17, 0.28, 0.84, 0.122, iron)
        for (const yy of [2.19, 2.75]) {
          box(steel, dx, yy, 0.3, 0.14, 0.17, 0.15, brass, 'litMetal')
        }
        pipe(body, [dx, 2.23, 0.31], [dx, 2.71, 0.31], 0.043, white, 'cream', 8)
      }
    }
    // Timber bar top, endgrain, lower skirting and a continuous light reveal.
    box(body, x, 0.561, 1.881, 3.608, 1.014, 0.545, 0xb9a995, 'face')
    box(body, x, 0.544, 2.166, 3.602, 0.872, 0.036, white, 'face')
    box(steel, x, 1.088, 1.923, 3.609, 0.124, 0.65, 0x51494a, 'litMetal')
    box(steel, x, 1.07, 2.247, 3.6, 0.01, 0.005, brass, 'litMetal')
    box(steel, x, 1.01, 2.19, 3.604, 0.019, 0.017, iron, 'litMetal')
    box(body, x, 0.069, 1.9, 3.61, 0.138, 0.612, black)
    for (const u of [-1.759, 0, 1.759]) {
      box(steel, x + u, 0.56, 2.202, 0.073, 0.94, 0.035, iron)
      for (const yy of [0.18, 0.93]) {
        pipe(steel, [x + u, yy, 2.219], [x + u, yy, 2.235], 0.012, chrome, 'litMetal', 6)
      }
    }
    // Recessed kick bar with three brass fixings.
    pipe(steel, [x - 1.805, 0.205, 2.214], [x + 1.805, 0.205, 2.214], 0.029, black, 'litMetal', 10)
    for (const u of [-1.4, 0, 1.4]) {
      pipe(steel, [x + u, 0.052, 2.166], [x + u, 0.205, 2.214], 0.019, iron, 'litMetal', 6)
    }
  }

  // Drink stations. Rubber well mats sit just above the glossy timber.
  for (const x of centers) {
    box(body, x - 0.05, 1.155, 1.974, 0.69, 0.01, 0.275, white, 'mat')
    box(steel, x - 0.924, 1.159, 1.952, 0.597, 0.018, 0.288, chrome, 'tray')
    box(steel, x - 0.924, 1.175, 1.82, 0.39, 0.035, 0.135, chrome, 'litMetal')
    pipe(steel, [x - 0.924, 1.18, 1.82], [x - 0.924, 1.571, 1.82], 0.046, chrome, 'litMetal', 10)
    pipe(steel, [x - 1.141, 1.544, 1.82], [x - 0.707, 1.544, 1.82], 0.064, brass, 'litMetal', 10)
    for (let i = -1; i <= 1; i++) {
      const dx = x - 0.924 + i * 0.139
      pipe(steel, [dx, 1.539, 1.81], [dx, 1.524, 1.698], 0.022, chrome, 'litMetal')
      pipe(steel, [dx, 1.527, 1.698], [dx, 1.462, 1.686], 0.012, chrome, 'litMetal')
      pipe(steel, [dx, 1.54, 1.728], [dx, 1.642, 1.707], 0.012, chrome, 'litMetal')
      pipe(
        glossy,
        [dx, 1.626, 1.709],
        [dx, 1.733, 1.687],
        0.022,
        [0x461506, 0xe1d1af, black][i + 1],
        'dim',
      )
      pipe(steel, [dx, 1.54, 1.87], [dx, 1.54, 1.904], 0.048, chrome, 'litMetal', 10)
      pipe(
        body,
        [dx, 1.54, 1.903],
        [dx, 1.54, 1.907],
        0.038,
        white,
        ['red', 'blue', 'amber'][i + 1],
        10,
      )
    }

    // Service tablet with contactless terminal, receipt slot and cord.
    const px = x + 1.234
    box(body, px, 1.173, 1.865, 0.308, 0.046, 0.202, black)
    box(steel, px, 1.262, 1.865, 0.066, 0.168, 0.054, iron)
    box(body, px, 1.358, 1.86, 0.344, 0.214, 0.043, black, 'plain', 0.264)
    box(body, px, 1.365, 1.831, 0.304, 0.176, 0.005, white, 'screenBlue', 0.264)
    box(body, px, 1.34, 1.899, 0.087, 0.016, 0.009, iron)
    box(body, px + 0.24, 1.19, 1.941, 0.119, 0.078, 0.141, black)
    box(body, px + 0.24, 1.225, 1.941, 0.095, 0.019, 0.032, white)
    pipe(body, [px, 1.156, 1.887], [px + 0.267, 1.156, 1.923], 0.005, black, 'plain', 5)
    pipe(body, [px + 0.266, 1.156, 1.922], [px + 0.359, 1.154, 1.607], 0.005, black, 'plain', 5)

    // A working well with a pour bottle, tumblers, cubes, straws and napkins.
    bottle(x - 0.25, 1.16, 1.955, x < 0 ? 0 : x > 0 ? 3 : 1, 0.047, 0.289)
    for (let i = 0; i < (x < 0 ? 1 : 2); i++) {
      const cx = x + 0.015 + i * 0.156 - (x > 0 ? 0.081 : 0),
        cz = 2.031 - rand() * 0.138
      place(glossy, cup, cx, 1.16, cz, 0.049, 0.132, white, 'cup', rand() * 2 - 1)
      pipe(glossy, [cx, 1.241, cz], [cx, 1.278, cz], 0.043, 0x42220d, 'dim')
      for (let j = 0; j < 3; j++) {
        const a = j * 2.094
        box(
          glossy,
          cx + Math.cos(a) * 0.022,
          1.279,
          cz + Math.sin(a) * 0.022,
          0.023,
          0.019,
          0.022,
          0xb3c4ca,
          'litMetal',
          rand() * 0.8,
          rand() * 2,
          rand() * 0.6,
        )
      }
    }
    const sx = x + 0.604
    pipe(steel, [sx, 1.15, 1.719], [sx, 1.266, 1.719], 0.059, chrome, 'litMetal', 10)
    for (let i = 0; i < 12; i++) {
      const a = rand() * Math.PI * 2,
        r = 0.042 * rand()
      const dx = r * Math.cos(a),
        dz = r * Math.sin(a)
      pipe(
        glossy,
        [sx + dx, 1.262, 1.719 + dz],
        [sx + dx * 1.6, 1.351 + rand() * 0.054, 1.719 + dz * 1.6],
        0.0034,
        i % 3 ? black : 0xb33722,
        'plain',
        4,
        true,
      )
    }
    for (let j = 0; j < 4; j++) {
      box(body, sx - 0.156, 1.154 + j * 0.008, 1.804, 0.119, 0.008, 0.119, 0xccbaaa, 'dim', 0, j * 0.07)
    }
  }

  // Stacked translucent tumblers on each well, with thin highlights on the rims.
  for (const x of centers) {
    for (let tube = 0; tube < 3; tube++) {
      const dx = x - 1.45 + tube * 0.123
      const top = 1.36 + (tube === 1 ? .061 : rand() * .14)
      pipe(glossy, [dx,1.155,2.01],[dx,top,2.01],.047,0xb5b2af,'litMetal',9)
      for(let y=1.28;y<top;y+=.021)
        pipe(glossy,[dx,y,2.01],[dx,y+.004,2.01],.05,0xfff8f0,'dim',9,true)
    }
  }

  // Downlights hang just below the soffit, leaving the patron side clear.
  for (let i = 0; i < 2 * centers.length; i++) {
    const x = (i + 0.5 - centers.length) * 1.805
    pipe(steel, [x, 2.833, 1.809], [x, 3.313, 1.809], 0.008, iron, 'plain', 5)
    place(steel, bell, x, 2.685, 1.809, 0.174, 0.158, iron, 'litMetal')
    pipe(body, [x, 2.676, 1.809], [x, 2.697, 1.809], 0.153, white, 'cream', 12)
  }

  return [body.finish(), glossy.finish(), steel.finish()]
}

// Separate footprints let the guest cross the concourse through the gap at
// the center. The flanking runs terminate just inside the timber posts.
const mainLeft = [-10, -2, 21.5, 24]
const mainRight = [2, 10, 21.5, 24]
const side = [12, 19, 21.5, 24]
const low = [9.8, 12, -10, -6.8]
const upstairs = [3, 11, 23, 26]
export const barBlocks = [
  mainLeft, mainRight, side, low,
  [-10,-8.15,17.1,21.5], [8.15,10,17.1,21.5],
]
export const highBarBlocks = [upstairs]

function joinery(scene, atlas) {
  const frame = new Batch(atlas, .64, .03)
  const fittings = new Batch(atlas, .21, .52)
  const cube = new THREE.BoxGeometry()
  const tube = new THREE.CylinderGeometry(1, 1, 1, 10)
  const mat = new THREE.Matrix4()
  const at = new THREE.Vector3(), size = new THREE.Vector3(), q = new THREE.Quaternion()
  const up = new THREE.Vector3(0,1,0), axis = new THREE.Vector3()
  const black = 0x181715, stone = 0x51494a
  const board = (batch,x,y,z,w,h,d,tint,key='plain',yaw=0,roll=0) => {
    q.setFromEuler(new THREE.Euler(0,yaw,roll,'YXZ'))
    mat.compose(at.set(x,y,z),q,size.set(w,h,d))
    batch.add(cube,mat,tint,key)
  }
  const rod = (a,b,r,tint,key='litMetal') => {
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const len = axis.length()
    at.set(...a).addScaledVector(axis,.5)
    mat.compose(at,q.setFromUnitVectors(up,axis.normalize()),size.set(r,len,r))
    fittings.add(tube,mat,tint,key)
  }
  const plankTint = [0xe3d5b1,0xb49a84,0xebe0cb,0x96877e,0xdac4aa,0x845c47,0xc6b09e,0xecd3b2]
  const grain = randomStream(91827)
  const tint = () => plankTint[Math.floor(grain()*plankTint.length)]

  // Wrap the wings around a bartender's well. At each corner the welded
  // footrest turns across the end panel, on a series of short standoffs.
  for (const s of [-1,1]) {
    const yaw = s*Math.PI/2
    board(frame,s*8.975,.53,17.54,1.71,1.06,.63,black)
    board(frame,s*8.555,.54,19.68,.61,1.08,3.92,black)
    board(frame,s*9.81,.54,19.68,.34,1.08,3.92,black)
    for(let i=0;i<7;i++) {
      const y=.162+.133*i
      board(frame,s*8.975,y,17.21,1.693,.13,.058,tint(),'wood')
      board(frame,s*8.24,y,19.416,4.348,.13,.04,tint(),'wood',yaw)
      board(frame,s*9.97,y,19.416,4.348,.13,.04,tint(),'wood',yaw)
    }
    for (const x of [8.222,9.803]) {
      board(fittings,x*s,.565,17.19,.048,.93,.044,black)
      for(const y of [.176,.92]) rod([s*x,y,17.156],[s*x,y,17.2],.009,0x979291)
    }
    for (const z of [17.22,19.36,21.5]) {
      board(fittings,s*8.216,.565,z,.043,.93,.055,black)
      for(const y of [.176,.92]) rod([s*8.184,y,z],[s*8.222,y,z],.009,0x979291)
    }
    board(fittings,s*8.975,1.088,17.487,1.835,.124,.757,stone,'litMetal')
    board(fittings,s*8.469,1.088,19.683,.82,.124,3.636,stone,'litMetal')
    board(fittings,s*9.81,1.024,19.683,.35,.075,3.636,stone,'litMetal')
    board(fittings,s*9.79,1.07,19.683,.17,.023,3.64,0x474548,'tray')
    for(const z of [18.3,19.86,21.06]) {
      board(frame,s*8.533,1.155,z,.68,.01,.29,0xffffff,'mat',yaw)
      board(fittings,s*8.5,1.158,z-.565,.28,.016,.35,0xd6d8de,'tray')
    }
    rod([s*8.115,.192,17.103],[s*8.115,.192,21.44],.026,black)
    rod([s*8.115,.192,17.103],[s*9.8,.192,17.103],.026,black)
    for(const z of [17.35,18.44,19.39,20.33,21.26])
      rod([s*8.115,.192,z],[s*8.256,.125,z],.018,black)
    for(const x of [8.32,8.93,9.56])
      rod([s*x,.192,17.103],[s*x,.12,17.238],.018,black)

    // The recessed entry is flanked by wood partitions and a welcome plaque.
    board(frame,s*2.07,1.64,22.769,2.46,3.28,.14,0xf5e6d4,'face',yaw)
    board(fittings,s*2.07,.069,22.77,.17,.138,2.46,black)
    board(frame,s*2.07,1.625,21.54,.16,3.25,.09,0x80523f,'wood')
    if(s===-1) {
      board(frame,-1.972,1.854,22.677,1.37,1.103,.072,black,'plain',Math.PI/2)
      board(frame,-1.933,1.854,22.677,1.302,1.041,.011,0xffffff,'welcome',Math.PI/2)
    }
  }

  // Angled reclaimed boards on the upstairs bar, visible through the arches.
  const pitch=.418
  for(let col=0;col<18;col++) {
    const s=col%2 ? -1 : 1
    const x=7+(col-8.5)*pitch
    for(let k=0;k<5;k++) {
      const y=3.935+k*.132
      board(frame,x,y,23.064,.458,.104,.032,tint(),'wood',0,s*.53)
    }
  }
  for (const y of [3.76,4.652]) board(fittings,7,y,23.042,7.841,.046,.039,black)
  for (const batch of [frame,fittings]) {
    const {geometry,material} = batch.finish()
    scene.add(new THREE.Mesh(geometry, material))
  }
}

export function createBars(scene, marks) {
  const atlas = barTextures(marks)
  const parts = buildBay(atlas), single = buildBay(atlas,true)
  const locations = [
    ['Main bar west', mainLeft],
    ['Main bar east', mainRight],
    ['Side bar', side],
    ['Low bar', low],
    ['Upper bar', upstairs],
  ]
  const bars = locations.map(([name,bounds]) => {
    const [x0,x1,z0,z1] = bounds
    const root = new THREE.Group()
    root.name = name
    if (bounds === low) {
      root.rotation.y = -Math.PI/2
      root.position.set(x1,0,(z0+z1)/2)
      root.scale.set((z1-z0)/3.74,.986,(x1-x0)/2.248)
    } else {
      root.rotation.y = Math.PI
      root.position.set((x0+x1)/2,bounds===upstairs ? 3.6 : 0,z1)
      root.scale.set((x1-x0)/10.98,.986,(z1-z0)/2.248)
    }
    for (const p of bounds === low ? single : parts) root.add(new THREE.Mesh(p.geometry,p.material))
    scene.add(root)
    return root
  })
  joinery(scene,atlas)
  return {
    update(t, dt, state) {
      const eye = state.camera.position
      for (const bar of bars) {
        bar.children[1].visible = eye.distanceToSquared(bar.position) < 32 * 32
      }
    },
  }
}
