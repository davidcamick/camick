import { asset } from '../data/asset.js'
import { createDecks, DJ_BPM, DJ_BEAT } from './decks.js'
import { newSet } from './setlist.js'
import { loadClubWaves, makeWave } from './waves.js'
import { makeHouseSet } from './houseSet.js'
import { normalDensity, visibleDensity } from './modes.js'
// The live 128 BPM intro can continue on its own on limited devices. The DJ
// takes over at a phrase boundary and drives the same show at 130 BPM.
const BEAT = 60 / 128
const STEP = BEAT / 4
const BAR = 4 * BEAT
const RATE = 32768 // exactly 3840 samples per sixteenth note
const TAU = 2 * Math.PI
const clamp = (x) => Math.max(0, Math.min(1, x))
const transpose = (n) => 2 ** (n / 12)
const frequency = (n) => 440 * transpose(n - 69)

// Split the sound bank into small jobs to warm up while the first view is
// on screen. No playback context is opened until the listener opts in.
function* samples(createBuffer) {
  let seed = 725055
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const noise = () => random() * 2 - 1
  const sine = (phase) => Math.sin(TAU * phase)
  function render(seconds, channel, stereo = false, rate = RATE) {
    const b = createBuffer(stereo ? 2 : 1, Math.ceil(seconds * rate), rate)
    for (let ch = 0; ch < b.numberOfChannels; ch++) {
      const a = b.getChannelData(ch)
      const sample = channel(ch)
      for (let i = 0; i < a.length; i++) {
        a[i] = sample(i / rate, i) * Math.min(1, (a.length - i) / 96)
      }
    }
    return b
  }

  // Damped two-pole resonator for air, venue chatter and the snare skin.
  function resonator(hz, bandwidth, rate = RATE) {
    const r = Math.exp((-Math.PI * bandwidth) / rate)
    const c = 2 * r * Math.cos((TAU * hz) / rate)
    let a = 0,
      b = 0,
      x1 = 0,
      x2 = 0
    return (x) => {
      const y = (1 - r) * (x - x2) + c * a - r * r * b
      x2 = x1
      x1 = x
      b = a
      a = y
      return y
    }
  }

  const kick = render(0.46, () => (t) => {
    // Integral of a downward pitch envelope resolving just below G1.
    const p = 48 * t + 1.73 * (1 - Math.exp(-60 * t)) + 0.46 * (1 - Math.exp(-430 * t))
    const body = Math.tanh(1.7 * sine(p) + 0.19 * sine(2 * p))
    return (body * Math.exp(-6.7 * t) + noise() * 0.29 * Math.exp(-500 * t)) * clamp(t * 1700)
  })
  const clap = render(0.36, () => {
    const pap = resonator(1290, 1120),
      fuzz = resonator(4050, 2900)
    return (t) => {
      const n = noise()
      const slaps = t < 0.032 ? Math.exp(-(t % 0.0107) * 235) : 0.87 * Math.exp(-23 * (t - 0.032))
      return (
        (pap(n) + fuzz(n) * 0.65) * slaps * 1.72 +
        sine(183 * t + 0.36 * (1 - Math.exp(-180 * t))) * 0.29 * Math.exp(-31 * t)
      )
    }
  })
  yield
  function cymbal(duration, decay) {
    return render(duration, () => {
      let last = 0
      const ring = resonator(8560, 3100)
      return (t) => {
        const n = noise()
        const high = (n - last) * 0.26 + ring(n) * 0.62
        last = n
        return high * Math.exp(-t * decay) * clamp(t * 800)
      }
    })
  }
  const hat = cymbal(0.22, 15)
  const tick = cymbal(0.074, 64)
  const crash = cymbal(2.6, 2.4)
  yield
  const tom = render(
    0.28,
    () => (t) =>
      (sine(111 * t + 0.77 * (1 - Math.exp(-83 * t))) * 0.75 + noise() * Math.exp(-150 * t) * 0.28) *
      Math.exp(-16 * t) *
      clamp(t * 1250),
  )

  // Warm bass plucks. The root and octave are locked in phase. The first
  // 90 ms open up extra upper harmonics to give small speakers some bite.
  const bass = render(0.42, () => (t) => {
    const p = frequency(31) * t + 0.026 * (1 - Math.exp(-75 * t))
    const growl = (0.4 * sine(3 * p) + 0.26 * sine(4 * p) + 0.18 * sine(5 * p)) * Math.exp(-15 * t)
    return Math.tanh(1.23 * sine(p) + 0.43 * sine(2 * p) + growl) * clamp(t * 150) * Math.exp(-3.9 * t)
  })
  yield

  // A small band-limited wavetable. Render the ensemble up front to make
  // the long, detuned chords cost one stereo voice each during playback.
  const table = new Float32Array(4096)
  for (let i = 0; i < table.length; i++) {
    for (let h = 1; h <= 12; h++) table[i] += (sine((i / 4096) * h) * Math.exp(-h * 0.12)) / h
  }
  const wave = (p) => table[Math.floor(p * 4096) & 4095]
  function pad(notes) {
    const hz = notes.map(frequency)
    return render(
      BAR + 0.48,
      (ch) => {
        const drift = ch ? 1.0029 : 0.9972
        return (t) => {
          let y = 0
          for (let k = 0; k < hz.length; k++) {
            const p = hz[k] * t
            y +=
              wave(p * drift + 0.13 * k) +
              0.68 * wave(p / drift + 0.3 * k) +
              0.48 * wave(p * 0.5 + 0.65 * k)
          }
          const sidechain = 0.31 + 0.69 * clamp((t % BEAT) * 5.9)
          return (
            y * 0.174 * sidechain * clamp(t * 7.6) * Math.exp(-0.57 * t) * clamp((BAR + 0.48 - t) * 2)
          )
        }
      },
      true,
      RATE / 2,
    )
  }
  const pads = []
  for (const chord of voicings) {
    pads.push(pad(chord))
    yield
  }
  const keys = render(
    0.91,
    (ch) => (t) => {
      const p = frequency(62) * t * (ch ? 1.0019 : 0.9981)
      const hammer = Math.exp(-17 * t)
      const bell = sine(p + 0.086 * sine(2.002 * p) * hammer)
      return (
        (0.51 * bell +
          0.21 * sine(p * 2.005) +
          0.35 * wave(p * 0.999) +
          0.16 * sine(4.06 * p) * hammer) *
        clamp(t * 550) *
        Math.exp(-5.85 * t)
      )
    },
    true,
  )
  yield
  const hook = render(
    0.81,
    (ch) => (t) => {
      const p =
        frequency(72) * t + 0.037 * sine(4.8 * t) * clamp(t * 6) - 0.19 * (1 - Math.exp(-54 * t))
      const w = wave(p * (ch ? 1.004 : 0.996)) + 0.57 * wave(p * (ch ? 0.993 : 1.007) + 0.2)
      const voice = 0.62 * w + 0.55 * wave(p * 0.5) + 0.27 * sine(p * 2.003)
      return Math.tanh(voice) * clamp(t * 65) * Math.exp(-4.32 * t)
    },
    true,
  )
  yield

  const sweep = render(
    BAR * 2,
    () => {
      let low = 0
      return (t) => {
        const a = t / (BAR * 2)
        low += (noise() - low) * (0.04 + 0.94 * a ** 3)
        return (low + 0.075 * wave(94 * t + 48 * t * t)) * a * a
      }
    },
    true,
  )
  yield

  // Crowd wash blends independent, speech-band resonances with overlapping
  // vowel glides. Keep the bed wide, low and free of identifiable speech.
  const crowdRate = RATE / 2
  const crowd = render(
    3.8,
    (ch) => {
      const chest = resonator(430, 290, crowdRate),
        mouth = resonator(965, 570, crowdRate)
      const air = resonator(2300, 1610, crowdRate)
      const voices = Array.from({ length: 4 }, () => [
        140 + random() * 245,
        random(),
        0.23 + random() * 0.7,
      ])
      return (t) => {
        const n = noise()
        let y = 1.61 * chest(n) + 1.05 * mouth(n) + 0.42 * air(n)
        for (let i = 0; i < voices.length; i++) {
          const v = voices[i]
          const f = sine(t * v[2] + v[1])
          const p = v[0] * t + 9 * f + 0.68 * sine(2.1 * t + v[1])
          y += (0.041 * wave(p) + 0.025 * wave(p * 2.001)) * clamp(f * 1.8)
        }
        return y * clamp(t * 170) * (0.81 + 0.14 * sine(0.77 * t + ch * 0.18) + 0.05 * sine(3.5 * t))
      }
    },
    true,
    crowdRate,
  )
  yield
  const cheer = render(
    2.7,
    () => {
      const band = resonator(1140, 1070, crowdRate)
      return (t) => {
        const p = 336 * t + 47 * (1 - Math.exp(-7 * t)) - 32 * t * t
        const whoop = wave(p) + 0.7 * wave(p * 1.124) + 0.8 * wave(p * 1.42 + 0.63 * sine(t * 5))
        return (band(noise()) * 1.16 + whoop * 0.081) * clamp(t * 5) * Math.exp(-1.42 * t)
      }
    },
    true,
    crowdRate,
  )
  yield
  const jet = render(
    1.68,
    () => {
      const hiss = resonator(2850, 2550),
        rush = resonator(630, 495)
      return (t) => {
        const n = noise()
        return (
          (hiss(n) * 0.72 + rush(n) * 1.4 + n * 0.21) *
          (0.74 + 0.27 * Math.exp(-7 * t) + 0.05 * sine(t * 7.4)) *
          clamp(t * 86) *
          clamp((1.65 - t) * 1.86)
        )
      }
    },
    true,
  )
  yield
  const pop = render(0.68, () => {
    const hollow = resonator(490, 630)
    return (t) => {
      const n = noise()
      return (
        (sine(74 * t + 1 - Math.exp(-140 * t)) * 0.78 + 1.8 * hollow(n)) * Math.exp(-23 * t) +
        0.37 * n * Math.exp(-7.2 * t)
      )
    }
  })
  const room = (sampleRate) =>
    render(
      1.56,
      (ch) => {
        // Early reflections precede the diffuse tail of an occupied hall.
        const ratio = sampleRate / RATE
        const taps = new Map(
          [
            [571 + 77 * ch, 0.34],
            [891 - 33 * ch, -0.28],
            [1460 + 107 * ch, 0.23],
            [2321 - 60 * ch, 0.17],
          ].map(([i, value]) => [Math.round(i * ratio), value]),
        )
        const decay = 0.021 / Math.sqrt(ratio)
        return (t, i) =>
          (taps.get(i) || 0) + noise() * decay * Math.exp(-4.6 * t) * clamp((t - 0.016) * 50)
      },
      true,
      sampleRate,
    )
  // A low ventilation bed remains under the sound of footsteps after closing.
  const air = render(4, (ch) => {
    const duct = resonator(143 + 7 * ch, 74)
    const breeze = resonator(560 + ch * 60, 460)
    return (t) => {
      const n = noise()
      const fade = clamp(Math.min(t, 4 - t) * 9)
      return fade * (duct(n) * 1.6 + breeze(n) * .26 + .061 * sine(60 * t) + .028 * sine(120 * t))
    }
  }, true)
  yield
  return {
    air,
    kick,
    clap,
    tick,
    hat,
    crash,
    tom,
    bass,
    pads,
    keys,
    hook,
    sweep,
    crowd,
    cheer,
    jet,
    pop,
    room,
  }
}

