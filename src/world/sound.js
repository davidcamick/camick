import { createAudio } from '../dimes/audio.js'
import { doors, opening } from '../studio/house.mjs'
import { cycle, driveTime, gameState, plays, touchdown } from '../venues/drive.mjs'

// Shared tones let the old and new spaces ring together during a transition.
// [MIDI voicing, air filter Hz, air level, footfall lowpass Hz]
const rooms = [
  [[38, 45, 54, 64], 850, .09, 900],    // studio
  [[38, 45, 50, 53], 520, .16, 840],    // carpeted suite
  [[33, 40, 48, 55], 980, .16, 740],    // stage
  [[41, 48, 57, 64], 360, .08, 990],    // soundstage
  [[33, 45, 52, 59], 630, .07, 1480],   // lab
  [[43, 50, 59, 69], 1230, .12, 520],   // about
  [[38, 50, 57, 66], 710, .07, 820],    // faith
]

const tau = 2 * Math.PI
const [westDoor,northDoor,denDoor]=doors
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
// Capture crowd energy from the very same drive that animates the stands.
// The worker receives plain data, so it also runs inside the standalone file.
function stadiumScore(){
  const fps=24
  const energy=Float32Array.from({length:cycle*fps+1},(_,i)=>gameState(i/fps).cheer)
  const cues=plays.map(p=>({
    ...p, startPan:-p.z/75, endPan:-gameState(p.end).focusZ/75
  }))
  return {energy,fps,cues,touchdown,duration:cycle}
}

