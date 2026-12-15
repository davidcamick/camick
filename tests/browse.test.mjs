import { test } from 'node:test'
import assert from 'node:assert/strict'
import { browse, rewind, reverseFlight, advance, crossing, endpoint, guide, isVenue, tracks, shot, locationLabel } from '../src/venues/routes.mjs'
import { scrollDrive } from '../src/world/scrollDrive.mjs'
import { suiteInside } from '../src/venues/suitePath.mjs'
import { clubInside } from '../src/dimes/backPath.mjs'
import { tourFov } from '../src/studio/motion.mjs'
import { museumInside, filmWalls } from '../src/venues/museumPath.mjs'

import { lab } from '../src/venues/labPath.mjs'
import { bedroom } from '../src/venues/bedroomPath.mjs'
import { cathedral } from '../src/venues/cathedralPath.mjs'
const inside=[null,suiteInside,clubInside,museumInside,lab.inside,bedroom.inside,cathedral.inside]
const zone=i=>isVenue(i)?i:0
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)

test('chapter flights are walkable in both directions and land on the full tour views',()=>{
  for(const portrait of [false,true])for(let dest=0;dest<=7;dest++)for(let from=0;from<=7;from++){
    if(from===dest)continue
    const start=endpoint(from,portrait),end=endpoint(dest,portrait)
    const trip=browse(start,zone(from),dest,portrait)
    assert.ok(trip.duration>0 && trip.duration<(dest===from+1?6:7.2))
    let prev
    for(let i=0;i<=480;i++){
      const s={}
      trip.sample(i*trip.duration/480,s)
      const {pose:p}=s
      assert.ok(s.cut===0&&Object.values(p).every(Number.isFinite))
      near(s.progress,i/480)
      if(s.zone)assert.ok(inside[s.zone](p.x,p.z))
      assert.equal(crossing(s.zone,p),-1)
      if(prev?.zone===s.zone){
        const q={...prev.pose}
        advance(s.zone,q,p.x-q.x,p.z-q.z)
        near(q.x,p.x);near(q.z,p.z)
        assert.ok(Math.abs(p.yaw-q.yaw)<.04)
      }
      prev=s
    }
    for(const key of Object.keys(end)){
      if(key==='yaw')near(Math.cos(prev.pose.yaw-end.yaw),1)
      else near(prev.pose[key],end[key])
    }
    assert.equal(prev.zone,zone(dest))
    assert.equal(prev.cut,0)
    if(isVenue(dest))near(prev.shotTime,tracks[dest].at(-1)[0])
  }
})

test('scrolling flies through the studio door, the entire suite hall and the backstage bend',()=>{
  for(const portrait of [false,true]){
    for(let dest=1;dest<=3;dest++){
      const trip=browse(endpoint(0,portrait),0,dest,portrait)
      const s={}
      trip.sample(trip.seam-.01,s)
      assert.equal(s.zone,0)
      assert.ok(s.pose.x>7.2)
      near(s.pose.z,(dest-2)*6.9)
      assert.ok(Math.abs(s.pose.yaw+Math.PI/2)<.02)
      trip.sample(trip.seam,s)
      assert.equal(s.zone,dest)
      if(dest===1)assert.ok(s.pose.z>19)
      if(dest===2)assert.ok(s.pose.x>29&&s.pose.z> -9)
    }
  }
  const trip=browse(endpoint(1),1,2,false)
  const seen=[]
  for(let t=trip.seam;t<trip.duration;t+=.01){
    const s={}
    trip.sample(t,s)
    const {x,z}=s.pose
    if(x>27&&z> -12)seen.push('vestibule')
    else if(x>19&&x<24)seen.push('production')
    else if(x>7&&x<12)seen.push('wing')
    else if(x<3&&x>0)seen.push('decks')
  }
  assert.deepEqual([...new Set(seen)],['vestibule','production','wing','decks'])
})

test('the museum passes both side screens without stopping or turning to face a wall',()=>{
  const trip=browse(endpoint(2),2,3,false)
  assert.ok(trip.duration<3.5)
  let first,last
  for(let t=trip.seam;t<trip.duration;t+=.01){
    const s={}
    trip.sample(t,s)
    const {x,z,yaw}=s.pose
    assert.ok(Math.abs(x)<.1&&Math.abs(yaw)<.28)
    first??=z
    if(last!=null){
      assert.ok(z<last)
      if(z>7.5)assert.ok(last-z>.03)
    }
    last=z
  }
  assert.ok(first-last>12.5)
  assert.ok(guide(endpoint(3),3,3,false,true).duration>14)
})

test('both side screens cross the phone view while the camera advances down the aisle',()=>{
  const aspect=390/844
  const halfWidth=aspect*Math.tan(tourFov(aspect)*Math.PI/360)
  const trip=browse(endpoint(2,true),2,3,true)
  for(const [x,z] of filmWalls.slice(0,2)){
    let visible=0,prev=Infinity
    for(let t=trip.seam+.18;t<trip.duration;t+=.01){
      const s={}
      trip.sample(t,s)
      const p=s.pose
      assert.ok(Math.abs(p.yaw)<.61&&Math.abs(p.x)<.1&&p.z<prev)
      prev=p.z
      const delta=Math.atan2(p.x-x,p.z-z)-p.yaw
      if(Math.abs(delta)<Math.atan(halfWidth))visible++
    }
    assert.ok(visible>=20,'screen centre should cross the portrait crop')
  }
})

