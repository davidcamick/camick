import encoded from './waves-data.js'

// Seventy-six beats span the 8-beat pickup, the audible 64 and the
// 4-beat release. Cue zero is at sample 512 in the display envelope.
export const BINS_PER_BEAT = 64
const BINS = 76 * BINS_PER_BEAT
const STRIDE = 4
const SIZE = BINS * STRIDE

let club
export function loadClubWaves() {
  if (!club) {
    const data = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
    club = Array.from({ length: data.length / SIZE }, (_, i) => data.subarray(i * SIZE, (i + 1) * SIZE))
  }
  return club
}

// Second-order Butterworth coefficients. Split the audio into bass, body
// and treble, retaining phase-independent energy for both sides of the mix.
function crossover(hz, rate, high) {
  const k = Math.tan(Math.PI * Math.min(.43, hz / rate))
  const d = 1 / (1 + Math.SQRT2 * k + k * k)
  const a = high ? d : k * k * d
  return [a, high ? -2 * a : 2 * a, 2 * (k * k - 1) * d, (1 - Math.SQRT2 * k + k * k) * d]
}

// Yield between groups of beats. Four full cuts can otherwise occupy the
// main thread for hundreds of milliseconds as the stage first comes into view.
export async function buildWave(buffer, signal) {
  const steps = spectrum(buffer)
  let start = performance.now()
  for (;;) {
    if (signal?.aborted) throw new Error('Set stopped')
    const step = steps.next()
    if (step.done) return step.value
    if (performance.now() - start >= 5) {
      await new Promise(resolve => setTimeout(resolve, 0))
      start = performance.now()
    }
  }
}

export function makeWave(buffer) {
  const steps = spectrum(buffer)
  let step
  do step = steps.next()
  while (!step.done)
  return step.value
}

function* spectrum(buffer) {
  const { length, sampleRate, numberOfChannels } = buffer
  const output = new Uint8Array(SIZE)
  if (!(length && sampleRate && numberOfChannels)) return output
  const channels = Math.min(2, numberOfChannels)
  const [a0,a1,a2,a3] = crossover(185, sampleRate, false)
  const [b0,b1,b2,b3] = crossover(185, sampleRate, true)
  const [c0,c1,c2,c3] = crossover(3250, sampleRate, false)
  const [d0,d1,d2,d3] = crossover(3250, sampleRate, true)
  const energy = new Float64Array(SIZE)
  let loudest = 0
  for (let channel = 0; channel < channels; channel++) {
    const samples = buffer.getChannelData(channel)
    let a=0, aa=0, b=0, bb=0, c=0, cc=0, d=0, dd=0, start=0
    for (let k=0; k<BINS; k++) {
      // Round each absolute boundary. A repeated 328-frame hop at 45.5 kHz
      // would drift by 608 frames and misplace hits near the end of a cut.
      const end = Math.round((k+1) * length / BINS)
      let peak=0, low=0, mid=0, high=0
      for (let i=start; i<end; i++) {
        const x = samples[i]
        peak = Math.max(peak, Math.abs(x))
        const bass = a0*x + a
        a = a1*x + aa - a2*bass
        aa = a0*x - a3*bass
        const upper = b0*x + b
        b = b1*x + bb - b2*upper
        bb = b0*x - b3*upper
        const body = c0*upper + c
        c = c1*upper + cc - c2*body
        cc = c0*upper - c3*body
        const treble = d0*x + d
        d = d1*x + dd - d2*treble
        dd = d0*x - d3*treble
        low += bass*bass
        mid += body*body
        high += treble*treble
      }
      // Prevent subnormal filter tails from stalling the main thread
      // in silence after an isolated hit. This is below the PCM noise floor.
      if (peak===0 && low+mid+high < 1e-28) a=aa=b=bb=c=cc=d=dd=0
      const n = STRIDE * k
      const scale = 1 / (channels * Math.max(1, end-start))
      energy[n] = Math.max(peak, energy[n])
      loudest = Math.max(loudest, peak)
      energy[n+1] += low * scale
      energy[n+2] += mid * scale
      energy[n+3] += high * scale
      start = end
      if ((k+1) % (2*BINS_PER_BEAT) === 0) yield
    }
  }
  if (!loudest) return output
  // Linear full-band peaks preserve single-sample transients. Give each
  // RMS band a soft knee so small hats stay legible over a sustained kick.
  for (let n=0; n<SIZE; n+=STRIDE) {
    output[n] = Math.round(255 * energy[n] / loudest)
    for (let band=1; band<STRIDE; band++) {
      const amplitude = Math.sqrt(energy[n+band]) / loudest
      const knee = band === 3 ? .107 : .183
      output[n+band] = Math.round(255 * amplitude / (knee + amplitude))
    }
  }
  return output
}
