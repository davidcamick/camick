import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cycle, gameState, goal, plays, routes, sample, touchdown, yard} from '../src/venues/drive.mjs'
import {players} from '../src/venues/players.js'

test('the three plays advance the chains and the score changes at the goal line',()=>{
  assert.deepEqual(plays.map(p=>gameState(p.snap).down),['1ST & 10','2ND & 4','1ST & 10'])
  const gains=[6,14,58]
  for(const [i,play] of plays.entries()){
    const carrier=sample(routes[play.target],play.end)
    assert.ok(Math.abs((play.z-carrier.z)-gains[i]*yard)<1e-6)
    assert.ok(Math.abs(carrier.z-(plays[i+1]?.z??-goal))<1e-6)
    if(i<2)assert.equal(carrier.x,plays[i+1].x)
  }
  const before=gameState(touchdown-.01),after=gameState(touchdown)
  assert.equal(before.tdAge,-1)
  assert.equal(after.tdAge,0)
  assert.ok(before.bama>before.tennessee)
  assert.equal(after.bama,before.bama+6)
  assert.equal(after.tennessee,before.tennessee)
  assert.equal(after.clock,gameState(touchdown+4).clock)
  assert.equal(gameState(touchdown+1).cheer,1)
  assert.deepEqual(gameState(cycle),gameState(0))
})

test('all 22 athletes and seven officials stay in bounds and reach the next formation continuously',()=>{
  assert.equal(routes.length,29)
  for(const path of routes){
    assert.deepEqual(sample(path,0),sample(path,cycle))
    for(let j=1;j<path.length;j++)assert.ok(path[j][0]>path[j-1][0])
  }
  let last=routes.map(path=>sample(path,0)),focus=gameState(0)
  for(let j=1;j<=cycle*30;j++){
    const t=j/30, frame=routes.map(path=>sample(path,t)), state=gameState(t)
    const trackSpeed=30*Math.hypot(state.focusX-focus.focusX,state.focusZ-focus.focusZ,state.focusY-focus.focusY)
    assert.ok(trackSpeed<26,'camera tracking discontinuity at '+t)
    assert.ok(state.cheer>=0&&state.cheer<=1)
    for(const [i,{x,z}] of frame.entries()){
      assert.ok(Math.abs(x)<24.39&&Math.abs(z)<60*yard)
      assert.ok(Math.hypot(x-last[i].x,z-last[i].z)*30<10.4,'runner speed at '+t)
      for(let k=0;k<i;k++){
        assert.ok((x-frame[k].x)**2+(z-frame[k].z)**2>.5**2,'overlap '+i+' and '+k+' at '+t)
      }
    }
    last=frame
    focus=state
  }
})

test('the skinned hand sockets, pass arcs and reduced-motion hold survive suite transforms',()=>{
  const group=players(true),ball=group.getObjectByName('Game ball')
  group.position.set(0,-23,-74)
  group.rotation.y=-Math.PI/2
  group.updateMatrixWorld(true)
  function at(t,reduced=false){
    group.userData.update(t,reduced)
    return ball.position.clone()
  }
  let last=at(0)
  const rigs=group.children.find(mesh=>mesh.isSkinnedMesh).children
  assert.equal(rigs.length,29)
  const headings=rigs.map(joint=>joint.quaternion.clone())
  for(let i=1;i<=cycle*30;i++){
    const t=i/30, next=at(t)
    rigs.forEach((joint,i)=>{
      assert.ok(headings[i].angleTo(joint.quaternion)<.55,'instantaneous spin at '+t)
      headings[i].copy(joint.quaternion)
    })
    assert.ok(next.y>.06,'ball sinks through turf at '+t)
    assert.ok(next.distanceTo(last)*30<32,'ball jumps between players at '+t)
    last=next
  }
  for(const p of plays.slice(1)){
    const mid=(p.release+p.catch)/2
    const y=at(mid).y
    assert.ok(y>(p.target===9?9:2.9))
    assert.ok(Math.abs(100*(at(mid-.1).y+at(mid+.1).y-2*y)+9.81)<.001)
  }
  assert.deepEqual(at(23,true),at(12))
  assert.deepEqual(at(0),at(cycle))
})
