import { buildWave } from './waves.js'

// Extract a cue and prepare a short, tempo-locked deck. Work only with decoded
// audio on this device. No metadata, filenames or audio samples leave the page.
const LEAD = 8
const AFTER = 68
const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x))

// Accumulate onset flux in three bands. Kicks carry more weight than hats,
// which frequently play in between the beats we actually want to align.
function* envelope(buffer) {
  const { length, sampleRate: rate, numberOfChannels } = buffer
  if (!numberOfChannels || !rate || length < rate*.5) throw new Error('Audio is too short to mix')
  const left = buffer.getChannelData(0), right = numberOfChannels > 1 ? buffer.getChannelData(1) : left
  const hop = Math.max(1, Math.round(rate/200)), fps = rate/hop
  const stride = Math.max(1,Math.floor(rate/22000))
  const size = Math.floor(length/hop)
  const bass = new Float32Array(size), rms = new Float32Array(size), flux = new Float32Array(size)
  const lp = 1-Math.exp(-2*Math.PI*155*stride/rate)
  let low=0, last=0, lastHigh=0, max=0
  for (let i=0; i<size; ++i) {
    let sub=0, power=0, treble=0
    for (let j=i*hop; j<(i+1)*hop; j+=stride) {
      const l=left[j], r=right[j], mid=(l+r)*.5
      low+=lp*(mid-low)
      sub+=low*low
      power+=(l*l+r*r)*.5
      treble+=(mid-last)*(mid-last)
      last=mid
    }
    const n=Math.ceil(hop/stride)
    bass[i]=Math.sqrt(sub/n)
    rms[i]=Math.sqrt(power/n)
    max=Math.max(max,rms[i])
    const high=Math.sqrt(treble/n)
    flux[i]=2*Math.max(0,bass[i]-(bass[i-1] || 0)) +
      Math.max(0,rms[i]-(rms[i-1] || 0)) + .25*Math.max(0,high-lastHigh)
    lastHigh=high
    if (!(i%1024)) yield
  }
  if (!(max>.0001)) throw new Error('No audible material in this track')
  return {bass,rms,flux,fps,size}
}

// Coarse multi-beat autocorrelation locates the tempo family. A real tempo
// should score well over several bars, even across a missing kick.
function* estimate({flux,size,fps}) {
  const n=Math.min(size,Math.round(fps*90))
  const start=Math.floor((size-n)/2)
  let peak=-1, tempo=128
  for (let bpm=88; bpm<=170; bpm++) {
    let score=0
    for (const beats of [1,2,4,8]) {
      const lag=Math.round(beats*60*fps/bpm)
      for (let i=start+lag+1; i<start+n-1; ++i) {
        const k=i-lag
        score+=flux[i]*(flux[k-1]+2*flux[k]+flux[k+1])
      }
    }
    score*=1-.0015*Math.abs(bpm-128)
    if (score>peak) {peak=score; tempo=bpm}
    if (!(bpm%12)) yield
  }
  return tempo
}

// Fold transients from the whole track onto a beat. Refining to thousandths
// of a BPM avoids audible drift when the selected hook is near the end.
function* grid(env, hint) {
  const { flux, size, fps }=env
  const known=Number.isFinite(hint) && hint>=70 && hint<=190
  const base=known ? hint : yield* estimate(env)
  const bins=128, phase=new Float64Array(bins+4)
  let score=-1, bpm=base, offset=0
  function fit(candidate) {
    const ratio=candidate*bins/(60*fps)
    phase.fill(0)
    for (let i=0; i<size; i++) {
      const j=Math.floor(i*ratio)
      phase[j%bins]+=flux[i]
    }
    phase.set(phase.subarray(0,4),bins)
    for (let j=0; j<bins; ++j) {
      let strength=phase[j]+2*phase[j+1]+3*phase[j+2]+2*phase[j+3]+phase[j+4]
      if (known) strength/=1+.18*Math.abs(candidate-base)
      if (strength>score) {
        score=strength
        bpm=candidate
        offset=((j+2.5)%bins)/ratio
      }
    }
  }
  fit(base)
  for (const [range,step] of [[known ? 15 : 30,.05],[14,.004],[4,.001]]) {
    const center=bpm
    for (let i=-range; i<=range; i++) {
      if (i) fit(center+i*step)
      if (!(i%8)) yield
    }
  }
  // Flux tends to peak in the frame just after the kick begins.
  const period=60*fps/bpm
  offset=(offset+period-1.1)%period
  return {bpm,offset,period}
}

