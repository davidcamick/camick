// The field uses metres, north is +Z. Alabama drives south, left-to-right
// as seen from the home suite. This is a fictional, repeating two-minute drill.
export const yard=.9144, goal=50*yard, cycle=42, touchdown=26.4
const {min,max,floor,hypot}=Math
const clamp=x=>min(1,max(0,x))
export function driveTime(t){return Math.round((t-cycle*floor(t/cycle))*1e9)/1e9%cycle}
export function ease(t,a,b){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))

// Snap, exchange/release, catch, whistle, return to the next line.
// Each spot is the previous play's finish, including its lateral position.
export const plays=[
  {x:-3,z:28*yard,snap:1,release:1.98,catch:1.98,target:6,end:4.15,spot:6.54,
    label:'INSIDE ZONE',result:'6 YD RUN',down:'1ST & 10'},
  {x:1,z:22*yard,snap:9.2,release:10.92,catch:12,target:10,end:13.06,spot:16.76,
    label:'QUICK SLANT',result:'14 YD GAIN',down:'2ND & 4'},
  {x:3,z:8*yard,snap:19.15,release:21.7,catch:24.28,target:9,end:touchdown,spot:41.08,
    label:'DEEP POST',result:'58 YD TD',down:'1ST & 10'}
]
export function playIndex(t){return t<plays[0].spot?0:t<plays[1].spot?1:2}
export function gameState(seconds){
  const t=driveTime(seconds), p=plays[playIndex(t)]
  // Game clock stops at the chains after the conversion and at the TD.
  const tick=min(t,plays[1].end)+max(0,min(t,touchdown)-plays[2].snap)
  const display=107-floor(tick), scored=t>=touchdown
  const cheer=.09+.34*pulse(t,2.1,4.16,4.64,6.54)+.54*pulse(t,10.88,12.5,13.4,16.8)
    +.27*pulse(t,21.62,24.17,24.39,25.47)+.49*pulse(t,24.27,25.4,26.1,26.8)
    +.91*pulse(t,26.1,26.62,29.61,40.96)
  const focus=frameDrive(t,p)
  return {
    focusX:focus.x,focusY:focus.y,focusZ:focus.z,
    bama:scored?30:24,tennessee:17,clock:floor(display/60)+':'+String(display%60).padStart(2,'0'),
    down:scored?'TOUCHDOWN':p.down,play:t>=p.end?p.result:p.label,
    cheer:clamp(cheer),tdAge:scored?t-touchdown:-1
  }
}

// Interpolate the athletes between measured route landmarks. The tangent
// is zero on holds and direction changes. Limiting it to both neighbouring
// slopes keeps cuts in bounds even when the spacing of keys is uneven.
function velocity(a,b,c,k){
  if(!a||!c)return 0
  const v=(b[k]-a[k])/(b[0]-a[0]), w=(c[k]-b[k])/(c[0]-b[0])
  return v*w<=0?0:2*v*w/(v+w)
}
function curve(a,b,c,d,u,dt,k){
  const v=velocity(a,b,c,k), w=velocity(b,c,d,k)
  return b[k]+(c[k]-b[k])*u*u*(3-2*u)+u*(1-u)*dt*((1-u)*v-u*w)
}
export function sample(path,t){
  let j=1
  while(j<path.length-1&&path[j][0]<t)j++
  const a=path[j-2],b=path[j-1],c=path[j],d=path[j+1],dt=c[0]-b[0],u=clamp((t-b[0])/dt)
  return {x:curve(a,b,c,d,u,dt,1),z:curve(a,b,c,d,u,dt,2)}
}

