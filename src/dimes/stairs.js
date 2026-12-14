// World coordinates in metres. The upper dance floor ends at the bar arcade.
// Floor area is measured in plan, including stairs and excluding side aisles.
export const danceFloor = { left:-12, right:12, front:-1.2, rear:17 }
export const pit = {
  left:-9, right:7.5, front:-10, rear:danceFloor.front, y:-1.15,
  landing:-3.15, steps:7,
}
export const insidePit = (x,z) =>
  x>pit.left && x<pit.right && z>pit.front && z<pit.rear
// The two flights hug the outer edges. The continuous inner run is a
// railing above a level section of the pit, with no central approach.
const sideWidth=1.8
export const pitStairs = [[pit.left,pit.left+sideWidth],[pit.right-sideWidth,pit.right]].map(([lo,hi])=>({
  lo, hi, foot:pit.rear, top:pit.landing, height:pit.y, steps:pit.steps, to:'pit'
}))
export const pitRails = pitStairs.slice(1).map((s,i)=>[pitStairs[i].hi,s.lo])
export const stairs = [
  { lo:-11.85, hi:-9.25, foot:-6.8, top:-10, height:1.25, steps:8, to:'stage' },
  { lo:12.08, hi:14.92, foot:-3.9, top:-6.8, height:1.25, steps:8, to:'stage' },
  ...pitStairs,
  { lo:-11.95, hi:-10, foot:3.5, top:-3.5, height:3.6, steps:22, to:'upper' },
  { lo:10, hi:11.95, foot:1, top:-6, height:3.6, steps:22, to:'upper' },
  { lo:-11.95, hi:-10, foot:10, top:17, height:3.6, steps:22, to:'upper' },
  { lo:10, hi:11.95, foot:10, top:17, height:3.6, steps:22, to:'upper' },
]