function* analyze(buffer,bpmHint) {
  const env=yield* envelope(buffer)
  const {bpm,offset,period}=yield* grid(env,bpmHint)
  const {size,rms,bass,flux,fps}=env
  const pulses=[], energy=[], power=[]
  for(let i=offset; i<size; i+=period) {
    let hit=0, sum=0, square=0, n=0
    for(let j=Math.max(0,Math.round(i)); j<Math.min(size,Math.round(i+period)); ++j) {
      if (j-i<.10*period) hit+=flux[j]
      sum+=rms[j]+.73*bass[j]
      square+=rms[j]*rms[j]
      ++n
    }
    if (!n) break
    pulses.push(hit)
    energy.push(sum/n+.14*hit)
    power.push(square/n)
  }
  function mean(array,i,n) {
    const begin=Math.max(i,0), end=Math.min(i+n,array.length)
    let sum=0
    for(let j=begin; j<end; ++j) sum+=array[j]
    return sum/Math.max(1,end-begin)
  }
  // Prefer a strong first kick, a lift relative to the build, then sustained
  // energy. Weight the likely bar line without assuming a beat-one intro.
  const accents = [0,0,0,0]
  for (let i=0; i<energy.length; ++i) {
    accents[i%4]+=pulses[i]+Math.max(0,energy[i]-mean(energy,i-4,4))
  }
  if (!energy.length) throw new Error('Audio is too short to locate a beat')
  const first=energy.length>LEAD ? LEAD : 0
  const lengthInBeats=buffer.length/buffer.sampleRate*bpm/60
  const last=Math.floor(lengthInBeats-offset/period)-AFTER
  // For short edits keep at least four bars of the hook whenever possible,
  // rather than selecting a big final hit and repeating just the outro.
  const end=lengthInBeats>=LEAD+AFTER ? Math.max(first,last) : Math.max(first,energy.length-17)
  let index=first, best=-Infinity
  for(let i=first; i<=end; i++) {
    const start=mean(energy,i,8), lift=start-mean(energy,i-8,8)
    const score=.40*mean(energy,i,64)+.26*mean(energy,i,32)+.34*start+
      .48*lift+.12*(energy[i]-mean(energy,i-2,2))+.09*pulses[i]+
      .18*accents[i%4]*4/energy.length
    if (score>best) {best=score; index=i}
  }
  let cue=(offset+index*period)/fps
  if (lengthInBeats>=LEAD+AFTER) cue=Math.min(cue,(lengthInBeats-AFTER)*60/bpm)
  const level=clamp(.178/Math.sqrt(Math.max(.00001,mean(power,index,64))),.22,3)
  return {bpm,cue,level}
}

export function analyzeTrack(buffer,bpmHint) {
  const steps=analyze(buffer,bpmHint)
  let part
  do {part=steps.next()} while (!part.done)
  return part.value
}

// Prefer a continuous slice of the original. For a short edit, loop on
// complete bars and crossfade the last few ms just before each boundary.
function sourceWindow(buffer, start, count, samplesPerBeat) {
  const left=buffer.getChannelData(0), right=buffer.numberOfChannels>1 ? buffer.getChannelData(1) : left
  const end=start+count
  if (start>=0 && end<=left.length) return [left.subarray(start,end),right.subarray(start,end)]
  const l=new Float32Array(count), r=new Float32Array(count)
  const first=Math.max(0,start)
  const bar=samplesPerBeat*4
  const span=Math.floor((left.length-first)/bar)*bar
  const loop=Math.max(1,Math.round(span || left.length-first))
  const fade=Math.min(first,Math.ceil(.009*buffer.sampleRate))
  for(let i=0; i<count; ++i) {
    const k=((i+start-first)%loop+loop)%loop
    const a=first+k
    if (k>=loop-fade) {
      const mix=1-(loop-k)/fade
      l[i]=left[a]*(1-mix)+left[a-loop]*mix
      r[i]=right[a]*(1-mix)+right[a-loop]*mix
    } else {
      l[i]=left[a]
      r[i]=right[a]
    }
  }
  return [l,r]
}

