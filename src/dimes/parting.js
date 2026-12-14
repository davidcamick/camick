import {ground} from './walk.js'

const {abs,atan2,cos,exp,max,min,sin,sqrt}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const smooth=(v,l,h)=>{
  const x=clamp((v-l)/(h-l),0,1)
  return x*x*(3-2*x)
}
const room=.53, spacing=.413
const legal=(p,x,z)=>ground(x,p.g.y,z,.214)===p.g.y && z<36.54
function reset(p) {
  p.x=p.g.x
  p.z=p.g.z
  p.body=p.gaze=p.pressure=p.stepX=p.stepZ=p.effort=0
  p.stride=p.g.phase
  p.active=false
}

// If the obvious side is blocked, try around the player's shoulder instead of
// pushing a guest along a wall or across the lip of the pit.
function clearLens(p,x,z) {
  let dx=p.x-x,dz=p.z-z
  const d2=dx*dx+dz*dz
  if(d2>=room*room)return
  if(d2<.000001) {dx=cos(p.g.phase);dz=sin(p.g.phase)}
  const scale=(room+.002)/sqrt(dx*dx+dz*dz)
  dx*=scale
  dz*=scale
  for(let i=0;i<=16;i++){
    const a=i%2===0 ? -.19635*i : .19635*(i+1)
    const u=x+dx*cos(a)-dz*sin(a)
    const v=z+dz*cos(a)+dx*sin(a)
    if(legal(p,u,v) && (abs(u-p.x)+abs(v-p.z)<.25 || legal(p,(p.x+u)*.5,(p.z+v)*.5))){
      p.x=u
      p.z=v
      return
    }
  }
}

// Local positional constraints transmit a nudge to the next shoulders.
// Only solve contacts on the same floor and never pull distant rows inward.
function separate(near,x,z){
  for(let i=0;i<near.length;i++){
    const a=near[i]
    for(let j=0;j<i;j++){
      const b=near[j]
      const dx=b.x-a.x, dz=b.z-a.z
      if(abs(dx)>=spacing || abs(dz)>=spacing || a.g.y!==b.g.y)continue
      const d2=dx*dx+dz*dz
      if(d2>=spacing*spacing || d2<1e-12)continue
      const s=(spacing/sqrt(d2)-1)*.51
      const u=dx*s,v=dz*s
      a.x-=u
      a.z-=v
      b.x+=u
      b.z+=v
    }
  }
  for(const p of near){
    if(p.x!==p.safeX || p.z!==p.safeZ){
      if(!legal(p,p.x,p.z)){
        if(legal(p,p.x,p.safeZ))p.z=p.safeZ
        else if(legal(p,p.safeX,p.z))p.x=p.safeX
        else {p.x=p.safeX;p.z=p.safeZ}
      }
    }
    clearLens(p,x,z)
    p.safeX=p.x
    p.safeZ=p.z
  }
}

