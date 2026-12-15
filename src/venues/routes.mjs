import { serves, inCar, onFloor, rideFrame, lobby } from '../studio/elevator.mjs'
import { homeViews, houseArea, seesTelescope } from '../studio/house.mjs'
import { makePose, plan, move } from '../studio/motion.mjs'

import { suiteTrack,suiteCuts,suiteInside,suiteCrossing,suiteLabel,suiteNearby } from './suitePath.mjs'
import { museumTrack,museumCuts,museumInside,museumCrossing,museumLabel,museumNearby } from './museumPath.mjs'
import { clubTrack, clubCuts, clubInside, clubCrossing, clubLabel, clubNearby } from '../dimes/backPath.mjs'

import { lab } from './labPath.mjs'
import { bedroom, throughDoor } from './bedroomPath.mjs'
import { cathedral } from './cathedralPath.mjs'
const suites = [lab, bedroom, cathedral]
export function studioExit(i) {
  if(i<=3)return {x:6.67,z:gateZ(i),yaw:PI/2,pitch:0}
  if(i===5)return {x:1.65,z:9.36,yaw:0,pitch:0}
  if(serves(i))return {x:lobby.x,z:8.45,yaw:0,pitch:0}
  const stand=makePose(i)
  return {...stand, yaw:stand.yaw-PI, pitch:0}
}

const {sin,cos,min,max,PI,abs,ceil,hypot}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=u=>u*u*(3-2*u)
export const isVenue=i=>i>=1&&i<=6
export const cuts=[[],suiteCuts,clubCuts,museumCuts,...suites.map(s=>s.cuts)]
export const gateZ=i=>(i-2)*6.9
export const tracks=[null,suiteTrack,clubTrack,museumTrack,...suites.map(s=>s.track)]
const keys=['x','z','yaw','pitch','eye','roll']
export const shot=(zone,t)=>sampleTrack(tracks[zone],t)
function sampleTrack(line,t,fromRest=false){
  let n=1
  while(n<line.length-1 && line[n][0]<t)n++
  const a=line[n-1],b=line[n],prev=line[max(0,n-2)],next=line[min(n+1,line.length-1)]
  const duration=b[0]-a[0],u=clamp((t-a[0])/duration,0,1)
  const out={}
  for(let j=1;j<=6;j++){
    const ma=fromRest&&n===1?0:duration*(b[j]-prev[j])/(b[0]-prev[0])
    const mb=n===line.length-1?0:duration*(next[j]-a[j])/(next[0]-a[0])
    out[keys[j-1]]=a[j]+(b[j]-a[j])*smooth(u)+u*(1-u)*((1-u)*ma-u*mb)
  }
  return out
}
export function endpoint(i,portrait){
  return isVenue(i)?shot(i,Infinity):makePose(i,portrait)
}

// The quick paths run from the first doorway to the same final view as the
// optional full tours. Times, position, yaw, pitch, eye height and bank.
// Keep the tangent pointing down the aisle even when a screen passes by.
const arrivals=[null,[
  [0,-.31,19.1,-.066,.032,1.56,-.007],
  [.52,.07,15.67,.052,.095,1.58,.008],
  [1.05,.23,11.65,.049,.103,1.56,.004],
  [1.57,-.09,8.89,-.01,.007,1.54,-.006],
  [2.13,-.32,6.47,-.13,-.038,1.59,-.009],
  [2.72,-.12,4.15,-.047,-.13,1.7,.005],
  [3.34,...suiteTrack.at(-1).slice(1)]
],[
  [0,29.90,-8.52,-.23,.032,2.81,0],
  [.49,29.74,-12.11,.10,.012,2.78,.017],
  [.90,28.64,-14.40,.51,-.028,2.82,.030],
  [1.29,25.58,-14.91,1.03,.006,2.86,.015],
  [1.85,20.09,-15.22,1.21,-.017,2.84,-.003],
  [2.50,12.57,-14.85,1.71,.025,2.79,-.003],
  [3.05,6.87,-14.71,1.96,.027,2.81,.019],
  [3.62,2.69,-14.52,2.35,-.103,2.98,.026],
  [4.17,.01,-14.77,3.04,-.093,3.1,.011],
  [4.68,...clubTrack.at(-1).slice(1)]
],[
  [0,0,18.85,.15,.034,1.60,0],
  [.40,.04,16.63,.22,.016,1.62,.005],
  [1.01,0,13.04,-.10,.001,1.59,-.008],
  [1.48,-.04,10.12,-.20,.014,1.55,-.004],
  [2.03,0,7.34,-.022,.033,1.55,.004],
  [2.55,...museumTrack.at(-1).slice(1)]
],...suites.map(s=>s.arrival)]

