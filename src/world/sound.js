// All six keys share tones so the old and new spaces can ring together.
// [MIDI voicing, air filter Hz, air level, footfall lowpass Hz]
const rooms = [
  [[38, 45, 54, 64], 850, .09, 900],    // overlook
  [[38, 45, 50, 53], 520, .26, 1300],   // stadium tunnel
  [[33, 40, 48, 55], 980, .16, 740],    // stage
  [[41, 48, 57, 64], 360, .08, 990],    // soundstage
  [[33, 45, 52, 59], 630, .07, 1480],   // lab
  [[43, 50, 59, 69], 1230, .12, 520],   // dock
]

const tau = 2 * Math.PI
const hz = note => 440 * 2 ** ((note - 69) / 12)

// Render sparse accents once. No JS sequencer needs to keep time during a scroll.
function makeLoop(ctx, index, noise) {
  const rate = 12000
  const clip = ctx.createBuffer(2, rate * 16, rate)
  const [chord, airHz, air] = rooms[index]
  const left = clip.getChannelData(0), right = clip.getChannelData(1)

  // Bake the pads into the same short stereo clip as the ambience. Quantize
  // frequencies to whole cycles so detuned pairs join up at the loop point.
  chord.forEach((note, n) => {
    const cycles = Math.round(hz(note) * 16)
    const gain = [.047, .034, .026, .013][n], pan = [-.1, .25, -.62, .66][n]
    for (const offset of [0, n + 1]) {
      const angle = tau * (cycles + offset) / clip.length
      const k = 2 * Math.cos(angle)
      const phase = n * 1.7 + .6 * offset, amplitude = gain * (offset ? .65 : 1)
      let a = Math.sin(phase) * amplitude, b = Math.sin(phase + angle) * amplitude
      for (let i = 0; i < clip.length; i++) {
        const v = b * k - a
        a = b
        b = v
        left[i] += a * (1 - pan)
        right[i] += a * (1 + pan)
      }
    }
  })
  const alpha = 1 - Math.exp(-tau * airHz / rate)
  for (let c = 0; c < 2; c++) {
    const src = noise.getChannelData(c), data = clip.getChannelData(c)
    let wind = 0, low = 0
    for (let i = 0; i < data.length; i++) {
      wind += alpha * (src[i % src.length] - wind)
      low += alpha * (wind - low)
      data[i] += low * air * Math.min(1, i / 300, (data.length - i) / 300)
    }
  }

  function hit(start, duration, volume, pitch, sweep, pan, noise = 0) {
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate, u = t / duration
      const env = Math.min(1, t * 400) * (1 - u) ** 3
      const tone = Math.sin(tau * t * (pitch + sweep * u / 2))
      const x = volume * env * (tone + noise * (Math.random() - .5))
      const j = (Math.floor(start * rate) + i) % clip.length
      left[j] += x * (1 - pan)
      right[j] += x * (1 + pan)
    }
  }
  if (index === 1 || index === 2) {
    // Distant stands stomping in pairs become a muted four-on-the-floor kick.
    for (let i = 0; i < 32; i++) {
      if (index === 1 && i % 8 > 1) continue
      hit(i / 2, .42, index === 1 ? .07 : .13, 88, -82, 0, .012)
      hit(i / 2 + .09, .35, .024, 67, -36, .3)
    }
  } else if (index === 3) {
    for (let i = 0; i < 192; i++) hit(i / 12, .038, .006, 240, -80, -.5, 1.5)
  } else if (index === 5) {
    for (const start of [1.5, 1.73, 6.32, 12.1, 12.25]) {
      hit(start, .27, .005, 1900 + start * 36, 1100, Math.cos(start))
    }
  } else {
    const lab = index === 4
    const notes = lab ? [64, 69, 71, 76, 72, 69, 64, 59] : [66, 69, 64, 57]
    notes.forEach((note, i) => {
      const at = lab ? 2 * i + (i % 3) * .25 : 4 * i + .25
      hit(at, lab ? 1.7 : 3.8, .019, hz(note), -.3, -.5)
      hit(at + .34, 2.1, .011, hz(note) * 1.002, 0, .55)
    })
  }
  return clip
}

export function createSound() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) return { setChapter() {}, step() {}, setPaused() {}, dispose() {} }
  const ctx = new Audio({ latencyHint: 'playback' })
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const loops = new Map()
  let chapter = -1, timer, paused = true, closed = false, lastStep = -1, foot = 1

  const noise = ctx.createBuffer(2, 96000, 16000)
  for (let c = 0; c < 2; c++) {
    const data = noise.getChannelData(c)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }

  function setChapter(index) {
    if (closed || index === chapter || !rooms[index]) return
    chapter = index
    if (!loops.has(index)) {
      const bus = ctx.createGain()
      bus.gain.value = 0
      bus.connect(master)
      loops.set(index, bus)
      const cue = ctx.createBufferSource()
      cue.buffer = makeLoop(ctx, index, noise)
      cue.loop = true
      cue.connect(bus)
      cue.start()
    }
    const now = ctx.currentTime
    loops.forEach((bus, id) => bus.gain.setTargetAtTime(id === index ? 1 : 0, now, .42))
  }

  function step(speed) {
    if (paused || closed || !(speed >= .25)) return
    const now = ctx.currentTime
    if (now - lastStep < Math.max(.28, .66 - speed * .096)) return
    lastStep = now
    const tap = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
    const level = ctx.createGain(), pan = ctx.createStereoPanner()
    tap.buffer = noise
    filter.frequency.value = rooms[chapter][3] * (.82 + Math.random() * .36)
    filter.frequency.exponentialRampToValueAtTime(125, now + .085)
    level.gain.value = 0
    level.gain.linearRampToValueAtTime(.085 + .02 * speed, now + .008)
    level.gain.exponentialRampToValueAtTime(.0001, now + .2)
    pan.pan.value = (foot *= -1) * .24
    tap.connect(filter).connect(level).connect(pan).connect(master)
    tap.start(now, Math.random() * 5, .21)
  }

  function setPaused(value) {
    if (closed || paused === value) return
    paused = value
    clearTimeout(timer)
    if (!paused) ctx.resume().catch(() => {})
    master.gain.setTargetAtTime(paused ? 0 : .62, ctx.currentTime, paused ? .045 : .16)
    if (paused) timer = setTimeout(() => ctx.suspend().catch(() => {}), 280)
  }

  function dispose() {
    if (closed) return
    closed = true
    clearTimeout(timer)
    master.disconnect()
    loops.clear()
    ctx.close().catch(() => {})
  }

  setChapter(0)
  setPaused(false)
  return { setChapter, step, setPaused, dispose }
}