// The fixed roster is the guests' resting arrangement. Keep independent
// positions for the people in a small area around the walker. Camera frustum
// and model LOD must never affect which way someone has started to step.
export function createParting(guests) {
  const people=guests.map(g=>{
    const p={g}
    reset(p)
    return p
  })
  const near=[]
  let px=NaN,pz=NaN,vx=0,vz=0
  function update(camera,dt,count,regular,overflow){
    const {x,y,z}=camera
    dt=clamp(dt,.001,.1)
    const dx=x-px,dz=z-pz
    const cut=!Number.isFinite(dx) || dx*dx+dz*dz>max(.55,dt*6.5)**2
    const follow=1-exp(-20*dt)
    vx=cut ? 0 : vx+(dx/dt-vx)*follow
    vz=cut ? 0 : vz+(dz/dt-vz)*follow
    px=x
    pz=z
    const speed=sqrt(vx*vx+vz*vz)
    const fx=vx/max(speed,.001), fz=vz/max(speed,.001)
    const moving=smooth(speed,.24,.92)
    const lead=min(2.06,speed*.51)
    const width=.69+.028*min(4.3,speed)
    const radius=2.35+.31*lead
    near.length=0
    // Index zero belongs to the stationary DJ, protected by booth collision.
    for(let i=1;i<people.length;i++){
      const p=people[i], g=p.g
      if(cut && p.active)reset(p)
      const u=g.x-x,v=g.z-z, d2=u*u+v*v
      const eye=y-g.y
      if(i>=count || g.density>(g.extra?overflow:regular) || eye<.66 || eye>2.23 || d2>radius*radius && !p.active) {
        if(p.active)reset(p)
        continue
      }
      p.safeX=p.ox=p.x
      p.safeZ=p.oz=p.z
      near.push(p)
      const along=u*fx+v*fz
      const side=(p.x-x)*fz-(p.z-z)*fx
      const lateral=u*fz-v*fx
      const sign=abs(side)>.025 ? Math.sign(side) : sin(g.phase)>0?1:-1
      const distance=sqrt(d2)
      const predict=moving*smooth(along,-.78,.07)*(1-smooth(along,lead*.56,lead+.51))
      const reach=predict*(1-smooth(abs(lateral),.57,1.18))
      const r=sqrt((p.x-x)**2+(p.z-z)**2)
      const radial=max(0,width-distance)*(1-reach)
      const avoid=reach*max(0,width-lateral*sign)
      let tx=g.x+radial*(p.x-x)/max(.01,r)+sign*avoid*fz
      let tz=g.z+radial*(p.z-z)/max(.01,r)-sign*avoid*fx
      if(avoid>.05 && !legal(p,tx,tz)){
        const altX=g.x-(sign*width+lateral)*fz
        const altZ=g.z+(sign*width+lateral)*fx
        if(along>.38 && legal(p,altX,altZ)){ tx=altX;tz=altZ }
        else {tx+=fx*.30;tz+=fz*.30}
      }
      const urgency=max(reach,1-smooth(distance,.6,1.19))
      const responding=max(reach,urgency*(1-moving*smooth(-along,.08,.73)))
      const blend=1-exp(-dt*(3.55+8.45*responding))
      const ax=tx-p.x,az=tz-p.z
      const step=min(blend,dt*(.91+urgency*1.66)/max(.0001,sqrt(ax*ax+az*az)))
      p.x+=ax*step
      p.z+=az*step
      p.attention=max(urgency,1-smooth(r,.72,1.47))
      p.active=true
    }
    for(let i=0;i<3;i++)separate(near,x,z)
    for(const p of near){
      const g=p.g
      const ux=p.x-p.ox, uz=p.z-p.oz
      const travel=sqrt(ux*ux+uz*uz), speed=travel/dt
      const part=max(p.attention,.56*smooth(speed,.05,.9))
      const smoothBody=1-exp(-dt*(part>p.pressure?12:4.7))
      p.pressure+=(part-p.pressure)*smoothBody
      // Look first, roll the nearest shoulder back, then take a half step.
      const angle=atan2(p.x-x,z-p.z)-g.rot
      const sinLook=sin(angle),cosLook=cos(angle)
      const look=atan2(sinLook,cosLook)
      const direction=abs(sinLook)<.36 && cosLook<0 && abs(p.body)>.16?Math.sign(p.body):Math.sign(look)
      const turn=direction*min(.82,abs(look)*.48)*part
      p.body+=(turn-p.body)*smoothBody
      p.gaze+=(direction*min(.58,abs(look)*.56)*part-p.gaze)*(1-exp(-14*dt))
      p.stride+=min(.16,travel)*10.5
      const effort=smooth(speed,.06,1.3)
      const f=1-exp(-dt*19)
      const left=effort/max(.0001,travel)
      p.stepX+=(ux*left-p.stepX)*f
      p.stepZ+=(uz*left-p.stepZ)*f
      p.effort+=(effort-p.effort)*f
      if(p.pressure<.002 && abs(p.x-g.x)+abs(p.z-g.z)<.001)reset(p)
      else if((g.x-x)**2+(g.z-z)**2>25)reset(p)
    }
  }
  return {people,update}
}