// On a phone, edge motion fills much more of the view. Keep the dolly
// close to the centreline and bank very little. Look into each bend early
// so the camera can turn at a steady pace instead of whipping around it.
const portraitArrivals=[null,[
  [0,-.08,19.10,-.014,.01,1.56,0],
  [.46,.01,14.60,.013,.037,1.57,.001],
  [.98,.10,9.53,.005,.015,1.58,.001],
  [1.42,.02,5.86,-.04,-.067,1.64,-.002],
  [1.84,-.037,3.52,-.018,-.152,1.73,0],
  [2.22,...suiteTrack.at(-1).slice(1)]
],[
  [0,29.90,-8.52,-.08,.028,2.81,0],
  [.41,29.65,-12.22,.31,.019,2.81,.005],
  [.79,28.19,-14.56,.83,.008,2.82,.008],
  [1.22,23.41,-14.98,1.32,.004,2.82,.004],
  [1.68,17.18,-14.95,1.57,.01,2.83,0],
  [2.10,11.31,-14.88,1.81,.014,2.84,.002],
  [2.52,5.83,-14.81,2.17,-.018,2.91,.005],
  [2.94,1.93,-14.81,2.66,-.044,3.05,.004],
  [3.28,.43,-15.04,3.03,-.038,3.18,.001],
  [3.61,...clubTrack.at(-1).slice(1)]
],[
  // Lead each side screen by a few metres to keep it inside the crop.
  [0,0,18.85,.545,.032,1.60,0],
  [.38,.02,17.26,.50,.022,1.60,.002],
  [.94,.01,13.92,-.122,.011,1.59,-.003],
  [1.38,-.02,10.98,-.451,.014,1.57,-.002],
  [1.98,0,7.05,-.108,.025,1.57,.001],
  [2.38,...museumTrack.at(-1).slice(1)]
],[
  lab.arrival[0],
  [.34,-.01,15.01,-.009,.04,1.56,0],
  [.87,-.12,11.52,-.048,.115,1.52,-.003],
  [1.46,-.19,7.64,.021,.168,1.57,.001],
  [2.06,...lab.arrival.at(-1).slice(1)]
],null,[
  // Look into the entrance bay while there is still enough distance to
  // see the films in portrait, then raise the view toward the vault.
  cathedral.arrival[0],
  [.28,0,22.86,-.23,.03,1.57,.001],
  [.56,-.04,20.99,-.46,.056,1.59,.002],
  [1.11,-.14,15.83,-.13,.17,1.62,-.002],
  [1.55,-.10,11.81,-.016,.26,1.59,-.001],
  [2.06,...cathedral.arrival.at(-1).slice(1)]
]]

// A short push out of the current view carries motion across the change of
// coordinate systems. Stay inside the collision hull even from a manual stop.
function depart(start,zone){
  const end={...start}
  advance(zone,end,-1.55*sin(start.yaw),-1.55*cos(start.yaw))
  if(crossing(zone,end)>0)return ()=>({...start})
  return u=>({...start,x:start.x+(end.x-start.x)*u*u,z:start.z+(end.z-start.z)*u*u})
}

