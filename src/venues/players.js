import * as T from 'three'

const {PI,sin,cos,hypot,max,min,abs,atan2,acos}=Math
const tau=2*PI
const clamp=x=>min(1,max(0,x))
const ease=(t,a,b)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k)}
const mix=(a,b,t)=>a+(b-a)*t
const white=0xf9f6ee, crimson=0xa01436, navy=0x0c2149, gold=0xf6b828, ink=0x101017
const skinTones=[0x764531,0x804928,0xd69367,0x482f22,0x553327,0xb67b56,0x976047]
const digits=['1111110','0110000','1101101','1111001','0110011','1011011','1011111','1110000','1111111','1111011']

// Shared vertex and joint buffers for all 22 athletes. Each chunk is drawn in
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
    const home=i<11, skin=skinTones[(i*3+1)%skinTones.length]
    const jersey=home?crimson:white, pants=home?white:gold, contrast=home?white:navy
    const stripe=home?crimson:navy, shell=home?crimson:gold
    const hip=bone(null,0,0,0), torso=bone(hip,0,0,0),head=bone(torso,0,.682,0)
    const limbs=[]
    joint=hip
    ball(pants,0,.004,0,.21,.139,.168)
    band(white,quality,[[.04,.203,.153],[.092,.195,.146]])
    joint=torso
    band(jersey,12,[[.049,.196,.151],[.12,.201,.156],[.411,.25,.185],[.502,.283,.181],[.578,.251,.149],[.621,.106,.101]])
    band(contrast,quality,[[.59,.145,.12],[.627,.105,.105]])
    for(const s of [-1,1]){
      number(id,contrast,.257,(u,v)=>{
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
    ball(shell,0,.122,-.003,.145,.158,.166,12)
    ball(ink,0,.083,.126,.117,.064,.047)
    ball(white,0,-.021,.144,.079,.035,.023)
    for(const s of [-1,1]){
      ball(shell,s*.107,.032,.015,.04,.08,.092)
      rail(white,.009,[[s*.138,.046,.035],[s*.097,-.013,.099],[s*.064,-.022,.145]])
      rail(navy,.009,[[s*.13,.063,.065],[s*.121,.049,.155],[s*.083,.04,.209],[0,.039,.222]])
      rail(0xadbbc7,.007,[[s*.13,.015,.069],[s*.108,-.009,.154],[s*.07,-.02,.206],[0,-.02,.217]])
      rail(navy,.006,[[s*.059,.041,.219],[s*.054,-.024,.211]])
      number(id,contrast,.087,(u,v)=>[s*(.149-1.7*u*u-1.55*v*v),.139+v,-s*u])
    }
    const path=[]
    for(let k=0;k<=10;k++){
      const a=1.55+k*.282
      path.push([0,.122-.159*cos(a),-.003+.168*sin(a)])
    }
    rail(contrast,.016,path)
    for(const s of [-1,1]){
      const thigh=bone(hip,.115*s,0,0),shin=bone(thigh,0,-.46,0),foot=bone(shin,0,-.46,0)
      joint=thigh
      band(pants,quality,[[-.462,.083,.083],[-.35,.097,.102],[-.173,.123,.147],[0,.122,.144],[.047,.109,.123]])
      for(const k of [-1,1])rail(stripe,.008,[[s*.086,-.45,.018*k],[s*.105,-.31,.018*k],[s*.126,-.131,.018*k],[s*.117,.01,.018*k]])
      ball(pants,0,-.43,.016,.089,.09,.097)
      joint=shin
      band(skin,quality,[[-.395,.054,.058],[-.204,.077,.087,0,-.018],[-.084,.079,.086],[0,.081,.083]])
      band(white,quality,[[-.46,.06,.061],[-.325,.064,.069],[-.274,.071,.078,0,-.01]])
      joint=foot
      ball(ink,0,-.038,.045,.076,.071,.165)
      band(white,quality,[[-.096,.062,.14,0,.047],[-.083,.076,.166,0,.046]])
      const arm=bone(torso,s*.26,.497,0),fore=bone(arm,0,-.328,0)
      joint=arm
      band(jersey,quality,[[-.124,.096,.106],[.034,.113,.12],[.066,.084,.102]])
      band(i%4===1?white:skin,quality,[[-.339,.062,.068],[-.23,.078,.086],[-.112,.09,.095]])
      band(white,quality,[[-.174,.088,.088],[-.121,.097,.104]])
      joint=fore
      ball(skin,0,0,0,.066,.066,.065)
      band(i%3===0?white:skin,quality,[[-.278,.047,.045],[-.167,.054,.058],[-.066,.07,.071],[0,.063,.063]])
      band(ink,quality,[[-.284,.05,.051],[-.239,.053,.053]])
      ball(white,0,-.337,.008,.056,.091,.05)
      ball(white,-s*.042,-.31,.033,.024,.048,.031,5)
      limbs.push({s,thigh:thigh.node,shin:shin.node,foot:foot.node,arm:arm.node,fore:fore.node})
    }
    return {hip:hip.node,body:torso.node,head:head.node,limbs}
  }
  const people=[64,72,55,71,76,16,8,2,11,5,84,92,61,98,52,41,40,14,23,3,8,35].map((n,i)=>uniform(i,n))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  g.setIndex(index)
  g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,side:T.DoubleSide})
  const team=new T.SkinnedMesh(g,m)
  for(const p of people)team.add(p.hip)
  team.bind(new T.Skeleton(bones))
  team.boundingSphere=new T.Sphere(new T.Vector3(0,1,-3),32)
  team.receiveShadow=true
  team.name='Home offense and visiting defense'
  g.addEventListener('dispose',()=>team.skeleton.dispose())
  return {team,people}
}

