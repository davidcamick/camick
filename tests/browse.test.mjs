import { test } from 'node:test'
import assert from 'node:assert/strict'
import { browse, advance, crossing, endpoint, guide, isVenue, tracks } from '../src/venues/routes.mjs'
import { scrollDrive } from '../src/world/scrollDrive.mjs'
import { suiteInside } from '../src/venues/suitePath.mjs'
import { clubInside } from '../src/dimes/backPath.mjs'
import { museumInside } from '../src/venues/museumPath.mjs'

const inside=[null,suiteInside,clubInside,museumInside]
const zone=i=>isVenue(i)?i:0
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)

test('chapter moves take under three seconds and land on the same walkable shots as replay',()=>{
  for(const portrait of [false,true])for(let dest=0;dest<=7;dest++){
    const from=dest===1?0:dest===2?1:dest===3?2:3
    const start=endpoint(from,portrait),end=endpoint(dest,portrait)
    const trip=browse(start,zone(from),dest,portrait)
    assert.ok(trip.duration>0 && trip.duration<3)
    let prev
    for(let i=0;i<=150;i++){
      const s={}
      trip.sample(i*trip.duration/150,s)
      const {pose:p}=s
      assert.ok(s.cut>=0&&s.cut<=1&&Object.values(p).every(Number.isFinite))
      near(s.progress,i/150)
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
    for(const key of Object.keys(end))near(prev.pose[key],end[key])
    assert.equal(prev.zone,zone(dest))
    assert.equal(prev.cut,0)
    if(isVenue(dest))near(prev.shotTime,tracks[dest].at(-1)[0])
  }
})

test('the museum eases straight down the aisle, while replay still visits the side cases',()=>{
  const trip=browse(endpoint(2),2,3,false)
  assert.ok(trip.duration<1.3)
  let first,last
  for(let t=0;t<=trip.duration;t+=.01){
    const s={}
    trip.sample(t,s)
    if(s.zone!==3)continue
    const {x,z,yaw}=s.pose
    near(x,0);near(yaw,0)
    first??=z
    assert.ok(z<=(last??first))
    last=z
  }
  assert.ok(first-last>1.9&&first-last<2.6)
  const replay=guide(endpoint(3),3,3,false,true)
  assert.ok(replay.duration>14)
})

test('a quick direction reversal unwinds the cut without restarting the outgoing venue',()=>{
  const start=endpoint(1),away=browse(start,1,2,false)
  const s={}
  away.sample(.09,s)
  assert.ok(s.cut>0&&s.cut<1)
  const partial=s.cut,back=browse(s.pose,s.zone,1,false,partial)
  back.sample(0,s)
  near(s.cut,partial)
  back.sample(back.duration,s)
  assert.equal(s.cut,0)
  assert.equal(s.shotTime,null)
  assert.deepEqual(s.pose,start)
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
