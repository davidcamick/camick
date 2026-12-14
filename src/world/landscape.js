import { asset } from '../data/asset'
import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { chapters } from '../data/catalog.mjs'
import { clamp, max } from './route.mjs'

// Project through a proxy room: intersect the floor, ceiling, side walls and
// far shell for each camera ray. Keep the horizon pinned to the authored view.
// This gives near surfaces much more travel than distant scenery.
const fragmentShader = `
  varying vec2 screen;
  uniform sampler2D a,b;
  uniform vec2 aspects, travel, eye, sun;
  uniform float progress, aspect, focus, time, yaw, concert, warmth, pulse;
  vec2 projectRoom(float shift, float ratio) {
    vec2 fit = min(vec2(1.),vec2(aspect/ratio,ratio/aspect));
    vec2 p = (screen-.5)*fit;
    p.y += (1.-fit.y)*.12;
    vec2 ray = vec2(p.x*ratio, p.y+.13) * focus;
    float depth = min(42., min(7.4/max(abs(ray.x),.001),
                       (ray.y < 0. ? 1.43 : 6.5)/max(.001,abs(ray.y))));
    vec3 hit = vec3(ray*depth, depth + shift);
    hit.xy += eye;
    hit.x += yaw*depth;
    vec2 tex = hit.xy / max(2.,hit.z) / vec2(ratio,1.) + vec2(.5,.37);
    return clamp(tex,.001,.999);
  }
  float glow(vec2 p, float k) {return exp(-dot(p,p)*k);}
  void main(){
    vec2 ua = projectRoom(travel.x,aspects.x);
    vec2 ub = projectRoom(travel.y,aspects.y);
    vec3 col = mix(texture2D(a,ua).rgb,texture2D(b,ub).rgb,progress);
    vec2 light = (ua - sun)*vec2(aspects.x,1.);
    float leak = glow(light,18.)*.085+glow(light,650.)*.13+
                 glow(light*vec2(1.,14.),23.)*.075;
    col += vec3(1.,.48,.12)*leak*warmth*(.83+.17*sin(time*1.5));
    if (concert>.001) {
      vec2 v=(screen-vec2(.5,.39))*vec2(aspect,1.);
      float r=length(v);
      float beam=pow(max(0.,cos(16.*atan(v.x,v.y)+2.*sin(time*.85))),48.);
      col += vec3(.39,.58,.94)*beam*smoothstep(.0,.26,v.y)*exp(-r*2.)*concert*.45;
    }
    col += vec3(.44,.23,.08)*pulse*glow((screen-.5)*vec2(aspect,1.), 3.);
    gl_FragColor=vec4(col,1.);
  }`

export function landscape(scene, onReady, invalidate) {
  const v = value => ({ value })
  const uniforms = {
    a:v(null), b:v(null), aspects:v(new T.Vector2()), travel:v(new T.Vector2()),
    eye:v(new T.Vector2()), progress:v(0), aspect:v(1), focus:v(1), time:v(0), yaw:v(0),
    concert:v(0), warmth:v(1), sun:v(new T.Vector2(.627,.425)), pulse:v(0)
  }
  const surface = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
    uniforms, depthWrite:false, depthTest:false, toneMapped:false,
    vertexShader:`varying vec2 screen;
    void main(){screen=uv;gl_Position=vec4(position.xy,1.,1.);}`, fragmentShader
  }))
  surface.renderOrder = -1000
  surface.frustumCulled = surface.visible = false
  scene.add(surface)
  const maps = new Map(), hdr = new Map()
  const loader = new T.TextureLoader(), hdrLoader = new HDRLoader()
  let disposed = false, ready = false
  const name = (i, portrait) => portrait ? (i === 0 ? 'portrait' : chapters[i].id+'-portrait') : chapters[i].id
  function load(i, portrait) {
    const id = name(i,portrait)
    if (!maps.has(id)) {
      maps.set(id,null)
      loader.load(asset('/world/'+id+'.webp'), map => {
        if (disposed) return map.dispose()
        // The display-referred plates are the final grade. Only geometry goes
        // through the renderer's lighting/tone mapping pipeline.
        maps.set(id, map)
        invalidate()
      }, undefined, () => { maps.set(id, false); invalidate() })
    }
    if (!hdr.has(i)) {
      hdr.set(i,null)
      hdrLoader.load(asset('/world/'+chapters[i].id+'.hdr'), map => {
        if (disposed) return map.dispose()
        map.mapping = T.EquirectangularReflectionMapping
        hdr.set(i, map)
        invalidate()
      })
    }
    return maps.get(id)
  }
  function frame(at, aspect, time, x, lift, yaw, zoom, pulse) {
    const portrait = aspect <= .8
    const i=Math.floor(at), j=Math.min(i+1,max), active=Math.round(at)
    const A=load(i,portrait), B=at>i || (A && !navigator.connection?.saveData) ? load(j,portrait) : null
    if (!A && !B) return
    if (A && active>0 && !navigator.connection?.saveData) load(active-1,portrait)
    if (hdr.get(active)) scene.environment = hdr.get(active)
    surface.visible=true
    if (!ready) {ready=true;onReady()}
    const U=uniforms, a=A||B, b=B||A
    U.a.value=a; U.b.value=b
    U.aspects.value.set(a.image.width/a.image.height,b.image.width/b.image.height)
    const f=at-i
    U.progress.value=T.MathUtils.smoothstep(f,.28,.72)
    U.travel.value.set(A ? Math.min(3.4,f*5.) : 0, B ? Math.max(-2.2,(f-1)*3.6) : 0)
    U.aspect.value=aspect
    U.time.value=time
    U.eye.value.set(x*.49,lift)
    U.yaw.value=yaw
    U.focus.value=zoom
    U.concert.value=clamp(1-Math.abs(at-2)*2.,0,1)
    U.sun.value.set(portrait ? .67 : .627, portrait ? .366 : .425)
    U.warmth.value=Math.max(0,1-at*2)
    U.pulse.value=pulse
  }
  return { frame, loaded: () => ready, dispose() {
    disposed = true
    for (const map of [...maps.values(), ...hdr.values()]) map?.dispose()
    scene.environment = null
  } }
}
