import { lift } from '../venues/labPath.mjs'
import { choirLift } from '../venues/cathedralPath.mjs'

// The same car fits into three scene coordinate systems. Passengers enter
// from local +Z in the studio and leave at local -Z at their destination.
export const lobby = {x:-5.94,z:11}
export const carDepth=3.2
export const floors = {
  0:{x:lobby.x,z:lobby.z+.12+carDepth,angle:Math.PI,level:0,sign:'G',name:'Studio'},
  4:{x:0,z:lift.front,angle:0,level:-4,sign:'B4',name:'Development lab'},
  6:{x:0,z:choirLift.front,angle:0,level:1,sign:'01',name:'Chapel'}
}
export const serves = zone => zone===4||zone===6
export function inCar(zone,p) {
  const f=floors[zone],k=zone?1:-1
  return {...p,x:(p.x-f.x)*k,z:(p.z-f.z)*k,yaw:p.yaw-f.angle}
}
export function onFloor(zone,p) {
  const f=floors[zone],k=zone?1:-1
  return {...p,x:f.x+p.x*k,z:f.z+p.z*k,yaw:p.yaw+f.angle}
}
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t)
export function atDoors(zone,p){
  const {x,z}=inCar(zone,p)
  const distance=Math.hypot(Math.max(0,Math.abs(x)-.83)*1.7,Math.max(0,zone?-z:z-carDepth))
  const open=ease((2.94-distance)/2.29)
  return {entry:zone?0:open,exit:zone?open:0,height:floors[zone].level,level:null}
}
export function cabinZone(zone,p,aboard=false){
  if(!floors[zone])return ''
  const {x,z}=inCar(zone,p)
  if(Math.abs(x)>1.15||(zone?z<0:z>carDepth))return ''
  // Step clear of the entrance before boarding. Once inside, keep both
  // button banks available up to the sill, including after a second ride.
  const clearance=aboard ? .29 : 1.06
  return (zone?z:carDepth-z)>=clearance?'inside':'threshold'
}
// The doors are both shut during vertical travel. Swap landing geometry
// only in that interval, preserving eye height, lateral position and view.
export function rideFrame(from,to,u) {
  const closing=1-ease(u/.217),opening=ease((u-.75)/.25)
  const progress=ease((u-.224)/.51)
  const origin=floors[from].level,target=floors[to].level
  // The chapel and basement share the same side of the car. Between
  // those two levels the studio doors stay closed for the entire ride.
  return {entry:(from?0:closing)+(to?0:opening),exit:(from?closing:0)+(to?opening:0),
    height:origin+(target-origin)*progress,level:to,
    heave:Math.sign(target-origin)*.032*Math.sin(progress*Math.PI*2)}
}
