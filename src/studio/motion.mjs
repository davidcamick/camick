import { lobby } from './elevator.mjs'
import { homeViews, houseWalls, scope } from './house.mjs'
// XZ coordinates in metres. Positive Y rotation turns from -Z toward -X.
const { PI, min, max, hypot, sqrt } = Math
// The lab and chapel share a lift. The bedroom has its own door.
const entrances = [homeViews.elevator, homeViews['room-door'], homeViews.elevator]
  .map(({x,z,yaw,pitch}) => [x,z,yaw,pitch])
const stops = [
  [.75, 4.0, .106, .044],
  [3.43, -6.9, -PI/2, .046],
  [3.68, .52, -PI/2+.12, .057],
  [3.43, 6.9, -PI/2, .046],
  ...entrances,
  [-1.38,.53,1.4,0]
]

// Keep the complete physical heading and print visible on narrower screens.
const portraitStops = [
  [0, 8.15, 0, .018],
  [-.22, -6.9, -PI/2, .02],
  [-.46, 1.86, -PI/2+.216, .02],
  [-.22, 6.9, -PI/2, .02],
  ...entrances,
  [-.96,.604,1.4,0]
]
export function makePose(index, portrait = false) {
  const [x, z, yaw, pitch = 0] = (portrait ? portraitStops : stops)[index]
  return { x, z, yaw, pitch }
}

export const isPortrait = aspect => aspect < .84
// Bound the horizontal crop on narrow screens, even for square tablet windows.
export function tourFov(aspect) {
  const halfWidth = isPortrait(aspect) ? .375 : .8
  const degrees = 2*Math.atan(halfWidth/aspect)*180/PI
  return max(60, min(99, degrees+(isPortrait(aspect) ? 3 : 0)))
}

const radius = .30
const boxes = [
  ...houseWalls,
  [-3.75, 3.75, -4, -3.4],   // divider
  [-3.45, 3.45, -3.4, -2.95], // bench
  [-6.02, -4.88, -1.32, 1.42], // sofa
  [-4.34, -3.56, -.64, .88] // coffee table
]
const circles = [
  scope,
  [-5.85, -3.65, .44], // planter
  [3.25, -.52, .6], // tripod
  [4, -.8, .35] // case
]

// Cast a moving disc against the walls, flat faces and rounded corners. The
// walk and the guide share this exact test, even when a frame crosses a prop.
function sweep({x, z}, dx, dz, margin = 0) {
  const r = radius + margin, length2 = dx*dx + dz*dz
  const hit = { t: 1, nx: 0, nz: 0 }
  function record(t, nx, nz) {
    if (t >= -1e-8 && t < hit.t) {
      hit.t = max(0, t)
      hit.nx = nx
      hit.nz = nz
    }
  }
  function disc(cx, cz, size) {
    const u = x-cx, v = z-cz
    const dot = u*dx + v*dz, cross = u*dz - v*dx
    const d = size*size*length2 - cross*cross
    if (dot >= 0 || d <= 1e-14 * length2) return
    const t = (-dot - sqrt(d))/length2
    record(t, (u+t*dx)/size, (v+t*dz)/size)
  }

  if (dx) record(((dx > 0 ? 8-r : r-11.73) - x)/dx, -Math.sign(dx), 0)
  if (dz) record(((dz > 0 ? 18.35-r : r-14) - z)/dz, 0, -Math.sign(dz))
  for (const [x0,x1,z0,z1] of boxes) {
    if (dx) {
      const t = ((dx > 0 ? x0-r : x1+r) - x)/dx
      const at = z+t*dz
      if (z0 <= at && at <= z1) record(t, -Math.sign(dx), 0)
    }
    if (dz) {
      const t = ((dz > 0 ? z0-r : z1+r) - z)/dz
      const at = x+t*dx
      if (x0 <= at && at <= x1) record(t, 0, -Math.sign(dz))
    }
    disc(x0,z0,r)
    disc(x0,z1,r)
    disc(x1,z0,r)
    disc(x1,z1,r)
  }
  for (const [cx,cz,size] of circles) disc(cx,cz,size+r)
  return hit
}

export function move(pose, dx, dz) {
  for (let i = 0; i < 5 && dx*dx+dz*dz > 1e-16; i++) {
    const {t,nx,nz} = sweep(pose, dx, dz)
    pose.x += dx*t
    pose.z += dz*t
    if (t === 1) break
    // Keep the tangential component for the rest of the frame.
    const inward = dx*nx + dz*nz
    dx = (dx - nx*inward)*(1-t)
    dz = (dz - nz*inward)*(1-t)
  }
}

const distance = (a,b) => hypot(b.x-a.x, b.z-a.z)
const blend = (a,b,t) => ({x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t})
const clear = (a,b,margin) => sweep(a, b.x-a.x, b.z-a.z, margin).t === 1