function makeRoutes(){
  const paths=Array.from({length:29},()=>[])
  // For each snap, route keys are [seconds, lateral coordinate, gain in metres].
  // The offensive units and coverage packages re-form without a cut in the scene.
  function routes(index){
    const {x,z}=plays[index]
    const anchor=[0,8.55,18.4][index]
    return (i,...keys)=>{
      const [,side,gain]=keys[0]
      paths[i].push([anchor,x+side,z-gain])
      for(const [time,lateral,distance] of keys)paths[i].push([time,x+lateral,z-distance])
    }
  }
  const first=routes(0),second=routes(1),third=routes(2)
  const gain1=6*yard,gain2=14*yard
  // Pair guards and tackles with rushing defenders. Widen the right-side
  // A gap on the handoff and arc both tackles back into the passing pocket.
  for(let i=0;i<5;i++)for(const away of [false,true]){
    const n=i+(away?11:0),u=i-2,x=u*1.55,d=away?.93:-.84,sign=away?1:-1,gap=sign*.52
    const seam=[-4.13,-2.62,-.94,2.6,4.45][i]
    first(n,[1,x,d],[1.46,x*.65+seam*.35,gap+.15],[2.3,seam,gap+.86],
      [3.55,seam+.33,gap+1.37],[4.6,seam+.86,gap+2.12],[5.4,seam+1.15,gap*1.46+2.58])
    for(const [idx,pass] of [[1,second],[2,third]]){
      const t=plays[idx].snap,j=Math.abs(u)
      const chase=idx===2&&away&&i===4
      pass(n,[t,x,d],[t+.48,x*1.08,gap-.58-j*.23],
        [t+1.42,x*1.26,gap-1.18-j*j*.4],
        [t+2.51,x*1.36+sign*.11-(chase?.72:0),gap-1.62-j*j*.56],
        [t+3.5,chase?2.65:x*1.42+sign*.24,chase?-6.35:gap-1.86-j*j*.62],
        [t+4.46,chase?3.2:x*1.61+sign*.12,chase?-6.82:gap*1.82-1.51-j*j*.52])
      if(idx===2){
        paths[n].push([26.69,3+x*1.98+sign*.45-(chase?2.53:0),6.24+u*u+sign*-1.6],
          [30.74,2+x*2.38+sign*.9,-2.2+u+sign*-3.6])
      }
    }
  }

  // Inside zone. The back crosses the quarterback, cuts upfield between
  // guard and centre, then meets the Mike linebacker and pursuit.
  first(5,[1,0,-5.14],[1.42,.05,-5.65],[1.98,.39,-5.4],[2.61,1.16,-5.21],[4.6,-2.7,-4.48],[5.46,-2.51,-4.35])
  first(6,[1,-1.8,-5.93],[1.52,-.65,-5.03],[1.98,1.08,-4.91],[2.53,1.2,-2.04],[3.24,1.58,1.68],[3.84,3.42,4.85],[4.15,4,gain1],[5.35,4,gain1],[6.45,3.69,4.16])
  first(7,[1,-8.4,-1.55],[1.93,-8.2,2.2],[3.4,-7.81,7.57],[4.6,-6.9,8.48],[5.61,-6.52,8])
  first(8,[1,-15.7,-.4],[2.13,-15.37,4.09],[4.31,-13.3,12.61],[5.32,-13.05,13.34])
  first(9,[1,20.3,-.58],[2.71,17,5.39],[4.66,14.91,9.85],[5.44,14.57,10.39])
  first(10,[1,6.42,-1.54],[2,6.57,1.18],[3.14,6.92,3.39],[4.5,7.65,4.15],[5.36,8.42,4.3])

  first(16,[1,-3.91,4.86],[2,-3.13,4.84],[3.29,-.27,4.43],[4.62,2.53,5.03],[5.33,2.07,5.4])
  first(17,[1,4.35,4.71],[2.63,3.5,5.55],[3.62,3.15,5.18],[4.15,4.29,6.21],[5.54,4.77,6.75])
  first(18,[1,-8.08,3.52],[2.88,-7.89,7.89],[4.6,-6.74,9.42],[5.32,-6.11,9.69])
  first(19,[1,-15.82,4.2],[2.2,-14.51,7.31],[4.32,-12.53,13.51],[5.58,-12,13.91])
  first(20,[1,19,4.4],[2.87,16.11,8.61],[4.34,13.62,10.42],[5.59,12.01,10.77])
  first(21,[1,1.43,11.58],[2,2.78,12.19],[3.17,3.91,10.36],[4.2,5.01,6.6],[5.36,5.81,7.19])

  // Short slant underneath the boundary receiver's clear-out route.
  second(5,[9.2,0,-5.17],[9.62,-.08,-5.68],[10.41,-.34,-7.29],[10.92,-.18,-6.97],[11.61,.35,-6.25],[13.94,.48,-5.32])
  second(6,[9.2,-1.81,-5.69],[10.59,-5.53,-4.96],[11.89,-9.16,-1.81],[13.68,-12.51,.17])
  second(7,[9.2,-9.06,-1.62],[10.91,-8.92,5.01],[11.7,-8.97,8.17],[13.46,-16.19,9.66])
  second(8,[9.2,-18.49,-.48],[10.98,-17.84,6.23],[13.56,-8.28,16.25],[14.12,-7.61,16.68])
  second(9,[9.2,15.94,-.47],[10.89,15.67,7.73],[13.46,16.45,20.67],[14.68,15.79,22.46])
  second(10,[9.2,9.66,-1.81],[10.17,9.93,1.17],[10.92,9.18,4.37],[12,5.11,8.51],[12.75,2.45,11.91],[13.06,2,gain2],[14.22,2,gain2],[15.22,4.47,11.38])
  second(16,[9.2,-3.94,4.15],[10.52,-4,5.57],[12.25,-3.87,6.97],[13.46,.57,11.98],[14.76,.15,13.6])
  second(17,[9.2,4.16,4.5],[10.42,5,6.32],[11.33,5.97,5.61],[12,6.61,6.93],[13.25,2.83,12.27],[14.58,3.73,12.67])
  second(18,[9.2,-9.16,3.73],[10.95,-9.53,8.93],[12.55,-12.72,11.22],[13.97,-13.18,11.62])
  second(19,[9.2,-18,3.24],[11.31,-16.64,10.44],[13.79,-7.14,17.32],[14.59,-6.03,17.48])
  second(20,[9.2,15,4.31],[10.97,14.06,10.7],[13.66,14.37,21.81],[14.39,13.83,22.3])
  second(21,[9.2,2.18,12.27],[10.99,1.07,15.47],[12,1.13,14.8],[13.06,2.11,13.51],[14.31,2.62,14.01],[15.1,1.64,14.82])

  // Third snap. Split the safety with the inside seam, then a long throw
  // to the near-side receiver. A diving corner misses the outside shoulder.
  third(5,[19.15,0,-5.18],[19.59,.08,-5.74],[20.79,-.74,-8.12],[21.7,-.52,-7.51],[22.46,-.03,-6.8],[24.38,.57,-6.73],[26.61,1.14,-4.53],[29.57,2.38,1.8])
  third(6,[19.15,-1.81,-5.69],[20.29,-4.64,-5.75],[21.75,-5.62,-5.27],[23.63,-9.73,-.78],[26.31,-12.68,2.91],[29.74,-8.16,7.77])
  third(7,[19.15,-10.1,-1.68],[20.57,-9.55,4.27],[22.25,-7.29,15.72],[24.11,.44,20.36],[26.43,5.81,22.18],[29.81,7.45,27.21])
  third(8,[19.15,-18.73,-.48],[20.68,-18.44,5.77],[23.34,-16.11,23.68],[24.87,-12.26,33.17],[26.46,-7.92,37.11],[29.78,-3.32,38.52])
  third(9,[19.15,14.34,-.47],[20.27,14.08,3.42],[21.69,14.49,13.95],[23.14,15.2,26.06],[24.28,14.54,35.5],[25.39,12.81,44.91],[touchdown,11.31,58*yard],[27.26,10.56,58.48],[28.56,9.86,59.68],[29.75,9,59.44],[30.87,8.41,58.54])
  third(10,[19.15,7.31,-1.59],[20.46,7.1,3.37],[22.72,3.92,19.34],[24.46,4.27,31.71],[26.42,7.52,45.78],[28.18,8.22,56.28],[29.37,8.42,58.36],[30.81,7.91,56.56])
  third(16,[19.15,-4.82,4.59],[21.31,-5.51,7.54],[23.45,-4.1,18.52],[25.99,.28,22.9],[29.28,-.96,25.51])
  third(17,[19.15,3.55,4.39],[21.39,3.76,12],[22.79,2.55,18.93],[24.48,1.94,29.64],[27.41,4.18,39.78],[29.6,2.63,40.42])
  third(18,[19.15,-9.71,4.71],[21.5,-9.35,13.49],[23.28,-4.38,20.78],[26.58,3.76,23.38],[29.33,4.29,26.9])
  third(19,[19.15,-18,4.71],[21.57,-16.26,14.21],[23.6,-14.26,27.44],[25.03,-10.76,34.71],[27.48,-5.08,39.2],[29.68,-5.38,39.84])
  third(20,[19.15,13.61,3.91],[20.62,12.92,7.69],[22.69,13.95,22.97],[24.28,13.42,34.83],[25.06,12.86,40.94],[25.66,12.23,43.09],[26.83,12.22,43.35],[29.19,12.78,43.09])
  third(21,[19.15,1.06,12.19],[21.6,1.11,19.8],[23.1,3.7,28.44],[24.3,7.74,35.69],[25.6,10.44,45.12],[26.49,10.41,51.58],[27.87,11.91,54.98],[29.29,12.33,54.77])

  // The wings trail the spot, deep judges cover the goal line. Each
  // official has an independent path and the white cap trails the pocket.
  for(let i=22;i<29;i++){
    const side=i%2?1:-1
    for(const [idx,p] of plays.entries()){
      const wing=i<24, deep=i<26, back=i===26, referee=i===28
      const x=wing?23.11*side:deep?21.08*side:back?-1:referee?-5.81:8.73
      const end=idx===2?-goal:plays[idx+1].z
      const initial=p.z-(wing?0:deep?17:back?21:referee?-12:9)
      const final=wing?end:deep?max(-goal,end-14):back?max(-goal-7,end-17):referee?p.z+10:end-6
      const at=[0,8.68,18.62][idx], offset=referee||back?p.x*.68:0
      paths[i].push([at,x+offset,initial],[p.snap,x+offset,initial])
      if(idx===2){
        if(wing)paths[i].push([22.16,x,p.z-8.91],[26.77,x,-32.5],[29.36,x,-42.71])
        else if(deep)paths[i].push([22.86,x,-29.68],[26.23,x,-goal],[28.95,x,-goal])
        else if(back)paths[i].push([23.27,-2.22,-32.19],[26.5,3.58,final],[29.34,5.43,final])
        else paths[i].push([26.47,x+offset,referee?final:-23.41],[30.17,x,referee?10:-25.14])
      }else {
        paths[i].push([p.end,x+offset,final],[p.end+.43,x+offset,final])
      }
    }
  }
  // After the celebration each runner gets a separate return lane. They
  // turn and jog back in formation instead of teleporting between repeats.
  paths.forEach((path,i)=>{
    const [,x,z]=path.at(-1),[,xx,zz]=path[0]
    const span=hypot(xx-x,zz-z),end=41.6-(i%5)*.18
    if(span>10){
      const lane=i===7?-7.1:i===20?-2.5:i<11?1:-1
      const t=path.at(-1)[0]+(end-path.at(-1)[0])*.37
      path.push([t,.72*x+.28*xx+lane*1.25,.66*z+.34*zz],
        [end-1.04,xx+(x-xx)*.11,zz+(z-zz)*.09])
    }
    path.push([end,xx,zz],[cycle,xx,zz])
  })
  return paths
}
export const routes=makeRoutes()

