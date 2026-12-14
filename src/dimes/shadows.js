import * as T from 'three'

// The pool lamps, sweep lights and crowd move independently of this mask.
// The cast shadows of the timber frame, stairs, rails, booths and dressing
// are computed once under the fixed house key and reused by both cameras.
export function bakeShadows(scene,renderer,mobile=false) {
  const lamp=scene.children.find(o=>o.isDirectionalLight)
  lamp.position.set(5,23,-8)
  lamp.castShadow=true
  Object.assign(lamp.shadow.camera,{near:.5,far:54,left:-18,right:18,top:25,bottom:-25})
  lamp.shadow.camera.updateProjectionMatrix()
  const size=mobile?1024:2048
  lamp.shadow.mapSize.set(size,size)
  lamp.shadow.bias=-.00018
  lamp.shadow.normalBias=.034
  lamp.shadow.radius=2.4
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=s=>{
    s.vertexShader='varying float levelY;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 pt=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        pt=instanceMatrix*pt;
      #endif
      levelY=(modelMatrix*pt).y;
    `)
    s.fragmentShader='varying float levelY;\n'+s.fragmentShader.replace('void main() {','void main() { if(levelY>6.85)discard;')
  }
  scene.traverse(obj=>{
    if(!obj.isMesh||!obj.material?.isMeshStandardMaterial||obj.material.transparent)return
    obj.receiveShadow=true
    if(obj.material.userData.polished||obj.geometry.type==='PlaneGeometry')return
    obj.castShadow=true
    obj.customDepthMaterial=depth
  })
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
}
