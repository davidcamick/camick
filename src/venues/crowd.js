import * as T from 'three'
import { eachSeat } from './stadium.js'

const { PI,cos,sin,abs,atan2,floor }=Math
const tau=2*PI
const palette=hex=>hex.split(' ').map(code=>new T.Color('#'+code).toArray().map(c=>Math.round(255*c)))
const game=palette('991531 951632 b71f36 a6193c a51b35 d32944 891331 7f1732 be193b ae1530 f9f6f2 f2ede9 f7ebe2 e4d9da 21212b 36242b 2e3338 bdbebf')
const dance=palette('11131f 363543 493237 2f2c31 151d2b 3b282c 34394f 121114 811c38 131520 f7f3fb b9bbc3 444550 dcd8ce 343b43 221f2b')
const faces=palette('d99d78 a36449 824a34 eea87c f7c8ab 6e4234 593120 c28669 8a5036 fbc6a3 eec2a1 c28462')
const cuts=palette('1b150f 1e1510 231711 312416 170e0b b67f4b 916038 453429 e8ca92 321c14 37251e 773b1b')

// Four resolutions of the same skeleton. Coordinates are in metres with head
// rotations about the neck and arm vertices measured up from the shoulder.
function body(detail) {
  const xyz=[],normals=[],parts=[],indices=[]
  const vertex=(x,y,z,nx,ny,nz,slot,bone=0)=>{
    xyz.push(x,y,z); normals.push(nx,ny,nz); parts.push(slot,bone)
    return xyz.length/3-1
  }
  function rings(sides,slot,bone,rows){
    const start=xyz.length/3
    for(let j=0;j<rows.length;j++){
      const [y,w,d,x=0,z=0,tilt=0]=rows[j]
      for(let i=0;i<sides;i++){
        const angle=(i+.5)*tau/sides, s=sin(angle),c=cos(angle)
        const v=vertex(x+w*s,y,z+d*c,s,tilt,c,slot,bone)
        if(j){
          const a=i?v-1:start+j*sides+sides-1
          indices.push(a-sides,v-sides,a,a,v-sides,v)
        }
      }
    }
  }
  function patch(slot,bone,x,y,z,w,h){
    const a=vertex(x-w,y-h,z,0,0,1,slot,bone)
    vertex(x+w,y-h,z,0,0,1,slot,bone)
    vertex(x+w,y+h,z,0,0,1,slot,bone)
    vertex(x-w,y+h,z,0,0,1,slot,bone)
    indices.push(a,a+1,a+2,a,a+2,a+3)
  }
  if(detail===0){
    // Beyond the first banks of seats a spectator is a few pixels across.
    // A folded jersey, peaked head and two tapered arms keep their silhouette.
    const a=vertex(-.25,1.4,-.04,-.8,.4,.5,0)
    vertex(.25,1.4,-.04,.8,.4,.5,0)
    vertex(0,.19,.07,0,-.3,1,0)
    vertex(0,1.48,.135,0,.4,1,0)
    indices.push(a,a+2,a+3,a+3,a+2,a+1,a,a+3,a+1)
    const h=vertex(-.13,1.57,0,-.8,0,.62,1,2)
    vertex(.13,1.57,0,.8,0,.62,1,2)
    vertex(0,1.82,-.04,0,.8,.23,2,2)
    vertex(0,1.39,.06,0,-.33,.91,1,2)
    indices.push(h,h+1,h+2,h,h+3,h+1)
    for(const sign of [-1,1]){
      const arm=vertex(-.07,0,.03,-.75,0,.5,1,sign)
      vertex(.067,.23,0,.5,0,1,1,sign)
      vertex(0,.76,.01,0,1,.12,1,sign)
      indices.push(arm,arm+1,arm+2)
    }
  }else if(detail===1){
    rings(3,0,0,[[.17,.21,.18,0,0,-.55],[1.38,.32,.15],[1.48,.01,.04,0,0,.8]])
    rings(3,1,2,[[1.41,.032,.04],[1.62,.14,.14],[1.77,.02,.02,0,0,.9]])
    for(const s of [-1,1]){
      rings(3,1,s,[[0,.088,.08],[.32,.06,.07],[.733,.045,.042]])
    }
  }else{
    const fine=detail===3, n=fine?10:5
    for(const s of [-1,1]){
      rings(fine?5:3,4,0,[[.02,.072,.09,s*.14],[.88,.122,.113,s*.089]])
      if(fine)rings(6,5,0,[[.009,.082,.16,s*.14,.046],[.102,.074,.116,s*.14,.034]])
    }
    rings(n,0,0,fine?
      [[.783,.189,.125],[.924,.16,.114],[1.017,.16,.128],[1.21,.195,.143,0,0,-.1],[1.34,.209,.14,0,0,.05],
        [1.404,.21,.105,0,0,.59],[1.446,.095,.095,0,0,1.4]]:
      [[.773,.195,.12],[1.328,.223,.142],[1.46,.085,.083,0,0,1.4]])
    rings(n,1,2,fine?[
      [1.402,.074,.076],[1.499,.062,.07,0,.011,-.2],[1.512,.052,.054,0,.068,-.51],
      [1.545,.081,.086,0,.038,-.51],[1.61,.087,.099,0,.028],[1.678,.082,.099,0,.015,.6],
      [1.71,.051,.055,0,.009,.95]]:
      [[1.41,.072,.076],[1.59,.106,.122,0,.025],[1.715,.084,.105,0,.011,.6]])
    // The nape can extend to the shoulders or stay tucked below a cap.
    rings(n,2,2,[[1.531,.091,.072,0,-.034],[1.669,.105,.115,0,.01,.3],[1.743,.077,.088,0,.017,.91],[1.781,0,0,0,0,1]])
    if(fine){
      rings(4,1,2,[[1.568,.018,.018,0,.128,-.46],[1.58,.018,.021,0,.129],[1.62,.009,.009,0,.117]])
      patch(5,2,0,1.55,.126,.031,.008)
      patch(6,2,0,1.554,.1267,.021,.0028)
      for(const s of [-1,1]){
        rings(4,1,2,[[1.56,.01,.018,s*.085],[1.59,.02,.02,s*.088],[1.62,.01,.016,s*.087]])
        patch(5,2,s*.034,1.607,.121,.017,.0055)
        patch(6,2,s*.03,1.609,.122,.003,.0019)
        patch(2,2,s*.033,1.623,.121,.022,.0039)
      }
      // Concert wristbands and a small print on the chest.
      patch(3,0,-.096,1.287,.133,.035,.016)
      rings(10,3,0,[[1.433,.106,.099],[1.447,.098,.096,0,0,.9]])
    }
    for(const s of [-1,1]){
      const k=fine?6:3
      rings(k,0,s,[[0,.093,.09],[.164,.072,.073]])
      rings(k,1,s,fine?[
        [.154,.063,.056],[.27,.051,.047],[.32,.049,.045],[.4,.051,.044],[.54,.037,.035],
        [.597,.031,.03],[.653,.044,.025],[.73,.023,.02,0,0,.72]]:
        [[.14,.058,.06],[.32,.047,.047],[.69,.043,.038]])
      if(fine){
        rings(k,3,s,[[.533,.041,.039],[.561,.039,.036]])
        for(let i=-1;i<=1;i++){
          const length=i===0?.778:.756
          rings(4,1,s,[[.689,.014,.015,i*.02],[length,.008,.008,i*.032,0,.55]])
        }
        rings(4,1,s,[[.637,.014,.018,-s*.031],[.689,.01,.012,-s*.058,.012,.35]])
      }
    }
    // Handset is collapsed into the wrist on fans without a camera.
    patch(7,1,0,.71,.043,.043,.079)
    patch(8,1,.022,.758,.044,.01,.009)
  }
  return {xyz:new T.Float32BufferAttribute(xyz,3),normals:new T.Float32BufferAttribute(normals,3),
    parts:new T.Float32BufferAttribute(parts,2),indices:new T.Uint16BufferAttribute(indices,1)}
}