// Waveform similarity overlap-add. Each new grain follows the absolute
// tempo grid. Search for a local phase match around that point and share
// the chosen displacement between both channels to keep the stereo image.
function* stretch(ctx,buffer,analysis,targetBpm) {
  const {bpm,cue}=analysis
  const rate=buffer.sampleRate
  const ratio=targetBpm/bpm
  const samplesPerBeat=60*rate/bpm
  const length=Math.ceil((LEAD+AFTER)*60*rate/targetBpm)
  const out=ctx.createBuffer(2,length,rate)
  const start=Math.round(cue*rate-LEAD*samplesPerBeat)
  // For nearly identical tempi, leave the waveform completely untouched.
  // A 1 ms discrepancy over the full phrase is smaller than an onset frame.
  const count=Math.abs(length*(1-ratio))<=.001*rate ? length : Math.ceil(length*ratio)
  const [l,r]=sourceWindow(buffer,start,count,samplesPerBeat)
  const x=out.getChannelData(0), y=out.getChannelData(1)
  if (count===length) {
    x.set(l.subarray(0,length))
    y.set(r.subarray(0,length))
    return out
  }
  const hop=Math.round(.023*rate), search=Math.round(.012*rate)
  const stride=Math.max(1,Math.round(rate/5500))
  const fade=new Float32Array(hop)
  for(let j=0; j<hop; ++j) fade[j]=.5-.5*Math.cos(Math.PI*j/hop)
  const mono=new Float32Array(count)
  for(let i=0; i<count; ++i) mono[i]=.54*l[i]+.46*r[i]
  function match(anchor,ideal,low,high,weight) {
    let best=-Infinity, selected=ideal
    function scan(a,b,step) {
      let norm=1e-10
      for(let j=0; j<hop; j+=stride) norm+=mono[anchor+j]**2
      for(let position=a;position<=b;position+=step) {
        let product=0, square=1e-10
        for(let j=0; j<hop;j+=stride) {
          const v=mono[position+j]
          product+=mono[anchor+j]*v
          square+=v*v
        }
        const displacement=(position-ideal)/search
        const score=product/Math.sqrt(norm*square)-weight*displacement*displacement
        if (score>best) {best=score; selected=position}
      }
    }
    scan(low,high,stride)
    scan(Math.max(low,selected-stride),Math.min(high,selected+stride),1)
    return selected
  }
  let previous=0
  for(let i=0; i<length; i+=hop) {
    const ideal=Math.min(count-2*hop,Math.round(i*ratio))
    const anchor=previous+hop
    // Keep transients near the beat grid. Between beats, favor waveform
    // similarity so sustained voices and pads can keep a stable pitch.
    const beat=i*targetBpm/(60*rate)
    const weight=Math.abs(beat-Math.round(beat))<.095 ? .46 : .12
    const pick=i ? match(anchor,ideal,Math.max(0,ideal-search),Math.min(count-2*hop,ideal+search),weight) : 0
    for(let j=0; j<Math.min(hop,length-i); ++j) {
      const v=i ? fade[j] : 1
      x[i+j]=l[anchor+j]*(1-v)+l[pick+j]*v
      y[i+j]=r[anchor+j]*(1-v)+r[pick+j]*v
    }
    previous=pick
    if (!(i%(hop*12))) yield
  }
  return out
}

async function run(steps) {
  let last=performance.now()
  for (;;) {
    const part=steps.next()
    if (part.done) return part.value
    if (performance.now()-last>9) {
      await new Promise(resolve=>setTimeout(resolve,0))
      last=performance.now()
    }
  }
}

export async function prepareTrack(ctx,buffer,bpmHint,targetBpm=130) {
  if (!Number.isFinite(targetBpm) || targetBpm<60 || targetBpm>210) throw new Error('Invalid mix tempo')
  const analysis=await run(analyze(buffer,bpmHint))
  const audio=await run(stretch(ctx,buffer,analysis,targetBpm))
  const wave=await buildWave(audio)
  return {buffer:audio,wave,cue:LEAD*60/targetBpm,bpm:analysis.bpm,level:analysis.level,sourceCue:analysis.cue}
}
