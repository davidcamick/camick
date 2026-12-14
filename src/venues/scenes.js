import * as T from 'three'
import { stadium } from './stadium.js'
import { players } from './players.js'
import { gameDay } from './game.js'
import { suite } from './suite.js'
import { museum } from './museum.js'
import { stadiumCrowd } from './crowd.js'

export function createFootball(mobile,invalidate){
  const scene=new T.Scene()
  scene.background=new T.Color(0x10182c)
  scene.fog=new T.FogExp2(0x647599,.00194)
  const key=new T.DirectionalLight(0xfff4e9,1.57)
  key.position.set(56,78,-109)
  const rim=new T.DirectionalLight(0xd9e1ff,1.05)
  rim.position.set(-48,56,24)
  scene.add(new T.HemisphereLight(0xf2f5ff,0xa18a8a,1.29),key,rim)
  const building=suite(mobile,invalidate)
  const field=new T.Group()
  // North (+z on the stadium plan) is on the viewer's left from the west.
  // The suite datum is on the glass, 23 m above the 50 yard line.
  field.rotation.y=-Math.PI/2
  field.position.set(0,-23,-74.2)
  const stand=stadiumCrowd(mobile)
  field.add(gameDay(mobile),stadium(mobile,invalidate),stand,players(mobile))
  scene.add(building,field)
  return {
    scene,people:stand.userData.stats.people,
    reflect:building.userData.reflect,
    update(t,reduced,camera){
      building.userData.update(t,reduced)
      const p=camera.position
      // The field sits wholly beyond the glazing. Cull all grandstand
      // geometry together while looking back into the service corridor.
      const facing=camera.matrixWorld.elements[10]
      field.visible=facing>-.77||p.z<1.2
      if(field.visible)for(const group of field.children)group.userData.update?.(t,reduced,camera)
    }
  }
}

export function createMuseum(mobile,invalidate){
  const scene=new T.Scene()
  const room=museum(mobile,invalidate)
  scene.add(room)
  return {scene,update:room.userData.update,reflect:(r,c)=>room.userData.reflect(r,scene,c)}
}

export function disposeScene(scene){
  const all=new Set()
  scene.traverse(o=>{
    o.userData.dispose?.()
    if(o.geometry)all.add(o.geometry)
    if(o.isInstancedMesh)all.add(o)
    if(o.shadow)all.add(o.shadow)
    if(o.customDepthMaterial)all.add(o.customDepthMaterial)
    if(!o.material)return
    for(const mat of [o.material].flat()){
      all.add(mat)
      for(const value of Object.values(mat))if(value?.isTexture)all.add(value)
      for(const uniform of Object.values(mat.uniforms||{}))if(uniform?.value?.isTexture)all.add(uniform.value)
    }
  })
  for(const resource of all)resource.dispose()
  scene.clear()
}