function approach(start,dest,portrait,doorway){
  const path=plan(start,dest,portrait,doorway)
  const angle=(doorway||makePose(dest,portrait)).yaw-start.yaw
  const turn=Math.atan2(sin(angle),cos(angle))
  const travel=doorway?min(2.45,.57+path.lengthMetres*.098):min(2.65,path.duration*.74)
  const seconds=max(abs(turn)*(portrait&&doorway?1.16:.67),travel*(portrait?.81:1))
  function sample(t){
    const u=clamp(t/seconds,0,1),p={}
    path(u,p)
    const lift=sin(PI*u)**2
    if(portrait&&doorway){
      // The angle to the centre of the door changes very quickly in
      // the last metre. Ease the pan over the entire approach instead.
      p.yaw=start.yaw+turn*smooth(u*(1-u*(1-u)))
      p.pitch=start.pitch*(1-smooth(u))+.035*lift
      p.roll=-.004*Math.sign(turn)*lift
    }
    p.eye=1.56+((start.eye??1.56)-1.56)*(1-smooth(u))+(portrait?.04:.086)*lift
    p.roll=(p.roll||0)+(start.roll||0)*(1-smooth(u))
    return p
  }
  return {seconds,sample}
}

// A continuous arc into the same through-car used by first-person visitors.
// Only the incoming push from a different chapter needs a lens transition.
// The reversible shaft transfer itself happens entirely behind closed doors.
function liftFlight(start,zone,dest,portrait,fade,full=false) {
  const compact=portrait&&!full
  const line=full?tracks[dest]:compact?portraitArrivals[dest]:arrivals[dest]
  const departTime=zone?.38:0, exit=zone&&depart(start,zone)
  const boarding=zone?{x:lobby.x,z:5.66,yaw:PI,pitch:.097}:start
  const landing=sampleTrack(line,0)
  const seat=onFloor(0,inCar(dest,landing))
  const path=plan(boarding,dest,portrait,null,seat)
  const approach=zone?(full?2.15:compact?.89:1.04):Math.min(compact?2.38:2.67,Math.max(1.4,path.duration))
  const travel=full?2.86:compact?1.07:1.48, boarded=departTime+approach
  const reveal=boarded+travel,entryTime=full||compact?line.at(-1)[0]:2.91
  const duration=reveal+entryTime
  return {browsing:!full,duration,seam:departTime||null,boarded,reveal,
    sample(time,s){
      const t=clamp(time,0,duration)
      s.progress=t/duration
      s.shotTime=null
      s.cut=fade*(1-smooth(min(1,t/.2)))
      s.liftFrame=null
      if(t<departTime){
        s.zone=zone;s.pose=exit(t/departTime)
      }else if(t<boarded){
        s.zone=0
        const u=(t-departTime)/approach,p={}
        path(u,p)
        // Look down the car sooner than the push-in finishes.
        const aim=Math.atan2(sin(PI-boarding.yaw),cos(PI-boarding.yaw))
        p.yaw=boarding.yaw+aim*smooth(min(1,u*(compact?1:1.22)))
        p.eye=(boarding.eye??1.56)*(1-smooth(u))+landing.eye*smooth(u)
        s.pose=p
      }else if(t<reveal){
        const u=(t-boarded)/travel
        s.liftFrame=rideFrame(0,dest,u)
        s.zone=u<.5?0:dest
        s.pose={...(s.zone?landing:seat)}
        s.pose.pitch+=(compact?.04:.088)*sin(PI*u)**2
      }else{
        const u=clamp((t-reveal)/entryTime,0,1)
        s.zone=dest
        s.pose=sampleTrack(line,u*line.at(-1)[0],compact)
        s.shotTime=tracks[dest].at(-1)[0]-(duration-t)
      }
    }
  }
}

