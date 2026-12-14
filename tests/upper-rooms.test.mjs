import test from 'node:test'
import assert from 'node:assert/strict'
import { atCollection, browse, shot, endpoint, crossing, nearby, advance, studioExit, tracks } from '../src/venues/routes.mjs'
import { lab, stations } from '../src/venues/labPath.mjs'
import { bedroom, doorOpening, throughDoor, memories, keepsakes } from '../src/venues/bedroomPath.mjs'
import { cathedral, archive } from '../src/venues/cathedralPath.mjs'
import { projects } from '../src/data/catalog.mjs'
import { homeViews } from '../src/studio/house.mjs'

test('the guided approach frames the closed bedroom door and the walk crosses both ways',()=>{
  for(const portrait of [false,true]){
    const trip=browse(endpoint(0,portrait),0,5,portrait)
    const s={}
    let framed=false,opening=false
    for(let i=0;i<=200;i++){
      trip.sample(trip.crossingTime*i/200,s)
      const gap=doorOpening(s.zone,s.pose)
      if(!s.zone&&nearby(0,s.pose)===15&&gap===0)framed=true
      if(framed&&gap>0&&gap<1)opening=true
    }
    assert.ok(opening)
    assert.equal(s.zone,5)
    assert.equal(doorOpening(5,s.pose),1)
    assert.equal(s.cut,0)
  }
  const p={...homeViews['room-door']}
  advance(0,p,0,4)
  assert.equal(crossing(0,p),15)
  const inside=throughDoor(p,false)
  assert.equal(crossing(5,inside),-1)
  advance(5,inside,0,.4)
  assert.equal(crossing(5,inside),10)
  const back=throughDoor(inside,true)
  assert.equal(crossing(0,back),-1)
  assert.equal(back.yaw,p.yaw)
  assert.equal(doorOpening(0,back),1)
})

test('every new lift and the bedroom have a continuous walking path, overview, and exit',()=>{
  for(const [i,space] of [lab,bedroom,cathedral].entries()){
    const zone=i+4
    const start=shot(zone,0)
    assert.equal(atCollection(zone,start),false)
    assert.equal(atCollection(zone,endpoint(zone)),true)
    assert.equal(nearby(zone,{...start,yaw:Math.PI,pitch:0}),10)
    advance(zone,start,0,3)
    assert.equal(crossing(zone,start),10)
    assert.equal(crossing(0,studioExit(zone)),-1)
    const end=tracks[zone].at(-1)[0]
    let prev
    for(let k=0;k<=1200;k++){
      const p=shot(zone,end*k/1200)
      assert.ok(space.inside(p.x,p.z))
      assert.equal(crossing(zone,p),-1)
      if(prev){
        advance(zone,prev,p.x-prev.x,p.z-prev.z)
        assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<1e-6)
      }
      prev=p
    }
  }
})

test('each project monitor, bedroom object and mission film resolves independently',()=>{
  assert.equal(stations.length,projects.length)
  for(const [group,zone,base] of [[stations,4,40],[archive,6,6]]){
    for(const [i,{x,y,z,yaw}] of group.entries()){
      const p={x:x+1.56*Math.sin(yaw),z:z+1.56*Math.cos(yaw),eye:y,yaw,pitch:0}
      assert.equal(nearby(zone,p),zone===4?base+i:base)
    }
  }
  assert.deepEqual(memories.filter(([n])=>n>=50).map(([n])=>n),keepsakes.map((_,i)=>i+50))
  for(const [n,x,y,z] of memories){
    let seen=false
    for(let step=0;step<72;step++){
      const yaw=step*Math.PI/36
      for(const r of [.8,1.2,1.6,2]){
        const p={x:x+r*Math.sin(yaw),z:z+r*Math.cos(yaw),yaw,pitch:Math.atan2(y-1.56,r)}
        if(bedroom.inside(p.x,p.z)&&nearby(5,p)===n)seen=true
      }
    }
    assert.ok(seen,'unreachable interaction '+n)
  }
})

import { address,backstage } from '../src/world/route.mjs'
import { clubInside,clubLabel } from '../src/dimes/backPath.mjs'

test('backstage shortcuts land inside the five correct rooms without changing the film URLs',()=>{
  assert.equal(backstage.length,5)
  for(const {name,id,pose:{x,z}} of backstage){
    assert.deepEqual(address('#'+id),[2,'',id])
    assert.ok(clubInside(x,z))
    assert.ok(clubLabel(x,z).startsWith(name))
  }
  assert.deepEqual(address('#fetty-wap'),[2,'fetty-wap'])
})
