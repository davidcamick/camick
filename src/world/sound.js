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

// The stage and crowd share an eight-bar, 128 BPM clock. Render once on
// demand, then let the Web Audio clock drive all hits at sample accuracy.
const ease = (a,b,x) => {
  const p = Math.max(0,Math.min(1,(x-a)/(b-a)))
  return p*p*(3-2*p)
}
function venueSamples(zone, ease, hz, tau) {
  const beat = 60 / 128
  const club = zone === 2
  const rate = 19200
  const duration = club ? 32*beat : 16
  const l = new Float32Array(rate*duration), r = new Float32Array(l.length)
  let seed = 2791
  const rand = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const noise = () => rand()*2-1
  // Write through the loop boundary so reverb and long cymbal tails wrap.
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
        (frequency>1100?.014:.034)*(club?.38:1)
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
  for(let k=0;k<(club?67:164);k++){
    const when = rand()*duration
    const fundamental = 242+rand()*236
    const len = .35+rand()*1.64
    const strength = (club?.003:.009)*(.6+rand())
    let phase=0
    event(when,len,noise()*.9,(t,f)=>{
      phase+=tau/rate*fundamental*(1+.24*Math.sin(f*3.7)+.016*Math.sin(t*29))
      const envelope = ease(0,.19,f)*(1-ease(.33,1,f))
      return strength*envelope*(Math.sin(phase)+.43*Math.sin(2*phase)+.21*Math.sin(3*phase))
    })
  }
  for(let k=0;k<(club?150:950);k++){
    const level=(club?.008:.026)*rand()
    let last=0
    event(rand()*duration,.07,noise(),(t,u)=>{
      last=.61*last+.39*noise()
      return last*level*(1-u)**4
    })
  }
  if(club){
    const roots=[33,33,33,36,33,33,31,29]
    for(let i=0;i<32;i++){
      const at = beat*i, root = roots[Math.floor(i/4)]
      // A swept kick settles at the sub fundamental. The bass ducks at the
      // transient and opens back up on the offbeat.
      event(at,.43,0,(t,f)=>{
        const phase=tau*(52*t+3.19*(1-Math.exp(-44*t)))
        const attack=Math.min(1,t*850)
        return attack*(.45*Math.sin(phase)+.13*noise()*Math.exp(-345*t))*(1-f)**2.5
      })
      const frequency=hz(root)
      for(const offset of i%4===3?[.22,.51,.8]:[.31,.61]){
        event(at+beat*offset,beat*(offset>.72?.19:.29),0,(t,u)=>{
          const a=tau*frequency*t
          return .151*ease(0,.08,u)*(1-u*u)*(Math.sin(a)+.44*Math.sin(2*a)+.24*Math.sin(3*a))
        })
      }
      let previous=0
      event(at+.5*beat,.182,noise()*.31,(t,u)=>{
        const n=noise()
        const value=n-previous
        previous=n
        return .055*value*(1-u)**5
      })
      if(i%2===1){
        for(const offset of [0,.012,.021,.165]){
          let low=0
          event(at+offset,.135,noise()*.55,(t,u)=>{
            low+=.35*(noise()-low)
            return (offset>.1?.031:.135)*(1-u)**4*low
          })
        }
      }
      if(i%4!==0) {
        const key=root+24+[7,12,15,7][i%4]
        for(const [offset,pan] of [[0,.24],[beat*.75,-.65],[beat*1.5,.62]]){
          const level=offset===0?.079:offset<beat?.035:.016
          event(at+beat*.25+offset,.52,pan,(t,u)=>{
            const a=tau*hz(key)*t
            return level*ease(0,.012,u)*(1-u)**4*(Math.sin(a)+.41*Math.sin(2.006*a)+.19*Math.sin(3*a))
          })
        }
      }
    }
    // Air jets on the stage fire at the start of each four-bar phrase.
    for(const at of [0,16*beat])for(const pan of [-.72,.72]){
      let previous=0
      event(at,2.18,pan,(t,u)=>{
        const n=noise()
        previous+=.22*(n-previous)
        return .121*(n-.62*previous)*ease(0,.035,t)*(1-ease(1.18,2.16,t))
      })
    }
  } else {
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
  return {zone, rate, l, r}
}

export function createSound() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) return { setChapter() {}, step() {}, update() {}, setPaused() {}, dispose() {} }
  const ctx = new Audio({ latencyHint: 'interactive' })
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const studio = ctx.createGain()
  studio.connect(master)
  const loops = new Map(), clips = new Map()
  let active = null, lastZ = Infinity, pending = null, worker = null, url = null
  function releaseWorker() {
    worker?.terminate()
    if(url)URL.revokeObjectURL(url)
    worker=url=null
  }
  function install({zone,rate,l,r}) {
    const clip=ctx.createBuffer(2,l.length,rate)
    clip.getChannelData(0).set(l)
    clip.getChannelData(1).set(r)
    clips.set(zone,clip)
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
  function startVenue(zone,time) {
    if(!clips.has(zone))install(venueSamples(zone,ease,hz,tau))
    const clip=clips.get(zone)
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
    return {source,filter,gain,zone,origin:now-time,started:now}
  }
  function update(zone,z,t,reduced) {
    if(closed||paused)return
    if(worker&&zone&&!clips.has(zone)){
      pending={zone,z,t,reduced}
      // Restore studio audio while waiting if the previous venue is fading.
      zone=0
    }else pending=null
    const current=active?.zone||0
    const time=Number.isFinite(t)?Math.max(0,t):0
    // Re-align only on a scene reset or sizeable render stall. Reduced
    // motion can freeze the visual clock while music continues normally.
    const drift=active?ctx.currentTime-active.origin-time:0
    if(current!==zone || (active&&!reduced&&Math.abs(drift)>.125&&ctx.currentTime-active.started>1)){
      fadeOut(active)
      active=zone===1||zone===2?startVenue(zone,time):null
      studio.gain.setTargetAtTime(zone?.19:1,ctx.currentTime,.27)
    }
    if(!active||Math.abs(z-lastZ)<.06)return
    lastZ=z
    const now=ctx.currentTime
    let cut,level
    if(zone===1){
      const walk=ease(102,115,z), tunnel=1-ease(69,82,z), field=1-ease(61,68,z)
      cut=470+walk*1540+tunnel*1390+field*6900
      level=.24+.24*walk+.34*tunnel+.51*field
    }else{
      const doors=1-ease(9,17,z), stage=1-ease(0,10,z)
      cut=210+2640*doors+6000*stage
      level=.35+doors*.32+stage*.26
    }
    active.filter.frequency.setTargetAtTime(Math.min(cut,ctx.sampleRate*.45),now,.13)
    active.gain.gain.setTargetAtTime(level,now,.11)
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
    releaseWorker()
    loops.clear();clips.clear()
    if(active)active.source.stop()
    active=null
    ctx.close().catch(() => {})
  }

  // Only paying the synthesis cost after sound is enabled keeps the initial
  // frame clean. Passing dependencies explicitly also works in the inline build.
  function resumeMix(){
    if(pending)update(pending.zone,pending.z,pending.t,pending.reduced)
  }
  try{
    const body='const render='+venueSamples.toString()+
      ';onmessage=e=>{const audio=render(e.data,'+ease.toString()+','+hz.toString()+','+tau+
      ');postMessage(audio,[audio.l.buffer,audio.r.buffer])}'
    url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}))
    worker=new Worker(url)
    worker.onmessage=e=>{
      if(closed)return
      install(e.data)
      if(clips.size===2)releaseWorker()
      resumeMix()
    }
    worker.onerror=e=>{e.preventDefault();releaseWorker();resumeMix()}
    worker.postMessage(1)
    worker.postMessage(2)
  }catch{releaseWorker()}
  setChapter(0)
  setPaused(false)
  return { setChapter, step, update, setPaused, dispose }
}