const snap=1.28, release=3.76, catchAt=5.12, returnAt=7.16, next=10.06, duration=12.4
// Time, lateral position, and distance from midfield. Offensive line and
// front five engage in pairs; behind them the slot runs an out-breaking route.
const paths=Array.from({length:22},(_,i)=>{
  const j=i%11, away=i>=11
  if(j<5){
    const x=(j-2)*1.51,z=away?.17:1.98
    const edge=(j-2)*.44
    const gap=away?-.47:.47
    return [[snap,x,z],[1.68,x+edge*.26,1.29+gap],[2.8,x+edge,1.23+gap+abs(edge)*1.56],
      [4.16,x+edge*1.3,1.65+gap+abs(edge)*1.93],[6.27,x+edge*1.58,1.51+gap+abs(edge)*2.1],
      [7.15,x+edge,1.25+gap*1.86],[9.1,x,z]]
  }
  return [
    [[snap,0,6.48],[1.65,0,6.81],[2.84,.57,9.04],[3.31,.18,9.47],[4.15,-.59,8.7],[6.8,-1.5,7.72],[10.8,0,6.48]],
    [[snap,-1.6,6.81],[2.45,-4.58,4.69],[3.37,-6,1.45],[5.86,-5.87,-5.34],[7,-5.52,-6],[11,-1.6,6.81]],
    [[snap,-10.1,2.78],[2.8,-9.44,-5.15],[3.96,-10.3,-11.49],[catchAt,-15.62,-12.28],[6.55,-20.74,-18.12],[7.24,-20.34,-18.21],[11.63,-10.1,2.78]],
    [[snap,-17.36,1.97],[2.78,-17.56,-6.1],[4.42,-15.84,-15.65],[6.04,-10.13,-20.04],[7.16,-9.94,-20.12],[11.71,-17.36,1.97]],
    [[snap,16.21,1.98],[2.93,16.32,-6.82],[4.36,12.18,-15.2],[6.38,7.44,-18.61],[7.16,7.4,-18.5],[11.76,16.21,1.98]],
    [[snap,8.37,2.62],[3.13,7.44,-5.83],[4.2,4.15,-8.94],[6.84,-1.1,-9.1],[11.43,8.37,2.62]],
    [[snap,-3.97,-3.91],[3.1,-5.12,-4.5],[5.8,-7.63,-9.42],[7,-9.87,-11.8],[11,-3.97,-3.91]],
    [[snap,3.97,-4.38],[2.58,4.38,-5.84],[4.24,4.28,-7.47],[6.87,-1.51,-7.83],[11,3.97,-4.38]],
    [[snap,-9.14,-2.2],[3.15,-8.12,-8.34],[4.44,-11.9,-12.51],[6.68,-19.62,-18.11],[7.45,-19.36,-18.52],[11.74,-9.14,-2.2]],
    [[snap,-16.8,-2.19],[3.51,-17.17,-11.36],[5.23,-11.8,-18.26],[7.33,-8.03,-19.84],[11.5,-16.8,-2.19]],
    [[snap,16.9,-2.39],[3.6,16.71,-10.91],[5.31,10.1,-17.68],[7.05,9.19,-19.79],[11.64,16.9,-2.39]],
    [[snap,2.38,-12.17],[3.76,.68,-15.5],[5.95,-6,-16.01],[7.32,-9.71,-15.35],[11.38,2.38,-12.17]]
  ][i<11?j-5:j+1]
})
function coordinate(path,t,k){
  let j=1
  while(j<path.length-1&&path[j][0]<t)j++
  const a=path[j-1],b=path[j],last=path[j-2],after=path[j+1],dt=b[0]-a[0],u=clamp((t-a[0])/dt)
  const v0=last?dt*(b[k]-last[k])/(b[0]-last[0]):0
  const v1=after?dt*(after[k]-a[k])/(after[0]-a[0]):0
  return mix(a[k],b[k],u*u*(3-2*u))+u*(1-u)*((1-u)*v0-u*v1)
}
const blendAngle=(a,b,k)=>a+k*atan2(sin(b-a),cos(b-a))
function pose(player,i,t){
  const path=paths[i],line=i%11<5,quarter=i===5,home=i<11
  const x=coordinate(path,t,1),z=coordinate(path,t,2)
  const dx=(coordinate(path,t+.05,1)-coordinate(path,t-.05,1))*10
  const dz=(coordinate(path,t+.05,2)-coordinate(path,t-.05,2))*10
  const speed=hypot(dx,dz),run=clamp(speed/5.7)
  const engaging=line?ease(t,1.16,1.67)*(1-ease(t,6.46,7.46)):0
  const waiting=1-ease(t,1.2,1.82)+ease(t,11.53,12.28)
  const winding=quarter?ease(t,2.94,3.53)*(1-ease(t,release,4.25)):0
  const catchBall=i===7?ease(t,4.62,catchAt)*(1-ease(t,catchAt,5.5)):0
  const returnPass=i===7?ease(t,6.55,returnAt)*(1-ease(t,returnAt,7.56)):0
  const throwing=winding+returnPass
  const load=quarter?ease(t,1.2,1.58)*(1-ease(t,3.05,3.47)):0
  const tucked=i===7?ease(t,5.1,5.51)*(1-ease(t,6.45,7.04)):0
  const period=t*13.64+i*2.27
  const pre=line?waiting:0
  let yaw=home?PI:0
  if(quarter)yaw+=.51*ease(t,1.5,3.28)
  else if(!line){
    const heading=atan2(dx,dz)
    yaw=blendAngle(yaw,heading,clamp(speed/1.52)*(1-waiting))
    yaw=blendAngle(yaw,.79,returnPass)
  }
  const crouch=pre*(i===2?.34:.239)+engaging*.128+(line?0:waiting*.072)
  const hipHeight=.956-crouch-.053*run+.039*run*cos(2*period)+.008*sin(t*3.2+i)
  const {hip,body,head,limbs}=player
  hip.position.set(x,hipHeight,z)
  hip.rotation.y=yaw
  const lean=.115+pre*(i===2?1.096:.864)+engaging*.384+run*.226+.067*waiting
  body.rotation.set(lean,.136*run*sin(period)+.26*throwing,.06*run*cos(period),'YXZ')
  head.rotation.set(-lean*.72,.18*sin(t*2.24+i)-catchBall*.86,.035*sin(i+t))
  for(const {s,thigh,shin,foot,arm,fore} of limbs){
    // Solve a two-segment leg from a looping foot path. The swing foot clears
    // the turf and the knee folds toward the direction of travel.
    const stride=period+(s<0?PI:0),lift=max(0,cos(stride))
    const forward=s*.155*(1-run)+.454*run*sin(stride)
    const down=hipHeight-.104-run*lift*lift*.354
    const bend=acos(clamp(hypot(down,forward)/.92))
    thigh.rotation.set(-atan2(forward,down)-bend,0,s*(.046+pre*.105+engaging*.115))
    shin.rotation.x=bend*2
    foot.rotation.x=-thigh.rotation.x-shin.rotation.x+.47*run*lift
    const relax=.12+.73*run*sin(stride)+.063*sin(t*4+i)
    let armPitch=relax-.44*engaging-1.24*pre-.52*waiting*(line?0:1)
    let flex=-.46-.91*run-.88*engaging
    if(i===2){armPitch-=.038*pre;flex+=.42*pre}
    if(quarter)armPitch=mix(armPitch,-.45,load)
    if(s<0){
      armPitch=mix(armPitch,-2.89,throwing)
      flex=mix(flex,-.88,throwing)
      armPitch=mix(armPitch,.36,tucked)
      flex=mix(flex,-1.94,tucked)
    }
    armPitch=mix(armPitch,-1.37,catchBall)
    flex=mix(flex,-.53,catchBall)
    if(quarter)flex=mix(flex,-1.8,load)
    arm.rotation.set(armPitch,-s*(engaging*.31+catchBall*.39),s*(.14+.19*throwing+.14*pre-(i===2?.62*pre:0)))
    fore.rotation.x=flex
  }
}

