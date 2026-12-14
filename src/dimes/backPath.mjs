// The east wing occupies the original service slab [12,32] × [-26,-6.8].
// All camera keys are in the club's world coordinates, including the 1.25 m deck.
const { abs, sin, cos, hypot, PI }=Math
export const clubTrack=[
  [0,29.9,-8.55,0,.024,2.81,0],
  [1.55,29.04,-12.4,-1.48,.021,2.76,-.013],
  [3.13,29.85,-16.93,.28,-.045,2.82,.021],
  [4.36,30.24,-21.65,.64,.035,2.77,-.021],
  [5.2,28.85,-22.98,1.56,.035,2.83,-.016],
  [6.59,24.35,-22.49,.32,.097,2.76,.014],
  [7.35,22.9,-22.12,-.148,.082,2.69,0],
  [8.47,20.13,-22.56,.60,.045,2.82,-.02],
  [9.48,18.19,-21.87,2.79,-.02,2.93,.019],
  [10.31,18.07,-19.35,3.15,.041,2.81,.02],
  [11.44,18.15,-15.41,3.19,-.002,2.74,0],
  [12.37,16.24,-14.75,1.78,.041,2.81,-.016],
  [13.66,11.81,-14.87,1.60,.009,2.76,.01],
  [14.76,8.49,-15.04,1.93,.012,2.79,.017],
  [15.85,5.25,-15.15,2.09,.015,2.86,-.016],
  [16.95,2.27,-14.67,2.24,-.07,2.97,-.021],
  [17.88,.24,-14.81,3.07,-.095,3.21,.017],
  [18.6,-.86,-14.79,3.32,.011,3.05,0]
]
export const clubCuts=[
  ['Backstage',1.55],['Production',7.35],['Stage wing',11.44],['DJ booth',16.95],['Main stage',18.6]
]

// Film ID, x, world y, z, orientation, width. The stage monitor and the
// production multiview use exactly the same interaction geometry as the glass.
export const filmFaces=[
  ['matroda',31.81,2.84,-12.4,-PI/2,2.69],
  ['villa-vlog-dimes',31.81,2.84,-15.6,-PI/2,2.69],
  ['fetty-wap',31.81,2.84,-18.8,-PI/2,2.69],
  ['madds',27.89,2.84,-10.9,PI/2,2.69],
  ['tee-grizzley',27.89,2.84,-14.1,PI/2,2.69],
  ['congress',27.89,2.84,-17.3,PI/2,2.69],
  ['fsu-dimes',18.1,2.85,-11.89,PI,3.13],
]
export const feeds=filmFaces.slice(0,6).map(([id],i)=>[id,21.98+1.445*(i%3),2.59+.827*(i<3),-25.58,0,1.362])

