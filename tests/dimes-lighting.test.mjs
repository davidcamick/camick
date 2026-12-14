import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { cue, createShow } from '../src/dimes/show.js'
import { optics } from '../src/dimes/post.js'

function studio(){
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0x180b1f,.036)
  const camera = new T.PerspectiveCamera(66,16/9,.044,75)
  camera.position.set(0,1.7,1.5)
  camera.updateMatrixWorld()
  const show = createShow(scene)
  const state = {
    camera, height:720, quality:4, look:-1, haze:1.96, lights:true, closed:false,
    gentle:false, color:new T.Color(), secondary:new T.Color(), crowdQuality:1,
    rayTracing:true, lens:true, metering:true, edr:false, exposure:1,
  }
  function tick(t){
    cue(t,state)
    show.update(t,1/60,state)
  }
  return {scene,camera,state,show,tick}
}

test('Programmed prism, projection and laser geometry never outgrow their buffers',()=>{
  const {scene,state,tick,show} = studio()
  const fx = scene.children.filter(m=>m.geometry?.getAttribute('startRay') ||
    m.geometry?.getAttribute('hit') || m.renderOrder===3)
  assert.equal(fx.length,4)
  const peaks = new Map(fx.map(m=>[m,0]))
  for(let step=0;step<600;step++){
    tick(step/10)
    assert.ok(show.pools.every(p=>p.toArray().every(Number.isFinite)))
    for(const m of fx){
      const g=m.geometry, count=g.isInstancedBufferGeometry?g.instanceCount:g.drawRange.count
      peaks.set(m,Math.max(peaks.get(m),count))
      assert.ok(Number.isFinite(count))
      for(const attribute of Object.values(g.attributes)){
        if (g.isInstancedBufferGeometry && !attribute.isInstancedBufferAttribute) continue
        assert.ok(count<=attribute.count)
        assert.ok(attribute.array.subarray(0,attribute.itemSize*count).every(Number.isFinite))
      }
    }
  }
  for(const peak of peaks.values())assert.ok(peak>0)
  state.closed=true
  state.lights=false
  tick(62)
  for(const {geometry:g} of fx)assert.equal(g.isInstancedBufferGeometry?g.instanceCount:g.drawRange.count,0)
})

test('Profile changes resize the ray and haze passes and fall back without an HDR display',()=>{
  const {scene, camera, state, tick, show} = studio()
  const stages=[]
  let dest
  const renderer={
    extensions:{has:()=>true},
    setRenderTarget(t){ dest=t },
    render(s){
      if(s===scene)return
      const u=s.children[0].material.uniforms
      stages.push({w:dest?.width,h:dest?.height, rays:u.steps?.value, smoke:u.samples?.value,
        density:u.density?.value, traced:u.useTrace?.value, encoded:!!u.encoded})
    }
  }
  const post=optics(renderer,show.atmosphere)
  function render(width=1280,height=720) {
    stages.length=0
    tick(16)
    post.resize(width,height)
    post.render(scene,camera,state,16)
  }
  for (const [quality,rays,smoke] of [[4,40,40],[3,28,28],[2,20,20],[1,0,9],[0,13,16]]) {
    state.quality=quality
    render()
    assert.equal(stages.find(s=>s.rays)?.rays??0,rays)
    assert.equal(stages.find(s=>s.smoke)?.smoke,smoke)
    assert.equal(stages.at(-1).traced,rays?1:0)
    assert.equal(stages.at(-1).encoded,false)
  }
  state.crowdQuality=.58
  render()
  assert.equal(stages.at(-1).traced,0)
  state.crowdQuality=1
  state.edr=state.precisionTransfer=true
  state.quality=4
  render(1920,1080)
  assert.equal(stages.find(s=>s.rays).w,960)
  assert.equal(stages.at(-1).encoded,true)
  state.lights=false
  state.closed=true
  render()
  const fog=stages.find(s=>s.smoke)
  assert.deepEqual([fog.w,fog.h,fog.density],[2,2,0])
})

test('Save still resolves a single SDR image and restores HDR transfer, lamp and bloom',()=>{
  const {scene,camera,show,state,tick}=studio()
  let output,result,reads=0
  const passes=[]
  const renderer={
    extensions:{has:()=>true},
    setRenderTarget(target){output=target},
    render(s){
      if(s===scene)return
      const u=s.children[0].material.uniforms
      if(u.edr)passes.push([u.edr.value,u.precisionTransfer.value,u.lamp.value,u.bloom.value])
    },
    readRenderTargetPixels(target,x,y,width,height,bytes){
      assert.equal(output,target)
      assert.equal(target.texture.type,T.UnsignedByteType)
      assert.deepEqual([x,y,width,height,bytes.byteLength],[0,0,320,180,320*180*4])
      reads++
    }
  }
  const post=optics(renderer,show.atmosphere)
  Object.assign(state,{edr:true,precisionTransfer:true,haze:20,bloom:12,lamp:true,captureStill:data=>{result=data}})
  post.resize(320,180)
  for(const t of [1,2]){
    tick(t)
    post.render(scene,camera,state,t)
  }
  assert.equal(result.width,320)
  assert.equal(result.height,180)
  assert.equal(reads,1)
  assert.equal(output,null)
  assert.deepEqual(passes,[[0,0,1,12],[1,1,1,12],[1,1,1,12]])
})