test('portrait arrivals shorten every chapter, limit banking and avoid abrupt turns',()=>{
  for(let dest=1;dest<=6;dest++){
    const from=dest-1
    const trip=browse(endpoint(from,true),from,dest,true)
    assert.ok(trip.duration<4.5&&trip.duration<browse(endpoint(from),from,dest,false).duration)
    let prev
    for(let i=0;i<trip.duration*60;i++){
      const s={}
      trip.sample(i/60,s)
      assert.ok(Math.abs(s.pose.roll||0)<.01)
      if(prev?.zone===s.zone){
        assert.ok(Math.abs(s.pose.yaw-prev.pose.yaw)*60<1.5)
        assert.ok(Math.abs(s.pose.pitch-prev.pose.pitch)*60<.35)
      }
      prev=s
    }
  }
})

test('guided bedroom visits leave the printer, Lion and Atlanta to free exploration',()=>{
  for(const [title,t] of bedroom.cuts){
    const {x,z}=shot(5,t)
    assert.equal(locationLabel(5,z,x),title)
  }
  for(const plan of [browse,guide]){
    const trip=plan(endpoint(4),4,5,true)
    for(let i=0;i<trip.duration*60;i++){
      const s={}
      trip.sample(i/60,s)
      if(s.zone!==5)continue
      assert.doesNotMatch(locationLabel(5,s.pose.z,s.pose.x),/printer|Lion|Atlanta/)
      assert.ok(![51,54,55].includes(bedroom.nearby(s.pose)))
    }
  }
})

test('reversing twice retraces the same path on either side of a world change',()=>{
  for(const [from,to] of [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6]]){
    const start=endpoint(from),away=browse(start,zone(from),to,false)
    for(const at of [.09,.8*away.duration]){
      const back=reverseFlight(away,at),again=reverseFlight(back,at*.63)
      for(const [trip,time,expected] of [[back,0,at],[back,at,0],[again,0,at*.37],[again,again.duration,away.duration]]){
        const s={},ref={}
        trip.sample(time,s)
        away.sample(expected,ref)
        assert.equal(s.zone,ref.zone)
        assert.equal(s.cut,0)
        for(const key of Object.keys(ref.pose))near(s.pose[key],ref.pose[key])
      }
    }
  }
})

test('a flick including its trailing inertia advances one chapter, even with reduced motion',()=>{
  const drive=scrollDrive()
  assert.equal(drive.input(120,0),1)
  for(let t=15;t<1100;t+=15)assert.equal(drive.input(Math.ceil(120*Math.exp(-t/175)),t),0)
  assert.equal(drive.input(80,1110),1)
  assert.equal(drive.input(-100,1150,.04),-1)
  near(drive.step(.02),.02)
})

test('scrolling harder accelerates in-flight motion with frame-rate-independent decay',()=>{
  function run(hz){
    const drive=scrollDrive()
    for(let i=1;i<=3;i++)assert.equal(drive.input(6,10*i),i===3?1:0)
    near(drive.step(.08),.08)
    assert.equal(drive.input(130,110,.05),0)
    assert.equal(drive.input(160,160,.13),0)
    let elapsed=0
    for(let i=0;i<hz;i++)elapsed+=drive.step(1/hz)
    assert.ok(elapsed>1.8&&elapsed<2.3)
    drive.reset()
    near(drive.step(.1),.1)
    return elapsed
  }
  near(run(30),run(120))
})

test('a repeat swipe eases into its boost at the same pace across frame rates',()=>{
  function travel(hz){
    const drive=scrollDrive()
    assert.equal(drive.input(200,0,1,true),1)
    assert.equal(drive.input(200,250,.1,true),0)
    let elapsed=drive.step(1/hz)
    assert.ok(elapsed*hz<1.15)
    for(let i=1;i<hz;i++)elapsed+=drive.step(1/hz)
    assert.ok(elapsed>1.35&&elapsed<1.55)
    return elapsed
  }
  near(travel(30),travel(120))
})

test('continued wheel or touch input can carry into another chapter without idle time',()=>{
  for(const swipe of [false,true]){
    const drive=scrollDrive()
    assert.equal(drive.input(110,0,1,swipe),1)
    let elapsed=0,step=0
    for(let i=1;i<=25&&!step;i++){
      elapsed+=drive.step(.06)
      step=drive.input(110,i*60,elapsed/2.68,swipe)
    }
    assert.equal(step,1)
    assert.ok(elapsed>=2.68*.76&&elapsed<2.68)
  }
})

test('after arrival, scrolling backwards unwinds the entire preceding flight, including its seam',()=>{
  for(const tall of [true,false])for(let i=1;i<=6;i++){
    const path=browse(endpoint(i-1,tall),i-1,i,tall)
    const back=rewind(i,i-1,tall)
    near(path.duration,back.duration)
    for(let k=0;k<=100;k++){
      const a={},b={}
      path.sample(path.duration*(1-k/100),a)
      back.sample(back.duration*k/100,b)
      assert.equal(a.zone,b.zone)
      for(const key of ['x','z','pitch','yaw'])near(a.pose[key],b.pose[key])
    }
  }
})
