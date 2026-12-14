import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { Box3, Vector3 } from 'three'
import { createCharacter } from '../src/world/character.js'
import { chapters, films, indexOfFilm, resume, reel } from '../src/data/catalog.mjs'
import { address, route, walk, max, spacing } from '../src/world/route.mjs'

test('filmography and providers',()=>{
  assert.deepEqual(chapters.map(c=>c.films.length),[0,4,7,3,0,3])
  assert.equal(films.length,18)
  assert.equal(new Set(films.map(f=>f.href)).size,18)
  for(const f of films) {
    const i=indexOfFilm(f)
    assert.deepEqual(address('#'+route(i,f.id)),[i,f.id])
    if(f.provider==='Google Drive'){
      assert.match(f.embed,/^https:\/\/drive.google.com\/file\/d\/[a-zA-Z0-9_-]{33}\/preview$/)
      assert.ok(existsSync('public'+f.poster))
      if(f.preview)assert.ok(existsSync('public'+f.preview))
    }else assert.match(f.embed,/^https:\/\/www.youtube-nocookie.com\/embed\//)
  }
  assert.equal(readFileSync('public'+resume).subarray(0,4).toString(),'%PDF')
  assert.ok(reel.title.includes('2025'))
})

test('all lighting probes decode in HDR, all view textures exist',()=>{
  for(const c of chapters){
    const pixels=readFileSync('public/world/'+c.id+'.hdr')
    const {width,height,data}=new HDRLoader().parse(Uint8Array.from(pixels).buffer)
    assert.equal(width,2*height)
    assert.ok(data.length===width*height*4)
    assert.ok(data.some(n=>n>0x3c00))
    if(c.id!=='overlook')assert.ok(existsSync('public/world/'+c.id+'-portrait.webp'))
    assert.equal(readFileSync('public/world/'+c.id+'.webp').subarray(8,12).toString(),'WEBP')
  }
  assert.equal(readFileSync('public/world/portrait.webp').subarray(8,12).toString(),'WEBP')
})

test('walk forward, strafe, run, come back, stop at the edges at 30, 60 and 120 Hz',()=>{
  for(const rate of [30,60,120]){
    let at=0,x=0
    const step=(right,ahead,run=false)=>{const result=walk(at,x,right,ahead,1/rate,run)
      assert.ok(Number.isFinite(result.speed));at=result.at;x=result.x;return result}
    for(let i=0;i<rate;i++)step(0,1)
    assert.ok(Math.abs(at*spacing-2.55)<.00001)
    for(let i=0;i<rate;i++)step(1,0)
    assert.ok(x>2.5)
    for(let i=0;i<rate*24;i++)step(0,1,true)
    assert.equal(at,max)
    assert.ok(x<=.93)
    for(let i=0;i<rate*24;i++)step(0,-1,true)
    assert.equal(at,0)
    assert.equal(step(0,-1).speed,0)
  }
})

test('animated character has finite skinning and keeps its feet near the floor',()=>{
  const {object,update}=createCharacter()
  const mesh=object.children[0], pos=new Vector3(), box=new Box3()
  assert.ok(mesh.isSkinnedMesh)
  for(const speed of [0,2.55,4,0]){
    for(let t=0;t<60;t++){
      update(1/60,speed);object.updateMatrixWorld(true)
      if(t%10!==0)continue
      box.makeEmpty()
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){
        mesh.getVertexPosition(i,pos).applyMatrix4(mesh.matrixWorld)
        box.expandByPoint(pos)
      }
      assert.ok(box.min.y>-.1 && box.min.y<.23)
      assert.ok(box.max.y>1.48 && box.max.y<1.99)
    }
  }
})

test('all locations resolve and old portfolio links still work',()=>{
  chapters.forEach((_,i)=>{
    assert.deepEqual(address('#'+route(i)),[i,''])
    if(i)assert.deepEqual(address('#'+route(i,'gallery')),[i,'gallery'])
  })
  assert.deepEqual(address('/events/'),[2,'gallery'])
  assert.deepEqual(address('/resume'),[0,'reel'])
  assert.deepEqual(address('/links'),[0,'menu'])
  assert.deepEqual(address('#work'),[1,'gallery'])
  assert.deepEqual(address('/contact'),[0,'contact'])
  assert.deepEqual(address('/missing'),[0,''])
})

test('the transition truss has finite normals, vertices and bounds',async()=>{
  const {gantry}=await import('../src/world/sets.js')
  const structure=gantry()
  for(const attr of Object.values(structure.attributes)){
    assert.ok(attr.array.every(Number.isFinite))
  }
  structure.computeBoundingSphere()
  assert.ok(structure.boundingSphere.radius>4 && structure.boundingSphere.radius<6)
  structure.dispose()
})
