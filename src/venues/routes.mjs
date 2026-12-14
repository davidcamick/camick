import { makePose, plan, move } from '../studio/motion.mjs'

import { suiteTrack,suiteCuts,suiteInside,suiteCrossing,suiteLabel,suiteNearby } from './suitePath.mjs'
import { museumTrack,museumCuts,museumInside,museumCrossing,museumLabel,museumNearby } from './museumPath.mjs'
import { clubTrack, clubCuts, clubInside, clubCrossing, clubLabel, clubNearby } from '../dimes/backPath.mjs'

const {sin,cos,min,max,PI,abs,ceil,hypot}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=u=>u*u*(3-2*u)
export const isVenue=i=>i===1||i===2||i===3
export const cuts=[[],suiteCuts,clubCuts,museumCuts]
export const gateZ=i=>(i-2)*6.9
export const tracks=[null,suiteTrack,clubTrack,museumTrack]
const keys=['x','z','yaw','pitch','eye','roll']
export function shot(zone,t){
  const line=tracks[zone]
  let n=1
  while(n<line.length-1 && line[n][0]<t)n++
  const a=line[n-1],b=line[n],prev=line[max(0,n-2)],next=line[min(n+1,line.length-1)]
  const duration=b[0]-a[0],u=clamp((t-a[0])/duration,0,1)
  const out={}
  for(let j=1;j<=6;j++){
    const ma=duration*(b[j]-prev[j])/(b[0]-prev[0])
    const mb=n===line.length-1?0:duration*(next[j]-a[j])/(next[0]-a[0])
    out[keys[j-1]]=a[j]+(b[j]-a[j])*smooth(u)+u*(1-u)*((1-u)*ma-u*mb)
  }
  return out
}
export function endpoint(i,portrait){
  return isVenue(i)?shot(i,Infinity):makePose(i,portrait)
}

// Approach a real doorway first. The short black interval is the only place
// where the coordinate system changes between the studio and each venue.
export function guide(start,zone,dest,portrait,replay=false){
  const visiting=isVenue(dest)
  const approach=!zone&&!replay?plan(start,dest,portrait):null
  const pre=approach?.duration||0
  const through=visiting&&approach?1.25:zone?.43:0
  const switchAt=pre+through
  const duration=switchAt+(visiting?tracks[dest].at(-1)[0]:zone?.45:0)
  const before={...start}, stop=makePose(dest,portrait)
  function sample(time,s){
    const t=clamp(time,0,duration)
    s.cut=0
    if(t<pre){
      s.zone=0;s.pose={...before};approach(t/pre,s.pose)
    }else if(t<switchAt){
      const u=(t-pre)/through
      s.cut=smooth(clamp(approach?(u-.73)/.27:u,0,1))
      if(approach){
        const k=u*u
        s.pose={x:stop.x+(7.83-stop.x)*k,z:stop.z+(gateZ(dest)-stop.z)*k,
          yaw:stop.yaw+(-PI/2-stop.yaw)*k,pitch:stop.pitch*(1-k)}
      }
    }else{
      s.zone=visiting?dest:0
      s.cut=(zone||visiting)?1-smooth(clamp((t-switchAt)/.4,0,1)):0
      s.pose=endpoint(dest,portrait)
      if(visiting){
        s.shotTime=t-switchAt
        s.pose=shot(dest,s.shotTime)
      }
    }
    s.progress=t/duration
  }
  return {duration,sample}
}

export function locationLabel(zone,z,x=0){
  if(zone===1)return suiteLabel(x,z)
  if(zone===3)return museumLabel(x,z)
  if(zone===2)return clubLabel(x,z)
  return ''
}

function inside(zone,x,z){
  if(zone===1)return suiteInside(x,z)
  if(zone===3)return museumInside(x,z)
  return clubInside(x,z)
}
// Advance short steps on each axis, preserving tangential velocity at a wall.
export function advance(zone,p,dx,dz){
  if(!zone)return move(p,dx,dz)
  const n=max(1,ceil(hypot(dx,dz)/.09))
  for(let i=0;i<n;i++){
    if(inside(zone,p.x+dx/n,p.z))p.x+=dx/n
    if(inside(zone,p.x,p.z+dz/n))p.z+=dz/n
  }
}

// For a close interaction the crosshair has to intersect the actual face
// at eye height. Distances are measured along the sightline in metres.
export function nearby(zone,{x,z,yaw,pitch},tall=false){
  const a=-sin(yaw)*cos(pitch),b=-cos(yaw)*cos(pitch)
  const aim=(normal,dist,along,rate,radius,reach=1.95,low=.42,high=3.2)=>{
    if(normal<.4||dist<-.035)return false
    const t=max(0,dist/normal),y=1.56+t*sin(pitch)
    return t<=reach&&abs(along+rate*t)<radius&&y>=low&&y<=high
  }
  if(!zone){
    if(aim(-b,z+3.39,x,a,3.62))return 0
    const nx=sin(1.4),nz=cos(1.4)
    if(aim(-a*nx-b*nz,(x+4.06)*nx+(z-.07)*nz,(x+4.06)*nz-(z-.07)*nx,a*nz-b*nx,1.15,2.27,tall ? .54 : .72,tall ? 2.9 : 2.41))return 7
    if(aim(b,-4.04-z,x,a,2.85))return 6
    if(aim(-b,z+10.19,x,a,1.55,2.42))return 4
    if(aim(b,10.9-z,x+2,a,2.16))return 5
    for(const i of [1,2,3]){
      if(aim(a,7.95-x,z-gateZ(i),b,1.44,1.7))return i+10
      if(aim(a,7.88-x,z-gateZ(i),b,3.02))return i
    }
  }else if(zone===1)return suiteNearby({x,z,yaw,pitch})
  else if(zone===3)return museumNearby({x,z,yaw,pitch})
  else return clubNearby({x,z,yaw,pitch})
  return -1
}
export function crossing(zone,p){
  if(zone===2)return clubCrossing(p.x,p.z)?10:-1
  if(zone===1)return suiteCrossing(p.x,p.z)?10:-1
  if(zone===3)return museumCrossing(p.x,p.z)?10:-1
  if(p.x<7.53)return -1
  return abs(p.z+6.9)<1.29?11:abs(p.z)<1.29?12:abs(p.z-6.9)<1.29?13:-1
}
