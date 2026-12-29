// Two Dimes, adapted from David's backup-v9 walkthrough. Share the
// portfolio's WebGL context and camera, with the original club render passes.
import * as T from 'three'
import { bakeShadows } from './shadows.js'
import { varnish } from './reflection.js'
import { createDecor } from './decor.js'
import { createUpper } from './upper.js'
import { createGallery } from './gallery.js'
import { createBackstage } from './backstage.js'
import { loadMarks } from './brand.js'
import { createStage } from './stage.js'
import { createCrowd } from './crowd.js'
import { createBars } from './bars.js'
import { createEffects } from './effects.js'
import { createLED } from './led.js'
import { createVenue, surfaces } from './venue.js'
import { cue, createShow } from './show.js'
import { wireRadiance } from './bounce.js'
import { makePerformance, simulatedStatus } from './performance.js'
import { setlist } from './setlist.js'
import { createDropCaller } from './cues.js'
import { optics } from './post.js'

export async function prepareClub(explore){
  // The silent stage only needs track metadata for the simulated DJ.
  // There is no audio engine or waveform bank to initialize on phones.
  const [materials,marks,audio]=await Promise.all([
    surfaces(),loadMarks(),explore?import('./audio.js').catch(()=>null):null
  ])
  return (renderer,camera,mobile,invalidate)=>build(renderer,camera,mobile,invalidate,materials,marks,
    explore?.dressRooms,audio?.fallbackOrder??setlist)
}

function build(renderer,camera,mobile,invalidate,materials,marks,dressRooms,fallbackOrder) {
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(0x180b1f,.036)
  scene.background=new T.Color(0x070510)
  const perform=makePerformance(),dropCall=createDropCaller()
  const state={
    order:fallbackOrder, camera, zone:'Stage', height:720, speed:0, sound:false, volume:.6,
    energy:1, beat:1, auto:true, color:new T.Color(), secondary:new T.Color(),
    look:-1, visualStyle:-1, laserStyle:-1, rigStyle:-1, lights:true, haze:8, bloom:6,
    rayTracing:true, quality:mobile?0:2, crowd:true, crowdQuality:mobile?.81:1,
    slammed:true, density:100, gentle:false, lens:true, lamp:false, sharpness:.3, motion:true,
    exposure:1, metering:true, edr:false, peakWhite:8, precisionTransfer:false,
    outdoor:0, flashes:false
  }
  const stage=createStage(scene,marks), bars=createBars(scene,marks), led=createLED(scene,marks)
  const show=createShow(scene), crowd=createCrowd(scene,marks), effects=createEffects(scene)
  const venue=createVenue(scene,materials)
  for(const add of [createGallery,createUpper,createDecor])add(scene,materials,marks)
  const backstage=createBackstage(scene,materials,marks,invalidate,dressRooms)
  bakeShadows(scene,renderer,mobile)
  const post=optics(renderer,show.atmosphere)
  const reflect=varnish(renderer,scene,venue,post.half)
  const gi=wireRadiance(scene,show.pools,!!dressRooms)
  let width=0,height=0,lastX
  return {
    scene,effects,people:crowd.slammedCount,
    draw(s,dt,scale){
      const canvas=renderer.domElement
      if(width!==canvas.width||height!==canvas.height){
        state.width=width=canvas.width
        state.height=height=canvas.height
        post.resize(width,height)
      }
      Object.assign(state,s.clubControls)
      state.prewarming=s.prewarming
      state.speed=s.speed
      state.zone=s.label
      state.crowdQuality=scale<.7?.64:mobile?.81:1
      state.motion=!s.reduced
      state.sound=!!s.sound&&!s.muted
      state.flashes=state.sound&&!state.gentle&&!s.reduced
      const dj=s.sound?.dj
      // Hold the reduced-motion stage on a coloured wash before the white-out.
      const t=s.reduced?s.venueTime*.55:(dj?.time()??s.venueTime)
      state.time=t
      state.order=dj?.order||fallbackOrder
      state.cueOffset=dj?.cueOffset()??0
      state.transport=dj?.transport()??simulatedStatus(state.order,t*128/60)
      state.performance=state.closed?null:perform(state.transport)
      cue(t+state.cueOffset,state)
      const active=state.auto&&!state.gentle&&!s.reduced&&state.lights&&!state.closed&&state.look!==10
      const fx=dropCall(state.transport,t,active)
      if(active&&lastX>7.6&&s.pose.x<=7.6){
        effects.co2();dj?.co2()
      }else if(fx){
        effects[fx]();dj?.[fx]?.()
      }
      lastX=s.prewarming?undefined:s.pose.x
      show.update(t,dt,state)
      // Let the stage read through the opening while the camera is still
      // in the clear corridor. Actual smoke follows its own world volume.
      const wing=T.MathUtils.smoothstep(camera.position.x,9.5,21)
      scene.fog.density=state.lights?(.012+.006*state.haze)*(1-.72*wing):.008
      if(!state.lights)scene.fog.color.setHex(0x534739)
      venue.update(state.lights)
      gi.update(t,dt,state)
      for(const obj of [stage,bars,led,crowd,backstage,effects])obj.update(t,dt,state)
      reflect(camera,state)
      post.render(scene,camera,state,t)
    },
    dispose(){
      post.dispose()
      reflect.dispose()
      gi.dispose()
      for(const mark of Object.values(marks))mark.dispose()
    }
  }
}
