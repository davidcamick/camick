import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, nearby, crossing, cuts, gateZ, guide, shot, tracks, locationLabel, isVenue } from '../src/venues/routes.mjs'
import { suiteInside, suiteScreens } from '../src/venues/suitePath.mjs'
import { filmFaces, feeds, clubInside } from '../src/dimes/backPath.mjs'
import { museumInside, filmWalls, exhibits, displayY } from '../src/venues/museumPath.mjs'
import { chapters } from '../src/data/catalog.mjs'
import { makePose } from '../src/studio/motion.mjs'

const pose=(x,z,yaw=0,pitch=0)=>({x,z,yaw,pitch})
const facingRight=-Math.PI/2
const inside=[null,suiteInside,clubInside,museumInside]
const zones=[1,2,3]

test('interactions require looking directly at an object at arm’s reach',()=>{
  for(const portrait of [true,false])assert.equal(nearby(0,makePose(0,portrait)),-1)
  assert.equal(nearby(0,pose(0,-.9)),-1)
  assert.equal(nearby(0,pose(0,-2.41)),0)
  assert.equal(nearby(0,pose(0,-2.41,0,-1.3)),-1)
  assert.equal(nearby(0,pose(-2.43,.33,1.4)),7)
  assert.equal(nearby(0,pose(0,-5.32,Math.PI)),6)
  assert.equal(nearby(0,pose(0,-8.2)),4)
  assert.equal(nearby(0,pose(-2,9.65,Math.PI)),5)
  assert.equal(nearby(2,pose(30.4,-12.4,facingRight)),2)
  assert.equal(nearby(2,pose(30.4,-10.2,facingRight)),-1)
})

test('the three doorways align with studio walls and can be walked through both ways',()=>{
  assert.deepEqual(chapters.map((_,i)=>i).filter(isVenue),[1,2,3,4,5,6])
  assert.deepEqual(zones.map(gateZ),[-6.9,0,6.9])
  for(const zone of zones){
    const z=gateZ(zone)
    const guest=pose(6.76,z,facingRight)
    assert.equal(nearby(0,guest),zone+10)
    assert.equal(nearby(0,pose(6.76,z+2.2,facingRight)),zone)
    assert.equal(crossing(0,guest),-1)
    advance(0,guest,2,0)
    assert.equal(crossing(0,guest),zone+10)
    assert.equal(crossing(0,pose(guest.x,z+2.3)),-1)
    const walker=shot(zone,0)
    assert.equal(crossing(zone,walker),-1)
    assert.equal(nearby(zone,{...walker,yaw:Math.PI,pitch:0}),10)
    advance(zone,walker,0,3)
    assert.equal(crossing(zone,walker),10)
    assert.ok(inside[zone](walker.x,walker.z))
    const side=shot(zone,0)
    advance(zone,side,100,0)
    assert.ok(side.x<=[0,1.55,31.66,2.82][zone])
    assert.ok(inside[zone](side.x,side.z))
  }
})

test('the suite glass, seats, DJ decks and display cases stop a running approach',()=>{
  const visitor=shot(1,0)
  advance(1,visitor,-visitor.x,0)
  advance(1,visitor,0,-30)
  assert.ok(visitor.z>=.48&&visitor.z<.58)
  for(const side of [-1,1]){
    const aisle=pose(0,2)
    advance(1,aisle,8*side,0)
    assert.ok(aisle.x*side>.83&&aisle.x*side<=.93)
  }
  const guest=pose(0,-14.3)
  advance(2,guest,0,13)
  assert.ok(guest.z< -13.64)
  for(const [x,z] of exhibits){
    const viewer=pose(0,z)
    advance(3,viewer,x*2,0)
    assert.ok(viewer.x/x>0&&viewer.x/x<1)
    assert.ok(museumInside(viewer.x,z))
  }
})