function stadiumSamples({energy,fps,cues,touchdown,duration},ease,tau) {
  const rate=19200, frames=duration*rate
  // Keep a separate uninterrupted murmur after the main mix for the frozen
  // reduced-motion view. Its spectators never react to a play off screen.
  const period=frames/6
  const l=new Float32Array(frames+period),r=new Float32Array(l.length)
  function excitement(t){
    const x=((t+duration-.125)%duration)*fps,j=Math.floor(x)
    return energy[j]+(energy[j+1]-energy[j])*(x-j)
  }
  let seed = 2791
  const rand = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const noise = () => rand()*2-1
  // Write through the loop boundary so the reverb tails wrap.
  function event(when, duration, pan, sample) {
    const left = Math.sqrt(1-pan), right = Math.sqrt(1+pan)
    const n = Math.round(duration*rate)
    let j = Math.round(when*rate)%frames
    for(let i=0;i<n;i++){
      const value = sample(i/rate,i/n)
      l[j] += value*left
      r[j] += value*right
      if(++j === frames)j=0
    }
  }

  // Several partially correlated bands of stadium noise. Wrap a short
  // overlap onto the start so the bed has no periodic silence or clicks.
  const overlap=Math.round(.16*rate)
  for(const channel of [l,r]){
    for(const frequency of [114,172,228,305,373,488,625,837,1063,1382,1880,2550,3580]){
      const q=.96+rand()*.033
      const omega=tau*frequency*(1+.055*noise())/rate
      const a=2*q*Math.cos(omega)
      const amp=Math.sqrt(1-q)*Math.sin(omega)*(frequency>1300?.018:.031)
      const mod=tau*(3+Math.floor(rand()*8))/period,phase=tau*rand()
      let x=0,y=0
      for(let i=0;i<period+overlap;i++){
        const value=a*x-q*q*y+noise()
        y=x;x=value
        const edge=Math.min(1,i/overlap,(period+overlap-i)/overlap)
        channel[frames+i%period]+=value*amp*(.75+.25*Math.sin(phase+mod*i))*Math.sqrt(edge)
      }
    }
  }
  for(let i=0;i<frames;i++){
    const t=i/rate
    const swell=.45+1.59*excitement(t)
    const a=l[frames+i%period],b=r[frames+i%period]
    l[i]=(a+.26*b)*swell*(.92+.09*Math.cos(1.13*t))
    r[i]=(b+.26*a)*swell*(.92+.09*Math.sin(1.38*t))
  }

  // Uneven applause, individual rising voices and a few nearby fans
  // answering the far side. Applause follows each gain, not the snap.
  for(let k=0;k<330;k++){
    const when=rand()*duration
    const fundamental=188+rand()*287
    const len=.24+rand()*1.14
    const strength=.021*(.21+excitement(when))*(.45+rand())
    let phase=0
    event(when,len,noise()*.93,(t,f)=>{
      phase+=tau/rate*fundamental*(1+.25*Math.sin(f*3.7)+.016*Math.sin(t*29))
      const envelope=ease(0,.19,f)*(1-ease(.33,1,f))
      const voice=Math.sin(phase)
      return strength*envelope*voice*(1+.8*Math.cos(phase)+.16*(3-4*voice*voice))
    })
  }
  for(let k=0;k<3800;k++){
    const when=rand()*duration
    const level=.094*rand()*(.09+excitement(when-.4))
    let last=0
    event(when,.058,noise(),(t,u)=>{
      last=.42*last+.58*noise()
      return last*level*(1-u)**4
    })
  }
  function impact(when,pan,level){
    let low=0
    event(when,.27,pan,(t,u)=>{
      low+=.12*(noise()-low)
      return level*(low+.54*Math.sin(tau*t*(127-65*u)))*(1-u)**5
    })
  }
  function whistle(when,pan,level){
    let phase=0
    const pitch=2870+242*noise()
    event(when,.39,pan,(t,u)=>{
      phase+=tau/rate*pitch*(1-.13*u*u+.004*noise())
      return level*ease(0,.022,t)*(1-ease(.56,1,u))*
        (Math.sin(phase)+.48*Math.sin(phase*1.017)+.22*noise())
    })
  }
  for(const p of cues){
    // The field sits roughly 75 m away, so sound follows contact.
    for(let j=0;j<5;j++)impact(p.snap+.39+.24*rand(),p.startPan+.07*noise(),.079)
    if(p.end===touchdown)continue
    impact(p.end+.205,p.endPan,.22)
    whistle(p.end+.38,p.endPan,.047)
    whistle(p.end+.53,p.endPan+.13,.023)
  }
  for(let j=0;j<11;j++)whistle(touchdown+.43+7.8*rand(),.93*noise(),.012+.024*rand())
  // Low marching drums pick up only as Alabama celebrates.
  for(let i=0;i<16;i++){
    const when=touchdown+1.25+i*.518
    for(const start of i%4===3?[when,when+.257]:[when]){
      event(start,.59,.37,(t,u)=>.128*(1-u)**3*Math.sin(tau*t*(79-27*u)))
    }
  }
  // East roof shells burst 690 ms after launch, with a further ~0.5 s
  // flight to the glass. Match the order and bearing in game.js.
  for(const [offset,z] of [[0,-45],[.15,45],[.69,0],[1.38,-73],[1.63,74],
    [2.87,-29],[3.16,31],[4.3,-58],[4.47,59],[4.81,0]]){
    const when=touchdown+offset+.69+Math.hypot(166,z,46)/343
    const pan=-z/142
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
    for(let i=0;i<frames;i++){
      const tail=.19*dry[(i+frames-1699)%frames]+.098*dry[(i+frames-3643)%frames]
      data[i]=Math.tanh(dry[i]+tail)
    }
  }
  return {rate, l, r}
}

