import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createCrowd} from '../src/dimes/crowd.js'
import {jumpBeat} from '../src/dimes/cues.js'
import {setlist} from '../src/dimes/setlist.js'
import {makePerformance,simulatedStatus} from '../src/dimes/performance.js'

const tracks=setlist.map((track,slot)=>({...track,slot}))
const read=makePerformance()
const sample=(slot,b)=>read(simulatedStatus(tracks,slot*64+b))

test('Crowd times the push-off across handoffs and waits through pickups and small accents',()=>{
  assert.equal(jumpBeat(sample(0,63.5)),-.5)
  assert.equal(jumpBeat(sample(1,.5)),.5)
  assert.equal(jumpBeat(sample(4,0)),-4)
  assert.equal(jumpBeat(sample(4,4)),0)
  assert.equal(jumpBeat(sample(4,52)),0)
  assert.equal(jumpBeat(sample(8,48)),0)
  assert.equal(jumpBeat(sample(2,20)),Infinity)
  assert.equal(jumpBeat(sample(6,32)),Infinity)
  const shuffled=[tracks[6],tracks[7],tracks[3]]
  assert.equal(jumpBeat(read(simulatedStatus(shuffled,96))),0)
  assert.equal(jumpBeat(read(simulatedStatus(shuffled,128))),Infinity)
})

test('The pit loads, leaves the ground and lands on the music clock. Gentle mode keeps feet on the floor',()=>{
  const scene=new T.Scene(), crowd=createCrowd(scene)
  const camera=new T.PerspectiveCamera(68,1.65,.044,75)
  camera.position.set(0,3,-13.6)
  camera.lookAt(0,1,2)
  const state={camera,lights:true,color:new T.Color(),crowd:true,density:100,energy:1}
  function frame(b){
    state.performance=sample(7,b)
    crowd.update(2,.016,state)
    const result=[]
    for(const mesh of scene.children) {
      const a=mesh.geometry?.attributes
      if(!mesh.visible || !a?.altitude)continue
      for(let i=0;i<mesh.geometry.instanceCount;i++){
        const air=a.altitude.getX(i), base=a.place.getY(i)-air
        assert.ok(Number.isFinite(air) && air>=0 && air<.31)
        if(base<-.9)result.push({air,crouch:a.dance.getX(i),arm:a.leftArm.getX(i)})
        if(a.place.getZ(i)>21)assert.equal(air,0)
      }
    }
    return result
  }
  const prep=frame(31.62)
  assert.ok(prep.length>80)
  assert.ok(prep.filter(r=>r.crouch<-.10).length>prep.length*.55)
  const drop=frame(32.36)
  assert.ok(drop.filter(r=>r.air>.16 && r.arm>1.7).length>drop.length*.7)
  assert.ok(frame(33).filter(r=>r.air<.01).length>drop.length*.6)
  assert.deepEqual(frame(32.36),drop)
  state.gentle=true
  assert.ok(frame(32.36).every(r=>r.air===0))
  state.gentle=false
  state.lights=false
  assert.ok(frame(32.36).every(r=>r.air===0))
})