test('every camera curve is walkable between keyframes and avoids return portals',()=>{
  for(const zone of zones){
    const track=tracks[zone], end=track.at(-1)[0]
    assert.equal(track[0][0],0)
    for(let j=1;j<track.length;j++)assert.ok(track[j][0]>track[j-1][0])
    for(let t=0;t<end;t+=1/80){
      const a=shot(zone,t), b=shot(zone,t+1/80)
      const frame=chapters[zone].name+' at '+t
      assert.ok(Object.values(a).every(Number.isFinite),frame)
      assert.ok(inside[zone](a.x,a.z),frame)
      assert.equal(crossing(zone,a),-1,frame)
      advance(zone,a,b.x-a.x,b.z-a.z)
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.0001,'obstruction in '+frame)
      assert.ok(Math.abs(a.yaw-b.yaw)<.05,frame)
    }
  }
})

test('guidance and replay synchronize with every cut, on desktop and portrait',()=>{
  for(const zone of zones){
    const end=tracks[zone].at(-1)[0]
    assert.equal(cuts[zone].at(-1)[1],end)
    for(const portrait of [true,false])for(const replay of [true,false]){
      const start=replay?shot(zone,end):makePose(0,portrait)
      const trip=guide(start,replay?zone:0,zone,portrait,replay)
      const state={}
      for(const [title,t] of cuts[zone]){
        const expected=shot(zone,t)
        trip.sample(trip.duration-end+t,state)
        assert.equal(state.zone,zone,title)
        assert.ok(Math.abs(state.shotTime-t)<1e-6,title)
        for(const key of Object.keys(expected))assert.ok(Math.abs(state.pose[key]-expected[key])<1e-6,title)
      }
      trip.sample(trip.duration+5,state)
      assert.equal(state.cut,0)
      assert.equal(state.progress,1)
    }
  }
})

test('tour stops identify the correct rooms, with no proximity prompts at rest',()=>{
  assert.deepEqual(cuts[1].map(c=>c[0]),['Suite entrance','Midfield suite','Film wall','Game view'])
  assert.deepEqual(cuts[2].map(c=>c[0]),['Backstage','Production','Stage wing','DJ booth','Main stage'])
  assert.deepEqual(cuts[3].map(c=>c[0]).filter(name=>chapters[3].films.some(f=>f.title===name)),chapters[3].films.map(f=>f.title).reverse())
  for(const zone of zones)for(const [name,seconds] of cuts[zone]){
    const p=shot(zone,seconds)
    const label=locationLabel(zone,p.z,p.x)
    assert.equal(label,name==='Game view'?'Saban Field':name)
    assert.equal(nearby(zone,p),-1,name)
    if(zone===2)assert.ok(p.eye>2.66&&p.eye<3.28)
  }
})

test('every film screen is within reach from a clear spot and requires a direct sightline',()=>{
  assert.equal(suiteScreens.length,chapters[1].films.length)
  assert.deepEqual(new Set(filmFaces.map(row=>row[0])),new Set(chapters[2].films.map(f=>f.id)))
  assert.equal(filmWalls.length,chapters[3].films.length)
  const displays=[null,
    suiteScreens.map(([side,z])=>[side*5.16,1.55,z,side*facingRight]),
    [...filmFaces,...feeds].map(face=>face.slice(1)),
    filmWalls.map(([x,z,yaw])=>[x,displayY,z,yaw])
  ]
  for(const zone of zones)for(const [x,y,z,yaw] of displays[zone]){
    const eye=zone===2?2.81:1.56
    const at=d=>pose(x+Math.sin(yaw)*d,z+Math.cos(yaw)*d,yaw,Math.atan2(y-eye,d))
    const viewer=at(1.46)
    // Walk from the entrance through the aisle to each viewing position.
    // This also catches displays that face a clear but inaccessible pocket.
    const walker=shot(zone,0)
    const aisle=zone===1?5.95:zone===2?-14.85:viewer.z
    advance(zone,walker,0,aisle-walker.z)
    advance(zone,walker,viewer.x-walker.x,0)
    advance(zone,walker,0,viewer.z-walker.z)
    assert.ok(Math.hypot(walker.x-viewer.x,walker.z-viewer.z)<1e-5,'unreachable screen in '+chapters[zone].name)
    assert.equal(nearby(zone,viewer),zone)
    assert.equal(nearby(zone,{...viewer,pitch:1.54}),-1)
    assert.equal(nearby(zone,{...viewer,yaw:yaw+Math.PI}),-1)
    assert.equal(nearby(zone,at(4.2)),-1)
  }
})
