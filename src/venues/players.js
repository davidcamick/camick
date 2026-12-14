import * as T from 'three'
import { driveTime, cycle, plays, routes, sample, playIndex, touchdown, ease, airHeight } from './drive.mjs'

const {PI,sin,cos,hypot,max,min,abs,atan2,acos}=Math
const tau=2*PI
const clamp=x=>min(1,max(0,x))
const mix=(a,b,t)=>a+(b-a)*t
const white=0xf9f6ee, crimson=0xba1033, navy=0x21304a, orange=0xff8200, ink=0x101017
const skinTones=[0x764531,0x804928,0xd69367,0x482f22,0x553327,0xb67b56,0x976047]
const digits=['1111110','0110000','1101101','1111001','0110011','1011011','1011111','1110000','1111111','1111011']

// Shared vertex and joint buffers for the 22 athletes and seven officials. Each chunk is drawn in
// bind pose at a bone origin and then deformed on the GPU by the live skeleton.
function uniforms(mobile){
  const xyz=[],rgb=[],index=[],joints=[],weights=[],bones=[]
  const quality=mobile?6:9
  const color=new T.Color()
  let joint
  function vertex(x,y,z){
    xyz.push(x+joint.ox,y+joint.oy,z+joint.oz)
    rgb.push(color.r,color.g,color.b)
    joints.push(joint.id,0,0,0)
    weights.push(1,0,0,0)
    return xyz.length/3-1
  }
  function bone(parent,x,y,z){
    const b=new T.Bone()
    b.position.set(x,y,z)
    if(parent)parent.node.add(b)
    const ref={node:b,ox:(parent?.ox||0)+x,oy:(parent?.oy||0)+y,oz:(parent?.oz||0)+z,id:bones.length}
    bones.push(b)
    return ref
  }
  function band(c,n,rows){
    color.set(c)
    const start=xyz.length/3
    for(let j=0;j<rows.length;j++){
      const [y,w,d,x=0,z=0]=rows[j]
      for(let i=0;i<n;i++){
        const a=tau*i/n
        const k=vertex(x+w*sin(a),y,z+d*cos(a))
        if(j){
          const h=i?k-1:start+(j+1)*n-1
          index.push(h-n,k-n,h,h,k-n,k)
        }
      }
    }
  }
  function ball(c,x,y,z,w,h,d,n=quality){
    band(c,n,[[y-h,0,0,x,z],[y-h*.57,w*.81,d*.81,x,z],[y,w,d,x,z],[y+h*.57,w*.81,d*.81,x,z],[y+h,0,0,x,z]])
  }
  function quad(c,a,b,d,e){
    color.set(c)
    const k=vertex(...a)
    vertex(...b);vertex(...d);vertex(...e)
    index.push(k,k+1,k+2,k,k+2,k+3)
  }
  function pipe(c,a,b,r){
    const dir=new T.Vector3().subVectors(b,a).normalize()
    const u=new T.Vector3().crossVectors(dir,Math.abs(dir.y)>.97?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
    const v=new T.Vector3().crossVectors(dir,u)
    const start=xyz.length/3, n=4
    color.set(c)
    for(const p of [a,b])for(let i=0;i<n;i++){
      const w=p.clone().addScaledVector(u,r*sin(i*tau/n)).addScaledVector(v,r*cos(i*tau/n))
      const k=vertex(w.x,w.y,w.z)
      if(p===b){
        const h=i?k-1:start+2*n-1
        index.push(h-n,k-n,h,h,k-n,k)
      }
    }
  }
  function rail(c,r,path){
    for(let i=1;i<path.length;i++)pipe(c,new T.Vector3(...path[i-1]),new T.Vector3(...path[i]),r)
  }
  // Block numerals are actual geometry conforming to the uniform surface.
  function number(id,c,h,project){
    const text=String(id), w=.53*h, t=h*.145
    for(let i=0;i<text.length;i++){
      const center=(i-(text.length-1)*.5)*w*1.22, code=digits[text[i]]
      function rect(x,y,dx,dy){
        const point=(u,v)=>project(center+x+u*dx*.5,y+v*dy*.5)
        const segments=dx>.09?3:1
        for(let k=0;k<segments;k++){
          const a=2*k/segments-1,b=2*(k+1)/segments-1
          quad(c,point(a,-1),point(b,-1),point(b,1),point(a,1))
        }
      }
      for(let j=0;j<7;j++)if(code[j]==='1'){
        if(j%3===0)rect(0,(1-j/3)*(h-t)*.5,w,t)
        else rect((j<3?1:-1)*(w-t)*.5,(j===1||j===5?1:-1)*(h-t)*.25,t,(h-t)*.5)
      }
    }
  }
  function uniform(i,id){
    const home=i<11, official=i>=22, skin=skinTones[(i*3+1)%skinTones.length]
    const jersey=home?crimson:white, pants=official?ink:home?white:orange, contrast=official?ink:home?white:orange
    const stripe=home?crimson:white, shell=home?crimson:white
    const hip=bone(null,0,0,0), torso=bone(hip,0,0,0),head=bone(torso,0,.682,0)
    const limbs=[]
    joint=hip
    ball(pants,0,.004,0,.21,.139,.168)
    band(white,quality,[[.04,.203,.153],[.092,.195,.146]])
    joint=torso
    band(jersey,12,[[.049,.196,.151],[.12,.201,.156],[.411,.25,.185],[.502,.283,.181],[.578,.251,.149],[.621,.106,.101]])
    band(contrast,quality,[[.59,.145,.12],[.627,.105,.105]])
    for(const s of [-1,1]){
      if(official){
        // Alternating vertical black and white panels on the officiating crew.
        for(const cx of [-.155,-.078,0,.078,.155]){
          const panel=(x,y,w,d)=>[s*x,y,s*(.006+d*min(1-.26795*abs(x)/w,1.36603-abs(x)/w))]
          const point=(x,y)=>panel(x,y,...(y<.2?[.201,.156]:[.25,.185]))
          const a=cx-.023,b=cx+.023
          quad(ink,point(a,.11),point(b,.11),point(b,.45),point(a,.45))
        }
      }else number(id,contrast,.257,(u,v)=>{
        // Match the two nearest facets of the twelve-sided chest ring.
        const y=.292+v,k=clamp((y-.12)/.291),top=clamp((y-.411)/.091)
        const w=.201+.049*k+.033*top,d=.156+.029*k-.004*top
        const x=abs(u)/w
        return [s*u,y,s*(.005+d*min(1-.26795*x,1.36603-x))]
      })
      for(let k=0;k<2;k++)rail(stripe,.007,[[s*.202,.065,k*.018],[s*.207,.014,k*.018]])
      ball(jersey,s*.25,.501,0,.131,.116,.155)
    }
    if(!mobile){
      // Collar tabs and the small stitched bar above the back number.
      quad(contrast,[-.086,.469,-.186],[.086,.469,-.186],[.086,.49,-.186],[-.086,.49,-.186])
      quad(contrast,[.10,.454,.177],[.152,.454,.15],[.152,.479,.15],[.10,.479,.177])
    }
    joint=head
    band(skin,quality,[[-.108,.089,.087],[.069,.083,.08]])
    ball(skin,0,.065,.064,.109,.131,.094)
    if(official){
      const cap=i===28?white:ink
      ball(cap,0,.156,.026,.114,.074,.128)
      ball(cap,0,.138,.144,.093,.012,.077)
    }else{
      ball(shell,0,.122,-.003,.145,.158,.166,12)
      ball(ink,0,.083,.126,.117,.064,.047)
      ball(white,0,-.021,.144,.079,.035,.023)
      for(const s of [-1,1]){
        ball(shell,s*.107,.032,.015,.04,.08,.092)
        rail(white,.009,[[s*.138,.046,.035],[s*.097,-.013,.099],[s*.064,-.022,.145]])
        rail(navy,.009,[[s*.13,.063,.065],[s*.121,.049,.155],[s*.083,.04,.209],[0,.039,.222]])
        rail(0xadbbc7,.007,[[s*.13,.015,.069],[s*.108,-.009,.154],[s*.07,-.02,.206],[0,-.02,.217]])
        rail(navy,.006,[[s*.059,.041,.219],[s*.054,-.024,.211]])
        if(home)number(id,contrast,.087,(u,v)=>[s*(.149-1.7*u*u-1.55*v*v),.139+v,-s*u])
        else{
          const logo=(u,v)=>[s*(.149-1.43*u*u-1.51*v*v),.139+v,-s*u]
          quad(orange,logo(-.055,.033),logo(.055,.033),logo(.055,.059),logo(-.055,.059))
          quad(orange,logo(-.019,-.057),logo(.019,-.057),logo(.019,.042),logo(-.019,.042))
        }
      }
      const path=[]
      for(let k=0;k<=10;k++){
        const a=1.55+k*.282
        path.push([0,.122-.159*cos(a),-.003+.168*sin(a)])
      }
      rail(contrast,.016,path)
    }
    for(const s of [-1,1]){
      const thigh=bone(hip,.115*s,0,0),shin=bone(thigh,0,-.46,0),foot=bone(shin,0,-.46,0)
      joint=thigh
      band(pants,quality,[[-.462,.083,.083],[-.35,.097,.102],[-.173,.123,.147],[0,.122,.144],[.047,.109,.123]])
      for(const k of [-1,1])rail(stripe,.008,[[s*.086,-.45,.018*k],[s*.105,-.31,.018*k],[s*.126,-.131,.018*k],[s*.117,.01,.018*k]])
      ball(pants,0,-.43,.016,.089,.09,.097)
      joint=shin
      band(official?ink:skin,quality,[[-.395,.054,.058],[-.204,.077,.087,0,-.018],[-.084,.079,.086],[0,.081,.083]])
      band(official?ink:white,quality,[[-.46,.06,.061],[-.325,.064,.069],[-.274,.071,.078,0,-.01]])
      joint=foot
      ball(ink,0,-.038,.045,.076,.071,.165)
      band(white,quality,[[-.096,.062,.14,0,.047],[-.083,.076,.166,0,.046]])
      const arm=bone(torso,s*.26,.497,0),fore=bone(arm,0,-.328,0)
      joint=arm
      band(jersey,quality,[[-.124,.096,.106],[.034,.113,.12],[.066,.084,.102]])
      band(official?skin:i%4===1?white:skin,quality,[[-.339,.062,.068],[-.23,.078,.086],[-.112,.09,.095]])
      band(white,quality,[[-.174,.088,.088],[-.121,.097,.104]])
      if(!home)band(contrast,quality,[[-.104,.105,.111],[-.064,.11,.117]])
      joint=fore
      ball(skin,0,0,0,.066,.066,.065)
      band(i%3===0?white:skin,quality,[[-.278,.047,.045],[-.167,.054,.058],[-.066,.07,.071],[0,.063,.063]])
      band(ink,quality,[[-.284,.05,.051],[-.239,.053,.053]])
      ball(white,0,-.337,.008,.056,.091,.05)
      ball(white,-s*.042,-.31,.033,.024,.048,.031,5)
      limbs.push({s,thigh:thigh.node,shin:shin.node,foot:foot.node,arm:arm.node,fore:fore.node})
    }
    const build=official?.86:i%11<5?1.07:.98
    hip.node.scale.set(build,official?.962:1,build)
    return {hip:hip.node,body:torso.node,head:head.node,limbs}
  }
  const people=[64,72,55,71,76,16,8,2,11,5,84,92,61,98,52,41,40,14,23,3,8,35,0,0,0,0,0,0,0].map((n,i)=>uniform(i,n))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  g.setIndex(index)
  g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,side:T.DoubleSide})
  const team=new T.SkinnedMesh(g,m)
  for(const p of people)team.add(p.hip)
  team.bind(new T.Skeleton(bones))
  team.boundingSphere=new T.Sphere(new T.Vector3(0,1,-7),62)
  team.receiveShadow=true
  // Keep the two kits distinct under distant LED banks and night haze.
  m.emissive.setRGB(.014,.011,.014)
  team.name='Home offense and visiting defense'
  g.addEventListener('dispose',()=>team.skeleton.dispose())
  return {team,people}
}

