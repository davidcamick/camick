import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { makePose, move, plan, isPortrait, tourFov } from '../src/studio/motion.mjs'
import { doors, homeViews, houseArea, houseWalls, opening, scope, seesTelescope, panTelescope, bearing, elevation } from '../src/studio/house.mjs'

const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-7, `${a} != ${b}`)

// Check camera positions by measuring clearances directly, independently
// of the sweep used by the controller.
function check({x,z}) {
  const space = [8-x, x+11.73, z+14, 18.35-z, Math.hypot(x-scope[0],z-scope[1])-scope[2],
    Math.hypot(x+5.85,z+3.65)-.44,
    Math.hypot(x-3.25,z+.52)-.60, Math.hypot(x-4,z+.8)-.35]
  for (const [x0,x1,z0,z1] of [
    ...houseWalls,
    [-3.75,3.75,-4,-3.4], [-3.45,3.45,-3.4,-2.95], [-6.02,-4.88,-1.32,1.42],
    [-4.34,-3.56,-.64,.88]
  ]) {
    space.push(Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1)))
  }
  assert.ok(Math.min(...space) >= .30-1e-7, `blocked at (${x}, ${z})`)
}

test('walk slides along walls, stops at corners and cannot tunnel through a prop', () => {
  const p = {x:0,z:3.65}
  // Slide along the solid west portion, clear of the bedroom doorway.
  move(p,-2,-25)
  near(p.x,-2)
  near(p.z,-2.65)
  move(p,0,-1)
  near(p.z,-2.65)
  move(p,0,25)
  move(p,-21,5)
  near(p.x,-7.7)
  near(p.z,10.7)
  const tripod = {x:3.25,z:4}
  move(tripod,0,-12)
  near(tripod.z,.38)
})

test('both glass doors and the listening room open from either side and close after passing', () => {
  for (const [i,door] of doors.entries()) {
    const dx=Math.sin(door.angle), dz=Math.cos(door.angle)
    const p={x:door.x+dx*2.5,z:door.z+dz*2.5}
    const outside=i===2?'Listening room':'Mountain balcony'
    for (const sign of [-1,1]) {
      near(opening(door,p.x,p.z),0)
      for (let j=1;j<=50;j++) {
        move(p,dx*sign*.1,dz*sign*.1)
        check(p)
        const slide=opening(door,p.x,p.z)
        if (j===10||j===40) assert.ok(slide>.1&&slide<.9)
        if (j>=19&&j<=31) near(slide,1)
      }
      near(p.x,door.x+dx*sign*2.5)
      near(p.z,door.z+dz*sign*2.5)
      near(opening(door,p.x,p.z),0)
      assert.equal(houseArea(p.x,p.z),sign===-1?outside:'')
    }
  }
})

test('the floor behind the sign is clear all the way to the north pier', () => {
  const p = {x:0,z:-5}
  move(p,0,-9)
  near(p.z,-10.7)
  move(p,2,0)
  near(p.x,2)
  check(p)
  checkRoute({...p,yaw:0,pitch:0},0,false)
})

test('the terrace wraps from the studio lounge to the north window with continuous railing',()=>{
  const p={x:-6,z:2.75}
  for(const [x,z] of [[-9.25,2.75],[-9.25,-12.2],[-5.21,-12.2],[-5.21,-8.4]]){
    move(p,x-p.x,z-p.z)
    near(p.x,x)
    near(p.z,z)
    check(p)
  }
  // A single oversized step must stop at the nearest surface.
  for (const [x,z,dx,dz,endX,endZ] of [
    [-6,2.75,-50,0,-11.43,2.75],[-5.21,-8.4,0,-50,-5.21,-13.7],
    [-10,9,0,50,-10,10.51],[2,-12.2,50,0,7.45,-12.2],
    [-6,5,-50,0,-7.7,5],[3,-8.4,0,-50,3,-10.7],[4,9,0,50,4,10.7],
    [-10.64,0,0,-50,-10.64,-5.33],[-10,8,50,0,-9.4,8],
    [5.52,9,0,50,5.52,17.14],[5.52,14,-50,0,4.89,14],
    [5.52,14,50,0,7.02,14],[1.2,13,50,0,1.67,13],[1.2,16,0,50,1.2,16.14]
  ]){
    const q={x,z}
    move(q,dx,dz)
    near(q.x,endX)
    near(q.z,endZ)
    check(q)
  }
})