function bedroomFlight(start,zone,portrait,fade,full=false){
  const line=full?bedroom.track:bedroom.arrival
  const enter={...sampleTrack(line,0),z:8}
  const exit=zone&&depart(start,zone)
  const departTime=zone?.38:0,pre=zone?(full?1.93:1.08):null
  const boarding=zone?{x:1.65,z:6.26,yaw:PI,pitch:.056}:start
  // Turn to face the closed door before moving close enough to trigger it.
  // On phones the opening shot is already just three metres from the wall.
  const door=homeViews['room-door']
  const lineUp=!zone&&(abs(boarding.x-door.x)>.68||boarding.z<door.z||cos(boarding.yaw)>0)
  const turn=lineUp?plan(boarding,5,portrait,null,door):null
  const turnTime=turn?min(1.81,max(turn.duration,.575*Math.acos(-cos(boarding.yaw)))):0
  const aligned={...boarding}
  if(turn)turn(1,aligned)
  const path=plan(aligned,5,portrait,null,throughDoor(enter,true))
  const approach=pre??min(1.16,max(.25,path.lengthMetres*.48))
  const crossingTime=departTime+turnTime+approach
  const entryTime=portrait&&!full?1.6:line.at(-1)[0]
  const duration=crossingTime+(full?.4:.23)+entryTime
  return {duration,browsing:!full,seam:departTime||null,crossingTime,
    sample(time,s){
      const t=clamp(time,0,duration)
      s.progress=t/duration
      s.cut=fade*(1-smooth(min(1,t/.2)))
      s.shotTime=null
      if(t<departTime){s.zone=zone;s.pose=exit(t/departTime);return}
      if(t<turnTime){
        s.zone=0
        s.pose={}
        turn(t/turnTime,s.pose)
        return
      }
      if(t<crossingTime){
        s.zone=0
        // Keep a little forward momentum through the threshold.
        const u=clamp((t-departTime-turnTime)/approach,0,1),p={}
        const easeOut=min(1,Math.sqrt(2.24*approach/(3*max(.01,path.lengthMetres))))
        path(u+easeOut*((1-u)-Math.sqrt(1-u)),p)
        p.eye=(aligned.eye??1.56)*(1-smooth(u))+enter.eye*smooth(u)
        s.pose=p
      }else{
        s.zone=5
        const position=t-(duration-entryTime)
        s.shotTime=bedroom.track.at(-1)[0]-(duration-t)
        s.pose=position<0?{...enter,z:8+(line[0][2]-8)*(t-crossingTime)/(full?.4:.23)}:sampleTrack(line,position*line.at(-1)[0]/entryTime)
      }
    }
  }
}

export function browse(start,zone,dest,portrait,fade=0){
  if(dest===5)return bedroomFlight(start,zone,portrait,fade)
  if(serves(dest))return liftFlight(start,zone,dest,portrait,fade)
  const track=portrait?portraitArrivals[dest]:arrivals[dest]
  const outgoingZone=zone!==0
  const entering=!!track&&!outgoingZone
  const door=entering&&dest<=3?{x:7.47,z:gateZ(dest),yaw:-PI/2,pitch:0}:null
  // A studio-to-studio trip never changes scenes, including a long
  // move around the sign from one side of the room to the other.
  let studio
  if(!outgoingZone)studio=approach(start,dest,portrait,door)
  else if(!track){
    const entry=studioExit(zone)
    const end=endpoint(dest,portrait)
    entry.yaw=Math.atan2(entry.x-end.x,entry.z-end.z)
    studio=approach(entry,dest,portrait)
  }
  const exit=outgoingZone?depart(start,zone):null
  const seam=outgoingZone ? .38 : entering ? studio.seconds : null
  const duration=(outgoingZone?seam:0)+(studio?.seconds||0)+(track?.at(-1)[0]||0)
  function sample(time,s){
    const t=clamp(time,0,duration)
    s.progress=t/duration
    s.shotTime=null
    s.cut=fade*(1-smooth(min(1,t/.2)))
    if(exit&&t<seam){
      s.zone=zone
      s.pose=exit(t/seam)
    }else if(track&&t>=seam){
      s.zone=dest
      s.pose=sampleTrack(track,t-seam)
      s.shotTime=tracks[dest].at(-1)[0]-(duration-t)
    }else{
      s.zone=0
      s.pose=studio.sample(t-(exit?seam:0))
    }
  }
  return {duration,seam,sample,browsing:true}
}

