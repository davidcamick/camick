import { createAudio } from '../dimes/audio.js'

// Shared tones let the old and new spaces ring together during a transition.
// [MIDI voicing, air filter Hz, air level, footfall lowpass Hz]
const rooms = [
  [[38, 45, 54, 64], 850, .09, 900],    // studio
  [[38, 45, 50, 53], 520, .26, 1300],   // stadium tunnel
  [[33, 40, 48, 55], 980, .16, 740],    // stage
  [[41, 48, 57, 64], 360, .08, 990],    // soundstage
  [[33, 45, 52, 59], 630, .07, 1480],   // lab
  [[43, 50, 59, 69], 1230, .12, 520],   // about
  [[38, 50, 57, 66], 710, .07, 820],    // faith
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
  if (index === 3) {
    for (let i = 0; i < 192; i++) hit(i / 12, .038, .006, 240, -80, -.5, 1.5)
  } else if (index === 5) {
    for (const start of [1.5, 1.73, 6.32, 12.1, 12.25]) {
      hit(start, .27, .005, 1900 + start * 36, 1100, Math.cos(start))
    }
  } else if (index === 0 || index === 4 || index === 6) {
    const lab = index === 4
    const notes = lab ? [64, 69, 71, 76, 72, 69, 64, 59] : index === 6 ? [62, 69, 74, 78] : [66, 69, 64, 57]
    notes.forEach((note, i) => {
      const at = lab ? 2 * i + (i % 3) * .25 : 4 * i + .25
      hit(at, lab ? 1.7 : 3.8, .019, hz(note), -.3, -.5)
      hit(at + .34, 2.1, .011, hz(note) * 1.002, 0, .55)
    })
  }
  return clip
}

// The stadium plays its own rolling bed of voices and timed firework echoes.
// The nightclub runs a separate two-deck transport through the same master.
const ease = (a,b,x) => {
  const p = Math.max(0,Math.min(1,(x-a)/(b-a)))
  return p*p*(3-2*p)
}
function stadiumSamples(ease, tau) {
  const rate = 19200
  const duration = 16
  const l = new Float32Array(rate*duration), r = new Float32Array(l.length)
  let seed = 2791
  const rand = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const noise = () => rand()*2-1
  // Write through the loop boundary so the reverb tails wrap.
  function event(when, duration, pan, sample) {
    const left = Math.sqrt(1-pan), right = Math.sqrt(1+pan)
    const n = Math.round(duration*rate)
    let j = Math.round(when*rate)%l.length
    for(let i=0;i<n;i++){
      const value = sample(i/rate,i/n)
      l[j] += value*left
      r[j] += value*right
      if(++j === l.length)j=0
    }
  }

  // Independent resonant noise bands suggest many overlapping voices.
  // Narrower, higher formants rise and fade at different points in each ear.
  for(const channel of [l,r]){
    for(const frequency of [186,257,378,442,529,682,806,1104,1512,1920,2600]){
      const q = .979 + rand()*.012
      const a = 2*q*Math.cos(tau*frequency*(1+.037*noise())/rate)
      const amplitude = Math.sqrt(1-q)*Math.sin(tau*frequency/rate)*
        (frequency>1100?.014:.034)
      const mod = tau*(3+Math.floor(rand()*8))/channel.length, phase=tau*rand()
      let x=0,y=0
      for(let i=0;i<channel.length;i++){
        const value = a*x-q*q*y+noise()
        y=x;x=value
        const edge = Math.min(i/900,(channel.length-i)/900,1)
        channel[i] += value*amplitude*(.68+.32*Math.sin(phase+mod*i))*edge
      }
    }
  }
  for(let k=0;k<164;k++){
    const when = rand()*duration
    const fundamental = 242+rand()*236
    const len = .35+rand()*1.64
    const strength =  .009*(.6+rand())
    let phase=0
    event(when,len,noise()*.9,(t,f)=>{
      phase+=tau/rate*fundamental*(1+.24*Math.sin(f*3.7)+.016*Math.sin(t*29))
      const envelope = ease(0,.19,f)*(1-ease(.33,1,f))
      return strength*envelope*(Math.sin(phase)+.43*Math.sin(2*phase)+.21*Math.sin(3*phase))
    })
  }
  for(let k=0;k<950;k++){
    const level= .026*rand()
    let last=0
    event(rand()*duration,.07,noise(),(t,u)=>{
      last=.61*last+.39*noise()
      return last*level*(1-u)**4
    })
  }
  for(let i=0;i<8;i++){
    const when=1.85*i+.1*rand()
    for(const start of [when,when+.44]){
      event(start,.49,noise()*.31,(t,u)=>.084*(1-u)**3*Math.sin(tau*t*(73-46*u)))
    }
  }
  // A distant report followed by two softer returns from opposite decks.
  for(const volley of [11.8,19.8])for(const offset of [0,.14,.47,1.4,1.6,2.8,3.1,4.7,4.9,5.8]){
    const when=volley+offset+.27+rand()*.06
    const pan=noise()*.58
    for(const delay of [0,.14,.32]){
      let bass=0,air=0
      event(when+delay,1.5,delay===.14?-pan:pan,(t,u)=>{
        const white=noise()
        bass+=.036*(white-bass);air+=.27*(white-air)
        const pulse=.16*Math.sin(tau*t*(58-36*u))*Math.exp(-8*t)
        return (.72*bass+.28*air*Math.exp(-22*t)+pulse)*(1-u)**4*
          Math.min(1,t*230)*(delay?delay<.3?.42:.2:1)
      })
    }
  }
  // Short diffuse reflections wrap around the same buffer. Saturate only the
  // transient peaks and leave space for quiet footfalls underneath.
  for(const data of [l,r]){
    const dry=new Float32Array(data)
    for(let i=0;i<data.length;i++){
      const tail=.19*dry[(i+data.length-1699)%data.length]+.098*dry[(i+data.length-3643)%data.length]
      data[i]=Math.tanh(dry[i]+tail)
    }
  }
  return {rate, l, r}
}

