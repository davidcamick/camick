// node scripts/bake-light.mjs   (requires ffmpeg)
// These are art-directed lighting probes, not captured HDRIs. Derive diffuse
// bounce from the graded plates, then restore clipped light sources in linear RGB.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'

const world = fileURLToPath(new URL('../public/world/', import.meta.url))
const width = 128, height = 64
// Azimuth right from -Z, elevation, radius in degrees, peak RGB radiance.
const rigs = {
  overlook: [[15, 5, 2.4, 98, 48, 14], [-38, 30, 4, 28, 19, 11], [45, 13, 6, 14, 4, 1]],
  football: [[-27, 15, 4, 42, 29, 23], [27, 15, 4, 42, 29, 23], [0, 45, 7, 24, 5, 2]],
  live: [[-40, 30, 6, 38, 1, 6], [38, 32, 5, 6, 18, 45], [0, 4, 6, 13, 2, 9]],
  films: [[-40, 24, 4, 62, 28, 9], [0, 22, 7, 32, 19, 7], [24, 12, 3, 28, 12, 4]],
  lab: [[0, 40, 6, 9, 32, 44], [-49, 5, 6, 1, 11, 19], [43, 5, 5, 2, 10, 19]],
  camp: [[39, 20, 3, 94, 55, 20], [-22, 25, 13, 2, 3, 4]],
}

const radians = Math.PI / 180
const clamp = n => Math.min(1, Math.max(0, n))
const direction = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]

function bake(name, rig) {
  const plate = execFileSync('ffmpeg', ['-v', 'error', '-i', world + name + '.webp',
    '-vf', 'scale=128:64:flags=area', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
  const lamps = rig.map(([a, e, r, ...rgb]) => ({
    axis: direction(a * radians, e * radians), variance: (r * radians) ** 2, rgb
  }))
  // Flat RGBE pixels, top row at +Y. Three's equirectUv maps -Z to u = 0.25.
  const pixels = Buffer.alloc(width * height * 4)
  for (let j = 0; j < height; j++) {
    const elevation = (.5 - (j + .5) / height) * Math.PI
    for (let i = 0; i < width; i++) {
      const [x, y, z] = direction(((i + .5) / width - .25) * 2 * Math.PI, elevation)
      const u = clamp(.5 + .66 * x), v = clamp(.65 - 1.05 * y)
      const p = (Math.round(v * 63) * 128 + Math.round(u * 127)) * 3
      // Cool soft fill behind camera. Fade away the mirrored plate at grazing angles.
      const ambient = .08 + .045 * y
      const gain = 1.8 * clamp(.05 - z) ** 2
      const rgb = [.64, .8, 1].map((sky, c) => sky * ambient + gain * (plate[p + c] / 255) ** 2.2)
      for (const { axis, variance, rgb: color } of lamps) {
        const d = (1 - x * axis[0] - y * axis[1] - z * axis[2]) / variance
        const falloff = Math.exp(-d) + .035 * Math.exp(-d / 12)
        for (let c = 0; c < 3; c++) rgb[c] += color[c] * falloff
      }
      const exponent = Math.ceil(Math.log2(Math.max(...rgb)))
      const offset = (j * width + i) * 4
      for (let c = 0; c < 3; c++) pixels[offset + c] = Math.round(rgb[c] * 255 / 2 ** exponent)
      pixels[offset + 3] = exponent + 128
    }
  }
  const header = Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 64 +X 128\n')
  const file = Buffer.concat([header, pixels])
  const decoded = new HDRLoader().setDataType(FloatType).parse(Uint8Array.from(file).buffer)
  if (decoded.width !== width || decoded.height !== height || !decoded.data.every(Number.isFinite)
      || Math.max(...decoded.data) < 10) throw new Error('Invalid probe for ' + name)
  writeFileSync(world + name + '.hdr', file)
}

for (const [name, rig] of Object.entries(rigs)) bake(name, rig)