// Run back along the same curve if the visitor changes direction before
// landing. Keep the underlying trip flat, even after many reversals.
export function reverseFlight(trip,elapsed){
  const path=trip.path||trip
  const time=clamp(elapsed,0,trip.duration)
  const start=(trip.start??0)+(trip.backwards?-time:time)
  const backwards=!trip.backwards
  const duration=max(.001,backwards?start:path.duration-start)
  const seam=path.seam==null?null:(path.seam-start)*(backwards?-1:1)
  return {path,start,backwards,duration,browsing:true,
    seam:seam>0&&seam<duration?seam:null,
    sample(t,s){
      const u=clamp(t/duration,0,1)
      path.sample(start+(backwards?-1:1)*duration*u,s)
      s.progress=u
      if(backwards)s.shotTime=null
    }
  }
}

// Approach a real doorway first. The short black interval is the only place
// where the coordinate system changes between the studio and each venue.
export function guide(start,zone,dest,portrait,replay=false){
  if(dest===5)return bedroomFlight(start,zone,portrait,0,true)
  if(serves(dest))return liftFlight(start,zone,dest,portrait,0,true)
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
      if(approach&&dest<=3){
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
  if(suites[zone-4])return suites[zone-4].label(x,z)
  if(zone===1)return suiteLabel(x,z)
  if(zone===3)return museumLabel(x,z)
  if(zone===2)return clubLabel(x,z)
  return houseArea(x,z)
}

function inside(zone,x,z){
  if(suites[zone-4])return suites[zone-4].inside(x,z)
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
export function nearby(zone,pose,tall=false){
  if(suites[zone-4])return suites[zone-4].nearby(pose)
  const {x,z,yaw,pitch}=pose
  const a=-sin(yaw)*cos(pitch),b=-cos(yaw)*cos(pitch)
  const aim=(normal,dist,along,rate,radius,reach=1.95,low=.42,high=3.2)=>{
    if(normal<.4||dist<-.035)return false
    const t=max(0,dist/normal),y=1.56+t*sin(pitch)
    return t<=reach&&abs(along+rate*t)<radius&&y>=low&&y<=high
  }
  if(!zone){
    if(houseArea(x,z))return seesTelescope({x,z,yaw,pitch})?9:-1
    if(aim(-b,z+3.39,x,a,3.62))return 0
    const nx=sin(1.4),nz=cos(1.4)
    if(aim(-a*nx-b*nz,(x+4.06)*nx+(z-.07)*nz,(x+4.06)*nz-(z-.07)*nx,a*nz-b*nx,1.15,2.27,tall ? .54 : .72,tall ? 2.9 : 2.41))return 7
    if(aim(b,11.19-z,x-1.65,a,.98,3.6,0,3))return 15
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
  if(suites[zone-4])return suites[zone-4].crossing(p.x,p.z)?10:-1
  if(zone===2)return clubCrossing(p.x,p.z)?10:-1
  if(zone===1)return suiteCrossing(p.x,p.z)?10:-1
  if(zone===3)return museumCrossing(p.x,p.z)?10:-1
  if(Math.abs(p.x-1.65)<.705&&p.z>=11.19&&p.z<11.44)return 15
  if(p.x<7.53)return -1
  return abs(p.z+6.9)<1.29?11:abs(p.z)<1.29?12:abs(p.z-6.9)<1.29?13:-1
}

// Once a chapter settles, scrolling back should still rewind its entrance.
// Reconstruct the forward curve so both directions share the same seam.
export function rewind(zone,dest,portrait){
  const trip=browse(endpoint(dest,portrait),isVenue(dest)?dest:0,zone,portrait)
  return reverseFlight(trip,trip.duration)
}

// Only offer the collection at the natural viewing point. A walk down a
// corridor, past a print or into a green room must never open a modal.
export function atCollection(zone,p){
  if(!isVenue(zone))return false
  const end=endpoint(zone)
  const near=hypot(p.x-end.x,p.z-end.z)<[0,2.5,2.8,2.2,2.5,1.56,2.7][zone]
  return near&&cos(p.yaw-end.yaw)>.46
}