// G minor. Two four-bar phrases, with the last chord changing on the reply.
const voicings = [
  [55, 58, 62, 69],
  [51, 58, 62, 67],
  [53, 58, 62, 72],
  [53, 57, 60, 67],
  [50, 57, 60, 65],
]
const roots = [31, 27, 34, 29, 26]
const phrases = [
  { 2: 74, 5: 72, 6: 70, 10: 67, 14: 70 },
  { 1: 67, 6: 62, 10: 65, 12: 67 },
  { 2: 70, 5: 72, 8: 74, 11: 77, 14: 74 },
  { 2: 72, 7: 69, 12: 65 },
  { 2: 74, 5: 72, 6: 70, 10: 67, 13: 65, 15: 67 },
  { 3: 70, 6: 67, 10: 74, 14: 75 },
  { 2: 74, 6: 70, 9: 72, 11: 70, 14: 65 },
  { 2: 69, 6: 65, 9: 62 },
]

function makeMixer(ctx, bank, destination) {
  function gain(to, value = 1) {
    const g = ctx.createGain()
    g.gain.value = value
    g.connect(to)
    return g
  }
  function filter(to, type, hz) {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    f.Q.value = 0.58
    f.connect(to)
    return f
  }
  const volume = gain(destination, 0)
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -13
  compressor.ratio.value = 4.2
  compressor.knee.value = 9
  compressor.attack.value = 0.003
  compressor.release.value = 0.163
  // Bodycam-style soft saturation also contains simultaneous FX transients.
  const limiter = ctx.createWaveShaper()
  limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.97 * Math.tanh(1.35 * (i / 1024 - 1)))
  compressor.connect(gain(limiter, 0.49))
  limiter.connect(volume)
  const output = filter(compressor, 'highpass', 27)
  // Fade the entire live mix, including the reverb return. Keep the transport
  // running so its first beat back stays locked to the lighting clock.
  const program = gain(output, 0)
  const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(program)
  if (panner.pan) panner.connect(program)
  const direct = gain(panner)
  const occlusion = filter(direct, 'lowpass', 16500)
  const mains = gain(occlusion)
  const pa = gain(mains)
  const room = ctx.createConvolver()
  room.normalize = false
  room.buffer = bank.room(ctx.sampleRate)
  const hall = gain(filter(program, 'lowpass', 6400))
  room.connect(hall)
  const wet = filter(room, 'highpass', 220)
  mains.connect(gain(wet, 0.27))
  const melody = gain(pa)
  melody.connect(gain(wet, 0.23))
  // A dotted-eighth tape echo with a filtered feedback path.
  const echo = ctx.createDelay(1)
  echo.delayTime.value = BEAT * 0.75
  melody.connect(gain(echo, 0.24))
  const repeats = filter(filter(pa, 'lowpass', 4400), 'highpass', 470)
  echo.connect(repeats)
  repeats.connect(gain(echo, 0.33))

  const crowd = gain(program, 0)
  crowd.connect(gain(wet, 0.47))
  const bed = ctx.createBufferSource()
  bed.buffer = bank.crowd
  bed.loop = true
  bed.connect(gain(crowd, 0.135))
  bed.start()
  const fx = gain(program)
  fx.connect(gain(wet, 0.53))
  const ambience = gain(output, 0)
  const ventilation = ctx.createBufferSource()
  ventilation.buffer = bank.air
  ventilation.loop = true
  ventilation.connect(gain(ambience, .053))
  ventilation.start()
  function play(buffer, when, amplitude, rate = 1, bus = pa, gate = 0) {
    const voice = ctx.createBufferSource()
    voice.buffer = buffer
    voice.playbackRate.value = rate
    const env = gain(bus, amplitude)
    voice.connect(env)
    voice.start(when)
    if (gate) {
      env.gain.setValueAtTime(amplitude, when + gate * 0.76)
      env.gain.linearRampToValueAtTime(0, when + gate)
      voice.stop(when + gate + 0.005)
    }
  }
  return { volume, program, ambience, panner, direct, occlusion, fx, melody, crowd, pa, mains, play,
    hall, dispose() {
      bed.stop()
      ventilation.stop()
      echo.disconnect()
      room.disconnect()
      volume.disconnect()
    },
  }
}