// Use the actual route geometry and gravity for broadcast framing. After
// each whistle, ease back to the next centre rather than following the
// football as it's returned to the officials.
export const airHeight=(t,a,b)=>4.905*(t-a)*(b-t)
function frameDrive(t,p){
  const q=sample(routes[5],t),target=sample(routes[p.target],t)
  const spot={x:p.x,z:p.z,y:1}
  const mix=(a,b,w)=>a+(b-a)*w
  const blend=(a,b,u)=>({x:mix(a.x,b.x,u),z:mix(a.z,b.z,u),y:mix(a.y,b.y,u)})
  const next=plays[(playIndex(t)+1)%3]
  if(t<p.snap)return spot
  if(t<p.release){
    const before=blend(spot,{...q,y:1.44},ease(t,p.snap,p.snap+.52))
    return blend(before,p.target===6?{...target,y:1.08}:{...q,y:2},ease(t,p.release-.21,p.release))
  }
  if(t<p.catch){
    const u=(t-p.release)/(p.catch-p.release)
    const path=blend({...sample(routes[5],p.release),y:2},{...sample(routes[p.target],p.catch),y:2},u)
    path.y=2+airHeight(t,p.release,p.catch)
    return path
  }
  const receiver={...target,y:1.09+(p.target===6?0:.91)*(1-ease(t,p.catch,p.catch+.37))}
  return blend(receiver,{x:next.x,z:next.z,y:1},ease(t,p.end+.42,p.spot))
}