// These are the centres of the passages around the set. Route on the
// visibility graph so either end of the divider can be used, even after a
// walk or an interrupted tour. Prefer generous clearance for camera turns.
const lanes = [
  [-4.55,-4.98], [-4.55,-2.25], [4.7,-4.98], [4.7,-2.25],
  [-7.1,-4.92], [-7.1,-2.16], [-5.8,-5.02], [-5.8,-2.18],
  [-6.9,2.24], [-4.4,2.24], [-2.68,1.74], [-2.68,-1.54],
  [1.85,-1.84], [1.85,.72], [3.66,.96], [5.22,.28], [5.22,-1.96],
  [-2.53,-7.88], [2.53,-7.88],
  // Two independent routes around the glass corner, then both sides
  // of the hearth lounge's furniture. Also used on exit from a free walk.
  [-6.76,2.75],[-8.91,2.75],[-10.15,5.5],[-10.16,10.11],
  [-9.21,-5.13],[-9.21,-7.49],[-9.55,-12.41],[-5.21,-12.42],[-5.21,-9.55],
  [lobby.x,7.31],[lobby.x,10],[lobby.x,12.2],
  [1.65,9.38],[1.65,10.72],[5.52,9.66],[5.52,12.14],[5.52,16.6],
  [1.27,11.85],[1.27,15.97],[3.19,16.56],[3.66,12.27],
  // Align with the narrow diagonal between the hearth and speaker.
  [6.89,17.01],[7.37,17.39],[7.48,17.76],[3.06,18.05]
].map(([x,z]) => ({x,z}))

function route(start, end) {
  if (clear(start,end,.24) && clear(start,end)) return [start, end]
  const nodes = [start, ...lanes, end]
  const costs = nodes.map(() => Infinity), prev = [], visited = []
  costs[0] = 0
  for (;;) {
    let i = -1
    for (let j = 0; j < nodes.length; j++) {
      if (!visited[j] && (i === -1 || costs[j] < costs[i])) i = j
    }
    if (!Number.isFinite(costs[i])) throw new RangeError('Guide origin is outside the walkable area')
    if (i === nodes.length-1) {
      const path = [end]
      while (i) {
        i = prev[i]
        path.unshift(nodes[i])
      }
      return path
    }
    visited[i] = true
    for (let j = 1; j < nodes.length; j++) {
      if (visited[j]) continue
      const a = nodes[i], b = nodes[j]
      const cost = costs[i] + distance(a,b)
      if (cost >= costs[j] || !clear(a,b)) continue
      // A player starting flush against a wall can still step away from it.
      const penalty = clear(a,b,.24) ? 0 : 1.8
      if (cost + penalty < costs[j]) {
        costs[j] = cost + penalty
        prev[j] = i
      }
    }
  }
}

// Cut corners with a quadratic arc and shorten its handles until every
// segment clears the set. Store cumulative length for even dolly speed.
function dolly(path) {
  const points = [{ ...path[0], at: 0 }]
  function append(p) {
    const last = points[points.length-1]
    points.push({...p, at: last.at + distance(last,p)})
  }
  for (let i = 1; i < path.length-1; i++) {
    const a = path[i-1], b = path[i], c = path[i+1]
    for (let reach = 2.3; ; reach *= .5) {
      if (reach < .001) { append(b); break }
      const enter = blend(b,a,min(.49,reach/distance(a,b)))
      const exit = blend(b,c,min(.49,reach/distance(b,c)))
      const arc = [enter]
      for (let k = 1; k <= 24; k++) {
        const t = k/24
        arc.push(blend(blend(enter,b,t),blend(b,exit,t),t))
      }
      if (arc.every((p,k) => !k || clear(arc[k-1],p))) {
        arc.forEach(append)
        break
      }
    }
  }
  append(path[path.length-1])
  return points
}

export function plan(pose, index, portrait = false, doorway = null, destination = null) {
  const start = {...pose}, end = destination || doorway || makePose(index, portrait)
  // Get square to the entrance while the whole illuminated frame is still
  // visible. Round this corner in the same pass as the rest of the route.
  const lead = doorway && distance(start,end)>3.5 && {x:5.14,z:end.z}
  const path = dolly(lead ? [...route(start,lead),end] : route(start,end))
  const length = path[path.length-1].at
  let turn = end.yaw - start.yaw
  turn = Math.atan2(Math.sin(turn), Math.cos(turn))
  // For a half turn, pan through the side of the room we're travelling into.
  if (Math.abs(Math.abs(turn)-PI) < 1e-6) {
    const dx = path[1].x-start.x, dz = path[1].z-start.z
    turn = dx*Math.cos(start.yaw)-dz*Math.sin(start.yaw) > 0 ? -PI : PI
  }
  function sample(t, out) {
    t = max(0,min(1,t))
    // Keep travelling as the arch fills the frame. For a studio exhibit,
    // settle at its viewing distance instead.
    const eased = t*t*(3-2*t), at = length*(doorway ? t*t*(2-t) : eased)
    let i = 1
    while (i < path.length-1 && path[i].at < at) i++
    const a = path[i-1], b = path[i]
    const k = b.at === a.at ? 1 : (at-a.at)/(b.at-a.at)
    out.x = a.x+(b.x-a.x)*k
    out.z = a.z+(b.z-a.z)*k
    out.yaw = start.yaw+turn*eased
    out.pitch = start.pitch+(end.pitch-start.pitch)*eased
    if (doorway) {
      // Sight along the corridor and lead the turn into the portal.
      // On a narrow phone, facing the wall too early hides the doorway.
      const aim = Math.atan2(out.x-8,out.z-end.z)
      const leadAngle = Math.atan2(Math.sin(aim-out.yaw),Math.cos(aim-out.yaw))
      if (Math.abs(turn)<2 && Math.abs(leadAngle)<Math.PI/2) {
        const u = min(1,t*2)
        out.yaw += leadAngle*u*u*(3-2*u)*.72*Math.cos(leadAngle)**2
      }
      out.pitch += .085*Math.sin(Math.PI*t)**2
      out.roll = -.023*Math.sign(turn)*Math.sin(Math.PI*t)**2
    }
  }
  sample.lengthMetres = length
  sample.duration = min(3.6, .7+.165*length+.18*Math.abs(turn))
  return sample
}