const blendAngle=(a,b,k)=>a+k*atan2(sin(b-a),cos(b-a))
const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
// Bake the turn response independently of rendering frame rate. Unwrap the
// heading before filtering so a player crossing ±π never spins in place.
// Both a manual seek and a replay arrive at the same shoulder orientation.
function gestures(i,t,snap){
  const signaling=i===24||i===25
  const armsUp=signaling?pulse(t,touchdown+.03,26.88,28.47,29.01):
    i<11?pulse(t,26.59+(i%4)*.17,27.58,28.16+i*.09,29.66+i*.08):0
  const waiting=t<1?1:pulse(t,snap-1.21,snap-.57,snap-.03,snap+.41)+ease(t,40.97,41.88)
  const give=i===5?pulse(t,1.56,1.85,2.04,2.33):0
  const engaging=i<22&&i%11<5?pulse(t,snap-.1,snap+.55,snap+2.84,snap+4.17):0
  const dive=i===20?pulse(t,24.92,25.54,26.36,27.44):0
  return {signaling,armsUp,waiting,give,engaging,dive}
}
const ticks=24
let turns
function buildTurns(){
  return routes.map((path,i)=>{
    const angles=new Float32Array(cycle*ticks+1)
    const home=i<11, official=i>=22, line=!official&&i%11<5, quarter=i===5
    for(let n=0;n<angles.length;n++){
      const t=n/ticks,{snap,release,target}=plays[playIndex(t)]
      const a=sample(path,t-.075),b=sample(path,t+.075)
      const x=a.x,dx=(b.x-a.x)/.15,dz=(b.z-a.z)/.15,speed=hypot(dx,dz)
      const pass=target!==6
      const {signaling,armsUp,waiting,give,engaging,dive}=gestures(i,t,snap)
      let yaw=home?PI:0
      if(official)yaw=i===28?PI:i<26?x<0?PI*.5:-PI*.5:.36
      let moving=clamp(speed/1.52)*(1-waiting)
      if(quarter&&t>=snap&&t<=release+.62){
        yaw-=pass?.38*pulse(t,snap+.25,release-.43,release,release+.62):.86*give
        moving=0
      }else if(line)moving*=1-engaging
      else if(!home&&!official&&t<snap+1.03)moving*=ease(t,snap+.45,snap+1.03)
      yaw=blendAngle(yaw,atan2(dx,dz),moving)
      if(dive)yaw=blendAngle(yaw,PI,dive)
      if(armsUp&&home)yaw=blendAngle(yaw,i===9?0:PI*.65,armsUp)
      if(official&&signaling)yaw=blendAngle(yaw,x<0?PI*.5:-PI*.5,armsUp)
      angles[n]=n===0?yaw:blendAngle(angles[n-1],yaw,1)
    }
    const smooth=new Float32Array(angles.length)
    for(let k=0;k<angles.length;k++){
      for(let d=-7;d<=7;d++){
        smooth[k]+=angles[min(angles.length-1,max(0,k+d))]*(8-abs(d))/64
      }
    }
    return smooth
  })
}
function pose(player,i,t,play){
  const path=routes[i], official=i>=22, line=!official&&i%11<5, quarter=i===5, home=i<11
  const {snap,release,catch:catchAt,target,end}=play
  const {x,z}=sample(path,t), past=sample(path,t-.04), future=sample(path,t+.04)
  const dx=(future.x-past.x)*12.5,dz=(future.z-past.z)*12.5
  const speed=hypot(dx,dz),run=clamp(speed/6.7)
  const pass=target!==6
  const {armsUp,waiting,give,engaging,dive}=gestures(i,t,snap)
  const winding=quarter&&pass?pulse(t,release-.58,release-.14,release,release+.34):0
  const targetHands=i===target?pulse(t,catchAt-.51,catchAt-.02,catchAt,catchAt+.35):0
  const catching=pass?targetHands:0
  const load=quarter?pulse(t,snap-.03,snap+.28,release-.52,release-.18):0
  const tucked=i===target?pulse(t,catchAt,catchAt+.25,end+.18,end+.56):0
  const jump=i===9?.31*pulse(t,24,24.26,24.29,24.58)+.35*pulse(t,28.56,28.83,28.87,29.15):
    i===10?.23*pulse(t,28.61,28.9,28.94,29.18):0
  const tackle=i===6||i===17?pulse(t,3.85,4.32,4.84,5.52):
    i===10||i===21?pulse(t,12.81,13.25,13.73,14.52):0
  const floor=max(tackle,dive)
  const period=t*13.64+i*2.27
  const pre=line?waiting:0
  const f=t*ticks, k=Math.floor(f), turn=turns[i]
  const yaw=mix(turn[k],turn[k+1],f-k)
  const crouch=pre*(i===2?.34:.239)+engaging*.128+(line||official?0:waiting*.072)+(official?.031:0)
  const hipHeight=mix(.956-crouch-.053*run+.039*run*cos(2*period)+.008*sin(t*3.2+i)+jump,.258,floor)
  const {hip,body,head,limbs}=player
  hip.position.set(x,hipHeight+.66*floor*(1-floor),z)
  hip.rotation.set(floor*1.43,yaw,tackle*(home?.4:-.4),'YXZ')
  const lean=(.115+pre*(i===2?1.096:.864)+engaging*.384+run*.226+.067*waiting)*(1-floor)*(1-armsUp)
  body.rotation.set(lean,.136*run*sin(period)+.26*winding+.49*catching,.06*run*cos(period),'YXZ')
  head.rotation.set(-lean*.72-.26*catching,.18*sin(t*2.24+i)+catching*.96,.035*sin(i+t))
  for(const {s,thigh,shin,foot,arm,fore} of limbs){
    // A two-segment solve keeps planted feet on the grass, lifting the
    // forward foot under the athlete during the swing phase.
    const stride=period+(s<0?PI:0),lift=max(0,cos(stride))
    const forward=s*.155*(1-run)+.454*run*sin(stride)
    const down=hipHeight-.104-run*lift*lift*.354-jump
    const bend=acos(clamp(hypot(down,forward)/.92))
    thigh.rotation.set(mix(-atan2(forward,down)-bend,-.035+s*.055,floor),0,s*(.046+pre*.105+engaging*.115))
    shin.rotation.x=mix(bend*2,.27+s*.15,floor)
    foot.rotation.x=-thigh.rotation.x-shin.rotation.x+.47*run*lift
    const relax=.12+.73*run*sin(stride)+.063*sin(t*4+i)
    let armPitch=relax-.44*engaging-1.24*pre-.52*waiting*(line||official?0:1)
    let flex=-.46-.91*run-.88*engaging
    if(i===2){armPitch-=.038*pre;flex+=.42*pre}
    if(quarter){
      armPitch=mix(armPitch,-.45,load)
      flex=mix(flex,-1.8,load)
      armPitch=mix(armPitch,-.77,give)
      flex=mix(flex,-.98,give)
    }
    if(s<0){
      armPitch=mix(armPitch,-2.89+winding*ease(t,release-.14,release)*.76,winding)
      flex=mix(flex,-.88,winding)
      armPitch=mix(armPitch,.36,tucked)
      flex=mix(flex,-1.94,tucked)
    }
    armPitch=mix(armPitch,-1.94,catching)
    flex=mix(flex,-.68,catching)
    armPitch=mix(armPitch,-2.73,dive)
    flex=mix(flex,-.44,dive)
    armPitch=mix(armPitch,-PI,armsUp)
    flex=mix(flex,official?0:-.32,armsUp)
    const spread=official?.05:.34+.23*sin(t*9+i)
    arm.rotation.set(armPitch,-s*(engaging*.31+catching*.39),s*mix(.14+.19*winding+.14*pre-(i===2?.62*pre:0),spread,armsUp))
    fore.rotation.x=flex
  }
}