function sequence(i, at, bank, m) {
  const bar = Math.floor(i / 16) % 32
  const p = bar % 8
  const s = i % 16
  const groove = bar < 16
  const build = bar >= 24
  const peak = bar >= 30
  const c = p === 7 ? 4 : p % 4
  const swing = at + (s % 2 ? 0.011 : 0)
  const { play, melody, pa, crowd } = m
  if (s === 0) {
    if (bar < 31) play(bank.pads[c], at, groove ? 0.18 : 0.245)
    if (p === 0) play(bank.crash, at, groove ? 0.26 : 0.14)
    if (bar === 0 || bar === 16) play(bank.cheer, at + 0.08, 0.36, 1, crowd)
    if (bar === 14 || bar === 30) play(bank.sweep, at, 0.18)
  }
  if (bar === 31 && s >= 12) return // One beat of space before the downbeat
  if (groove || build) {
    if (s % 4 === 0 && !(p === 7 && s === 12)) play(bank.kick, at, groove ? 0.93 : 0.73)
    if (s % 8 === 4) play(bank.clap, at + 0.005, 0.53)
    if (s % 4 === 2) play(bank.hat, at, 0.189, p % 2 ? 1.04 : 0.97)
    if (s % 2 && (bar >= 8 || p % 2)) play(bank.tick, swing, s % 4 === 1 ? 0.072 : 0.127, 1.06)
    if (p % 4 === 3 && (s === 11 || s === 14 || s === 15))
      play(bank.tom, swing, 0.31, s === 11 ? 1.37 : 0.96)
  }
  if (peak) {
    if (p === 7 || s % 2 === 0)
      play(bank.clap, at, 0.16 + (p - 6 + s / 16) * 0.145, 1.1 + (p - 6 + s / 16) * 0.24, pa, 0.102)
  }
  if (groove || (build && !peak)) {
    if (s % 4 === 2 || s === 5 || (p % 2 === 1 && s === 9)) {
      const pickup = s === 14 && p % 2 ? 7 : 0
      play(
        bank.bass,
        swing,
        s % 2 ? 0.32 : 0.57,
        transpose(roots[c] - 31 + pickup),
        pa,
        s % 2 ? 0.097 : 0.212,
      )
    }
  }
  if (s === 2 || s === 7 || s === 10 || (p % 2 && s === 13)) {
    const amp = groove ? 0.099 : 0.14
    for (const note of voicings[c])
      play(bank.keys, swing, amp, transpose(note - 62), melody, groove ? 0.278 : 0.59)
  }
  const note = phrases[p][s]
  if (note && (bar < 16 || bar >= 20)) {
    play(bank.hook, swing, bar < 16 ? 0.218 : 0.17, transpose(note - 72), melody)
    if (bar >= 8 && bar < 16) play(bank.hook, swing + 0.013, 0.129, transpose(note - 84), melody)
  }
}

