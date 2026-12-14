import { insidePit } from './stairs.js'
import * as T from 'three'

// A planar camera renders the actual room through the lacquer. Mips let the
// clearcoat get softer at a distance without blurring the main render.
export function varnish(renderer, scene, venue, half) {
  const {oak:floor,lowerOak:lower,stage,wing}=venue
  const rt = new T.WebGLRenderTarget(2,2,{
    type: half ? T.HalfFloatType : T.UnsignedByteType,
    generateMipmaps:true, minFilter:T.LinearMipmapLinearFilter
  })
  const eye=new T.PerspectiveCamera(), look=new T.Vector3(), plane=new T.Plane()
  const pv=new T.Matrix4(), clip=new T.Vector4(), q=new T.Vector4()
  const uniforms={
    floorHeight:{value:0}, mirrorVP:{value:pv}, clubMirror:{value:rt.texture}, reflectAmount:{value:0}
  }
  for (const m of [floor.material, stage.material, wing.material]) {
    const base=m.onBeforeCompile
    m.customProgramCacheKey=()=> 'oak-lacquer-v3'
    m.onBeforeCompile=(s,r)=>{
      base.call(m,s,r)
      Object.assign(s.uniforms,uniforms)
      s.fragmentShader='uniform sampler2D clubMirror;uniform mat4 mirrorVP;uniform float reflectAmount, floorHeight;\n'+s.fragmentShader
        .replace('#include <map_fragment>',`
          #include <map_fragment>
          // Slight variation in honey colour and wear along each plank.
          vec3 boardPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
          vec2 cell=floor(vec2(boardPos.x*6.375,boardPos.z*.29+fract(floor(boardPos.x*6.375)*.317)));
          float tone=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
          diffuseColor.rgb*=mix(vec3(.88,.87,.85),vec3(1.15,1.17,1.19),tone);
        `)
        .replace('gl_FragColor.rgb*=floorPos.y',`
          if(reflectAmount>.001 && abs(floorPos.y-floorHeight)<.05) {
            vec4 pr=mirrorVP*vec4(floorPos,1.);
            vec2 coord=.5+.5*pr.xy/max(.0001,pr.w);
            vec2 edge=min(coord,1.-coord);
            float mask=smoothstep(.0,.065,min(edge.x,edge.y));
            float blur=clamp(.41+roughnessFactor*4.1+log2(1.+pr.w*.11),.5,5.);
            vec2 ripple=grainNormal.xz*vec2(.052,.105);
            vec3 room=textureLod(clubMirror,coord+ripple,blur).rgb;
            vec3 glow=textureLod(clubMirror,coord+ripple*.67,blur+1.43).rgb;
            float f=clamp(.048+.42*fresnelCoat,.035,.42)*mask*reflectAmount;
            gl_FragColor.rgb+=mix(room,glow,.41)*f*(.57+film)*vec3(1.,.94,.88);
          }
          gl_FragColor.rgb*=floorPos.y`)
    }
  }
  let tick=0
  reflect.dispose=()=>rt.dispose()
  return reflect
  function reflect(camera,state) {
    const pos=camera.position, quality=state.quality ?? 2
    // One reflection camera services whichever deck is closest to the eye.
    const level=pos.z< -10||pos.x>12 ? wing.position.y : insidePit(pos.x,pos.z) ? lower.position.y : 0
    const changed=uniforms.floorHeight.value!==level
    uniforms.floorHeight.value=level
    if(quality===1 || state.crowdQuality<.7 || pos.y<level+.16 || pos.z>24){
      uniforms.reflectAmount.value=0
      return
    }
    const size=quality===4?1536:quality===3?1024:quality===2?768:480
    const width=Math.max(128,Math.round(size*Math.min(1,camera.aspect)))
    const h=Math.max(128,Math.round(width/camera.aspect))
    if(rt.width!==width||rt.height!==h) rt.setSize(width,h)
    else if(!changed&&quality===0&&uniforms.reflectAmount.value>0&&tick++%2===1)return
    eye.position.copy(pos);eye.position.y=2*level-pos.y
    camera.getWorldDirection(look);look.y*=-1
    eye.up.set(0,1,0).applyQuaternion(camera.quaternion);eye.up.y*=-1
    eye.lookAt(look.add(eye.position));eye.updateMatrixWorld()
    eye.near=camera.near;eye.far=camera.far
    eye.projectionMatrix.copy(camera.projectionMatrix)
    // Use the wood surface itself as the oblique near clipping plane.
    plane.normal.set(0,1,0);plane.constant=-level-.014
    plane.applyMatrix4(eye.matrixWorldInverse)
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    const p=eye.projectionMatrix.elements
    q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14])
    clip.multiplyScalar(2/clip.dot(q))
    p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    pv.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    const restore=renderer.getRenderTarget()
    floor.visible=lower.visible=stage.visible=wing.visible=false
    try{
      renderer.setRenderTarget(rt)
      renderer.render(scene,eye)
    } finally {
      floor.visible=lower.visible=stage.visible=wing.visible=true
      renderer.setRenderTarget(restore)
    }
    uniforms.reflectAmount.value=state.lights?1.18:1.65
  }
}