// Visible walls and flight cases are shared with the construction module.
// Zero in one dimension represents a single wall, centred on that line.
export const walls=[
  [12,32,-26,-26],[32,32,-26,-6.8],[27.7,32,-6.8,-6.8],
  [27.7,27.7,-26,-24.21],[27.7,27.7,-21.59,-6.8],
  [12,12,-26,-16.3],[12,12,-13.4,-11.7],[12,16.76,-19.5,-19.5],
  [19.44,27.7,-19.5,-19.5],[22,22,-19.5,-11.7],[12,22,-11.7,-11.7]
]
export const cases=[
  [28.56,-25.4,1],[29.88,-25.4,2],[31.2,-25.4,1],
  [13.24,-25.4,2],[14.57,-25.4,1],[15.9,-25.4,2],[13.28,-24.48,1],
  [13.3,-20.09,2],[14.62,-20.09,2],[15.96,-20.09,1],[21.1,-20.09,1],
  [13.32,-18.91,2],[14.66,-18.91,1],[15.99,-18.91,2],
  [13.36,-12.29,1],[14.7,-12.29,2],[16.03,-12.29,1],[20.21,-12.29,1]
]
const backBlocks=[
  ...walls.map(([l,r,n,s])=>[l-.11,r+.11,n-.11,s+.11]),
  ...cases.map(([x,z])=>[x-.62,x+.62,z-.425,z+.425]),
  [21.03,25.85,-26,-24.8], // mixing desk
  [22.85,23.75,-24.84,-23.99], // operator
  [17.52,19.94,-25.22,-23.04], // camera kit
  [25.99,27.5,-25.82,-24.8], [25,27.5,-20.53,-19.5],
  [20.89,22,-18.78,-14.08],
  [12.08,16.01,-17.6,-16.76],
  [31.81,32,-20.21,-11.02],[27.7,27.89,-18.71,-9.49]
]
// Original Two Dimes platform equipment and supports, matching walk.js and
// gallery.js, including the narrow passage between the LED wall and PA cases.
const paired=[
  [4.4,5.86,-14.73,-13.79],[1,4.8,-19,-18.1],
  [1.26,2.09,-10.92,-10.23],[3.355,3.785,-11.22,-10.74],
  [5.305,5.735,-11.22,-10.74],[2.48,2.82,-10.39,-10],[4.83,5.17,-10.39,-10],
  [10.98,12,-13.18,-11.18],[10.04,10.72,-12.74,-11.62],
  ...[-17,-13.5,-10.18].map(z=>[7.62,7.89,z-.14,z+.14])
]
const stageBlocks=[
  ...paired.flatMap(([l,r,n,s])=>[[l,r,n,s],[-r,-l,n,s]]),
  [-7.89,-7.62,-20.14,-19.86],[-12,-10.98,-16.02,-14.02],[-10.72,-10.04,-15.58,-14.46],
  [-6.14,6.14,-16.33,-15.6],[-1.91,1.91,-13.04,-12.2],[-.39,.39,-13.75,-12.8],
  [11.91,12.09,-13.4,-10],[11.91,12.09,-22,-16.3]
]
const obstacles=[...backBlocks,...stageBlocks]
export function clubInside(x,z){
  const pad=.236
  const stage=x>=-12+pad&&x<=12&&z>=-22+pad&&z<=-10-pad
  const wing=x>=12&&x<32&&z>=-26&&z<=-6.8&&(
    x>=27.7||z<=-19.5||(x<=22&&z<=-11.7))
  if(!stage&&!wing)return false
  return !obstacles.some(([l,r,n,s])=>x>=l-pad&&x<=r+pad&&z>=n-pad&&z<=s+pad)
}
export const clubCrossing=(x,z)=>abs(x-29.9)<1.06&&z>=-7.36
export function clubLabel(x,z){
  if(x>=27.7)return 'Backstage'
  if(x>12)return z< -19.5?'Production':'Stage wing'
  if(z< -15.67||abs(x)>6.3)return 'Stage wing'
  return z< -12.78&&abs(x)<3.2&&!(x<-.3&&z> -15.1)?'DJ booth':'Main stage'
}
const allFaces=[...filmFaces,...feeds]
export function clubNearby({x,z,yaw,pitch=0,eye=2.81}){
  const a=-sin(yaw)*cos(pitch),b=-cos(yaw)*cos(pitch)
  function sees(cx,cy,cz,angle,width,height,limit){
    const f=sin(angle),g=cos(angle)
    const face=-a*f-b*g
    if(face<.42)return false
    const d=((x-cx)*f+(z-cz)*g)/face
    return d>0&&d<limit&&abs((x+a*d-cx)*g-(z+b*d-cz)*f)<=width*.5&&
      abs(eye+sin(pitch)*d-cy)<=height*.5
  }
  if(sees(29.9,2.48,-6.94,PI,2.18,2.43,1.91))return 10
  for(const [,cx,cy,cz,angle,w] of allFaces){
    if(sees(cx,cy,cz,angle,w,w*.5625,2.1))return 2
  }
  const d=hypot(x,z+12.64)
  if(d<2.13&&d>.1&&(-a*x-b*(z+12.64))>.65*d&&pitch<.15&&pitch>-1.42)return 2
  return -1
}
