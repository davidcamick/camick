import { test } from 'node:test'
import assert from 'node:assert/strict'
import { address } from '../src/world/route.mjs'
import { homeViews } from '../src/studio/house.mjs'
import { atDoors,cabinZone,floors,rideFrame,onFloor,inCar } from '../src/studio/elevator.mjs'
import { advance,browse,endpoint,guide,reverseFlight } from '../src/venues/routes.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)

test('a single studio door leads into both destinations without changing the passenger view',()=>{
  assert.deepEqual(address('#elevator'),[0,'','elevator'])
  for(const dest of [4,6])for(const side of [-.8,0,.65]){
    const p={...homeViews.elevator,yaw:Math.PI+.64,pitch:-.35}
    p.x+=side
    assert.equal(atDoors(0,p).entry,0)
    advance(0,p,0,3.9)
    assert.equal(atDoors(0,p).entry,1)
    assert.equal(cabinZone(0,p),'threshold')
    advance(0,p,0,1.45)
    assert.equal(cabinZone(0,p),'inside')
    const local=inCar(0,p),q=onFloor(dest,local)
    close(q.x,-side)
    close(q.yaw,.64)
    close(q.pitch,p.pitch)
    assert.equal(atDoors(dest,q).exit,1)
    assert.equal(cabinZone(dest,q),'inside')
    advance(dest,q,0,-3.1)
    assert.equal(cabinZone(dest,q),'')
    advance(dest,q,0,3.1)
    const returned=onFloor(0,inCar(dest,q))
    for(const key of ['x','z','yaw','pitch'])close(returned[key],p[key])
    advance(0,returned,0,-5.35)
    close(returned.z,homeViews.elevator.z)
  }
})

test('only one landing opens at a time and both doors stay shut while changing floors',()=>{
  for(const [from,to] of [[0,4],[0,6],[4,0],[6,0],[6,4],[4,6]]){
    let height=floors[from].level
    for(let i=0;i<=400;i++){
      const r=rideFrame(from,to,i/400)
      if(from&&to)assert.equal(r.entry,0)
      assert.equal(r.entry*r.exit,0)
      if(r.height!==floors[from].level&&r.height!==floors[to].level)
        assert.equal(r.entry+r.exit,0)
      assert.ok((r.height-height)*(floors[to].level-floors[from].level)>=0)
      height=r.height
    }
    close(height,floors[to].level)
    close(rideFrame(from,to,0)[from?'exit':'entry'],1)
    close(rideFrame(from,to,1)[to?'exit':'entry'],1)
  }
})

test('the same cabin position serves consecutive rides without stepping off',()=>{
  for(const z of [.4,1.6,2.9]){
    const local={x:.61,z,yaw:1.25,pitch:-.21}
    let p=onFloor(6,local),from=6
    for(const to of [4,6,0,4,0]){
      p=onFloor(to,inCar(from,p))
      assert.equal(cabinZone(to,p,true),'inside')
      for(const key of ['x','z','yaw','pitch'])close(inCar(to,p)[key],local[key])
      from=to
    }
  }
})

test('scroll, full tours and rewind enter from the lobby, travel inside and leave at the far doors',()=>{
  for(const dest of [4,6])for(const from of [0,dest-1])for(const tall of [true,false]){
    for(const fn of [browse,guide]){
      const path=fn(endpoint(from,tall),from,dest,tall)
      const s={},flip=(path.boarded+path.reveal)/2
      path.sample(path.boarded-.01,s)
      assert.equal(s.zone,0)
      assert.equal(cabinZone(0,s.pose),'inside')
      path.sample(flip-.0001,s)
      const before=inCar(0,s.pose)
      assert.equal(s.liftFrame.entry+s.liftFrame.exit,0)
      path.sample(flip+.0001,s)
      assert.equal(s.zone,dest)
      const after=inCar(dest,s.pose)
      for(const key of ['x','z','yaw','pitch','eye'])close(before[key],after[key])
      path.sample(path.reveal-.001,s)
      assert.ok(s.liftFrame.exit>.99)
      assert.equal(s.cut,0)
      const back=reverseFlight(path,path.duration)
      back.sample(path.duration-flip,s)
      close(s.liftFrame.height,rideFrame(0,dest,.5).height)
      back.sample(path.duration-path.boarded+.06,s)
      assert.equal(s.zone,0)
      assert.equal(s.liftFrame,null)
    }
  }
})
