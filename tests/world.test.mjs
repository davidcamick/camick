import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three'
import { concrete } from '../src/studio/materials.js'
import { solve } from '../src/studio/transport.mjs'
import { chapters, films, indexOfFilm, projects, resume, reel } from '../src/data/catalog.mjs'
import { projectScreens } from '../src/data/projectScreens.mjs'
import { address, route, tourStep } from '../src/world/route.mjs'

test('sequential navigation returns to the studio for a decision after Original films',()=>{
  const sequence=[[1,''],[2,''],[3,''],[0,'continue'],[5,''],[6,''],[6,'contact']]
  for(const [i,destination] of sequence.entries()){
    assert.deepEqual(tourStep(i,1),destination)
    assert.deepEqual(address('#'+route(...destination)),destination)
    assert.deepEqual(tourStep(i,-1),[Math.max(0,i-1),''])
  }
  assert.deepEqual(address('#lab'),[4,''])
  assert.deepEqual(address('#films/continue'),[0,'continue'])
  assert.deepEqual(address('#overlook/continue'),[0,'continue'])
  assert.deepEqual(address('#football/continue'),[1,''])
})

test('phone bookmarks always land in a guided scene, including old walk-only links',()=>{
  for(const place of ['balcony','fireside','elevator'])assert.deepEqual(address('#'+place,true),[0,''])
  assert.deepEqual(address('#room-door',true),[5,''])
  assert.deepEqual(address('#backstage/fetty-wap',true),[2,''])
  assert.deepEqual(address('#elevator'),[0,'','elevator'])
  for(const path of ['#live','#camp/gallery','#overlook/continue','#faith','#fetty-wap','/resume'])
    assert.deepEqual(address(path,true),address(path))
})

test('each project has a distinct, locally bundled screen and a detailed description',()=>{
  assert.equal(projectScreens.length,projects.length)
  assert.equal(new Set(projectScreens.map(p=>p.src)).size,projects.length)
  for(const [i,screen] of projectScreens.entries()){
    assert.ok(screen.alt.includes(projects[i][0]))
    assert.ok(screen.story.length>=2)
    const image=readFileSync('public'+screen.src)
    assert.equal(image.toString('ascii',8,12),'WEBP')
  }
})

test('filmography and providers',()=>{
  assert.deepEqual(chapters.map(c=>c.films.length),[0,4,7,3,0,0,3])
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
  assert.equal(reel.title,'Cover Reel')
})

// The preview exports are small, unfragmented MP4s with 32-bit box sizes.
// Inspect each track directly so CI can verify the shipped bytes without ffmpeg.
function boxes(data) {
  const result=[]
  for(let offset=0;offset<data.length;){
    const size=data.readUInt32BE(offset)
    assert.ok(size>=8 && offset+size<=data.length,'invalid or truncated MP4 box')
    result.push({type:data.toString('ascii',offset+4,offset+8),body:data.subarray(offset+8,offset+size)})
    offset+=size
  }
  return result
}

