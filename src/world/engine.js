import * as T from 'three'
import { createCharacter } from './character'
import { landscape } from './landscape'
import { scenery } from './sets'
import { spacing, clamp } from './route.mjs'

const palette=[0xffbd72,0xff7759,0xf559c7,0xffb660,0x6cdeff,0xffdb9a].map(c=>new T.Color(c))
const {damp,lerp}=T.MathUtils

export function createWorld(canvas, onReady, onError, invalidate) {
  const renderer=new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'})
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.08,90)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.95
  renderer.setClearColor(0x000000,0)
  const land=landscape(scene,onReady,invalidate), sets=scenery(scene,invalidate), player=createCharacter()
  const sky=new T.HemisphereLight(0xd6e7ff,0xa07767,1.45)
  const sun=new T.DirectionalLight(0xffbb70,4.2)
  const bounce=new T.PointLight(0xff8933,7.5,10,2)
  const tint=new T.Color()
  scene.environmentIntensity=.6
  scene.add(player.object,sky,sun,sun.target,bounce)
  let ratio, width=0, height=0, quality=1, slowFrames=0, time=0, yaw=0, walk=0, mx=0, my=0
  let lost=false
  function lose(e) {e.preventDefault();lost=true;onError()}
  canvas.addEventListener('webglcontextlost',lose)
  function resize(w,h) {
    width=w; height=h
    const cap=width<768?1.65:1.5
    ratio=Math.min(devicePixelRatio,cap,Math.sqrt(2650000/(width*height)))*quality
    renderer.setPixelRatio(ratio)
    renderer.setSize(width,height,false)
    camera.aspect=width/height
  }
  function frame(s,dt) {
    if(lost)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(dt>.036 && !s.reduced && time>1)slowFrames++
    else slowFrames=Math.max(0,slowFrames-.35)
    if(slowFrames>30 && quality>.68){quality*=.82;slowFrames=0;width=0}
    if(w!==width||h!==height)resize(w,h)
    const {at,x,speed,reduced}=s
    const portrait=camera.aspect<=.8, z=-at*spacing
    const motion=reduced&&!s.walking?0:dt
    time+=motion
    const f=at-Math.floor(at), arch=Math.sin(Math.PI*f)**2
    const flight=s.walking||reduced?0:arch
    const pulse=Math.pow(arch,4)
    walk=reduced?Number(s.walking):damp(walk,Number(s.walking),6,dt)
    const target=s.walking?s.yaw:0
    yaw+=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))*(1-Math.exp(-dt*12))
    if(reduced)yaw=target
    mx=damp(mx,reduced?0:s.mouseX,4.5,dt)
    my=damp(my,reduced?0:s.mouseY,4.5,dt)
    const rise=(portrait?.85:1.35)*flight
    const side=Math.sin(2*Math.PI*at)*flight*(portrait?.25:1.2)
    const aim=mx*.012
    const zDistance=lerp(portrait?8.25:7.55,5.85,walk)
    const bob=Math.sin(time*.83)*.014
    camera.position.set(x*(portrait?.85:.67)+side+mx*.16,1.39+rise+bob+my*.1,z+zDistance-flight*1.45)
    camera.rotation.set(.076-.062*walk-rise*.133+my*.008,side*.105+aim,-side*.024,'YXZ')
    camera.fov=52+flight*11
    camera.updateProjectionMatrix()
    player.object.position.set(x,0,z)
    player.object.rotation.y=yaw
    player.update(motion,speed)
    const index=Math.floor(at)
    tint.copy(palette[index]).lerp(palette[Math.ceil(at)],f)
    sun.position.set(x+3,3.7,z-6)
    sun.target.position.set(x,1,z)
    sun.color.copy(tint)
    sun.intensity=4.1+pulse*4
    bounce.position.set(Math.sin(time*.87)*3.5,1.5,z-2.4)
    bounce.color.copy(tint)
    bounce.intensity=7+3*Math.sin(time*2)+pulse*16
    land.frame(at,camera.aspect,time,x+side+mx*.23,rise*.52+my*.065+bob,aim,
      .97-.07*walk-.1*flight,pulse)
    sets.frame(at,x,z,time,camera.aspect,ratio,walk,tint)
    renderer.render(scene,camera)
  }
  return {
    frame, loaded: land.loaded,
    hit:(x,y)=>sets.hit(camera,x/width*2-1,1-y/height*2),
    dispose() {
      canvas.removeEventListener('webglcontextlost',lose)
      land.dispose();sets.dispose()
      const disposable=new Set()
      scene.traverse(o=>{
        if(o.geometry)disposable.add(o.geometry)
        if(o.material)disposable.add(o.material)
        if(o.skeleton)disposable.add(o.skeleton)
      })
      disposable.forEach(x=>x.dispose())
      renderer.dispose()
    }
  }
}