// Bake these only on first approach. The two beds run on the audio clock,
// including when the camera is stationary with reduced motion enabled.
function houseBed(ctx,master,fire) {
  const rate=12000, frames=rate*(fire?17:13)
  const clip=ctx.createBuffer(fire?1:2,frames,rate)
  for(let channel=0;channel<clip.numberOfChannels;channel++){
    const samples=clip.getChannelData(channel)
    let body=0,air=0
    for(let i=0;i<frames;i++){
      const p=tau*i/frames, white=Math.random()*2-1
      body+=.074*(white-body)
      air+=.34*(white-air)
      const gust=.74+.27*Math.sin(3*p)+.14*Math.cos(7*p+channel)+.08*Math.sin(13*p)
      samples[i]=gust*(fire ? .12*body+.021*air : .33*body+.037*air)
    }
    if(fire){
      // Short clusters of pops with different pitch, brightness and decay.
      for(let k=0;k<83;k++){
        const start=Math.floor(Math.random()*frames)
        const volume=.027+.16*Math.random()**3, pitch=450+Math.random()*1750
        const decay=60+Math.random()*190
        for(let j=0;j<rate*.095;j++){
          const t=j/rate
          const pop=.49*Math.sin(tau*t*pitch)+Math.random()-.5
          samples[(start+j)%frames]+=pop*volume*Math.exp(-t*decay)*Math.min(1,j*.38)
        }
      }
    }
    for(let i=0;i<90;i++){
      samples[i]*=i/90
      samples[frames-1-i]*=i/90
    }
  }
  const source=ctx.createBufferSource(),pan=ctx.createStereoPanner(),level=ctx.createGain()
  source.buffer=clip
  source.loop=true
  level.gain.value=0
  source.connect(pan).connect(level).connect(master)
  source.start()
  let amplitude=0,bearing=0
  return {
    mix(gain,side){
      if(gain!==amplitude){
        level.gain.setTargetAtTime(gain,ctx.currentTime,.14)
        amplitude=gain
      }
      if(gain && Math.abs(bearing-side)>.01){
        pan.pan.setTargetAtTime(side,ctx.currentTime,.075)
        bearing=side
      }
    },
    dispose(){source.stop();source.disconnect();pan.disconnect();level.disconnect()}
  }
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
  let wind,fire,deck=0,den=0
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
  let active = null, pending = null, worker = null, url = null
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
    if(index===1)prepareStadium()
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
      voice.pan.disconnect()
    }
  }
  function startStadium(time,reduced) {
    if(!stadiumBed)install(stadiumSamples(stadiumScore(),ease,tau))
    const clip=stadiumBed
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain()
    source.buffer=clip
    source.loop=true
    filter.type='lowpass'
    filter.Q.value=-3
    gain.gain.value=0
    const pan=ctx.createStereoPanner()
    source.connect(filter).connect(pan).connect(gain).connect(master)
    const now=ctx.currentTime
    source.loopStart=reduced?cycle:0
    source.loopEnd=reduced?clip.duration:cycle
    source.start(now,reduced?cycle:driveTime(time))
    return {source,filter,pan,gain,origin:now-time,started:now,reduced,z:Infinity,yaw:Infinity}
  }
  function update(zone,z,t,reduced,pose={x:0,z,yaw:0},dt=0,clubControls={}) {
    if(closed||paused)return
    const time=Number.isFinite(t)?Math.max(0,t):0
    // Only the three open doorways leak sound into the studio. Mix by
    // position, independently of which portfolio exhibit was last selected.
    const {x,yaw:heading=0}=pose
    const depth=Math.max(westDoor.x-x,northDoor.z-z)
    const outside=zone?0:Math.max(ease(0,1,depth),
      ease(-.75,.95,depth)*Math.max(opening(westDoor,x,z),opening(northDoor,x,z)))
    const insideDen=zone||x<0?0:ease(-.7,1.25,z-denDoor.z)*Math.max(ease(0,.5,z-denDoor.z),opening(denDoor,x,z))
    if(zone!==currentZone&&zone!==2)booth?.suspend()
    if(zone!==currentZone||outside!==deck||insideDen!==den){
      deck=outside
      den=insideDen
      const bed=zone===2 ? 0 : zone===1 ? .19 : 1-.49*deck-.33*den
      studio.gain.setTargetAtTime(bed,ctx.currentTime,.23)
      currentZone=zone
    }
    if(deck&&!wind)wind=houseBed(ctx,master,false)
    if(den&&!fire)fire=houseBed(ctx,master,true)
    if(wind)wind.mix(deck*(.84+.16*ease(0,2,westDoor.x-x)),-.23*Math.cos(heading))
    if(fire){
      const dx=5.25-x,dz=17.7-z,d=Math.max(1,Math.hypot(dx,dz))
      fire.mix(den*(.26+.74/(1+.10*d*d)),.76*(dx*Math.cos(heading)-dz*Math.sin(heading))/d)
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
      pending={z,time,reduced,pose}
      return
    }
    pending=null
    // Re-align after a seek or sizeable render stall. A still scoreboard
    // gets only the steady crowd loop, without whistles or touchdown cues.
    const drift=active?ctx.currentTime-active.origin-time:0
    if(!active || active.reduced!==reduced || (!reduced&&Math.abs(drift)>.125&&ctx.currentTime-active.started>.4)){
      fadeOut(active)
      active=startStadium(time,reduced)
    }
    const yaw=pose.yaw||0
    if(Math.abs(z-active.z)<.04&&Math.abs(yaw-active.yaw)<.04)return
    active.z=z
    active.yaw=yaw
    const now=ctx.currentTime
    const doorway=1-ease(8.4,12.8,z),glass=1-ease(.6,8.6,z)
    const facing=(1+Math.cos(yaw))*.5
    const cut=(410+doorway*1680+glass*4440)*(.66+.34*facing)
    const level=(.19+doorway*.55+glass*.62)*(.91+.09*facing)
    active.filter.frequency.setTargetAtTime(Math.min(cut,ctx.sampleRate*.45),now,.13)
    active.pan.pan.setTargetAtTime(.26*Math.sin(yaw),now,.085)
    active.gain.gain.setTargetAtTime(level,now,.11)
  }

  function arrivalChime(){
    if (paused || closed || muted) return
    const now=ctx.currentTime
    for(const [hz,delay] of [[880,0],[659.25,.18]]){
      const tone=ctx.createOscillator(),gain=ctx.createGain()
      tone.frequency.value=hz
      gain.gain.value=0
      gain.gain.setValueAtTime(0,now+delay)
      gain.gain.linearRampToValueAtTime(.05,now+delay+.008)
      gain.gain.exponentialRampToValueAtTime(.0001,now+delay+1.2)
      tone.connect(gain).connect(master)
      tone.start(now+delay);tone.stop(now+delay+1.25)
    }
  }

  function step(speed) {
    if (paused || closed || muted || !(speed >= .25)) return
    const now = ctx.currentTime
    if (now - lastStep < Math.max(.28, .66 - speed * .096)) return
    lastStep = now
    const tap = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
    const level = ctx.createGain(), pan = ctx.createStereoPanner()
    tap.buffer = noise
    const surface=rooms[chapter][3]*(1-deck-den)+1750*deck+590*den
    filter.frequency.value = surface * (.82 + Math.random() * .36)
    filter.frequency.exponentialRampToValueAtTime(125, now + .085)
    level.gain.value = 0
    level.gain.linearRampToValueAtTime((.085+.02*speed)*(1-.18*deck-.35*den),now+.008)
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
    wind?.dispose()
    fire?.dispose()
    booth?.dispose()
    booth=stadiumBed=null
    if(active)active.source.stop()
    active=null
    ctx.close().catch(() => {})
  }

  // Defer synthesis until the stadium is requested. Use the latest pose
  // and playhead when the worker finishes, even on a direct mid-drive seek.
  function resumeMix(){
    if(pending)update(1,pending.z,pending.time,pending.reduced,pending.pose)
  }
  function prepareStadium(){
    if(stadiumBed||worker)return
    try{
      const body='const render='+stadiumSamples.toString()+
        ';onmessage=({data})=>{const audio=render(data,'+ease.toString()+','+tau+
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
      worker.postMessage(stadiumScore())
    }catch{releaseWorker()}
  }
  setChapter(0)
  setPaused(false)
  return { setChapter, step, arrivalChime, update, setPaused, setMuted, dispose, enableDJ, get dj(){return booth} }
}
