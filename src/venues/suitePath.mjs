// Metres relative to the midpoint of the west glazing. The front row has
// a central aisle so the same sightline is available on foot and on tour.
export const suiteScreens = [
  [-1, 7.3], [-1, 4.6], [1, 4.6], [1, 7.3]
]
export const suiteCuts = [
  ['Suite entrance', 1.24], ['Midfield suite', 5.85],
  ['Film wall', 8.1], ['Game view', 13.45]
]
export const suiteTrack = [
  [0, -.31, 19.10, -.066, .032, 1.56, -.007],
  [1.24, .22, 16.75, .105, .062, 1.57, .008],
  [2.86, .42, 13.05, .05, .174, 1.55, .003],
  [4.22, .01, 10.22, 0, .052, 1.54, -.006],
  [5.85, -.06, 7.65, .16, -.033, 1.6, .007],
  [6.62, .48, 6.89, -.48, -.052, 1.55, -.007],
  [7.58, 1.46, 6.15, -1.28, -.012, 1.56, -.01],
  [8.1, 1.68, 6.02, -1.546, -.02, 1.56, 0],
  [8.83, 1.61, 5.65, -1.368, -.035, 1.56, .009],
  [10.21, .18, 5.11, -.125, -.055, 1.54, .009],
  [11.86, -.14, 4.06, .074, -.122, 1.64, -.006],
  [13.45, 0, 2.80, 0, -.192, 1.76, 0]
]

export function suiteInside(x,z) {
  const a=Math.abs(x)
  if(z<.48||z>19.76)return false
  if(z>9.55)return a<=1.55
  if(z>=8.8)return a<=1.25
  if(a>4.77)return false
  if(a>.93&&a<4.57&&z>.91&&z<3.27)return false // recliners and rail
  if(a>1.14&&a<3.34&&z>3.53&&z<4.64)return false // low drinks tables
  if(a>1.1&&a<3.43&&z>6.78&&z<8.45)return false // banquettes
  return !(a>1.43&&z>=8.39)
}
export function suiteCrossing(x,z){return z>19.59&&Math.abs(x)<1.24}
export function suiteLabel(x,z){
  if(z>9.22)return 'Suite entrance'
  if(z<3.8)return 'Saban Field'
  if(Math.abs(x)>1.35)return 'Film wall'
  return 'Midfield suite'
}
export function suiteNearby({x,z,yaw,pitch=0,eye=1.56}) {
  const dx=-Math.sin(yaw)*Math.cos(pitch),dz=-Math.cos(yaw)*Math.cos(pitch)
  if(dz>.5&&z>18.28&&Math.abs(x+(20-z)*dx/dz)<1.4)return 10
  for(const [s,z0] of suiteScreens){
    if(s*dx<.42)continue
    const t=(s*5.16-x)/dx
    const y=eye+Math.sin(pitch)*t
    if(t>=0&&t<2.27&&Math.abs(z+dz*t-z0)<1.12&&(Math.abs(y-1.55)<.63||Math.abs(y-.666)<.125))return 1
  }
  return -1
}
