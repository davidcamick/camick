import { makePose, plan, move } from '../studio/motion.mjs'

import { clubTrack, clubCuts, clubInside, clubCrossing, clubLabel, clubNearby } from '../dimes/backPath.mjs'

const {sin,cos,min,max,PI,abs,ceil,hypot}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=u=>u*u*(3-2*u)
export const isVenue=i=>i===1||i===2
export const cuts=[[],[
  ['Walk of Champions',2.5],['Hype tunnel',7.98],['Team entrance',10.83],
  ['Locker room',15.63],['Tunnel',21.62],['Field',27.8]
],clubCuts]
export const gateZ=i=>i===1?-6.9:0

// Director's track. Seconds, x, z, yaw, pitch, lens height and roll. The
// pitch comes up before the tunnel exit, then eases out as the field opens.
export const tracks=[null,[
  [0,.22,214.2,.004,.066,1.62,.002],
  [2.5,-.24,181.2,-.038,.104,1.75,-.006],
  [4.61,.21,147,.055,.185,1.63,.012],
  [5.89,0,131.7,0,.176,1.59,0],
  [6.75,-.12,124.86,.03,.042,1.61,.006],
  [7.98,.51,115.55,.178,.066,1.54,.013],
  [9.19,0,106.7,.013,.077,1.62,-.008],
  [10.05,-.04,101.65,-.41,.263,1.56,-.019],
  [10.83,-.25,99.14,-1.256,.223,1.5,-.013],
  [12.18,.4,94.37,-.031,.04,1.6,.008],
  [13.03,-.21,89.24,.52,.018,1.55,.016],
  [13.77,-2.85,87.21,1.35,.056,1.54,.005],
  [14.66,-7.83,87,1.633,.062,1.58,.012],
  [15.63,-12.65,87,1.72,.01,1.55,.002],
  [16.41,-13.42,87.27,.69,-.035,1.61,-.011],
  [17.56,-8.02,87,-.89,.022,1.62,-.017],
  [18.45,-3.01,86.8,-1.27,.056,1.54,-.009],
  [19.48,-.1,83.77,-.07,.16,1.49,.014],
  [20.49,.09,79,.014,.128,1.55,.006],
  [21.62,-.31,73.66,-.08,.075,1.5,0],
  [22.94,-.54,66.3,.013,.038,1.55,.008],
  [23.63,-1.99,62.3,.27,.193,1.59,.017],
  [24.61,-4.79,55.4,.44,.335,1.72,.01],
  [26.02,-6.9,47,-.23,.195,1.86,-.024],
  [27.8,-6.4,39.2,-.132,.145,1.68,0]
],clubTrack]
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
  if(zone===1)return z>126?'Walk of Champions':z>104?'Hype tunnel':z>94?'Team entrance':z>80?'Home locker room':z>64?'Players’ tunnel':'Bryant-Denny Stadium'
  if(zone===2)return clubLabel(x,z)
  return ''
}

export const monitors=[[-25.1,44],[25.1,44],[-25.1,-34],[25.1,-34]]
export const goalPosts=[-56.7,56.7]
function footballBounds(x,z){
  if(z>=127.4)return 4.02
  if(z>103.4)return 2.26
  if(z>93.45&&z<94.7)return 2.39
  if(z>=94.7)return 5.83
  if(z>80.36)return z>=85.55&&z<=88.45?18.56:5.89
  if(z>78.56)return 2.42
  if(z>61.63)return 2.72
  return min(29.58,10+Math.sqrt(max(0,24.2**2-max(0,abs(z)-40)**2)))
}
function inside(zone,x,z){
  if(zone===1){
    if(z>217.4||z< -61.56)return false
    const wing=abs(x)>7.8&&abs(x)<=18.56&&z>=81.32&&z<=92.68
    if(!wing&&abs(x)>footballBounds(x,z))return false
    if(goalPosts.some(p=>hypot(x,z-p)<.7))return false
    if(monitors.some(([mx,mz])=>abs(x-mx)<.84&&abs(z-mz)<1.49))return false
    return true
  }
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
    if(aim(a,7.93-x,z-6.9,b,2.96))return 3
    for(const i of [1,2]){
      if(aim(a,7.95-x,z-gateZ(i),b,1.44,1.7))return i+10
      if(aim(a,7.88-x,z-gateZ(i),b,3.02))return i
    }
  }else if(zone===1){
    if(aim(b,217.45-z,x,a,3.98))return 10
    for(const sign of [-1,1]){
      for(const panelZ of [96.9,101.1])
        if(aim(a*sign,6.35-sign*x,z-panelZ,b,1.35,2.16,.89,2.41))return 1
      if(aim(-b,z-80.18,x-4.55*sign,a,.72)||aim(b,93.82-z,x-4.55*sign,a,.72))return 1
    }
    for(const [mx,mz] of monitors)if(aim(a*Math.sign(mx),abs(mx)-.33-Math.sign(mx)*x,z-mz,b,1.19,2.16))return 1
  }else return clubNearby({x,z,yaw,pitch})
  return -1
}
export function crossing(zone,p){
  if(zone===2)return clubCrossing(p.x,p.z)?10:-1
  if(zone===1)return p.z>217.09&&abs(p.x)<1.82?10:-1
  if(p.x<7.53)return -1
  return abs(p.z+6.9)<1.29?11:abs(p.z)<1.29?12:-1
}
