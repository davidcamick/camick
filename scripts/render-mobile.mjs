// Run with Node and ffmpeg from the project root. By default capture the
// whole tour. Pass "posters" or clip names like "studio-football" to limit it.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, parse } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { flights, movie, poster, rooms } from '../src/world/mobileTour.mjs'

const clips = flights.map(([from, to]) => movie(from, to))
const targets = ['posters', ...clips.map(file => parse(file).name)]
const requested = process.argv.slice(2)
for (const name of requested) {
  if (!targets.includes(name)) throw new Error('Choose from ' + targets.join(', '))
}
const selected = name => !requested.length || requested.includes(name)
const viewport = { width: 360, height: 780 }

// Load the real renderer in isolation so the mobile app never needs to ship
// Three.js or perform the lighting solve to play these shots.
async function setUpCamera(page, origin) {
  await page.route(origin + 'record', route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>`
  }))
  await page.goto(origin + 'record')
  await page.evaluate(async () => {
    const [{ createWorld }, { endpoint, cuts, browse, rewind, locationLabel }] = await Promise.all([
      import('/src/studio/renderer.js'), import('/src/venues/routes.mjs')
    ])
    const canvas = document.querySelector('canvas')
    const noop = () => {}
    const world = await createWorld(canvas, noop, () => { throw new Error('Lost WebGL context') }, noop, noop, true)
    await world.warmUp()
    const state = {
      speed: 0, side: 0, walking: false, followGame: false, sunrise: 1,
      clubControls: { gentle: true }, reduced: true, overview: true
    }
    function position(zone) {
      state.zone = zone
      state.venueTime = cuts[zone].at(-1)?.[1] || 0
      state.pose = endpoint(zone, innerHeight > innerWidth)
    }
    function draw(dt) {
      state.label = locationLabel(state.zone, state.pose.z, state.pose.x)
      world.frame(state, dt)
      if (state.reduced) return canvas.toDataURL('image/webp', .88)
      return canvas.toDataURL('image/jpeg', .97)
    }
    window.capturePoster = zone => {
      position(zone)
      return draw(1 / 60)
    }
    window.startFlight = ([from, to]) => {
      position(from)
      state.reduced = state.overview = false
      state.tour = from === 3 && to === 0
        ? rewind(from, to, true)
        : browse(state.pose, from, to, true)
      return state.tour.duration
    }
    window.captureFrame = ([fraction, dt]) => {
      const { pose, zone, tour } = state
      state.elapsed = fraction * tour.duration
      tour.sample(state.elapsed, state)
      state.flightSpeed = zone === state.zone
        ? Math.hypot(state.pose.x - pose.x, state.pose.z - pose.z) / dt : 0
      if (state.zone && state.shotTime != null) state.venueTime = state.shotTime
      return draw(dt)
    }
  })
}

function save(file, dataURL) {
  writeFileSync(file, Buffer.from(dataURL.split(',')[1], 'base64'))
}
function encode(input, options, target) {
  console.log('Encoding', target)
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...input, ...options, join('public', target)], { stdio: 'inherit' })
}

async function render(page, dir) {
  mkdirSync('public/assets/tour', { recursive: true })
  if (selected('posters')) {
    const still = join(dir, 'still.webp')
    for (const [width, height] of [[624, 1352], [1184, 666]]) {
      await page.setViewportSize({ width, height })
      for (const zone of rooms.keys()) {
        save(still, await page.evaluate(i => window.capturePoster(i), zone))
        encode(['-i', still], ['-c:v', 'libwebp', '-compression_level', '6', '-quality', '74'], poster(zone, width > height))
      }
    }
  }
  await page.setViewportSize(viewport)
  for (const [index, file] of clips.entries()) {
    const name = parse(file).name
    if (!selected(name)) continue
    const duration = await page.evaluate(pair => window.startFlight(pair), flights[index])
    // Sample both endpoints at 24 fps of scene time. Playback at 36 fps
    // shortens the trip while keeping each step of the recorded camera path.
    const count = Math.round(duration * 24)
    console.log('Rendering', name, count + 1, 'frames')
    for (let i = 0; i <= count; i++) {
      const data = await page.evaluate(args => window.captureFrame(args), [i / count, duration / count])
      save(join(dir, name + '-' + i + '.jpg'), data)
    }
    encode(['-framerate', '36', '-i', join(dir, name + '-%d.jpg')], [
      '-vf', 'hqdn3d=3:2:4:3', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25',
      '-maxrate', '800k', '-bufsize', '400k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an'
    ], file)
  }
}

const server = await createServer({
  server: { host: '127.0.0.1', hmr: false }, optimizeDeps: { include: ['three'] }
})
const dir = mkdtempSync(join(tmpdir(), 'camick-tour-'))
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CAMICK_EXECUTABLE,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  await setUpCamera(page, server.resolvedUrls.local[0])
  await render(page, dir)
} finally {
  rmSync(dir, { recursive: true, force: true })
  await browser?.close()
  await server.close()
}