function checkRoute(start,index,portrait,destination=null) {
  const p = {...start}
  const guide = plan(p,index,portrait,null,destination)
  const end = destination || makePose(index,portrait)
  assert.ok(guide.duration > 0 && guide.duration <= 3.6)
  const samples = Math.max(180,Math.ceil(guide.lengthMetres*6))
  for (let i = 0; i <= samples; i++) {
    const {x,z,yaw} = p
    guide(i/samples,p)
    check(p)
    assert.ok(Math.hypot(x-p.x,z-p.z) < .28)
    assert.ok(Math.abs(yaw-p.yaw) < .03)
  }
  near(p.x,end.x)
  near(p.z,end.z)
  near(p.pitch,end.pitch)
  near(Math.cos(p.yaw-end.yaw),1)
  guide(0,p)
  near(p.x,start.x)
  near(p.z,start.z)
  near(p.yaw,start.yaw)
}

test('every pair of stops connects continuously on desktop and portrait', () => {
  for (const portrait of [false,true]) {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) checkRoute(makePose(i,portrait),j,portrait)
    }
  }
})

test('the guide can enter both new spaces and escape even the tight corners around the hearth',()=>{
  for (const portrait of [false,true]){
    for (const view of Object.values(homeViews)) {
      checkRoute(makePose(0,portrait),0,portrait,view)
      for (let i=0;i<8;i++) checkRoute(view,i,portrait)
    }
    for(const [x,z] of [[-11.43,10.51],[-11.43,-13.7],[7.45,-13.7],[7.7,18.05],[2.876,18.05],[.95,11.68]]){
      const start={x,z,yaw:Math.PI,pitch:0}
      checkRoute(start,0,portrait)
      checkRoute(start,0,portrait,homeViews.balcony)
      checkRoute(start,0,portrait,homeViews.fireside)
    }
  }
})

test('a tour can start at a wall, after a long free walk or midway through another tour', () => {
  const p = makePose(0)
  for (let i = 0; i < 180; i++) {
    move(p,9*Math.cos(i*2.4),8*Math.sin(i*1.7))
    check(p)
    p.yaw = i*.39
    const next = i%6
    checkRoute(p,next,false)
    plan(p,next)(.51,p)
    checkRoute(p,(next+1)%6,true)
  }
})

test('the sign and exhibit edges stay inside phone, tablet and desktop cameras', () => {
  // Each entry gives a centre point and half-width vector of a real wall sign.
  const signs = [
    [0,2.37,-3.23,3.27,0], [7.99,3.11,-6.9,0,2.94], [7.99,3.11,0,0,2.94],
    [7.99,3.11,6.9,0,2.94], [-5.94,2.864,10.886,1.39,0], [1.65,2.798,10.961,.973,0], [-5.94,2.864,10.886,1.39,0],
    [-4.06,1.56,.07,1.125*Math.cos(1.4),-1.125*Math.sin(1.4)]
  ]
  for (const aspect of [320/760,390/844,768/1024,.84,1,1024/920,1180/740,16/9,21/9]) {
    const cam = new PerspectiveCamera(tourFov(aspect),aspect,.042,480)
    for (const [i, [x,y,z,dx,dz]] of signs.entries()) {
      const pose = makePose(i,isPortrait(aspect))
      cam.position.set(pose.x,1.56,pose.z)
      cam.rotation.set(pose.pitch,pose.yaw,0,'YXZ')
      cam.updateMatrixWorld()
      for (const side of [-1,1]) {
        const v = new Vector3(x+dx*side,y,z+dz*side).project(cam)
        assert.ok(Math.abs(v.x)<.98 && Math.abs(v.y)<.85, 'cropped exhibit '+i+' at '+aspect)
      }
    }
  }
})

test('the telescope needs a close approach and can pan without moving the walker',()=>{
  const [x,z]=scope
  const walker={x,z:z+1.4,yaw:0,pitch:-.1}
  assert.equal(seesTelescope(walker),true)
  assert.equal(seesTelescope({...walker,yaw:Math.PI}),false)
  assert.equal(seesTelescope({...walker,z:z+3}),false)
  assert.equal(seesTelescope(homeViews.balcony),false)
  assert.equal(seesTelescope(homeViews.fireside),false)
  const view={yaw:bearing,pitch:elevation}
  panTelescope(view,.12,-.05)
  near(view.yaw,bearing-.12)
  near(view.pitch,elevation+.05)
  for(const dir of [10,-10]){
    panTelescope(view,dir,dir)
    assert.ok(Math.sin(view.yaw)>.2&&Math.abs(view.pitch)<.3)
  }
})