function football(){
  const ball=new T.Group()
  ball.name='Game ball'
  const leather=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshStandardMaterial({color:0x77311a,roughness:.51}))
  leather.scale.set(.091,.091,.145)
  const paint=new T.MeshStandardMaterial({color:white,roughness:.43})
  const lace=new T.Mesh(new T.BoxGeometry(.012,.013,.116),paint)
  lace.position.y=.084
  ball.add(leather,lace)
  for(const s of [-1,1]){
    const stripe=new T.Mesh(new T.TorusGeometry(.071,.008,6,16,PI),paint)
    stripe.position.z=s*.091
    ball.add(stripe)
  }
  return ball
}

// Four banks of night-game floodlights give a soft cross of overlapping
// body shadows, sharply pinched where each athlete meets the turf.
function shadows(){
  const g=new T.PlaneGeometry(5.6,4.62).rotateX(-PI*.5)
  const m=new T.ShaderMaterial({
    vertexShader:`varying vec2 v; void main(){v=(uv-.5)*vec2(5.6,4.62);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      void main(){
        vec2 q=abs(v);
        vec2 d=vec2(dot(q,vec2(.797,.604)),dot(q,vec2(-.604,.797)));
        float contact=.57*(1.-smoothstep(.08,.68,length(v*vec2(.87,1.19))));
        float projected=.235*(1.-smoothstep(.15,1.,length((d-vec2(.93,0.))/vec2(1.34,.387))));
        gl_FragColor=vec4(.014,.023,.037,contact+projected);
      }`,
    transparent:true,depthWrite:false
  })
  const mesh=new T.InstancedMesh(g,m,routes.length)
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,0,-7),62)
  return mesh
}

