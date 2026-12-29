import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chapters } from '../src/data/catalog.mjs'
import { flightFor, flights, movie, pickPrint, poster, rooms } from '../src/world/mobileTour.mjs'

test('high-density tour stills and their fallbacks stay within the download budget',()=>{
  assert.deepEqual(rooms,['studio',...chapters.slice(1).map(c=>c.id)])
  const paths=new Set()
  for(const zone of rooms.keys())for(const wide of [false,true]){
    const expected=wide?[2048,1152]:zone===0?[1296,2808]:[1200,2600]
    for(const format of ['avif','webp']){
      const path=poster(zone,wide,format)
      paths.add(path)
      const image=readFileSync('public'+path)
      if(format==='avif'){
        // AVIF Image Spatial Extents property.
        const ispe=image.indexOf('ispe')
        assert.ok(ispe>0,path)
        assert.deepEqual([image.readUInt32BE(ispe+8),image.readUInt32BE(ispe+12)],expected,path)
      }else{
        // Simple lossy WebP stores two 14-bit dimensions in the VP8 header.
        assert.equal(image.toString('ascii',8,16),'WEBPVP8 ',path)
        assert.deepEqual([image.readUInt16LE(26)&0x3fff,image.readUInt16LE(28)&0x3fff],expected,path)
      }
      const limit=format==='avif'?(zone===0?180:300):(zone===0?300:460)
      assert.ok(image.length<=limit*1024,path+' exceeds '+limit+' KiB')
    }
  }
  assert.equal(paths.size,28)
})

test('both flight encodes preserve the full frame and start with a silent video header',()=>{
  for(const compact of [false,true]){
    const paths=new Set(flights.map(([from,to])=>movie(from,to,compact)))
    assert.equal(paths.size,7)
    for(const path of paths){
      const clip=readFileSync('public'+path)
      const limit=compact?500:1200
      assert.ok(clip.length<=limit*1024,path+' exceeds '+limit+' KiB')
      assert.equal(clip.toString('ascii',4,8),'ftyp',path)
      const data=clip.indexOf('mdat')
      assert.ok(data>0,path)
      const header=clip.subarray(0,data)
      assert.ok(header.includes('vide')&&!header.includes('soun'),path+' should start with a video-only header')
      assert.equal(header.includes('moof'),!compact,path+' should use fragments for HD only')
      const avc=header.indexOf('avc1',header.indexOf('stsd'))
      assert.ok(avc>0,path)
      assert.deepEqual([header.readUInt16BE(avc+28),header.readUInt16BE(avc+30)],
        compact?[540,1170]:[720,1560],path)
    }
  }
})

test('data saving, slow connections, jumps and reversals skip flight downloads',()=>{
  const routes=[[0,1],[1,2],[2,3],[3,0],[0,4],[4,5],[5,6]]
  for(const [from,to] of routes){
    assert.equal(flightFor(from,to),movie(from,to))
    assert.equal(flightFor(from,to,{effectiveType:'4g',downlink:8}),movie(from,to))
    assert.equal(flightFor(from,to,{effectiveType:'4g',downlink:7.5}),movie(from,to,true))
    assert.equal(flightFor(from,to,{effectiveType:'4g',downlink:1.6}),movie(from,to,true))
    assert.equal(flightFor(from,to,{effectiveType:'3g'}),movie(from,to,true))
    assert.equal(flightFor(from,to,{effectiveType:'4g',saveData:true}),null)
    for(const effectiveType of ['slow-2g','2g'])assert.equal(flightFor(from,to,{effectiveType}),null)
    assert.equal(flightFor(to,from),null)
  }
  assert.equal(flightFor(0,5),null)
  assert.equal(flightFor(0,0),null)
})

test('use actual poster traffic on Safari and ignore cached transfers',()=>{
  const shot={responseStart:100,responseEnd:900,transferSize:134260,encodedBodySize:134000}
  assert.equal(flightFor(0,1,undefined,shot),movie(0,1,true))
  assert.equal(flightFor(0,1,undefined,{...shot,responseEnd:200}),movie(0,1))
  assert.equal(flightFor(0,1,undefined,{...shot,transferSize:0}),movie(0,1))
  const revalidated={...shot,transferSize:300,responseEnd:120}
  assert.equal(flightFor(0,1,{downlink:1.6},revalidated),movie(0,1,true))
  assert.equal(flightFor(0,1,{saveData:true},shot),null)
  const slow={...shot,responseEnd:1900}
  assert.equal(flightFor(0,1,undefined,slow),null)
  assert.equal(flightFor(0,1,{downlink:1.6},slow),movie(0,1,true))
  assert.equal(flightFor(0,1,{downlink:.7}),null)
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