test('the preview library has five-second, silent, fast-start H.264 loops',()=>{
  const local=films.filter(f=>f.provider==='Google Drive'||f.id==='covecrest-10')
  assert.equal(local.length,16)
  for(const film of local){
    const path='/assets/loops/'+film.id+'-loop.mp4'
    const file=readFileSync('public'+path)
    const root=boxes(file)
    const moov=root.find(box=>box.type==='moov')
    const mdat=root.find(box=>box.type==='mdat')
    assert.ok(moov&&mdat&&root.indexOf(moov)<root.indexOf(mdat),path)
    const tracks=boxes(moov.body).filter(box=>box.type==='trak')
    assert.equal(tracks.length,1,'expected video only in '+path)
    const child=(parent,type)=>{
      const box=boxes(parent).find(b=>b.type===type)
      assert.ok(box,'missing '+type+' in '+path)
      return box.body
    }
    const media=child(tracks[0].body,'mdia')
    assert.equal(child(media,'hdlr').toString('ascii',8,12),'vide',path)
    const header=child(media,'mdhd')
    assert.equal(header[0],0,'expected version 0 media header')
    assert.equal(header.readUInt32BE(16)/header.readUInt32BE(12),5,path)
    const samples=child(child(media,'minf'),'stbl')
    assert.equal(child(samples,'stsz').readUInt32BE(8),120,path)
    const avc=child(child(samples,'stsd').subarray(8),'avc1')
    assert.deepEqual([avc.readUInt16BE(24),avc.readUInt16BE(26)],[768,432],path)
    assert.equal(film.preview,path,film.id)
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

// A single broad slab below the probes, lit from directly above. The roof's
// overhang also blocks sunlight reaching any part of the slab from the sides.
const slab = [-40,-.1,-40, 40,0,40]
const floor = [...slab,.85,.85,.85]
const roof = [-50,5.4,-50, 50,5.5,50, 0,0,0]
const scene = { shape:[1,1,1], sun:[0,1,0], power:[16,14,12], samples:128 }

test('the probe volume packs signed HDR coefficients into four RGBA bands along X',()=>{
  const nx=3, ny=2, nz=2
  const volume=solve({...scene, boxes:[floor], shape:[nx,ny,nz]})
  assert.ok(volume instanceof Float32Array)
  assert.equal(volume.length,nx*ny*nz*16)
  assert.ok(volume.every(Number.isFinite))
  for(let i=3;i<volume.length;i+=4)assert.equal(volume[i],1)
  for(let row=0;row<ny*nz;row++)for(let x=0;x<nx;x++){
    const base=row*nx*16+x*4
    for(let ch=0;ch<3;ch++){
      assert.ok(volume[base+ch]>1,'bright reflected sun retains HDR intensity')
      assert.ok(volume[base+2*nx*4+ch]<0,'dominant light arrives from below')
    }
  }
})

test('a roof casts the entire floor into shadow while leaving lateral skylight',()=>{
  const open=solve({...scene, boxes:[floor]})
  const shaded=solve({...scene, boxes:[floor,roof]})
  const skylight=solve({...scene, boxes:[floor,roof], power:[0,0,0]})
  for(let ch=0;ch<3;ch++){
    assert.ok(shaded[ch]>0 && shaded[ch]<open[ch]*.15)
    assert.equal(shaded[ch],skylight[ch],'sunlight leaked through the roof')
  }
})

test('indirect skylight picks up only the color reflected by the floor',()=>{
  // No direct sun. Only the iterative diffuse transfer can light the slab.
  const probe = rgb => solve({...scene, boxes:[[...slab,...rgb]], power:[0,0,0]})
  const dark=probe([0,0,0]), red=probe([.85,0,0])
  assert.ok(red[0]>dark[0]*1.25)
  assert.equal(red[1],dark[1])
  assert.equal(red[2],dark[2])
})

test('concrete tiles repeat, store height and roughness linearly and polish the floor',()=>{
  const roughness=[]
  for(const polished of [false,true]){
    const surface=concrete(polished)
    const {map,bumpMap,roughnessMap,bumpScale}=surface
    assert.equal(concrete(polished),surface)
    assert.equal(map.colorSpace,SRGBColorSpace)
    assert.equal(bumpMap.colorSpace,NoColorSpace)
    assert.equal(roughnessMap.colorSpace,NoColorSpace)
    assert.ok(bumpScale>0)
    for(const [texture,channel] of [[map,0],[bumpMap,0],[roughnessMap,1]]){
      assert.equal(texture.wrapS,RepeatWrapping)
      assert.equal(texture.wrapT,RepeatWrapping)
      const {data,width,height}=texture.image
      assert.equal(data.length,width*height*4)
      let min=255, max=0, sum=0
      for(let i=channel;i<data.length;i+=4){
        min=Math.min(min,data[i])
        max=Math.max(max,data[i])
        sum+=data[i]
      }
      assert.ok(max-min>20,'expected visible variation in '+texture.name)
      if(channel===1)roughness.push(sum/(width*height*255))
    }
  }
  assert.ok(roughness[1]<roughness[0])
})
