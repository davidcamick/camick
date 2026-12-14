import { lobby } from './elevator.mjs'
// Architectural openings shared by the glass, pocket doors and walking hull.
// Local +Z faces into the studio. Local X runs along each track.
export const doors = [
  {x:-8, z:2.75, angle:Math.PI/2, width:2.75, height:3.8},
  {x:-5.21, z:-11, angle:0, width:2.71, height:3.90},
  {x:5.52, z:11, angle:Math.PI, width:1.74, height:3.22, timber:true}
]

export const homeViews = {
  'room-door':{x:1.65,z:7.7,yaw:Math.PI,pitch:.004},
  elevator:{x:lobby.x,z:7.25,yaw:Math.PI,pitch:.021},
  balcony:{x:-9.54,z:2.75,yaw:2.015,pitch:-.082},
  fireside:{x:5.52,z:12.53,yaw:Math.PI-.35,pitch:-.103}
}
export function houseArea(x,z){
  if(x< -8||z< -11)return 'Mountain balcony'
  if(x<0&&z>11)return 'Elevator'
  if(z>11.20)return 'Listening room'
  return ''
}

// This is a distance field, not a delayed animation. A reversing camera,
// even a sped-up guide, can never outrun a panel or get trapped by it.
export function opening(door,x,z){
  const west=door===doors[0]
  const across=Math.abs(west?z-door.z:x-door.x)
  const normal=Math.abs(west?x-door.x:z-door.z)
  const d=Math.hypot(normal,1.48*Math.max(0,across-door.width*.5))
  const k=Math.max(0,Math.min(1,(2.43-d)/1.78))
  return k*k*(3-2*k)
}

const [west,north,den]=doors
export const houseWalls = [
  [-8.12,-8,-11,west.z-west.width/2],[-8.12,-8,west.z+west.width/2,11],
  [-8,north.x-north.width/2,-11.09,-11],[north.x+north.width/2,8,-11.09,-11],
  [-8,lobby.x-1.2,11,11.38],[lobby.x+1.2,.67,11,11.38],[2.63,den.x-den.width/2,11,11.38],
  // A turning circle in the wall pocket keeps the listening room separate.
  // The visitor crosses into bedroom coordinates at z=11.19.
  [1.22,2.08,11.50,11.50],[den.x+den.width/2,8,11,11.38],
  [-12,-8,10.81,19],[-8,lobby.x-1.34,11.38,19],[lobby.x+1.34,.65,11.38,19],
  [lobby.x-1.34,lobby.x+1.34,14.22,19],[7.75,8,-14.1,-11],
  // Projection of the terrace seat and telescope, hearth and furniture
  // remain clear of the openings and the walkable side of the parapet.
  [-9.1,-8.22,6.58,9.66],
  [1.97,3.05,12.29,15.43],[3.58,4.59,13.96,15.71],
  [1.15,2.61,16.44,17.91],[3.51,6.94,17.44,18.35],[7.32,8,12.40,16.96]
]
export const scope=[-10.64,-6.2,.57]

// The balcony instrument faces the ridges across the valley. Use this same
// axis for the model and the optical view so the sightline matches the tube.
export const bearing=Math.atan2(.85,.51)
export const elevation=Math.atan2(.083,Math.hypot(.85,.51))
export function seesTelescope({x,z,yaw,pitch}){
  const dx=x-scope[0],dz=z-scope[1],range=Math.hypot(dx,dz)
  if(x>=-8||range<.001||range>2.1)return false
  const facing=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/range
  return facing>.84&&pitch>-.73&&pitch<.34
}

export function panTelescope(view,horizontal,vertical){
  const limit=(a,lo,hi)=>Math.min(hi,Math.max(lo,a))
  view.yaw=limit(view.yaw-horizontal,.25,2.81)
  view.pitch=limit(view.pitch-vertical,-.29,.24)
}