export function players(mobile=false){
  turns??=buildTurns()
  const root=new T.Group(),{team,people}=uniforms(mobile)
  const shadow=shadows(),ball=football(),matrix=new T.Matrix4()
  root.name='Alabama vs Tennessee • fourth quarter'
  root.add(team,shadow,ball)

  // Socket coordinates are local to Saban Field. Its parent is transformed
  // into the suite's reference frame and must never be applied twice.
  const socket=new T.Vector3()
  function hand(i,out,grip=false){
    let joint=people[i].limbs[0].fore
    out.set(grip?.066:0,grip?-.197:-.343,.045)
    while(joint!==team){
      joint.updateMatrix()
      out.applyMatrix4(joint.matrix)
      joint=joint.parent
    }
    return out
  }
  function key(i,t,play,grip){
    pose(people[i],i,t,play)
    return hand(i,new T.Vector3(),grip)
  }
  const marks=plays.map(p=>({
    spot:new T.Vector3(p.x,.093,p.z),
    pocket:key(5,p.snap+.32,p),
    launch:key(5,p.release,p),
    catch:key(p.target,p.catch,p),
    rest:key(p.target,p.end+.2,p,true)
  }))
  const judge=key(26,29.08,plays[2],true)
  const returnThrow=key(26,39.4,plays[2],true)
  const runner=key(9,27.91,plays[2])
  function arc(t,a,b,from,to){
    const u=clamp((t-a)/(b-a))
    ball.position.lerpVectors(from,to,u)
    ball.position.y+=airHeight(t,a,b)
    const elevation=atan2(to.y-from.y+4.905*(b-a)**2*(1-2*u),hypot(to.x-from.x,to.z-from.z))
    ball.rotation.set(-elevation,atan2(to.x-from.x,to.z-from.z),t*31,'YXZ')
  }
  root.userData.update=(seconds,reduced)=>{
    const t=reduced?12:driveTime(seconds), n=playIndex(t),p=plays[n]
    people.forEach((player,i)=>{
      pose(player,i,t,p)
      const {x,z}=player.hip.position
      shadow.setMatrixAt(i,matrix.makeTranslation(x,.026,z))
    })
    shadow.instanceMatrix.needsUpdate=true
    const m=marks[n],next=marks[(n+1)%3].spot
    ball.rotation.set(0,0,0)
    if(t<p.snap)ball.position.copy(m.spot)
    else if(t>=p.spot)ball.position.copy(next)
    else if(t<p.snap+.32)arc(t,p.snap,p.snap+.32,m.spot,m.pocket)
    else if(t<p.release){
      hand(5,ball.position)
      if(n===0)ball.position.lerp(m.catch,ease(t,p.release-.18,p.release))
      ball.rotation.set(.42,0,.53)
    }else if(t<p.catch)arc(t,p.release,p.catch,m.launch,m.catch)
    else if(t<=p.end+.2||n===2&&t<=27.91){
      hand(p.target,ball.position)
      const grip=ease(t,p.catch,p.catch+.24)*(n===2?1-ease(t,27.42,27.91):1)
      ball.position.lerp(hand(p.target,socket,true),grip)
      ball.rotation.set(.51,people[p.target].hip.rotation.y,.27)
    }else if(n!==2){
      // The runner sets the ball at the exact dead-ball spot.
      ball.position.lerpVectors(m.rest,next,ease(t,p.end+.2,p.end+.58))
    }else if(t<29.08)arc(t,27.91,29.08,runner,judge)
    else if(t<39.4)hand(26,ball.position,true)
    else arc(t,39.4,p.spot,returnThrow,next)
  }
  root.userData.update(0,false)
  return root
}
