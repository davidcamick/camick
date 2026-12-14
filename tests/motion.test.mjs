import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { makePose, move, plan, isPortrait, tourFov } from '../src/studio/motion.mjs'

const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-7, `${a} != ${b}`)

// Check camera positions by measuring clearances directly, independently
// of the sweep used by the controller.
function check({x,z}) {
  const space = [8-Math.abs(x), 11-Math.abs(z), Math.hypot(x+5.85,z+3.65)-.44,
    Math.hypot(x-3.25,z+.52)-.60, Math.hypot(x-4,z+.8)-.35]
  for (const [x0,x1,z0,z1] of [
    [-3.75,3.75,-4,-3.4], [-3.45,3.45,-3.4,-2.95], [-6.02,-4.88,-1.32,1.42],
    [-4.34,-3.56,-.64,.88], [-1.6,1.6,-10.79,-8.7]
  ]) {
    space.push(Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1)))
  }
  assert.ok(Math.min(...space) >= .30-1e-7, `blocked at (${x}, ${z})`)
}

test('walk slides along walls, stops at corners and cannot tunnel through a prop', () => {
  const p = {x:0,z:3.65}
  move(p,2,-25)
  near(p.x,2)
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

function checkRoute(start,index,portrait) {
  const p = {...start}
  const guide = plan(p,index,portrait)
  const end = makePose(index,portrait)
  assert.ok(guide.duration > 0 && guide.duration <= 3.6)
  for (let i = 0; i <= 180; i++) {
    const {x,z,yaw} = p
    guide(i/180,p)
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
    [7.99,3.11,6.9,0,2.94], [0,2.31,-10.99,1.975,0], [-2,1.7,10.86,2.23,0], [0,1.48,-4.05,1.59,0],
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
