import { buildWave } from './waves.js'

// Four original instrumental cuts for the resident set. Render each stem once
// so the same decks, sends, and cue points work with or without music files.
const RATE = 32768
const BEAT = 60 / 130
const STEP = BEAT / 4
const CUE = 8 * BEAT
const LENGTH = Math.ceil(76 * BEAT * RATE)
const ratio = (semis) => 2 ** (semis / 12)
const sine = (p) => Math.sin(2 * Math.PI * p)
const clip = (n) => Math.min(1, Math.max(0, n))

// Voicings in MIDI notes. Keeping a common tone across the changes gives the
// counter-melodies some room without making every instrument double the bass.
const cuts = [
  {
    name: 'Open Late',
    swing: 0.009,
    roots: [31, 27, 34, 29],
    chords: [
      [58, 62, 65, 69],
      [58, 62, 63, 67],
      [57, 58, 62, 65],
      [57, 60, 65, 67],
    ],
    lead: [
      { 2: 74, 5: 72, 7: 70, 10: 74, 14: 77 },
      { 2: 79, 5: 77, 10: 74, 13: 70 },
      { 0: 77, 3: 74, 6: 70, 10: 72, 12: 74 },
      { 2: 72, 6: 69, 9: 72, 12: 65, 15: 69 },
    ],
  },
  {
    name: 'Night Shift',
    swing: 0.006,
    roots: [26, 26, 29, 31],
    chords: [
      [53, 57, 60],
      [53, 57, 62],
      [53, 57, 60],
      [55, 58, 62],
    ],
    lead: [
      { 3: 62, 7: 65, 14: 69 },
      { 1: 72, 6: 69, 11: 62 },
      { 3: 65, 7: 69, 14: 72 },
      { 1: 74, 9: 70, 11: 69 },
    ],
  },
  {
    name: 'Side Door',
    swing: 0.023,
    roots: [34, 33, 26, 29],
    chords: [
      [57, 60, 62, 65],
      [55, 60, 62, 64],
      [53, 57, 60, 64],
      [55, 57, 60, 65],
    ],
    lead: [
      { 0: 77, 3: 81, 7: 77, 10: 74, 13: 72 },
      { 1: 76, 5: 72, 8: 69, 14: 72 },
      { 3: 69, 6: 72, 9: 76, 13: 77 },
      { 0: 79, 3: 77, 7: 76, 11: 72, 14: 69 },
    ],
  },
  {
    name: 'Last Light',
    swing: 0,
    roots: [29, 36, 31, 33],
    chords: [
      [57, 60, 64, 65],
      [55, 60, 64, 67],
      [55, 59, 62, 67],
      [57, 60, 64, 69],
    ],
    lead: [
      { 0: 76, 3: 77, 6: 81, 10: 79, 12: 76 },
      { 0: 72, 3: 76, 6: 79, 10: 76, 14: 74 },
      { 0: 71, 4: 74, 7: 79, 10: 83, 13: 81 },
      { 0: 81, 6: 76, 10: 72, 14: 74 },
    ],
  },
]

function patches(ctx) {
  // Use short, detuned wavetables instead of hundreds of live oscillators.
  const table = new Float32Array(4096)
  for (let i = 0; i < table.length; i++) {
    for (let h = 1; h <= 10; h++) table[i] += (sine((h * i) / 4096) / h) * (1 - h / 12)
  }
  const saw = (p) => table[Math.floor(4096 * p) & 4095]
  function voice(seconds, stereo, fn) {
    const b = ctx.createBuffer(stereo ? 2 : 1, Math.ceil(RATE * seconds), RATE)
    for (let channel = 0; channel < b.numberOfChannels; channel++) {
      const d = b.getChannelData(channel)
      for (let i = 0; i < d.length; i++) {
        const t = i / RATE
        d[i] = fn(t, channel ? 1 : -1) * clip(t * 350) * clip((seconds - t) * 16)
      }
    }
    return b
  }
  const saws = voice(1.35, true, (t, s) => {
    const p = 261.6256 * t + 0.034 * sine(5.8 * t) * clip(t * 4)
    return (
      Math.tanh(
        0.47 * saw(p) +
          0.38 * saw(p * (1 + s * 0.005) + 0.21) +
          0.4 * saw(p * (1 - s * 0.011) + 0.49) +
          0.3 * saw(p * 0.5),
      ) *
      (0.59 + 0.41 * Math.exp(-7 * t))
    )
  })
  const brass = voice(0.88, true, (t, s) => {
    const p = 130.8128 * t * (1 + s * 0.002) - 0.23 * Math.exp(-40 * t)
    return (
      Math.tanh(1.45 * sine(p + 0.21 * sine(2 * p) * Math.exp(-6 * t)) + 0.44 * saw(p * 2.013)) *
      Math.exp(-3.7 * t)
    )
  })
  const grit = voice(0.95, false, (t) => {
    const p = 55 * t
    const fm = 0.13 * sine(3 * p) * (0.64 + 0.36 * sine(3.2 * t))
    return Math.tanh(0.99 * sine(p) + 0.47 * sine(2 * p + fm) + 0.35 * saw(p + fm)) * Math.exp(-0.89 * t)
  })
  const sub = voice(1.4, false, (t) => {
    const p = 55 * t + 0.1 * (1 - Math.exp(-60 * t))
    return (
      Math.tanh(1.42 * sine(p) + 0.34 * sine(2 * p) + 0.2 * sine(3 * p) * Math.exp(-15 * t)) *
      Math.exp(-0.74 * t)
    )
  })
  return { saws, brass, grit, sub }
}