function football(){
  const ball=new T.Group()
  const leather=new T.Mesh(new T.SphereGeometry(1,14,10),new T.MeshStandardMaterial({color:0x71341e,roughness:.69}))
  leather.scale.set(.089,.089,.144)
  ball.add(leather)
  const lace=new T.Mesh(new T.BoxGeometry(.012,.013,.116),new T.MeshStandardMaterial({color:white}))
  lace.position.y=.084
  ball.add(lace)
  return ball
}
function shadows(){
  const g=new T.PlaneGeometry(1.16,.82).rotateX(-PI*.5)
  const m=new T.ShaderMaterial({
    vertexShader:`varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v; void main(){gl_FragColor=vec4(.015,.014,.008,.68*(1.-smoothstep(.01,.5,length(v))));}`,
    transparent:true,depthWrite:false
  })
  const mesh=new T.InstancedMesh(g,m,22)
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,0,-3),32)
  return mesh
}

export function players(mobile=false){
  const root=new T.Group(),{team,people}=uniforms(mobile)
  const shadow=shadows(),ball=football(),matrix=new T.Matrix4()
  root.name='Third down at midfield'
  root.add(team,shadow,ball)
  const spot=new T.Vector3(0,.095,1.515)
  function hand(i,t){
    const p=people[i]
    pose(p,i,t)
    const point=new T.Vector3(0,-.353,.055)
    const joint=p.limbs[0].fore
    joint.updateWorldMatrix(true,false)
    return point.applyMatrix4(joint.matrixWorld)
  }
  const pocket=hand(5,1.58),launched=hand(5,release),caught=hand(7,catchAt),returned=hand(7,returnAt)
  function arc(t,a,b,from,to,h){
    const u=clamp((t-a)/(b-a))
    ball.position.lerpVectors(from,to,u)
    ball.position.y+=4*h*u*(1-u)
    ball.rotation.set(-atan2(to.y-from.y+4*h*(1-2*u),hypot(to.x-from.x,to.z-from.z)),atan2(to.x-from.x,to.z-from.z),t*26,'YXZ')
  }
  root.userData.update=(seconds,reduced)=>{
    const t=reduced?4.47:seconds%duration
    people.forEach((p,i)=>{
      pose(p,i,t)
      const {x,z}=p.hip.position
      shadow.setMatrixAt(i,matrix.makeTranslation(x,.026,z))
    })
    shadow.instanceMatrix.needsUpdate=true
    if(t<snap||t>=next){
      ball.position.copy(spot);ball.rotation.set(0,0,0)
    }else if(t<1.58)arc(t,snap,1.58,spot,pocket,.19)
    else if(t<release){ball.position.copy(hand(5,t));ball.rotation.set(.42,0,.53)}
    else if(t<catchAt)arc(t,release,catchAt,launched,caught,3.58)
    else if(t<returnAt){ball.position.copy(hand(7,t));ball.rotation.set(.51,.9,.27)}
    else arc(t,returnAt,next,returned,spot,5.43)
  }
  root.userData.update(0,false)
  return root
}
