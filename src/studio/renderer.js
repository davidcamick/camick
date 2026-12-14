import * as T from 'three'
import { previewDeck } from '../world/filmScreen.js'
import { gameState } from '../venues/drive.mjs'
import { createFootball, createMuseum, disposeScene } from '../venues/scenes.js'
import { createLab } from '../venues/lab.js'
import { createBedroom } from '../venues/bedroom.js'
import { createCathedral } from '../venues/cathedral.js'
import { primeMedia } from '../world/primeMedia.js'
import { createLiftCar } from './liftCar.js'
import { floors,atDoors } from './elevator.mjs'
import { scope } from './house.mjs'
import { tourFov } from './motion.mjs'
import { dust } from './dust.js'
import { social } from './social.js'
import { terrace } from './terrace.js'
import { fireside } from './fireside.js'
import { room } from './room.js'
import { horizon } from './horizon.js'
import { lighting } from './light.js'
import { flightLens } from './flightLens.js'
import { optics } from './optics.js'

export function createWorld(canvas,onReady,failed,invalidate){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false,antialias:false})
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const type=hdr?T.HalfFloatType:T.UnsignedByteType
  const mobile=matchMedia('(pointer:coarse)').matches || innerWidth<650
  const camera=new T.PerspectiveCamera(60,1,.042,480)
  const scene=new T.Scene(), outside=horizon(mobile), studio=room(invalidate)
  function withCar(space,i){
    if(!floors[i])return space
    const {x,z,angle}=floors[i]
    space.car=createLiftCar(i)
    space.car.position.set(x,0,z)
    space.car.rotation.y=angle
    space.scene.add(space.car)
    return space
  }
  const ground=withCar({scene},0)
  const previews=previewDeck(mobile)
  previews.watch(studio.inside)
  let profile
  scene.add(outside,studio.inside)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  const mirror=new T.PerspectiveCamera()
  mirror.matrixAutoUpdate=false
  const invertY=new T.Matrix4().makeScale(1,-1,1)
  const rt=new T.WebGLRenderTarget(1,1,{type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const reflectedVP=new T.Matrix4()
  const frustum=new T.Frustum(),clip=new T.Matrix4()
  const polishedFloor=new T.Box3(new T.Vector3(-8,-.24,-11),new T.Vector3(8,.018,11))
  const cube=new T.WebGLCubeRenderTarget(mobile?64:128,{type})
  const probe=new T.CubeCamera(.05,480,cube)
  probe.position.set(0,1.7,.7)
  let solved=false,first=true
  const light=lighting(scene,studio,mobile,{reflected:{value:rt.texture},reflectedVP:{value:reflectedVP}},()=>{
    solved=true;invalidate()
  })
  // The exterior and den have their own irradiance beyond the studio grid.
  const balcony=terrace(),den=fireside()
  scene.add(balcony,den)
  const air=dust(light,mobile)
  scene.add(air.motes)
  let venue,zone=0,clubBuilder,preparation,clubFailure
  let targets
  function cacheTargets(){
    targets=[]
    const root=venue?.scene||scene
    root.traverse(o=>{
      if(o.userData.project!=null||o.userData.keepsake||o.userData.film||o.userData.prints||o.userData.profile||o.material?.userData?.film)targets.push(o)
    })
  }
  function prepareClub(){
    if(!preparation){
      preparation=import('../dimes/club.js').then(m=>m.prepareClub()).then(build=>{clubBuilder=build},
        error=>{clubFailure=error}).finally(invalidate)
    }
    if(clubFailure)throw clubFailure
    return !!clubBuilder
  }
  const staged=new Map()
  const build=[null,createFootball,()=>clubBuilder(renderer,camera,mobile,invalidate),
    createMuseum,createLab,createBedroom,createCathedral]
  let dead=false
  const media=primeMedia()
  async function warmUp(progress){
    if(!mobile)return
    const assets=media.load()
    const nextFrame=()=>new Promise(done=>requestAnimationFrame(done))
    // Prepare every area before the first swipe. Compile materials with the
    // correct scene lights, but defer large framebuffer and shadow allocations
    // until that area is actually drawn. Reclaim visited rooms on departure.
    prepareClub()
    for(const i of [1,3,4,5,6,2]){
      await nextFrame()
      if(dead)return
      if(i===2){
        await preparation
        if(dead||clubFailure)break
      }
      progress(32+staged.size*9,['','Building the stands','Tuning the stage','Hanging the films','Powering the lab','Setting up the room','Lighting the nave'][i])
      await nextFrame()
      if(dead)return
      const space=withCar(build[i](mobile,invalidate),i)
      staged.set(i,space)
      // Passes outside the scene (the club console, reflections and bloom)
      // share the same context but are resized only for the active venue.
      await renderer.compileAsync(space.scene,camera)
    }
    progress(87,'Preparing previews')
    await assets
    canvas.dataset.staged=String(staged.size)
    renderer.shadowMap.needsUpdate=true
  }
  function disposeVenue(space){
    space.dispose?.()
    disposeScene(space.scene)
  }
  function leaveVenue(){
    previews.dispose()
    if(venue)disposeVenue(venue)
    venue=null
  }
  const flight=flightLens(renderer,camera)
  const film=optics(renderer,camera,light,type,mobile)
  canvas.dataset.hdr=hdr?'float16':'standard'
  const lose=event=>{event.preventDefault();failed()}
  canvas.addEventListener('webglcontextlost',lose)
  let width=0,height=0,clock=0,phase=0,weight=0,bank=0,turn=0,priorYaw
  let scale=1,slow=0,fast=0,zoom=0,fieldOfView
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight
    const dpr=Math.min(devicePixelRatio,Math.sqrt((mobile?1050000:2300000)/(width*height)))*scale
    const w=Math.max(2,Math.floor(width*dpr)),h=Math.max(2,Math.floor(height*dpr))
    renderer.setSize(w,h,false)
    camera.aspect=width/height
    const tall=camera.aspect<.635
    if(profile?.userData.tall!==tall){
      if(profile){
        scene.remove(profile)
        disposeScene(profile)
      }
      profile=social(invalidate,tall)
      profile.position.set(-4.06,tall?1.72:1.56,.07)
      profile.rotation.y=1.4
      scene.add(profile)
      targets=null
    }
    film.resize(w,h)
    rt.setSize(Math.max(2,Math.floor(w*.49)),Math.max(2,Math.floor(h*.49)))
  }
  function frame(s,dt){
    renderWorld(s,dt)
    flight.draw(s)
  }
  function renderWorld(s,dt){
    if(zone!==s.zone){
      leaveVenue()
      zone=s.zone
      if(zone){
        venue=staged.get(zone)||withCar(build[zone](mobile,invalidate),zone)
        staged.delete(zone)
        if(zone===2)renderer.shadowMap.needsUpdate=true
      }
      previews.watch(venue?.scene||studio.inside)
      targets=null
      if(scale!==1){scale=1;width=0}
      fast=slow=zoom=0
      fieldOfView=null
      s.clubEffects=venue?.effects
      camera.far=zone===2?75:480
      canvas.dataset.people=venue?.people||0
      priorYaw=null
    }
    // Isolate performance history between worlds. A slow shader warm-up
    // should never set the resolution for the rest of the visit.
    if(!s.reduced&&!s.page){
      const budget=(s.walking||s.tour) ? .031:.044
      slow=dt>budget?slow+1:Math.max(0,slow-2)
      fast=dt<((s.walking||s.tour) ? .022:.036)?fast+1:0
      if(slow>28&&scale>.75){scale=Math.max(.75,scale-.125);width=slow=fast=0}
      if(fast>90&&scale<1){scale=Math.min(1,scale+.125);width=slow=fast=0}
    }
    if(width!==canvas.clientWidth||height!==canvas.clientHeight)resize()
    const {x,z,pitch,yaw}=s.pose
    const car=(venue||ground).car
    if(car)car.userData.update(s.liftFrame||atDoors(zone,s.pose))
    const motion=s.reduced?0:1
    clock+=dt*motion
    phase+=dt*(3.2+s.speed*1.56)
    const follow=1-Math.exp(-dt*9)
    weight+=(Math.min(1.28,s.speed*.51)*motion-weight)*follow
    const delta=yaw-(priorYaw??yaw)
    priorYaw=yaw
    turn+=(T.MathUtils.clamp(Math.sin(delta)/dt,-3,3)*Number(s.walking)-turn)*follow
    bank+=((.012*turn-.011*s.side)*motion-bank)*follow
    const sway=weight*.031*Math.sin(phase)
    const breath=.006*Math.sin(clock*1.5)
    const foot=weight*(.031*Math.sin(2*phase-.55)-.006*Math.cos(4*phase))
    const bounce=weight*(.005*Math.sin(2*phase)+.002*Math.sin(4*phase+.31))
    camera.position.set(x+sway*Math.cos(yaw),(s.pose.eye??(zone===2?2.81:1.56))+breath+foot,z-sway*Math.sin(yaw))
    camera.rotation.set(pitch+breath*.29+bounce,yaw+.004*weight*Math.cos(phase)+.0025*Math.sin(.95*clock),
      (s.pose.roll||0)+bank+.009*weight*Math.sin(phase+.55)+.0014*Math.sin(clock*1.25),'YXZ')
    if(s.liftFrame)camera.position.y+=(s.liftFrame.heave||0)*motion
    if(zone===2&&!s.walking&&camera.aspect<.84){
      // Keep the DJ above the collection card on portrait displays.
      const centred=1-T.MathUtils.smoothstep(Math.abs(x),.05,1.9)
      camera.rotation.x-=.315*centred*T.MathUtils.smoothstep(-z,13.85,14.64)
    }
    const wide=Math.max(zone||s.liftFrame?67:0,tourFov(camera.aspect))+(s.walking?5:0)+Math.max(0,weight-1)*7
    // Push up to the glass and track an actual position on the field.
    // Damp the move with the lens. A narrow phone needs a wider vertical
    // angle to hold a route and its coverage in the same frame.
    const target=Number(zone===1&&s.followGame)
    zoom=s.reduced?target:T.MathUtils.damp(zoom,target,5.4,dt)
    // Use metres travelled, independent of walking gait and footfalls.
    const rush=s.tour?.browsing&&!s.reduced?T.MathUtils.smoothstep(s.flightSpeed,0,9):0
    let desired=wide+rush*(camera.aspect<.84?6:9)
    if(!zone&&s.telescope){
      // Stand at the objective, past the front rim. The optical view uses
      // the same live terrain, window lights, snowfall and airborne haze.
      const {yaw:az,pitch:el}=s.telescope
      camera.position.set(scope[0]-.52*Math.sin(az)*Math.cos(el),
        1.51+.52*Math.sin(el),scope[1]-.52*Math.cos(az)*Math.cos(el))
      camera.rotation.set(el,az,0,'YXZ')
      desired=2*Math.atan(Math.tan(wide*Math.PI/360)/4)*180/Math.PI
      canvas.dataset.pan=az.toFixed(3)+','+el.toFixed(3)
    }else if(canvas.dataset.pan)delete canvas.dataset.pan
    if(zone===1&&zoom>.001){
      const {focusX,focusY,focusZ,tdAge}=gameState(s.venueTime)
      const k=zoom*zoom*(3-2*zoom)
      const lens=Math.min(39,Math.max(13,21/camera.aspect))+(tdAge>3?Math.min(11,(tdAge-3)*1.5):0)
      desired=wide+(lens-wide)*k
      camera.position.x*=1-k
      camera.position.y+=(1.7-camera.position.y)*k
      camera.position.z+=(.59-camera.position.z)*k
      const x=-focusZ-camera.position.x,y=focusY-23-camera.position.y,z=74.2+camera.position.z-focusX
      const yaw=Math.atan2(-x,z),pitch=Math.atan2(y,Math.hypot(x,z))
      camera.rotation.y+=Math.atan2(Math.sin(yaw-camera.rotation.y),Math.cos(yaw-camera.rotation.y))*k
      camera.rotation.x+=(pitch-camera.rotation.x)*k
      camera.rotation.z*=1-k
    }
    fieldOfView=fieldOfView==null||s.reduced?desired:fieldOfView+(desired-fieldOfView)*follow
    camera.fov=fieldOfView
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    previews.update(camera,!!s.page||s.reduced||s.followGame)
    canvas.dataset.previews=String(previews.count)
    canvas.dataset.lens=s.telescope?'telescope':s.followGame?'field':'wide'
    function renderVenue(){
      venue.update(s.venueTime,s.reduced&&!s.followGame,camera)
      if(zoom<.98)venue.reflect?.(renderer,camera)
      film.render(venue.scene,clock,zone)
    }
    if(zone===2){
      // Let the original show perform its own light transport, screen-space
      // reflections, fog integration and tone mapping exactly once.
      venue.draw(s,dt,scale)
      if(first){first=false;onReady()}
      return
    }
    if(venue && light.sun.shadow.map && !first){renderVenue();return}
    // Keep the sign out of the establishing shot. Its glass is physically
    // anchored over the lounge table and visible on approach from either side.
    const fade=T.MathUtils.smoothstep(5.87-Math.hypot(x+4.06,z-.07),0,1.03)
    profile.visible=fade>.001
    if(profile.visible)profile.userData.update(clock,s.reduced,fade)
    const positions=studio.update(x,z)
    const slides=Array.from(positions,n=>n.toFixed(2)).join(',')
    if(canvas.dataset.doors!==slides)canvas.dataset.doors=slides
    // The den is hidden behind solid concrete from most studio positions.
    // Include it during the static sun pass and reflection capture.
    den.visible=!scene.environment||z>7.9||x< -7.4
    if(den.visible)den.userData.update(clock,s.reduced,camera)
    outside.userData.update(clock,s.reduced,camera,s.sunrise,light.sun)
    // Reflect the full pose, including roll, about the floor plane. Flip local
    // Y once more to restore handedness and project with the resulting matrix.
    // The deck and the den use different floor finishes. Avoid a second
    // full render when the studio slab lies entirely outside the lens.
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    air.motes.visible=false
    if(first||!scene.environment||frustum.intersectsBox(polishedFloor)){
      mirror.matrix.copy(invertY).multiply(camera.matrixWorld).multiply(invertY)
      mirror.projectionMatrix.copy(camera.projectionMatrix)
      mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
      mirror.updateMatrixWorld(true)
      reflectedVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
      for(const o of studio.floor)o.visible=false
      renderer.setRenderTarget(rt)
      renderer.render(scene,mirror)
      for(const o of studio.floor)o.visible=true
    }
    if(solved&&!scene.environment){
      // Capture the actual room into an HDR reflection probe once the bounce
      // field is ready. Three prefilters the cube by material roughness.
      renderer.setRenderTarget(null)
      outside.userData.update(clock,s.reduced,camera,1,light.sun)
      probe.update(renderer,scene)
      outside.userData.update(clock,s.reduced,camera,s.sunrise,light.sun)
      scene.environment=cube.texture
      scene.environmentIntensity=.16
      canvas.dataset.gi='ready'
    }
    air.update(clock,canvas.height)
    if(venue)renderVenue()
    else film.render(scene,clock)
    if(first){first=false;onReady()}
  }
  // Match the lens pass before tracing the pointer. Only test the screens,
  // never the tens of thousands of instanced people behind them.
  function pick(clientX,clientY,guided=false){
    if(!targets)cacheTargets()
    const bounds=canvas.getBoundingClientRect()
    const p=new T.Vector2(clientX==null?0:(clientX-bounds.left)/bounds.width-.5,
      clientY==null?0:.5-(clientY-bounds.top)/bounds.height)
    p.multiplyScalar(2*(zone===2 ? .872+.256*p.lengthSq() : .944+.132*p.lengthSq()))
    const ray=new T.Raycaster()
    ray.far=guided?11:2.55
    ray.setFromCamera(p,camera)
    const hit=ray.intersectObjects(targets,false).find(({object})=>{
      for(let o=object;o;o=o.parent)if(!o.visible)return false
      return true
    })
    if(!hit)return null
    const {object,faceIndex}=hit
    const meta=object.userData
    return {project:meta.project,keepsake:meta.keepsake,profile:!!meta.profile,film:meta.film||object.material?.userData?.film||meta.prints?.[Math.floor(faceIndex/2)]}
  }
  return {frame,pick,prepareClub,warmUp,dispose(){
    dead=true
    media.dispose()
    for(const space of staged.values())disposeVenue(space)
    staged.clear()
    canvas.removeEventListener('webglcontextlost',lose)
    previews.dispose();air.dispose();light.dispose()
    disposeScene(scene)
    leaveVenue()
    rt.dispose();cube.dispose();film.dispose();flight.dispose();renderer.dispose()
  }}
}
