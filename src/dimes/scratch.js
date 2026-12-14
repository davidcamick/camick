import { DJ_BEAT } from './decks.js'

export function shouldScratch(track) {
  return track?.move === 1 || track?.move === 2 || track?.move === 5
}

// Two pushes from the parked cue, one per beat. Ease into each reversal.
// A quicker, shorter second stroke gives the record hand a natural accent.
// Both the visible platter and the audio read head follow this same curve.
export function scratchPosition(beat) {
  if (!(beat > -16 && beat < -14)) return -8
  const first = beat < -15
  const t = beat + (first ? 16 : 15)
  const turn = first ? .54 : .38
  const phase = t < turn ? t/turn : (1-t)/(1-turn)
  return -8 + (first ? .57 : .43) * (.5-.5*Math.cos(Math.PI*phase))
}

// Print just the short teaser. AudioBufferSource playbackRate cannot reliably
// reverse direction across browsers. Keep the two channels in exact phase and
// avoid cloning a shared multi-song AudioBuffer to move a fraction of a beat.
export function scheduleScratch(ctx, output, track, drop, now=ctx.currentTime) {
  if (!shouldScratch(track)) return null
  const input = track.buffer
  const start = drop-16*DJ_BEAT
  const at = Math.max(now,start)
  if (at >= drop-14*DJ_BEAT || !input?.getChannelData || !ctx.createBuffer) return null
  const rate = input.sampleRate, samplesPerBeat = rate*DJ_BEAT
  const cue = Math.round((track.cue-8*DJ_BEAT)*rate)
  const windowSize = Math.ceil(.6*samplesPerBeat)+2
  if (!Number.isFinite(cue) || cue<0 || cue+windowSize>input.length) return null
  const length = Math.floor((drop-14*DJ_BEAT-at)*rate)
  if (length < 2) return null
  const clip = ctx.createBuffer(Math.min(input.numberOfChannels,2),length,rate)
  const positions = new Float32Array(length)
  for (let i=0;i<length;i++) {
    const beat = -16 + (at-start)/DJ_BEAT + i/samplesPerBeat
    positions[i] = (scratchPosition(beat)+8)*samplesPerBeat
  }

  const amp = .34 * (Number.isFinite(track.level) ? track.level : 1)
  const rolloff = 1-Math.exp(-2*Math.PI*Math.min(5400,rate*.18)/rate)
  const bass = 1-Math.exp(-2*Math.PI*320/rate)
  const edge = .004*rate
  const sample = new Float32Array(windowSize)
  for (let ch=0;ch<clip.numberOfChannels;ch++) {
    if (input.copyFromChannel) input.copyFromChannel(sample,ch,cue)
    else sample.set(input.getChannelData(ch).subarray(cue,cue+windowSize))
    // Band-limit before pitching up. Both sweeps peak below 2x speed.
    let a=0, b=0, sub=0
    for (let i=0;i<sample.length;i++) {
      a += rolloff*(sample[i]-a)
      b += rolloff*(a-b)
      sample[i]=b
    }
    const out = clip.getChannelData(ch)
    for (let i=1;i<length;i++) {
      const p = positions[i], j = Math.floor(p)
      const x = sample[j]+(p-j)*(sample[j+1]-sample[j])
      // A moving-magnet cartridge loses output at the turn. Give the forward
      // attack a little more weight and leave the live deck's bass alone.
      const velocity = p-positions[i-1]
      const pressure = Math.min(1,Math.abs(velocity),i/edge,(length-1-i)/edge)
      sub += bass*(x-sub)
      out[i] = amp*pressure*(velocity>0 ? 1 : .72)*(x-sub)
    }
  }
  const voice = ctx.createBufferSource()
  voice.buffer = clip
  voice.connect(output)
  voice.start(at)
  return voice
}
