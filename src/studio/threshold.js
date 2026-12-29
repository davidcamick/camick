import * as T from 'three'
import { bedroomDoor } from './bedroomDoor.js'

// Both apertures face local -Z. Looking through either side turns world space
// half a turn, preserving every ray, including body-camera roll and sway.
export function createThreshold(renderer,studioScene,bedroomScene,den,type,mobile){
  const door=bedroomDoor(0),returnDoor=bedroomDoor(5)
  const landing=11.19,hall=8,x=1.65
  const opposite=new T.PerspectiveCamera()
  const turn=new T.Quaternion(0,1,0,0)
  const target=new T.WebGLRenderTarget(1,1,{type})
  target.texture.name='Bedroom threshold · linear radiance'
  target.scissorTest=true
  const size=new T.Vector2(),vp=new T.Matrix4(),point=new T.Vector4()
  const projection=new T.ShaderMaterial({
    uniforms:{viewThrough:{value:target.texture},visitorVP:{value:vp}},
    vertexShader:`
      uniform mat4 visitorVP;
      varying vec4 projected;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        projected=visitorVP*world;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform sampler2D viewThrough;
      varying vec4 projected;
      void main(){
        vec2 uv=.5+.5*projected.xy/max(projected.w,.00001);
        gl_FragColor=texture2D(viewThrough,uv);
      }`
  })
  // The frame overlaps each side by a few centimetres. An oversized lip
  // keeps the sky from peeking through the trim at oblique viewing angles.
  const openingPlane=new T.PlaneGeometry(1.987,2.625).rotateY(Math.PI)
  const entrance=new T.Mesh(openingPlane,projection),exit=entrance.clone()
  entrance.visible=exit.visible=false
  studioScene.add(door,entrance)
  bedroomScene.add(returnDoor,exit)

  // Preserve the entire projection; restrict raster work to the part of the
  // frame inside the doorway. A plane straddling the eye fills the viewport.
  function crop(mesh,w,h){
    let l=1,r=-1,b=1,t=-1,behind=0
    for(const dx of [-1,1])for(const y of [-.01,2.63]){
      point.set(mesh.position.x+dx,y,mesh.position.z,1).applyMatrix4(vp)
      if(point.w<=0){behind++;continue}
      const u=point.x/point.w,v=point.y/point.w
      l=Math.min(l,u);r=Math.max(r,u)
      b=Math.min(b,v);t=Math.max(t,v)
    }
    if(behind===4)return false
    if(behind){
      target.scissor.set(0,0,w,h)
      return true
    }
    const x0=Math.max(0,Math.floor((l+1)*.5*w)-2),x1=Math.min(w,Math.ceil((r+1)*.5*w)+2)
    const y0=Math.max(0,Math.floor((b+1)*.5*h)-2),y1=Math.min(h,Math.ceil((t+1)*.5*h)+2)
    if(x1<=x0||y1<=y0)return false
    target.scissor.set(x0,y0,x1-x0,y1-y0)
    return true
  }

  function update(zone,camera,opening){
    entrance.visible=exit.visible=false
    if(zone!==0&&zone!==5)return
    door.userData.update(opening)
    returnDoor.userData.update(opening)
    if(opening<=0)return
    const fromRoom=zone===5
    const pane=fromRoom?exit:entrance
    const z=fromRoom?hall:landing
    const eye=camera.position
    if(eye.z>z+.12)return // behind the partition, in the listening room
    // Slide just the sampling surface past the near plane at the crossing.
    // The physical trim and the second camera stay locked to world space.
    pane.position.set(fromRoom?0:x,1.305,Math.max(z,eye.z+camera.near*1.55))
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    renderer.getDrawingBufferSize(size)
    const scale=Math.min(1,Math.sqrt((mobile?520000:1800000)/(size.x*size.y)))
    const w=Math.max(2,Math.round(size.x*scale)),h=Math.max(2,Math.round(size.y*scale))
    target.setSize(w,h)
    if(!crop(pane,w,h))return
    opposite.copy(camera,false)
    opposite.position.set(x-eye.x,eye.y,landing+hall-eye.z)
    opposite.quaternion.premultiply(turn)
    opposite.updateMatrixWorld(true)
    const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace()
    const mip=renderer.getActiveMipmapLevel(),showDen=den?.visible
    try{
      // The listening room is across this same structural wall. Exclude it
      // from the return view. Both sampling surfaces stay hidden during the
      // nested pass so the target can never be sampled while attached.
      if(fromRoom&&den)den.visible=false
      renderer.setRenderTarget(target)
      renderer.render(fromRoom?studioScene:bedroomScene,opposite)
    }finally{
      renderer.setRenderTarget(previous,face,mip)
      if(den)den.visible=showDen
    }
    pane.visible=true
  }

  return {update,dispose(){
    entrance.removeFromParent()
    exit.removeFromParent()
    openingPlane.dispose()
    projection.dispose()
    target.dispose()
    // Both physical assemblies and their materials belong to the scenes.
  }}
}