async function renderCut(Offline, bank, synth, id, signal) {
  const spec = cuts[id]
  const context = new Offline(2, LENGTH, RATE)
  const out = context.destination
  const bass = context.createGain(),
    music = context.createGain()
  bass.connect(out)
  music.connect(out)

  // Premix three stereo stems. Scheduling thousands of Web Audio sources
  // up front would otherwise delay entry, particularly on mobile browsers.
  const stems = new Map([out, bass, music].map((bus) => [bus, context.createBuffer(2, LENGTH, RATE)]))
  const samples = new Map()
  function channelsOf(sample) {
    // The live opener can acquire a bank sample during a yield. Web Audio
    // may then detach its older channel views, so refresh those on demand.
    if (!samples.get(sample)?.[0].length)
      samples.set(sample, [sample.getChannelData(0), sample.getChannelData(sample.numberOfChannels - 1)])
    return samples.get(sample)
  }
  function play(sample, at, level, speed = 1, bus = out, length = Infinity, pan = 0) {
    const offset = Math.round(at * RATE)
    if (offset >= LENGTH || offset < 0) return
    const source = channelsOf(sample),
      target = channelsOf(stems.get(bus))
    const step = (sample.sampleRate / RATE) * speed
    const count = Math.min(Math.floor((sample.length - 1) / step), Math.round(length * RATE), LENGTH - offset)
    const release = length < sample.duration / speed ? Math.ceil(count * 0.21) : 48
    const trim = level * (bus === music ? 1.62 : bus === bass ? 0.78 : 1)
    const left = trim * Math.sqrt(1 - pan),
      right = trim * Math.sqrt(1 + pan)
    for (let i = 0; i < count; i++) {
      const pos = step * i,
        index = pos | 0,
        frac = pos - index
      const gain = i < count - release ? 1 : (count - i) / release
      for (let channel = 0; channel < 2; channel++) {
        const d = source[channel]
        target[channel][offset + i] +=
          (d[index] + frac * (d[index + 1] - d[index])) * gain * (channel ? right : left)
      }
    }
  }

  function kick(at) {
    play(bank.kick, at, 0.69, [1, 0.97, 1.09, 1][id], out, 0.416)
    // Sidechain the music to the actual kick pattern, including broken beats.
    for (const bus of [bass, music]) {
      const g = bus.gain
      g.setValueAtTime(1, Math.max(0, at - 0.008))
      g.linearRampToValueAtTime(bus === bass ? 0.09 : 0.36, at + 0.002)
      g.setValueAtTime(bus === bass ? 0.09 : 0.36, at + 0.041)
      g.linearRampToValueAtTime(1, at + 0.162)
    }
  }
  function chord(notes, at, amount, length, patch = bank.keys, base = 62) {
    notes.forEach((n, i) =>
      play(patch, at + i * 0.003, amount, ratio(n - base), music, length, i % 2 ? 0.26 : -0.26),
    )
  }
  function motif(note, at, wide) {
    const sample = [bank.hook, synth.brass, bank.keys, synth.saws][id]
    const speed = ratio(note - [72, 60, 62, 72][id])
    const amp = [0.245, 0.226, 0.315, 0.25][id]
    const duration = [0.31, 0.193, 0.28, 0.55][id]
    play(sample, at, amp, speed, music, duration)
    if (wide) play(sample, at + 0.012, amp * 0.48, speed * 0.501, music, duration)
    // Dotted eighth and quarter-and-a-half echoes sit between the hook notes.
    play(sample, at + 3 * STEP, 0.225 * amp, speed * 0.997, music, 0.22, -0.69)
    play(sample, at + 6 * STEP, 0.098 * amp, speed * 1.003, music, 0.18, 0.69)
  }

  for (let bar = -2; bar <= 16; bar++) {
    if (bar % 4 === 0) await new Promise((resolve) => setTimeout(resolve, 0))
    if (signal?.aborted) throw new Error("Set stopped")
    const at = (bar + 2) * 4 * BEAT
    const phrase = (bar + 16) % 4
    const tail = bar === 16,
      intro = bar < 0
    const turn = bar === 7 || bar === 15
    const root = spec.roots[phrase],
      notes = spec.chords[phrase]
    const lift = bar >= 8 && bar < 14
    if (bar === 0 || bar === 8) play(bank.crash, at, 0.42)
    if (bar === -2 || bar === 6 || bar === 14) play(bank.sweep, at, 0.16, 130 / 128)
    if (!tail && !intro && id === 3) chord(notes, at, 0.102, 3.9 * BEAT, synth.saws, 72)
    for (let i = 0; i < 16; i++) {
      const t = at + STEP * i + (i % 2 ? spec.swing : 0)
      const fill = turn && i >= 12
      // The incoming deck can layer this two-bar drum figure under the
      // outgoing melody before the main bassline first appears at the cue.
      const kickStep = id === 2 && !intro ? [0, 6, 10, ...(phrase % 2 ? [14] : [])].includes(i) : i % 4 === 0
      if (kickStep && !fill) kick(t)
      if (i % 8 === 4 && !fill) {
        play(bank.clap, t + 0.004, 0.49, [1, 0.87, 1.12, 1.03][id])
        if (lift || id === 2) play(bank.clap, t + 0.017, 0.16, 1.32, out, 0.115)
      }
      if (i % 4 === 2 && !fill)
        play(bank.hat, t, 0.194, 1 + 0.04 * phrase, out, id === 2 ? 0.086 : 0.186, 0.23)
      if (i % 2 && !fill && (lift || phrase % 2 || id === 2))
        play(bank.tick, t, i % 4 === 1 ? 0.09 : 0.165, 1.13, out, 0.081, i % 4 === 1 ? -0.5 : 0.42)
      if ((id === 2 || id === 1) && (i === 3 || i === 11))
        play(bank.tom, t, 0.154, i === 3 ? 1.84 : 1.29, out, 0.12, i === 3 ? 0.37 : -0.37)
      if (fill) {
        if (i !== 15) play(bank.clap, t, 0.19 + (i - 12) * 0.06, 1 + (i - 12) * 0.16, out, 0.092)
        continue
      }
      if (intro || tail) {
        if (i === 2 || i === 10) chord(notes, t, 0.056, 0.14)
        continue
      }
      if (bar % 4 === 3 && i === 11) play(bank.tom, t, 0.19, 0.87)
      if (id === 0) {
        if ([2, 6, 10, 14].includes(i))
          play(bank.bass, t, 0.57, ratio(root - 31 + (phrase % 2 && i === 14 ? 7 : 0)), bass, 0.222)
        if ([0, 3, 6, 10, 13].includes(i)) chord(notes, t, i === 0 ? 0.19 : 0.145, 0.33)
      } else if (id === 1) {
        if ([0, 2, 5, 8, 10, 13].includes(i))
          play(
            synth.grit,
            t,
            0.55,
            ratio(root - 33 + (i === 5 || i === 13 ? 12 : 0)),
            bass,
            i % 4 === 1 ? 0.095 : 0.219,
          )
        if (i === 6 || i === 14) chord(notes, t, 0.091, 0.13, synth.brass, 60)
      } else if (id === 2) {
        if ([0, 5, 8, 11, 14].includes(i))
          play(synth.sub, t, 0.53, ratio(root - 33 + (i === 5 ? 7 : 0)), bass, i === 0 ? 0.48 : 0.257)
        if ([1, 4, 7, 10, 13].includes(i)) chord(notes, t, 0.147, i === 4 ? 0.31 : 0.16)
      } else {
        if (i % 4 === 2 || (lift && i % 4 === 3))
          play(bank.bass, t, 0.552, ratio(root - 31 + (i % 4 === 3 ? 12 : 0)), bass, lift ? 0.111 : 0.206)
        if (i % 2 === 0) play(bank.keys, t, 0.15, ratio(notes[(i / 2) % 4] + 12 - 62), music, 0.177)
      }
      // Thin out the foreground to leave space for the next deck's pickup.
      const note = spec.lead[phrase][i]
      if (note && bar < 15) motif(note, t, lift)
    }
  }
  for (const [bus, stem] of stems) {
    const player = context.createBufferSource()
    player.buffer = stem
    player.connect(bus)
    player.start()
  }
  stems.clear()
  samples.clear()
  const buffer = await context.startRendering()
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)]
  let power = 0
  for (const d of channels) for (let i = 0; i < d.length; i++) power += d[i] * d[i]
  const trim = 0.179 / Math.sqrt(Math.max(1e-6, power / (2 * buffer.length)))
  // Preserve transients below the soft knee, leaving headroom for the mixer.
  for (const d of channels)
    for (let i = 0; i < d.length; i++) {
      const x = d[i] * trim
      d[i] = Math.abs(x) < 0.68 ? x : Math.sign(x) * (0.68 + 0.205 * Math.tanh((Math.abs(x) - 0.68) / 0.205))
    }
  return {
    name: spec.name,
    artist: 'Two Dimes · Original set',
    bpm: 130,
    level: 1,
    cue: CUE,
    sourceCue: CUE,
    buffer,
  }
}

export async function makeHouseSet(ctx, bank, signal) {
  const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext
  if (!Offline) throw new Error('Offline audio rendering unavailable')
  const synth = patches(ctx)
  const tracks = []
  for (let id = 0; id < cuts.length; id++) {
    if (signal?.aborted) break
    const track = await renderCut(Offline, bank, synth, id, signal)
    track.wave = await buildWave(track.buffer, signal)
    tracks.push(track)
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  return tracks
}
