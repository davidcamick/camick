import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createBackstage } from '../src/dimes/backstage.js'
import { dressRooms } from '../src/dimes/greenRooms.js'
import { clubInside, clubLabel, clubNearby, clubTrack, greenRooms, greenFaces, greenPrints, filmFaces, feeds, doorZ, rearZ, captionSize } from '../src/dimes/backPath.mjs'
import { advance, atCollection } from '../src/venues/routes.mjs'
import { chapters } from '../src/data/catalog.mjs'

test('all five artist bays can be entered and left on foot without triggering the DJ gallery',()=>{
  const visitor={x:29.9,z:-8.52,yaw:0}
  const aisle=-14.85
  advance(2,visitor,0,aisle-visitor.z)
  assert.deepEqual(greenRooms.map(g=>g.name),['Fetty Wap','The Chainsmokers','NLE Choppa','2checks','Matroda'])
  for(const {x,name,film} of greenRooms){
    advance(2,visitor,x-visitor.x,0)
    advance(2,visitor,0,-21.7-visitor.z)
    assert.equal(clubLabel(visitor.x,visitor.z),name+' • Green room')
    assert.equal(atCollection(2,visitor),false)
    assert.ok(Math.abs(visitor.z+21.7)<1e-6)
    for(const side of [-1,1]){
      assert.equal(clubInside(x+1.79*side,doorZ),false)
      const edge={...visitor}
      advance(2,edge,4*side,0)
      assert.ok(Math.abs(edge.x-x)<.84)
    }
    advance(2,visitor,0,-1)
    assert.equal(clubNearby(visitor),film?2:-1)
    if(film){
      const credit=chapters[2].films.find(cut=>cut.id===film)
      assert.equal(credit.artist,name)
      assert.ok(credit.preview)
    }
    advance(2,visitor,0,-6)
    assert.ok(visitor.z>rearZ+.65)
    advance(2,visitor,0,aisle-visitor.z)
    assert.ok(Math.abs(visitor.z-aisle)<1e-6)
  }
  const [,x,z,yaw]=clubTrack.at(-1)
  assert.equal(x,0)
  assert.equal(yaw,Math.PI)
  assert.ok(z< -13.3 && clubInside(x,z))
  assert.ok(atCollection(2,{x,z,yaw}))
})

test('the sightline to each real screen and its caption clears the room fixtures',()=>{
  // Draw no pixels in Node. Keep real Three meshes, normals, dimensions and
  // raycasting so this catches either a blocked entrance or a buried label.
  const noop=()=>{}
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
    {get:(obj,key)=>obj[key]??noop})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  globalThis.window={}
  globalThis.Image=class {}
  const scene=new T.Scene()
  try {
    const wing=createBackstage(scene,()=>new T.MeshStandardMaterial(),{word:{image:{width:320,height:92}}},noop,dressRooms)
    wing.update(1,.02,{beat:.5,motion:true,color:new T.Color()})
    scene.updateMatrixWorld(true)
    const objects=[]
    scene.traverse(o=>{if(o.isMesh&&!o.material.transparent)objects.push(o)})
    for(const [id,x,y,z,yaw,w] of [...filmFaces,...feeds,...greenFaces]){
      const dir=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw))
      const p=new T.Vector3(x,2.81,z).addScaledVector(dir,1.46)
      assert.ok(clubInside(p.x,p.z))
      for(const dy of [0,captionSize(w).dy]){
        const aim=new T.Vector3(x,y+dy,z).sub(p)
        assert.equal(clubNearby({x:p.x,z:p.z,yaw,pitch:Math.atan2(aim.y,1.46)}),2)
        const hit=new T.Raycaster(p,aim.normalize(),.04,2.5).intersectObjects(objects,false)[0]
        assert.equal(hit?.object.userData.film,id,id+' at '+[x,y+dy,z])
        assert.equal(hit.object.name.startsWith('Film plaque'),dy!==0)
      }
    }
    for(const [id,x,y,z,yaw] of greenPrints){
      const at=new T.Vector3(x-1.64,2.81,z)
      const pitch=Math.atan2(y-at.y,1.64)
      const aim=new T.Vector3(x,y,z).sub(at).normalize()
      assert.equal(clubNearby({x:at.x,z,yaw,pitch}),2)
      const hit=new T.Raycaster(at,aim,.04,2.5).intersectObjects(objects,false)[0]
      assert.equal(hit.object.userData.film,id)
      assert.ok(hit.object.name.startsWith('Framed live still'))
    }
    // Five open doorways and no freestanding furniture across the aisle.
    for(const {x} of greenRooms){
      const ray=new T.Raycaster(new T.Vector3(x,2.81,-14.85),new T.Vector3(0,0,-1),.04,9.1)
      assert.equal(ray.intersectObjects(objects,false).length,0)
    }
  } finally {
    delete globalThis.document
    delete globalThis.window
    delete globalThis.Image
  }
})
