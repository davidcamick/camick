// Metres from the church's centreline. The lift has a 3.2 m through-car.
// The archive sits on the right, beyond the last row of pews.
const {abs,cos,sin,hypot}=Math
export const choirLift={front:22.67,back:25.87}
export const piers=[-4.9,.6,6.1,11.6,17.1,22.6]
export const archive=[4.18,6.57,8.96].map(z=>({x:3.25,z,y:1.55,yaw:-1.35,w:1.94}))

const start=[0,0,24.02,0,.01,1.56,0]
const end=[0,9.65,0,.262,1.56,0]
const arrival=[
  start,[.29,0,23.63,0,.009,1.57,0],[.7,0,22.14,0,.047,1.57,.002],
  [1.36,-.14,18.04,-.021,.31,1.61,.007],[2.16,-.29,13.92,-.19,.18,1.64,-.009],
  [2.84,-.17,11.21,-.37,.104,1.58,-.006],[3.72,...end]
]
const track=[
  start,[.83,0,23.45,0,.012,1.56,0],[1.69,0,21.67,0,.068,1.58,0],
  [3.6,.29,17.5,.112,.39,1.61,-.008],[5.2,.08,13.27,-.08,.214,1.59,.002],
  [6.94,-.42,10.4,-.46,.041,1.58,.007],[8.8,-.24,7.93,-1.17,-.026,1.56,.002],
  [9.9,.18,7,-1.39,-.041,1.56,0],[11.1,.31,7.55,-.82,.122,1.6,-.01],
  [12.26,.19,8.77,-.135,.33,1.57,-.005],[13.4,...end]
]
const cuts=[['Choir lift',.83],['Nave',3.6],['Covecrest films',9.9],['Rose window',13.4]]
function inside(x,z){
  const a=abs(x)
  if(z>choirLift.front-.51)return z<=choirLift.back-.30&&a<=1.09
  if(a>8.38||z<2.62)return false
  if(a>1.23&&a<4.05&&z>10.02&&z<20.96)return false
  if(piers.some(pz=>hypot(a-4.6,z-pz)<.94))return false
  if(x< -2.46&&x> -3.96&&z>3.24&&z<5.64)return false
  return !archive.some(s=>{
    const dx=x-s.x,dz=z-s.z
    const u=cos(s.yaw)*dx-sin(s.yaw)*dz,v=sin(s.yaw)*dx+cos(s.yaw)*dz
    return abs(u)<1.32&&abs(v)<.49
  })
}
const crossing=(x,z)=>abs(x)<1.05&&z>choirLift.back-.55
function nearby({x,z,yaw,pitch=0,eye=1.56}){
  const dx=-sin(yaw)*cos(pitch),dz=-cos(yaw)*cos(pitch)
  if(dz>.52){
    const t=(choirLift.back-.07-z)/dz
    if(t>=0&&t<=2.4&&abs(x+t*dx)<1.29&&abs(eye+t*sin(pitch)-1.35)<1.335)return 10
  }
  for(const panel of archive){
    const a=sin(panel.yaw),b=cos(panel.yaw),angle=-(dx*a+dz*b)
    if(angle<.36)continue
    const u=x-panel.x,v=z-panel.z,t=(u*a+v*b)/angle
    if(t>0&&t<2.4&&abs((u+t*dx)*b-(v+t*dz)*a)<1.04&&
      abs(eye+sin(pitch)*t-panel.y+.14)<.72)return 6
  }
  return -1
}
function label(x,z){
  if(z>choirLift.front-.51)return 'Choir lift'
  if(x>1&&x<4.1&&z<10)return 'Covecrest films'
  if(x< -1.3&&x> -4.4&&z<6.2)return 'Votive candles'
  return abs(x)>4.6?'Side aisle':z<10?'Rose window':'Nave'
}
export const cathedral={track,cuts,arrival,inside,crossing,nearby,label}
