import { makePose, plan, move } from '../studio/motion.mjs'

const {sin,cos,min,max,PI,abs,ceil,hypot}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=u=>u*u*(3-2*u)
export const isVenue=i=>i===1||i===2
export const cuts=[[],[
  ['Walk of Champions',.1],['Team entrance',4.55],['Locker room',6.95],['Tunnel',9.37],['Field',15.55]
],[
  ['Backstage',2.3],['DJ booth',6.74],['Main stage',8.77]
]]
export const gateZ=i=>i===1?-6.9:0

// Director's track. Seconds, x, z, yaw, pitch, lens height and roll. The
// pitch comes up before the tunnel exit, then eases out as the field opens.
export const tracks=[null,[
  [0,0,131,0,.145,1.67,0],
  [2.25,-.36,114,-.035,.175,1.6,-.009],
  [3.54,0,104.1,-.04,.12,1.58,0],
  [4.55,-.38,99,-1.18,.18,1.46,-.034],
  [5.86,0,94,.075,.02,1.56,.018],
  [6.95,1.06,88,1.21,.024,1.58,.023],
  [8.14,.44,82,.15,.018,1.44,-.01],
  [9.37,-.31,76,-.08,.04,1.5,0],
  [10.58,-.54,67.3,.013,.038,1.55,.008],
  [11.43,-1.99,62.3,.27,.193,1.59,.017],
  [12.35,-4.79,55.4,.44,.335,1.72,.01],
  [13.78,-6.9,47,-.23,.195,1.86,-.024],
  [15.55,-6.4,39.2,-.132,.145,1.68,0]
],[
  [0,0,28,0,.046,1.58,0],
  [1.32,-.35,22.5,-.14,.015,1.56,-.012],
  [2.3,-.84,19.7,-1.29,.025,1.46,-.035],
  [3.58,-.17,15.7,-.14,.053,1.54,.023],
  [4.45,-.38,12.12,.24,.05,1.55,.008],
  [5.65,-3.25,8.42,.05,.09,1.63,-.026],
  [6.74,-3.48,4.58,-.96,-.052,1.71,-.016],
  [7.7,-3.44,1.95,-.82,.056,1.77,-.008],
  [8.77,-3.31,-.51,-.149,.091,1.64,0]
]]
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

export function locationLabel(zone,z){
  if(zone===1)return z>104?'Walk of Champions':z>94?'Team entrance':z>80?'Home locker room':z>64?'Players’ tunnel':'Bryant-Denny Stadium'
  if(zone===2)return z>12?'Backstage':z>3?'DJ booth':'Main stage'
  return ''
}

export const monitors=[[-25.1,44],[25.1,44],[-25.1,-34],[25.1,-34]]
export const goalPosts=[-56.7,56.7]
function footballBounds(x,z){
  if(z>103.4&&z<105.4)return 2.28
  if(z>=105.4)return 4.02
  if(z>93.45&&z<94.7)return 2.39
  if(z>=94.7)return 5.83
  if(z>80.36)return 7.89
  if(z>61.63)return 2.72
  return min(29.58,10+Math.sqrt(max(0,24.2**2-max(0,abs(z)-40)**2)))
}
function inside(zone,x,z){
  if(zone===1){
    if(z>134.7||z< -61.56||abs(x)>footballBounds(x,z))return false
    if(goalPosts.some(p=>hypot(x,z-p)<.7))return false
    if(monitors.some(([mx,mz])=>abs(x-mx)<.84&&abs(z-mz)<1.49))return false
    return true
  }
  return z<=29.7&&z>=-.75&&abs(x)<=(z>11.64?1.99:9.53)&&
    !(abs(x)<2.48&&z>-.035&&z<3.48)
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
    if(aim(b,134.72-z,x,a,3.98))return 10
    for(const sign of [-1,1]){
      for(const panelZ of [96.9,101.1])
        if(aim(a*sign,6.35-sign*x,z-panelZ,b,1.85,2.16,.62,2.75))return 1
      if(aim(-b,z-80.12,x-5.75*sign,a,1.84)||aim(b,93.875-z,x-5.75*sign,a,1.84))return 1
    }
    for(const [mx,mz] of monitors)if(aim(a*Math.sign(mx),abs(mx)-.33-Math.sign(mx)*x,z-mz,b,1.19,2.16))return 1
  }else{
    if(aim(b,29.93-z,x,a,1.85))return 10
    if(aim(a,2.3-x,z-19.5,b,1.65,1.96,.62,2.73))return 2
    if(abs(z-1.46)<2.38&&hypot(x,z-1.46)<3.67&&(-a*x-b*(z-1.46))>1.7)return 2
  }
  return -1
}
export function crossing(zone,p){
  if(zone)return p.z>(zone===1?134.36:29.44)&&abs(p.x)<1.82?10:-1
  if(p.x<7.53)return -1
  return abs(p.z+6.9)<1.29?11:abs(p.z)<1.29?12:-1
}
