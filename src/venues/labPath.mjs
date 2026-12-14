import { projects } from '../data/catalog.mjs'

const { cos, sin, abs, hypot } = Math

// The desks sit on an arc centred on the operator. Use one transform for
// each physical terminal, its collision footprint and the ray to its glass.
export const stations = [0, 1, -1, 2, -2].map(k => {
  const yaw = .575 * k
  return { x: -4.48 * sin(yaw), z: 6.05 - 4.48 * cos(yaw), yaw,
    y: 1.56, w: 2.16, h: 1.17, nx: sin(yaw), nz: cos(yaw) }
})
export const lift = { front: 14, back: 17.2, half: 1.78 }
const stop = [0, 6.28, 0, .123, 1.6, 0]
const arrival = [
  [0, 0, 15.93, 0, .026, 1.58, 0],
  [.37, 0, 15.40, 0, .035, 1.55, 0],
  [.88, -.04, 13.68, -.022, .054, 1.50, -.006],
  [1.57, -.26, 10.72, -.112, .131, 1.39, -.016],
  [2.23, -.35, 8.24, .046, .184, 1.52, .012],
  [2.86, -.11, 6.76, .033, .146, 1.63, .006],
  [3.42, ...stop]
]
const track = [
  ...arrival.slice(0, 3),
  [1.72, .12, 11.39, .16, .121, 1.43, .014],
  [2.63, .78, 9.44, .46, .055, 1.42, .022],
  [3.72, 1.27, 7.78, .75, .018, 1.55, .007],
  [5.12, 1.06, 6.55, .38, .19, 1.68, -.018],
  [6.47, .26, 5.18, .003, .32, 1.42, -.014],
  [8.05, -.81, 5.56, -.54, .045, 1.51, -.004],
  [9.21, -.67, 6.26, -.81, .054, 1.62, .012],
  [10.36, -.29, 6.52, -.22, .104, 1.66, .01],
  [11.55, ...stop]
]
const cuts = [['Lift', 0], ['Server hall', 2.63], ['Globe', 6.47], ['Development', 11.55]]
function inside(x,z) {
  if(z > lift.back - .3 || z < -2.46 || abs(x) > 6.48) return false
  if(z > lift.front - .41 && abs(x) > 1.09) return false
  if(hypot(x,z) < 1.45) return false
  if(z < -1.36 && abs(x) > 1.65) return false
  return stations.every(s => {
    const u = (x-s.x)*s.nz - (z-s.z)*s.nx
    const v = (x-s.x)*s.nx + (z-s.z)*s.nz
    return hypot(Math.max(0, abs(u)-1.22), Math.max(0, abs(v-.13)-.55)) > .31
  })
}
const crossing = (x,z) => z > lift.back - .55 && abs(x) < 1.05

function nearby({x,z,yaw,pitch=0,eye=1.56}) {
  const a = -sin(yaw)*cos(pitch), b = -cos(yaw)*cos(pitch)
  function sees(cx,cy,cz,nx,nz,w,h) {
    const incidence = -a*nx - b*nz
    if(incidence < .33) return false
    const d = ((x-cx)*nx + (z-cz)*nz)/incidence
    return d>=0 && d<=2.4 &&
      abs((x-cx+a*d)*nz - (z-cz+b*d)*nx) < w/2 && abs(eye+d*sin(pitch)-cy) < h/2
  }
  if(sees(0,1.35,lift.back-.07,0,-1,2.58,2.67)) return 10
  for(const [i,s] of stations.entries())
    if(sees(s.x,s.y,s.z,s.nx,s.nz,s.w,s.h+.16)) return 40+i
  if(abs(x)<1.45 && z<-.75 && sees(0,1.66,-2.84,0,1,3.3,1.91)) return 4
  for(const side of [-1,1])
    if(sees(3.48*side,1.56,13.85,0,-1,2.62,1.54))return 4
  return -1
}
function label(x,z) {
  if(z>=13.68) return 'Lift'
  if(z>8 || abs(x)>5.5) return 'Server hall'
  for(const [i,s] of stations.entries()) if(hypot(x-s.x,z-s.z)<2.4) return projects[i][0]
  if(z<5.38) return 'Globe'
  return 'Development'
}
export const lab = { track, cuts, arrival, inside, crossing, nearby, label }
