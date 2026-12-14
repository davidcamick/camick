import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, nearby, crossing, cuts, gateZ, guide, shot, tracks, locationLabel } from '../src/venues/routes.mjs'
import { filmFaces, feeds } from '../src/dimes/backPath.mjs'
import { chapters } from '../src/data/catalog.mjs'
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
  assert.equal(nearby(1,pose(4.55,81.43)),1)
  assert.equal(nearby(1,pose(-23.51,44,-facingRight)),1)
  assert.equal(nearby(2,pose(30.4,-12.4,facingRight)),2)
  assert.equal(nearby(2,pose(30.4,-10.2,facingRight)),-1)
})
test('cross each real doorway in both directions and stop against solid walls',()=>{
  for(const zone of [1,2]){
    const z=gateZ(zone), exit=zone===1?217.24:-7.21
    assert.equal(nearby(0,pose(6.76,z,facingRight)),zone+10)
    assert.equal(crossing(0,pose(7.65,z)),zone+10)
    assert.equal(crossing(0,pose(7.65,z+2.3)),-1)
    assert.equal(crossing(zone,pose(zone===1?0:29.9,exit)),10)
    const walker=shot(zone,0)
    advance(zone,walker,100,0)
    assert.ok(walker.x<(zone===1?4.03:31.7))
  }
  const runner=pose(0,60)
  advance(1,runner,0,-25)
  assert.ok(runner.z>57.38)
  const guest=pose(0,-14.3)
  advance(2,guest,0,13)
  assert.ok(guest.z< -13.64)
  for(const sign of [-1,1]){
    const line=pose(0,87)
    advance(1,line,sign*31,0)
    assert.ok(Math.abs(line.x)>18.4&&Math.abs(line.x)<=18.56)
    advance(1,line,0,8)
    assert.ok(line.z<=92.68)
  }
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

test('the tour follows both Alabama tunnels in order, then uses the club stage level',()=>{
  assert.deepEqual(cuts[1].map(c=>c[0]),['Walk of Champions','Hype tunnel','Team entrance','Locker room','Tunnel','Field'])
  for(const zone of [1,2])for(const [name,seconds] of cuts[zone]){
    const p=shot(zone,seconds)
    const label=locationLabel(zone,p.z,p.x)
    const expected={Field:'Bryant-Denny Stadium',Tunnel:'Players’ tunnel','Locker room':'Home locker room'}[name]||name
    assert.equal(label,expected)
    assert.equal(nearby(zone,p),-1)
    if(zone===2)assert.ok(p.eye>2.66&&p.eye<3.28)
  }
})
test('each event film has an approachable screen and the camera must face it',()=>{
  assert.deepEqual(new Set(filmFaces.map(row=>row[0])),new Set(chapters[2].films.map(f=>f.id)))
  for(const [,x,y,z,yaw] of [...filmFaces,...feeds]){
    const viewer=pose(x+Math.sin(yaw)*1.46,z+Math.cos(yaw)*1.46,yaw,Math.atan2(y-2.81,1.46))
    assert.equal(nearby(2,viewer),2)
    assert.equal(nearby(2,{...viewer,pitch:1.54}),-1)
  }
})
