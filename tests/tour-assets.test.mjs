import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { createBackstage } from '../src/dimes/backstage.js'
import { filmFaces, feeds, greenRooms } from '../src/dimes/backPath.mjs'
import { createLiftCar } from '../src/studio/liftCar.js'
import { createBedroom } from '../src/venues/bedroom.js'
import { chapters } from '../src/data/catalog.mjs'
import { projectScreens } from '../src/data/projectScreens.mjs'
import { aboutPhotos, cardImage, photoPreview } from '../src/data/photos.mjs'

test('mobile photo previews stay small and portable reviews reuse the originals',t=>{
  globalThis.window={}
  t.after(()=>{delete globalThis.window})
  const previews=aboutPhotos.map(photo=>photoPreview(photo,true))
  assert.equal(new Set(previews).size,aboutPhotos.length)
  for(const path of previews){
    const image=readFileSync('public'+path)
    assert.equal(image.toString('ascii',8,12),'WEBP')
    assert.ok(image.length<110*1024,path+' should stay under 110 KiB')
  }
  for(const photo of aboutPhotos)assert.equal(photoPreview(photo,false),photo.src)
  window.__camickFiles={}
  for(const photo of aboutPhotos)assert.equal(photoPreview(photo,true),photo.src)
})

test('each phone collection reuses small posters and stays under 256 KiB',t=>{
  globalThis.window={}
  t.after(()=>{delete globalThis.window})
  const collections=[...chapters.filter(c=>c.films.length).map(c=>c.films.map(f=>f.poster)),
    projectScreens.map(s=>s.src),aboutPhotos.map(p=>p.src)]
  for(const sources of collections){
    let bytes=0
    for(const src of sources){
      const path=cardImage(src)
      const image=readFileSync('public'+path)
      assert.equal(image.toString('ascii',8,12),'WEBP',path)
      if(src.startsWith('/assets/portfolio/')&&readFileSync('public'+src).length<=50*1024)
        assert.equal(path,src,'reuse the original poster for '+src)
      assert.equal(cardImage(src,false),src)
      bytes+=image.length
    }
    assert.ok(bytes<256*1024,sources[0]+' collection exceeds 256 KiB')
  }
  window.__camickFiles={}
  for(const src of collections.flat())assert.equal(cardImage(src),src)
})

// Exercise real geometry and texture allocation without a browser or GPU.
const noop=()=>{}
function canvasStubs(t){
  const text=[]
  const gradient=()=>({addColorStop:noop})
  const ctx=new Proxy({
    createLinearGradient:gradient,createRadialGradient:gradient,
    fillText:line=>text.push(line)
  },{get:(target,key)=>target[key]??noop})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  globalThis.window={}
  globalThis.Image=class {}
  t.after(()=>{
    delete globalThis.document
    delete globalThis.window
    delete globalThis.Image
  })
  return text
}

test('tour builds only the concert hallway, seals the suites and keeps every public display',t=>{
  const text=canvasStubs(t)
  const scene=new T.Scene()
  const hall=createBackstage(scene,()=>new T.MeshStandardMaterial(),{word:{image:{width:320,height:92}}},noop)
  hall.update(1,.02,{beat:.5,motion:true,color:new T.Color()})
  scene.updateMatrixWorld(true)
  assert.equal(scene.getObjectByName('Artist dressing suites'),undefined)
  const screens=[]
  scene.traverse(o=>{if(o.userData.display)screens.push(o.userData.film)})
  assert.deepEqual(screens,[...filmFaces,...feeds].map(spec=>spec[0]))
  for(const {name,x} of greenRooms){
    assert.ok(text.includes(name.toUpperCase()))
    const view=new T.Raycaster(new T.Vector3(x,2.81,-14.85),new T.Vector3(0,0,-1),.04,3)
    assert.ok(view.intersectObjects(scene.children,true).length>0)
  }
})

test('guided elevator keeps floor and door animation without interactive button atlases',t=>{
  const text=canvasStubs(t)
  const car=createLiftCar(0,true)
  car.userData.update({entry:0,exit:1,height:-4,level:4})
  assert.ok(text.includes('DEVELOPMENT LAB'))
  assert.ok(!text.includes('SELECT FLOOR'))
  assert.deepEqual(car.userData.buttons,[])
  assert.equal(createLiftCar().userData.buttons.length,6)
})

test('the phone bedroom keeps the photo wall and skips walk-only objects and targets',t=>{
  const text=canvasStubs(t)
  const room=createBedroom(true,noop,true)
  room.update(1,false)
  for(const photo of aboutPhotos)assert.ok(room.scene.getObjectByName(photo.title))
  for(const name of ['Printing a vase','Lion, sound asleep'])
    assert.equal(room.scene.getObjectByName(name),undefined)
  assert.ok(!text.includes('A T L A N T A'))
  room.scene.traverse(o=>assert.ok(![51,54,55].includes(o.userData.keepsake)))
})
