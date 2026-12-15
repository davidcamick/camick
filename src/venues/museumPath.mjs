// Architecture, camera and hit planes are all measured in the same metre grid.
// Side displays and showcases alternate to leave an unbroken central aisle.
const {sin, cos, PI, abs}=Math

export const displayY=1.64
// x, z, yaw, width, centre height, film. The side bays lead to three
// matching projections framed together inside the velvet proscenium.
export const filmWalls=[
  [-3.20,14.6,PI/2,3.54,displayY,'dimes-baby'],
  [3.2,8.6,-PI/2,3.54,displayY,'gta-two-dimes'],
  [-.985,.20,0,1.8,2.73,'dimes-baby'],
  [.985,.20,0,1.8,2.73,'gta-two-dimes'],
  [0,.20,0,1.8,1.253,'byx-rush']
]
export const exhibits=[
  [2.05,14.6,-1.10],[-2.05,8.6,1.10],
  [-2.21,3.45,.84],[2.21,3.45,-.84]
]
export const museumTrack=[
  [0,-.10,18.43,-.12,.051,1.56,0],
  [1.67,.40,16.02,-.854,-.12,1.47,.012],
  [2.37,.61,15.38,-1.085,-.045,1.41,.005],
  [3.95,1.06,14.6,1.571,.036,1.56,-.008],
  [4.75,.61,13.72,1.801,.037,1.57,-.007],
  [6.34,-.43,10.67,.608,-.024,1.56,-.014],
  [7.14,-.39,9.39,1.069,-.046,1.49,.002],
  [8.98,-1.06,8.6,-1.571,.036,1.56,.008],
  [9.81,-.71,8.15,-1.716,.043,1.54,.012],
  [11.67,.31,7.39,-.361,-.018,1.54,.002],
  [12.72,.18,6.67,.082,.012,1.58,-.003],
  [14,0,6.,0,.025,1.57,0]
]
export const museumCuts=[['Film museum',.3],['Motion picture camera',2.37],
  ['Dimes Baby',3.95],['The slate',7.14],['GTA 6 in real life',8.98],['Film collection',14]]
export function museumLabel(x,z){
  if(z>16.8)return 'Film museum'
  if(z>11.6)return (x>1.32||(x>.27&&z>14.98))?'Motion picture camera':'Dimes Baby'
  if(z>6.35)return (x< -1.32||(x< -.2&&z>9.11))?'The slate':'GTA 6 in real life'
  if(z<5&&z>2&&abs(x)>1)return x<0?'Cinema optics':'Film reels'
  return 'Film collection'
}
export function museumInside(x,z){
  if(abs(x)>2.82||z<.575||z>19.13)return false
  if(z>18.85&&abs(x)>1.23)return false
  if(z<.86&&abs(x)>1.74)return false
  return exhibits.every(([cx,cz,a])=>{
    const localX=(x-cx)*cos(a)-(z-cz)*sin(a)
    const localZ=(z-cz)*cos(a)+(x-cx)*sin(a)
    const dx=Math.max(0,abs(localX)-.635),dz=Math.max(0,abs(localZ)-.445)
    return dx*dx+dz*dz>.285**2
  })
}
export const museumCrossing=(x,z)=>z>18.97&&abs(x)<1.16
export function museumNearby({x,z,yaw,pitch=0,eye=1.56}){
  const dx=-sin(yaw)*cos(pitch),dz=-cos(yaw)*cos(pitch)
  function lookingAt(cx,cz,a,width,cy,halfHeight){
    const nx=sin(a),nz=cos(a),cosine=-dx*nx-dz*nz
    if(cosine<.4)return false
    const d=((x-cx)*nx+(z-cz)*nz)/cosine
    return d>=0 && d<=2.31 && abs((x+d*dx-cx)*nz-(z+d*dz-cz)*nx)<=width/2 &&
      abs(eye+d*sin(pitch)-cy)<=halfHeight
  }
  if(lookingAt(0,19.35,PI,2.42,1.4,1.4))return 10
  return filmWalls.some(([x,z,a,w,y])=>{
    const h=w*9/32
    if(lookingAt(x,z,a,w,y,h))return true
    if(a===0)return lookingAt(x,z,a,w,y-h-.227,.141)
    return lookingAt(x,z,a,1.1,y-h-.26,.093) ||
      lookingAt(x,z,a,w,y+h+.37,.198)
  })?3:-1
}
