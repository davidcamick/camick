import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chapters } from '../src/data/catalog.mjs'
import { flightFor, flights, movie, pickPrint, poster, rooms } from '../src/world/mobileTour.mjs'

test('the opening shot and both orientations of every tour stop stay lightweight',()=>{
  assert.deepEqual(rooms,['studio',...chapters.slice(1).map(c=>c.id)])
  assert.equal(poster(0,false),'/assets/tour/studio.webp')
  assert.equal(poster(0,true),'/assets/tour/studio-wide.webp')
  const paths=new Set()
  for(const zone of rooms.keys())for(const wide of [false,true]){
    const path=poster(zone,wide)
    paths.add(path)
    const image=readFileSync('public'+path)
    assert.equal(image.toString('ascii',8,12),'WEBP',path)
    const limit=zone===0&&!wide?55:120
    assert.ok(image.length<=limit*1024,path+' exceeds '+limit+' KiB')
  }
  assert.equal(paths.size,14)
})

test('sequential flights use small silent video with the header first',()=>{
  const paths=new Set(flights.map(([from,to])=>movie(from,to)))
  assert.equal(paths.size,7)
  for(const path of paths){
    const clip=readFileSync('public'+path)
    assert.ok(clip.length<=500*1024,path+' exceeds 500 KiB')
    assert.equal(clip.toString('ascii',4,8),'ftyp',path)
    const data=clip.indexOf('mdat')
    assert.ok(data>0,path)
    const header=clip.subarray(0,data)
    assert.ok(header.includes('vide')&&!header.includes('soun'),path+' should start with a video-only header')
  }
})

test('data saving, slow connections, jumps and reversals skip flight downloads',()=>{
  const routes=[[0,1],[1,2],[2,3],[3,0],[0,4],[4,5],[5,6]]
  for(const [from,to] of routes){
    assert.equal(flightFor(from,to),movie(from,to))
    assert.equal(flightFor(from,to,{effectiveType:'4g',saveData:true}),null)
    for(const effectiveType of ['slow-2g','2g'])assert.equal(flightFor(from,to,{effectiveType}),null)
    assert.equal(flightFor(to,from),null)
  }
  assert.equal(flightFor(0,5),null)
  assert.equal(flightFor(0,0),null)
})

test('museum taps follow the centered crop when a tablet rotates',()=>{
  // The portrait shot fills 600 × 1300 and loses 250 px at either end.
  const view={left:20,top:30,width:600,height:800}
  assert.deepEqual(pickPrint(3,view,188,261),{film:'dimes-baby'})
  assert.deepEqual(pickPrint(3,view,452,261),{film:'gta-two-dimes'})
  assert.deepEqual(pickPrint(3,view,320,586),{film:'byx-rush'})
  assert.equal(pickPrint(3,view,320,261),undefined)

  // The landscape shot instead loses about 133 px at each side.
  const rotated={left:20,top:30,width:800,height:600}
  assert.deepEqual(pickPrint(3,rotated,290,252),{film:'dimes-baby'})
  assert.deepEqual(pickPrint(3,rotated,550,252),{film:'gta-two-dimes'})
  assert.deepEqual(pickPrint(3,rotated,420,370),{film:'byx-rush'})
  assert.equal(pickPrint(3,rotated,188,261),undefined)
})

test('phone taps stay aligned on tall and ultrawide screens and respect the active room',()=>{
  const tall={left:0,top:0,width:360,height:900}
  assert.deepEqual(pickPrint(3,tall,15,350),{film:'dimes-baby'})
  assert.deepEqual(pickPrint(4,tall,180,510),{project:0})
  const wide={left:0,top:0,width:844,height:390}
  assert.deepEqual(pickPrint(3,wide,350,104),{film:'dimes-baby'})
  assert.deepEqual(pickPrint(4,wide,744,260),{project:2})
  assert.deepEqual(pickPrint(5,wide,744,260),{keepsake:52})
  assert.deepEqual(pickPrint(5,wide,500,176),{profile:true})
  assert.equal(pickPrint(0,wide,500,176),undefined)
})
