import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, nearby, crossing, cuts, gateZ, guide, shot, tracks } from '../src/venues/routes.mjs'
import { makePose } from '../src/studio/motion.mjs'

const pose=(x,z,yaw=0,pitch=0)=>({x,z,yaw,pitch})
const facingRight=-Math.PI/2
test('interactions require looking directly at an object at arm’s reach',()=>{
  for(const portrait of [true,false])assert.equal(nearby(0,makePose(0,portrait)),-1)
  assert.equal(nearby(0,pose(0,-.9)),-1)
  assert.equal(nearby(0,pose(0,-2.41)),0)
  assert.equal(nearby(0,pose(0,-2.41,0,-1.3)),-1)
  assert.equal(nearby(0,pose(-2.43,.33,1.4)),7)
  assert.equal(nearby(0,pose(0,-5.32,Math.PI)),6)
  assert.equal(nearby(0,pose(0,-8.2)),4)
  assert.equal(nearby(0,pose(-2,9.65,Math.PI)),5)
  assert.equal(nearby(0,pose(6.94,6.9,facingRight)),3)
  assert.equal(nearby(1,pose(4.81,96.9,facingRight)),1)
  assert.equal(nearby(1,pose(5.75,81.43)),1)
  assert.equal(nearby(1,pose(-23.51,44,-facingRight)),1)
  assert.equal(nearby(2,pose(1,19.5,facingRight)),2)
  assert.equal(nearby(2,pose(1,23.2,facingRight)),-1)
})
test('cross each real doorway in both directions and stop against solid walls',()=>{
  for(const zone of [1,2]){
    const z=gateZ(zone), exit=zone===1?134.66:29.63
    assert.equal(nearby(0,pose(6.76,z,facingRight)),zone+10)
    assert.equal(crossing(0,pose(7.65,z)),zone+10)
    assert.equal(crossing(0,pose(7.65,z+2.3)),-1)
    assert.equal(crossing(zone,pose(0,exit)),10)
    const walker=shot(zone,0)
    advance(zone,walker,100,0)
    assert.ok(walker.x<(zone===1?4.03:2))
  }
  const runner=pose(0,60)
  advance(1,runner,0,-25)
  assert.ok(runner.z>57.38)
  const guest=pose(0,7)
  advance(2,guest,0,-13)
  assert.ok(guest.z>=3.47)
})
test('walkable director tracks clear each door, booth and goalpost, including between keys',()=>{
  for(const zone of [1,2]){
    const end=tracks[zone].at(-1)[0]
    for(let t=0;t<end;t+=1/80){
      const a=shot(zone,t), b=shot(zone,t+1/80)
      advance(zone,a,b.x-a.x,b.z-a.z)
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.0001,'obstruction at '+t)
      assert.ok(Math.abs(a.yaw-b.yaw)<.05)
    }
    for(const [,time] of cuts[zone])assert.ok(time<=end)
    for(const portrait of [true,false]){
      const trip=guide(makePose(0,portrait),0,zone,portrait)
      const state={}
      trip.sample(trip.duration,state)
      assert.equal(state.zone,zone)
      assert.ok(Math.abs(state.pose.z-shot(zone,end).z)<.001)
      assert.equal(state.cut,0)
    }
  }
})