// The same order drives the silent walkthrough before sound is enabled.
// It contains only metadata and low-resolution spectral envelopes.
const waves = loadClubWaves()
export const fallbackOrder = newSet().map(t=>({...t,wave:waves[t.slot]}))
const pack = '/assets/dimes/club.mp3'

// The app owns this context. The gallery, stadium and both decks are mixed
// through one master, so the user gesture, volume and pause apply to all.
export function createAudio(ctx, destination) {
  const order=fallbackOrder
  const controller=new AbortController()
  const {signal}=controller
  let bank, m, timer, origin, next, active=false
  let decks, club, house, imported, queue, mixAt, mixPhase, firstSelection=0, currentSet='intro'
  let pendingTrack=null, cueAt, pendingOffset=0, phaseOffset=0
  const embedded=globalThis.window?.__camickFiles?.[pack]?.startsWith('blob:')
  const bundled=!!globalThis.document?.querySelector('meta[name="club-music"]')
  let loading=!!(embedded||bundled), loadFailed=!loading
  async function loadSet() {
    if (!loading) return
    try {
      const src=asset(pack)
      if(src!==pack&&!embedded) throw new Error('Local mix unavailable')
      const response=await fetch(src, {signal,redirect:'error',mode:embedded?'cors':'same-origin'})
      if (!response.ok) throw new Error('Club mix unavailable')
      // A single buffer retains the original beat-aligned pickup and tails.
      const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
      if(signal.aborted)return
      if(Math.abs(buffer.duration-order.length*76*DJ_BEAT)>.08)throw new Error('Incomplete mix')
      club=order.map(track=>({...track,buffer,cue:(76*track.slot+8)*DJ_BEAT,level:1}))
      if(currentSet==='intro'||pendingTrack!==null)selectSet('club',pendingTrack??0)
    } catch {
      if(signal.aborted)return
      loadFailed=true
      if(currentSet==='intro' && house)selectSet('house')
    } finally {
      loading=false
    }
  }
  function setMix(tracks, name, first=0) {
    if (!tracks?.length || !decks) return
    firstSelection=first
    queue=tracks.map(t=>({...t,sourceKind:name}))
    currentSet=name
    if (origin===undefined) return
    const now=ctx.currentTime
    if (mixAt===undefined || now<mixAt) {
      // Take the mix on a bar line. Manual selections can punch in on the next kick.
      const beat=(now+.075-origin)/BEAT
      const step=name==='club' && pendingTrack===null ? Math.max(0,Math.ceil(beat/4)*4)
        : Math.max(0,Math.ceil(beat))
      mixAt=origin+step*BEAT
      mixPhase=step*BEAT
      cueAt=mixAt
      pendingOffset=7.5-mixPhase
      m.pa.gain.cancelScheduledValues(now)
      m.pa.gain.setValueAtTime(1,Math.max(now,mixAt-.035))
      m.pa.gain.linearRampToValueAtTime(0,mixAt+.01)
      decks.start(queue,mixAt,first)
    } else {
      // A manual skip is quantized to the next kick too. Keep the room
      // clock continuous so dancers, moving heads and vapor never jump.
      const kick=Math.ceil((now+.05-mixAt)/DJ_BEAT)
      cueAt=mixAt+kick*DJ_BEAT
      pendingOffset=7.5+30*(first%2)-mixPhase-kick*BEAT
      decks.start(queue,cueAt,first)
    }
  }
  function djStatus() {
    if (!decks || mixAt===undefined || ctx.currentTime<mixAt) return null
    const s=decks.audible()
    if (!s) return null
    return {...s,set:s.tracks[s.index].sourceKind,track:s.tracks[s.index],upNext:s.tracks[s.next],count:s.tracks.length}
  }
  function tracks(name) {
    if(name==='club')return club??[]
    if(name==='house')return house??[]
    return name==='local' ? imported??[] : []
  }
  function selectSet(name, first=0) {
    if(signal.aborted)return false
    const list=tracks(name)
    if (name==='club' && !list.length && loading) pendingTrack=first
    if (!list?.length) return false
    setMix(list,name,first)
    pendingTrack=null
    return true
  }
  function setImports(tracks) {
    if(signal.aborted)return
    imported=tracks?.map(t=>({...t,wave:t.wave??makeWave(t.buffer)}))
    if (tracks?.length) selectSet('local')
    else if (currentSet==='local') {
      if (!selectSet('club') && !selectSet('house')) {
        decks.stop()
        queue=null
        mixAt=undefined
        currentSet='intro'
        m.pa.gain.cancelScheduledValues(ctx.currentTime)
        m.pa.gain.setTargetAtTime(1,ctx.currentTime,.03)
      }
    }
  }
  let last=-1
  const preparation=samples((channels,length,rate)=>ctx.createBuffer(channels,length,rate))
  function prepare() {
    if(bank || signal.aborted)return
    const part=preparation.next()
    if(part.done)bank=part.value
  }
  // When the guide is still approaching the studio door, spend spare
  // milliseconds warming the sound bank. Never start a source during prefetch.
  function prewarm() {
    if(bank||signal.aborted)return
    prepare()
    if(!bank)requestIdleCallback(prewarm,{timeout:100})
  }
  if(typeof requestIdleCallback==='function')requestIdleCallback(prewarm,{timeout:120})
  // Schedule ahead on the audio clock so heavy frames don't move drum hits.
  function fill() {
    const now = ctx.currentTime
    if (origin === undefined || !active) return
    decks?.fill(now)
    if (mixAt!==undefined && now>=mixAt) return
    next = Math.max(next, Math.ceil((now - origin - 0.02) / STEP))
    while (origin + next * STEP < now + 0.68) {
      sequence(next, origin + next * STEP, bank, m)
      next++
    }
  }
  function resume() {
    if(signal.aborted||active)return
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    while(!bank)prepare()
    if(!m){
      m=makeMixer(ctx,bank,destination)
      decks=createDecks(ctx,m.mains)
      loadSet()
      makeHouseSet(ctx,bank,signal).then(list=>{
        if(signal.aborted)return
        house=list
        if(currentSet==='intro' && loadFailed)selectSet('house')
      }).catch(()=>{}) // The live synth continues if offline rendering is unavailable.
    }
    active=true
    last=-1
    fill()
    timer=setInterval(fill,90)
  }
  function suspend() {
    if(!active)return
    clearInterval(timer)
    active=false
    m.volume.gain.setTargetAtTime(0,ctx.currentTime,.045)
  }
  function dispose(){
    if(signal.aborted)return
    suspend()
    controller.abort()
    decks?.stop()
    m?.dispose()
    club=house=queue=imported=bank=null
  }
  function time() {
    if (!active || ctx.state!=='running' || origin===undefined) return null
    if (mixAt!==undefined && ctx.currentTime>=mixAt)
      return mixPhase+(ctx.currentTime-mixAt)*DJ_BPM/128
    return Math.max(0,ctx.currentTime-origin)
  }
  function update(t, dt, state) {
    if (!active) return
    const now = ctx.currentTime
    if (origin === undefined) {
      next = t < 0.2 ? 0 : Math.ceil(t / STEP)
      origin = now + 0.045 - (next ? t : 0)
      if (queue) setMix(queue,currentSet,firstSelection)
      fill()
    }
    if(now-last<.032)return
    const {x=0,z=-14,yaw=0,eye=1.56}=state.pose
    if(!Number.isFinite(x+z+yaw+eye))return
    const first=last<0
    last=now
    const smooth=(param,value,lag=.075)=>{
      if(first && param!==m.volume.gain)param.setValueAtTime(value,now)
      else param.setTargetAtTime(value,now,lag)
    }
    // Open the PA as the listener rounds the vestibule and passes the jamb.
    // Filter reflections separately to avoid a bright reverb leak backstage.
    const ramp=(start,end)=>{
      const f=clamp((x-start)/(end-start))
      return f*f*(3-2*f)
    }
    const near=ramp(32,13)*(.48+.52*ramp(-9,-14)), door=ramp(17,9)
    const dz=z+12.75, d=Math.hypot(x,dz,eye-2.8)
    const azimuth=Math.sin(yaw), cos=Math.cos(yaw)
    const facing=.82+.18*clamp((x*azimuth+dz*cos)/Math.max(d,1))
    const pan=(-x*cos+dz*azimuth)/Math.max(3,d)
    const direct=(.21+.32*near+.58*door)/(1+.013*d)
    const cutoff=(180+760*near+16400*door)*facing/(1+.01*d)
    const people=visibleDensity(state)
    const density=people<=normalDensity?Math.sqrt(people/normalDensity):
      1+.44*(people-normalDensity)/(100-normalDensity)
    smooth(m.volume.gain,clamp(state.volume??.9),.035)
    smooth(m.program.gain,state.closed?0:1)
    smooth(m.ambience.gain,state.closed?1:0)
    smooth(m.direct.gain,direct)
    smooth(m.hall.gain,.055+.15*near+.79*door)
    smooth(m.occlusion.frequency,Math.min(ctx.sampleRate*.47,cutoff))
    if(m.panner.pan)smooth(m.panner.pan,pan*(.12+.24*door))
    smooth(m.crowd.gain,density*(.02+.09*near+.89*door),.14)
    smooth(m.fx.gain,(.04+.14*near+.82*door)*Math.min(1,12/Math.max(1,d)))
  }
  function drop() {
    if(!active)return 0
    const current=djStatus()
    const now=ctx.currentTime
    if(current)selectSet(current.set,current.next)
    const at=current?cueAt:origin===undefined?now:origin+Math.ceil((now+.03-origin)/BEAT)*BEAT
    m.play(bank.kick,at,.65,1,m.fx)
    m.play(bank.crash,at,.4,1,m.fx)
    m.play(bank.cheer,at+.13,.55,.96,m.crowd)
    return at-now
  }
  function co2() {
    if (!active) return
    const now = ctx.currentTime
    m.play(bank.jet, now, 0.47, 1, m.fx)
    m.play(bank.jet, now + 0.055, 0.31, 0.86, m.fx)
    m.play(bank.cheer, now + 0.21, 0.44, 0.96, m.crowd)
  }
  function confetti() {
    if (!active) return
    const now = ctx.currentTime
    m.play(bank.pop, now, 0.7, 0.93, m.fx)
    m.play(bank.pop, now + 0.071, 0.54, 1.18, m.fx)
    m.play(bank.cheer, now + 0.24, 0.59, 1.08, m.crowd)
  }
  return { resume, suspend, dispose, update, time, co2, confetti, drop, setImports, selectSet, djStatus, order, tracks,
    // A quantized manual selection changes the display at its audible downbeat.
    transport() {
      if(!decks || mixAt===undefined || ctx.currentTime<mixAt) return null
      return decks.audible()
    },
    nextTrack() { const s=djStatus(); if(s) selectSet(s.set,s.next) },
    context() { return ctx },
    // Align alternating drops to bars 4 and 20. Manual jumps change the
    // phrase on the next kick without scrubbing the bodycam or particles.
    cueOffset() {
      if (mixAt===undefined) return 0
      if (ctx.currentTime>=cueAt) phaseOffset=pendingOffset%60+60
      return phaseOffset
    },
    position() { return origin===undefined ? 0 : Math.max(0,ctx.currentTime-origin) },
    houseReady() { return !!house?.length },
    clubError() { return loadFailed },
    loading() { return loading }
  }
}
