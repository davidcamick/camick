import * as T from 'three'
import { stadium } from './stadium.js'
import { players } from './players.js'
import { gameDay } from './game.js'
import { lockers } from './lockers.js'
import { stadiumCrowd } from './crowd.js'

export function createFootball(mobile,invalidate){
  const scene=new T.Scene()
  scene.background=new T.Color(0x442f40)
  scene.fog=new T.FogExp2(0x845977,.00255)
  const sun=new T.DirectionalLight(0xffd3a0,2.1)
  sun.position.set(-100,32,48)
  scene.add(new T.HemisphereLight(0xfff5f2,0xaba5b7,1.2),sun)
  const bowl=stadium(mobile,invalidate)
  const stand=stadiumCrowd(mobile)
  const team=players(mobile)
  const building=lockers(mobile,invalidate)
  scene.add(gameDay(mobile,invalidate),building,bowl,stand,team)
  return {
    scene, people:stand.userData.stats.people,
    update(t,reduced,camera){
      const z=camera.position.z
      bowl.visible=z<101
      stand.visible=z<92
      team.visible=z<90
      for(const group of scene.children)if(group.visible)group.userData.update?.(t,reduced,camera)
    }
  }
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
