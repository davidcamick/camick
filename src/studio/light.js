import * as T from 'three'
import { solve } from './transport.mjs'

const dir=new T.Vector3(-1,.32,.48).normalize()
const power=[13.4,7.22,2.82]
const half=T.DataUtils.toHalfFloat

// Cache incident diffuse radiance throughout the volume, including at points
// where the viewer can walk. The worker never touches the renderer or the DOM.
export function lighting(scene,{inside,boxes,slab},mobile,reflection,ready){
  const sun=new T.DirectionalLight(new T.Color(...power),1)
  sun.target.position.set(0,1.75,0)
  sun.position.copy(dir).multiplyScalar(30).add(sun.target.position)
  sun.castShadow=true
  const shadow=sun.shadow
  const size=mobile?2048:4096
  shadow.mapSize.set(size,size)
  Object.assign(shadow.camera,{near:7,far:54,left:-18.6,right:21.4,top:9,bottom:-8})
  shadow.camera.updateProjectionMatrix()
  shadow.bias=-.00012;shadow.normalBias=.012;shadow.radius=2.25
  scene.add(sun,sun.target)
  const bulb=new T.PointLight(0xffb468,1.8,2.3,2)
  bulb.position.set(-1.025,1.27,-10.21)
  scene.add(bulb)
  const shape=mobile?[22,8,32]:[32,11,44]
  const [nx,ny,nz]=shape
  const data=new Uint16Array(nx*ny*nz*16)
  for(let i=0;i<data.length;i+=4)if(i/4%(nx*4)<nx){
    data[i]=half(.21);data[i+1]=half(.175);data[i+2]=half(.136)
  }
  const field=new T.Data3DTexture(data,nx*4,ny,nz)
  field.type=T.HalfFloatType
  field.format=T.RGBAFormat
  field.magFilter=field.minFilter=T.LinearFilter
  field.needsUpdate=true
  const materials=new Set()
  inside.traverse(o=>{if(o.material?.isMeshStandardMaterial)materials.add(o.material)})
  for(const mat of materials){
    const mirror=mat===slab
    mat.customProgramCacheKey=()=>mirror?'floor-radiance':'studio-radiance'
    mat.onBeforeCompile=shader=>{
      shader.uniforms.field={value:field}
      if(mirror)Object.assign(shader.uniforms,reflection)
      shader.fragmentShader=`
        uniform highp sampler3D field;
        ${mirror?'uniform mat4 reflectedVP; uniform sampler2D reflected;':''}
      `+shader.fragmentShader.replace('#include <lights_fragment_maps>',`
        #include <lights_fragment_maps>
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        vec3 wp = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
        const vec3 halfCell = .5 / vec3(${nx}.,${ny}.,${nz}.);
        vec3 uvw = (wp + wn*.23 + vec3(8.,0.,11.)) / vec3(16.,5.4,22.);
        uvw = clamp(uvw,halfCell,1.-halfCell);
        uvw.x *= .25;
        vec3 l0 = texture(field,uvw).rgb;
        vec3 incident = l0 + texture(field,uvw+vec3(.25,0,0)).rgb*wn.x
             + texture(field,uvw+vec3(.50,0,0)).rgb*wn.y
             + texture(field,uvw+vec3(.75,0,0)).rgb*wn.z;
        // Linear bounce under the timber ledge and at the base of the wall.
        vec2 lip = max(abs(wp.yz-vec2(.404,-3.295))-vec2(0.,.04),vec2(0.));
        float strip = max(0.,1.-smoothstep(3.32,3.6,abs(wp.x))) *
              exp(-length(lip)*6.5)*(1.-smoothstep(.39,.46,wp.y));
        irradiance += PI * (max(l0*.145,incident)*.88 + strip*vec3(3.6,1.32,.32));
      `)
      if(mirror)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec4 rc = reflectedVP * vec4(wp,1.);
        vec2 ruv = rc.xy / rc.w * .5 + .5;
        float grazing = pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),4.);
        float gloss = 1.-smoothstep(.13,.68,roughnessFactor);
        vec3 echo = textureLod(reflected,ruv+wn.xz*.042,1.05+roughnessFactor*6.1).rgb;
        outgoingLight += echo * (.041+.34*grazing) * gloss;
        // World-locked slab joints with pixel-footprint filtering at grazing angles.
        vec2 footprint=max(fwidth(wp.xz),vec2(.0001));
        vec2 distanceToJoint=abs(fract(wp.xz*.5+.5)-.5)*2.;
        vec2 joint=(1.-smoothstep(vec2(0.),.006+footprint,distanceToJoint))*
          min(vec2(1.),.008/footprint);
        outgoingLight *= 1.-.53*max(joint.x,joint.y);
        #include <opaque_fragment>
      `)
    }
  }

  const params={boxes,shape,samples:mobile?40:72,sun:dir.toArray(),power}
  let worker,url,disposed=false
  const finish=values=>{
    if(disposed)return
    for(let i=0;i<values.length;i++)data[i]=half(values[i])
    field.needsUpdate=true
    ready()
  }
  const release=()=>{
    worker?.terminate()
    if(url)URL.revokeObjectURL(url)
    worker=url=null
  }
  function fallback(){
    release()
    setTimeout(()=>{if(!disposed)finish(solve(params))},0)
  }
  try{
    const code='const solve='+solve.toString()+';onmessage=event=>{const a=solve(event.data);postMessage(a,[a.buffer])}'
    url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    worker=new Worker(url)
    worker.onmessage=e=>{release();finish(e.data)}
    worker.onerror=e=>{e.preventDefault();fallback()}
    worker.postMessage(params)
  }catch{fallback()}
  return {sun,dir,dispose(){disposed=true;release();field.dispose();shadow.dispose()}}
}