export function createSound() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) return {
    dj:null, enableDJ(){return null}, setChapter(){}, step(){}, update(){}, setPaused(){}, setMuted(){}, dispose(){}
  }
  const ctx = new Audio({ latencyHint: 'interactive' })
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const studio = ctx.createGain()
  studio.connect(master)
  const loops = new Map()
  let stadiumBed, booth=null, muted=false, currentZone=0
  function prepareDJ(){
    if(!booth&&!closed)booth=createAudio(ctx,master)
    return booth
  }
  function enableDJ(){
    if(closed)return null
    if(!paused&&ctx.state!=='running')ctx.resume().catch(()=>{})
    const audio=prepareDJ()
    audio.resume()
    return audio
  }
  let active = null, lastZ = Infinity, pending = null, worker = null, url = null
  function releaseWorker() {
    worker?.terminate()
    if(url)URL.revokeObjectURL(url)
    worker=url=null
  }
  function install({rate,l,r}) {
    const clip=ctx.createBuffer(2,l.length,rate)
    clip.getChannelData(0).set(l)
    clip.getChannelData(1).set(r)
    stadiumBed=clip
  }
  let chapter = -1, timer, paused = true, closed = false, lastStep = -1, foot = 1

  const noise = ctx.createBuffer(2, 96000, 16000)
  for (let c = 0; c < 2; c++) {
    const data = noise.getChannelData(c)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }

  function setChapter(index) {
    if (closed || index === chapter || !rooms[index]) return
    chapter = index
    if(index===2)prepareDJ()
    if (!loops.has(index)) {
      const bus = ctx.createGain()
      bus.gain.value = 0
      bus.connect(studio)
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

  function fadeOut(voice) {
    if (!voice) return
    const now=ctx.currentTime
    voice.gain.gain.setTargetAtTime(0,now,.052)
    voice.source.stop(now+.26)
    voice.source.onended=()=>{
      voice.source.disconnect()
      voice.filter.disconnect()
      voice.gain.disconnect()
    }
  }
  function startStadium(time) {
    if(!stadiumBed)install(stadiumSamples(ease,tau))
    const clip=stadiumBed
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain()
    source.buffer=clip
    source.loop=true
    filter.type='lowpass'
    filter.Q.value=-3
    gain.gain.value=0
    source.connect(filter).connect(gain).connect(master)
    const now=ctx.currentTime
    source.start(now, Math.max(0,time)%clip.duration)
    lastZ=Infinity
    return {source,filter,gain,origin:now-time,started:now}
  }
  function update(zone,z,t,reduced,pose={x:0,z,yaw:0},dt=0,clubControls={}) {
    if(closed||paused)return
    const time=Number.isFinite(t)?Math.max(0,t):0
    if(zone!==currentZone){
      if(zone!==2)booth?.suspend()
      studio.gain.setTargetAtTime(zone===2?0:zone===1?.19:1,ctx.currentTime,.23)
      currentZone=zone
    }
    if(zone!==1){
      pending=null
      fadeOut(active)
      active=null
      if(zone===2){
        const audio=prepareDJ()
        audio.resume()
        audio.update(time,dt,{crowd:true,slammed:true,volume:.9,...clubControls,pose})
      }
      return
    }
    if(worker&&!stadiumBed){
      pending={z,time,reduced}
      return
    }
    pending=null
    // Re-align only on a scene reset or sizeable render stall. Reduced
    // motion can freeze the visual clock while music continues normally.
    const drift=active?ctx.currentTime-active.origin-time:0
    if(!active || (!reduced&&Math.abs(drift)>.125&&ctx.currentTime-active.started>1)){
      fadeOut(active)
      active=startStadium(time)
    }
    if(Math.abs(z-lastZ)<.06)return
    lastZ=z
    const now=ctx.currentTime
    const walk=ease(102,115,z), tunnel=1-ease(69,82,z), field=1-ease(61,68,z)
    const cut=470+walk*1540+tunnel*1390+field*6900
    const level=.24+.24*walk+.34*tunnel+.51*field
    active.filter.frequency.setTargetAtTime(Math.min(cut,ctx.sampleRate*.45),now,.13)
    active.gain.gain.setTargetAtTime(level,now,.11)
  }

  function step(speed) {
    if (paused || closed || muted || !(speed >= .25)) return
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

  function setMuted(value){
    if(closed)return
    muted=!!value
    if(!muted&&!paused)ctx.resume().catch(()=>{})
    master.gain.setTargetAtTime(muted||paused?0:.62,ctx.currentTime,.05)
  }

  function setPaused(value) {
    if (closed || paused === value) return
    paused = value
    clearTimeout(timer)
    if (!paused) ctx.resume().catch(() => {})
    master.gain.setTargetAtTime(paused || muted ? 0 : .62, ctx.currentTime, paused ? .045 : .16)
    if (paused) timer = setTimeout(() => ctx.suspend().catch(() => {}), 280)
  }

  function dispose() {
    if (closed) return
    closed = true
    clearTimeout(timer)
    master.disconnect()
    releaseWorker()
    loops.clear()
    booth?.dispose()
    booth=stadiumBed=null
    if(active)active.source.stop()
    active=null
    ctx.close().catch(() => {})
  }

  // Only paying the synthesis cost after sound is enabled keeps the initial
  // frame clean. Passing dependencies explicitly also works in the inline build.
  function resumeMix(){
    if(pending)update(1,pending.z,pending.time,pending.reduced)
  }
  try{
    const body='const render='+stadiumSamples.toString()+
      ';onmessage=()=>{const audio=render('+ease.toString()+','+tau+
      ');postMessage(audio,[audio.l.buffer,audio.r.buffer])}'
    url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}))
    worker=new Worker(url)
    worker.onmessage=e=>{
      if(closed)return
      install(e.data)
      releaseWorker()
      resumeMix()
    }
    worker.onerror=e=>{e.preventDefault();releaseWorker();resumeMix()}
    worker.postMessage(1)
  }catch{releaseWorker()}
  setChapter(0)
  setPaused(false)
  return { setChapter, step, update, setPaused, setMuted, dispose, enableDJ, get dj(){return booth} }
}