// One time uniform for the entire audience. No per-frame matrix uploads.
// All joints rotate about the parent bone, so bent elbows keep their lengths.
const vertexShader=`
  #include <fog_pars_vertex>
  uniform float clock;
  attribute vec4 perch; // foot position and heading
  attribute vec4 figure; // phase, height, shoulder ratio, hair length
  attribute vec4 action; // left/right raise, energy, phone
  #ifndef GLINT
    attribute vec2 part;
    attribute vec3 shirt, complexion, hair;
  #endif
  varying vec3 radiance;
  mat2 turn(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void main(){
    float phase=figure.x;
    float energy=action.z;
    vec3 p=position;
    #ifdef GLINT
      float bone=1.;
      vec3 n=vec3(0.,0.,1.);
      float slot=8.;
    #else
      float bone=part.y;
      vec3 n=normal;
      float slot=part.x;
    #endif
    #ifdef CLUB
      float beat=clock*(128./60.);
      float beatAngle=6.2831853*beat;
      float bar=mod(beat,16.);
      float strike=exp(-5.2*fract(beat));
      float drop=exp(-bar*.58);
      float pulse=max(0.,sin(beatAngle+sin(phase)*.81-.57));
      float spring=pulse*(.4+.6*pulse);
      float bounce=energy*spring*(.14+.2*drop);
      float sway=sin(beatAngle*.25+phase);
      float pump=sin(beatAngle*.5+phase*.25);
    #else
      float wave=clock*6.4+perch.x*.09-perch.z*.11;
      float pulse=max(0.,sin(wave+phase));
      float bounce=energy*.138*pulse;
      float sway=sin(clock*2.77+phase);
      float pump=sin(clock*5.3+phase);
    #endif
    if(abs(bone)==1.){
      float reach=bone<0.?action.x:action.y;
      bool film=action.w>.5 && bone>0.;
      float pitch=mix(2.93,.19,reach);
      float spread=bone*(.092+reach*(.16+.14*sin(phase)+.109*sway));
      if(film){
        pitch=.48+.025*pump;
        spread=.11;
      }else{
        pitch+=.145*pump+.064*sway;
      }
      if(slot>6.5&&!film)p=vec3(0.,.65,0.);
      if(p.y>.32){
        float bend=film?-.53:-.08-.63*(1.-reach)-.225*(.5+.5*pump);
        mat2 elbow=turn(bend);
        p.yz=elbow*(p.yz-vec2(.32,0.))+vec2(.32,0.);
        n.yz=elbow*n.yz;
      }
      mat2 raise=turn(pitch), openArm=turn(-spread);
      p.yz=raise*p.yz;
      p.xy=openArm*p.xy;
      n.yz=raise*n.yz;
      n.xy=openArm*n.xy;
      p.x+=bone*.185;
      p.y+=1.37;
    }else if(bone>1.5){
      if(slot==2. && p.y<1.56){
        p.y-=figure.w*.285;
        p.z-=figure.w*.049;
        p.x*=1.+figure.w*.39;
      }
      mat2 nod=turn(-.116-pump*.043), glance=turn(.19*sway);
      p.yz=nod*(p.yz-vec2(1.42,0.))+vec2(1.42,0.);
      p.xz=glance*p.xz;
      n.yz=nod*n.yz;
      n.xz=glance*n.xz;
    }
    p.x*=figure.z;
    p.y*=figure.y;
    float top=smoothstep(.07,1.51,p.y);
    p.x+=top*sway*(.034+.044*energy);
    p.z+=top*(.053*pump+.028);
    p.y+=bounce*(.47+.53*top);
    mat2 facing=turn(-perch.w);
    p.xz=facing*p.xz;
    n.xz=facing*n.xz;
    vec3 world=p+perch.xyz;
    vec4 mvPosition=modelViewMatrix*vec4(world,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    #ifdef GLINT
      float sparkle=.5+.5*sin(clock*3.6+phase*17.+sin(phase+clock*3.9));
      float flare=pow(sparkle,7.);
      float distanceToEye=max(1.,-mvPosition.z);
      gl_PointSize=clamp(2.05+29./distanceToEye+flare*2.,1.5,10.);
      radiance=mix(vec3(.64,.81,1.),vec3(1.,.82,.67),fract(phase*7.))*(.55+flare*10.);
    #else
      n=normalize(n);
      vec3 color=shirt;
      if(slot==1.)color=complexion;
      if(slot==2.)color=hair;
      if(slot==3.)color=fract(phase*13.)>.45?vec3(.73,.65,.55):vec3(.048,.041,.035);
      if(slot==4.)color=vec3(.034,.038,.047);
      if(slot==5.)color=vec3(.014,.01,.009);
      if(slot==6.)color=vec3(.82,.74,.68);
      if(slot==7.)color=vec3(.025,.021,.018);
      float crown=smoothstep(.59,1.77,p.y);
      float occ=.18+.82*crown;
      vec3 viewDir=normalize(cameraPosition-world);
      float fresnel=pow(1.-clamp(abs(dot(viewDir,n)),0.,1.),3.);
      #ifdef CLUB
        // The back truss outlines hair while coloured wash bands sweep from
        // the booth to the back wall in time with the actual 128 BPM set.
        float x=world.x, z=world.z;
        float left=sin(z*.31+x*.34+beatAngle*.25);
        float right=sin(z*.33-x*.38+beatAngle*.25+1.57);
        float cyan=max(.03,.26+.53*smoothstep(-10.,13.,x)+.25*right);
        float red=max(.03,.76-.58*smoothstep(-14.,8.,x)+.24*left);
        vec3 blue=vec3(.014,.48,1.24)*cyan;
        vec3 scarlet=vec3(1.32,.017,.064)*red;
        float purple=.5+.5*sin(beatAngle*.0625);
        vec3 fill=mix(blue+scarlet,vec3(.55,.055,.97),purple*purple*.52);
        vec3 wash=blue*max(0.,dot(n,vec3(.78,.47,.41)))+
                  scarlet*max(0.,dot(n,vec3(-.78,.47,.41)));
        float scan=pow(max(0.,sin(z*.28+beatAngle*.125+x*.045)),9.);
        float kick=.1+.24*strike+1.15*drop;
        vec3 front=vec3(.79,.84,1.)*(kick+scan*(.28+.65*strike))*max(0.,n.z*.78+n.y*.6);
        vec3 light=wash*(1.23+1.32*strike+scan*1.8)+front+fill*(.182+.2*drop);
        float rim=fresnel*(.22+max(0.,n.y)*.65)*(.26+.32*strike+.3*scan);
        radiance=occ*(color*light+fill*rim);
        if(slot==8.)radiance=vec3(3.8,4.2,5.);
      #else
        float key=max(0.,dot(n,vec3(-.867,.278,.416)));
        float roof=clamp(.7+.27*sin(.17*world.x+.124*world.z)+world.y*.006,.3,1.);
        float pool=.48+.36*abs(sin(.21*world.x-.25*world.z))+.16*sin(phase);
        vec3 ambient=vec3(.39,.44,.55)*(.91+.25*n.y)*pool;
        vec3 direct=vec3(1.2,.675,.285)*key*roof;
        vec3 house=vec3(.68,.72,.89)*pool*max(0.,n.y*.72+dot(n,viewDir)*.44);
        radiance=occ*color*(ambient+direct+house);
        radiance+=vec3(.115,.079,.052)*fresnel*key*crown;
      #endif
    #endif
  }
`
const fragmentShader=`
  #include <fog_pars_fragment>
  varying vec3 radiance;
  void main(){
    #ifdef GLINT
      float radius=length(gl_PointCoord-.5);
      float strength=exp(-35.*radius*radius);
      gl_FragColor=vec4(radiance*strength,1.);
    #else
      gl_FragColor=vec4(radiance,1.);
      #include <fog_fragment>
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function batch() {
  return {feet:[],shape:[],action:[],shirts:[],faces:[],hair:[],bounds:new T.Box3()}
}
function audience(club,mobile){
  const root=new T.Group(), clock={value:0}
  root.name=club?'Dance floor and balcony crowd':'Bryant-Denny home crowd'
  const geometry=[], sections=new Map(), phones=batch()
  let seed=club?3216:98181
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const choose=items=>items[floor(random()*items.length)]
  const bodyMaterial=new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock},
    defines:club?{CLUB:1}:{},vertexShader,fragmentShader,side:T.DoubleSide,fog:true
  })
  let people=0,triangles=0
  const low=new T.Vector3(),high=new T.Vector3()
  function fan(x,y,z,yaw,level){
    // Divide the oval by radial sector to cull the spectators behind the viewer.
    const sector=club?0:floor((atan2(x,z)+PI)*10/tau)
    const key=sector*4+level
    if(!sections.has(key))sections.set(key,batch())
    const row=sections.get(key)
    const phone=random()<(club?.132:.054)
    const energy=.16+.84*random()
    const reach=()=>random()<(club?.38:.17)+.43*energy?.79+.21*random():.27*random()
    const phase=tau*random(),height=.885+.157*random(),width=.85+.28*random()
    const long=random()>.67?random():0
    const left=reach(),right=reach()
    const store=b=>{
      b.feet.push(x,y,z,yaw)
      b.shape.push(phase,height,width,long)
      b.action.push(left,right,energy,+phone)
    }
    store(row)
    if(phone)store(phones)
    row.shirts.push(...(!club&&x< -25&&x> -34&&z>53&&z<71&&y<9?game[10]:choose(club?dance:game)))
    row.faces.push(...choose(faces))
    row.hair.push(...choose(cuts))
    row.bounds.expandByPoint(low.set(x-.75,y-.1,z-.95))
    row.bounds.expandByPoint(high.set(x+.75,y+2.65,z+.95))
    people++
  }
  function stands(){
    eachSeat(mobile,(x,y,z,yaw,tier,row)=>{
      const center=atan2(-x,-z)
      const offset=atan2(sin(center-yaw),cos(center-yaw))
      const entrance=tier===0 && row<3 && z>64 && abs(x)<10
      const level=entrance?(mobile?2:3):tier>0?0:
        row===0&&!mobile?2:row<(mobile?3:7)?1:0
      fan(x+(random()-.5)*.095,y,z+(random()-.5)*.1,yaw+offset*.39+random()*.55-.275,level)
    })
  }
  function pit(){
    function fill(x0,x1,z0,z1,height){
      const depth=mobile?.645:.56, width=mobile?.585:.512
      for(let r=0;r<floor((z1-z0)/depth);r++){
        for(let j=0;j<floor((x1-x0)/width);j++){
          const x=x0+(.45+j+.27*(r%2)+.31*(random()-.5))*width
          const z=z1-(.47+r+.37*(random()-.5))*depth
          const heading=atan2(-x,1-z)+.47*(random()-.5)
          const near=height<0&&z>(mobile?-4.13:-5.04)&&abs(x)<(mobile?9:14)
          const mid=height<0&&z>(mobile?-9.2:-13.2)
          fan(x,height,z,heading,near?3:mid?2:1)
        }
      }
    }
    fill(-17.5,17.5,-39.5,-3.3,-1.75)
    fill(-17.8,17.8,-46,-41,4.4)
    fill(-23.6,-19.1,-40,-4,4.4)
    fill(19.1,23.6,-40,-4,4.4)
  }
  if(club)pit()
  else stands()
  function put(target,b,points=false){
    const attr=points?T.Float32BufferAttribute:T.InstancedBufferAttribute
    for(const [name,data] of [['perch',b.feet],['figure',b.shape],['action',b.action]]){
      target.setAttribute(name,new attr(new Float32Array(data),4))
    }
    if(!points){
      for(const [name,data] of [['shirt',b.shirts],['complexion',b.faces],['hair',b.hair]]){
        target.setAttribute(name,new T.InstancedBufferAttribute(new Uint8Array(data),3,true))
      }
    }
  }
  for(const [key,b] of sections){
    const detail=key%4
    const shape=geometry[detail]??=body(detail)
    const g=new T.InstancedBufferGeometry()
    g.setIndex(shape.indices)
    g.setAttribute('position',shape.xyz)
    g.setAttribute('normal',shape.normals)
    g.setAttribute('part',shape.parts)
    g.instanceCount=b.feet.length/4
    put(g,b)
    g.boundingBox=b.bounds
    g.boundingSphere=b.bounds.getBoundingSphere(new T.Sphere())
    const mesh=new T.Mesh(g,bodyMaterial)
    mesh.name=root.name+' · section '+floor(key/4)+' · detail '+detail
    // The procedural vertices are transformed by the GPU, so the undeformed
    // geometry at the origin must never intercept a portfolio interaction.
    mesh.raycast=()=>{}
    triangles+=g.instanceCount*shape.indices.count/3
    root.add(mesh)
  }
  const count=phones.feet.length/4
  const glints=new T.BufferGeometry(), handsets=new Float32Array(3*count)
  for(let i=0;i<count;i++)handsets.set([.022,.758,.047],3*i)
  glints.setAttribute('position',new T.BufferAttribute(handsets,3))
  put(glints,phones,true)
  const flashes=new T.Points(glints,new T.ShaderMaterial({
    uniforms:{clock},defines:club?{CLUB:1,GLINT:1}:{GLINT:1},
    vertexShader,fragmentShader,blending:T.AdditiveBlending,transparent:true,depthWrite:false
  }))
  flashes.name='Raised phone lights'
  flashes.frustumCulled=false
  flashes.raycast=()=>{}
  root.add(flashes)
  root.userData.stats={people,triangles,phones:count}
  root.userData.update=(t,reduced)=>{clock.value=reduced?1.97:t}
  return root
}

export function stadiumCrowd(mobile=false){return audience(false,mobile)}
export function clubCrowd(mobile=false){return audience(true,mobile)}
