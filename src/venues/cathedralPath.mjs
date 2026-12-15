// Metres from the church's centreline. The lift has a 3.2 m through-car.
// The archive lines the right side of the entrance vestibule. Leave the
// middle aisle unobstructed from the lift all the way to the sanctuary.
const {abs,cos,sin,hypot}=Math
export const choirLift={front:22.67,back:25.87}
export const piers=[-4.9,.6,6.1,11.6,17.1,22.6]
export const pewRows=Array.from({length:6},(_,i)=>10.652+1.084*i)
const pewEnd=pewRows.at(-1)+.82
export const archive=[17.68,19.49,21.30].map((z,i)=>({
  x:i===1?3.38:3.25,z,y:1.55,yaw:-Math.PI/2+(1-i)*.14,w:1.58
}))

const start=[0,0,24.02,0,.01,1.56,0]
const end=[0,9.65,0,.262,1.56,0]
const arrival=[
  start,[.29,0,23.63,0,.009,1.57,0],[.7,0,22.14,-.23,.034,1.57,.002],
  [1.18,-.14,20.12,-.57,.074,1.61,.005],[1.94,-.29,15.01,-.07,.25,1.64,-.004],
  [2.84,-.17,11.21,.028,.31,1.58,-.003],[3.72,...end]
]
const track=[
  start,[.83,0,23.45,0,.012,1.56,0],[1.69,0,21.67,-.24,.068,1.58,0],
  [3.31,.18,20.12,-1.12,-.016,1.57,-.004],[4.61,.33,19.49,-Math.PI/2,-.047,1.56,0],
  [5.54,.17,18.85,-1.28,.014,1.57,.004],[7.16,-.15,17.74,-.17,.25,1.59,.002],
  [8.65,-.22,15.29,.015,.398,1.61,-.003],[10.47,-.11,12.52,.108,.177,1.56,-.006],
  [11.97,.08,10.49,.024,.148,1.58,0],[13.4,...end]
]
const cuts=[['Choir lift',.83],['Covecrest films',4.61],['Nave',8.65],['Rose window',13.4]]
function inside(x,z){
  const a=abs(x)
  if(z>choirLift.front-.51)return z<=choirLift.back-.30&&a<=1.09
  if(a>8.38||z<2.62)return false
  if(a>1.23&&a<4.05&&z>10.02&&z<pewEnd)return false
  if(piers.some(pz=>hypot(a-4.6,z-pz)<.94))return false
  if(x< -2.46&&x> -3.96&&z>3.24&&z<5.64)return false
  return !archive.some(s=>{
    const dx=x-s.x,dz=z-s.z
    const u=cos(s.yaw)*dx-sin(s.yaw)*dz,v=sin(s.yaw)*dx+cos(s.yaw)*dz
    return abs(u)<s.w/2+.35&&abs(v)<.49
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
    const h=panel.w*9/32,height=eye+sin(pitch)*t-panel.y
    if(t>0&&t<2.4&&abs((u+t*dx)*b-(v+t*dz)*a)<panel.w/2&&
      height<=h&&height>=-h-.34)return 6
  }
  return -1
}
function label(x,z){
  if(z>choirLift.front-.51)return 'Choir lift'
  if(x>.27&&x<4.1&&z>pewEnd)return 'Covecrest films'
  if(x< -1.3&&x> -4.4&&z<6.2)return 'Votive candles'
  return abs(x)>4.6?'Side aisle':z<10?'Rose window':'Nave'
}
export const cathedral={track,cuts,arrival,inside,crossing,nearby,label}
