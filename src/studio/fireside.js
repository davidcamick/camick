import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { concrete } from './materials.js'

const {PI,sin,cos}=Math
const center=5.225

// A narrow volume over the coal bed. Integrate along the viewing ray so the
// tongues of flame separate and overlap as the viewer walks past the glass.
function fire(time,noise){
  const mat=new T.ShaderMaterial({
    uniforms:{clock:time,grain:{value:noise}},transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 pos;
      void main(){
        pos=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 pos;
      uniform float clock;
      uniform sampler2D grain;
      float field(vec2 p){return texture2D(grain,p/256.).r;}
      void main(){
        vec3 d=normalize(pos+vec3(5.225,.81,17.972)-cameraPosition);
        vec3 ray=(sign(d)*vec3(1.185,.426,.19)-pos)/(d+vec3(.000001));
        float stepLength=max(.0,min(ray.x,min(ray.y,ray.z)))/14.;
        float ofs=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        vec3 light=vec3(0.);
        for(int i=0;i<14;i++){
          vec3 p=pos+d*stepLength*(float(i)+ofs);
          float h=p.y+.426;
          vec2 q=vec2(p.x*6.+p.z*2.,h*3.-clock*1.78);
          float curl=field(q*.68+13.)-.5;
          q.x+=curl*2.*h;
          float n=.56*field(q)+.28*field(q*2.41+29.)+.16*field(q*6.27-41.);
          float plume=1.-smoothstep(.97,1.18,abs(p.x));
          float dist=abs(p.z+.065*curl+.042*sin(q.x*2.));
          float fuel=plume*(1.-smoothstep(0.,.18,dist));
          float temp=max(.0,1.62*n+.57*fuel-.64-h*1.19)*fuel;
          light+=stepLength*temp*vec3(74.,10.+28.*temp,1.2+12.*temp*temp);
        }
        gl_FragColor=vec4(light,1.);
      }`
  })
  const volume=new T.Mesh(new T.BoxGeometry(2.37,.852,.38),mat)
  volume.position.set(center,.81,17.972)
  volume.name='Convection above the split oak'
  return volume
}

function textures(rand){
  const tile=pixel=>{
    const data=new Uint8ClampedArray(256*256*4)
    for(let y=0,k=0;y<256;y++)for(let x=0;x<256;x++,k+=4){
      data[k]=data[k+1]=data[k+2]=pixel(x,y)
      data[k+3]=255
    }
    const map=new T.DataTexture(new Uint8Array(data.buffer),256,256)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.generateMipmaps=true
    map.minFilter=T.LinearMipmapLinearFilter
    map.magFilter=T.LinearFilter
    map.anisotropy=4
    map.needsUpdate=true
    return map
  }
  const grain=Float32Array.from({length:256},rand)
  const wood=tile((x,y)=>{
    const u=x*PI/128,v=y*PI/128
    const t=y+sin(u+v*3)*2+sin(u*2+v*5)*.54+sin(v*16)*.4
    const f=Math.floor(t),k=t-f
    const w=grain[f&255]*(1-k)+grain[(f+1)&255]*k
    return 181+37*w+12*sin(t*PI/8+sin(v*7))+22*sin(t*PI/32)+24*(rand()-.5)
  })
  const wool=tile((x,y)=>114+71*rand()+51*Math.abs(sin(PI*x/4+Math.floor(y/3)*PI/2))+19*cos(PI*y/3.2))
  return {noise:tile(()=>rand()*255),wood,wool}
}

// The original room's irradiance grid ends at the doorway. Add local diffuse
// light from the tall windows, perimeter recesses, fire and shaded floor lamp.
function finish(params,flicker){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,...params})
  mat.customProgramCacheKey=()=> 'fireside'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.flicker=flicker
    shader.fragmentShader='uniform float flicker;\n'+shader.fragmentShader.replace('#include <lights_fragment_maps>',`
      #include <lights_fragment_maps>
      vec3 nRoom=inverseTransformDirection(normal,viewMatrix);
      vec3 worldPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 fireRay=vec3(clamp(worldPoint.x,4.25,6.20),.69,17.55)-worldPoint;
      vec3 lampRay=vec3(2.92,1.35,17.78)-worldPoint;
      float f=(.22+max(dot(nRoom,normalize(fireRay)),0.))/(.28+dot(fireRay,fireRay));
      float lamp=(.15+max(dot(nRoom,normalize(lampRay)),0.))/(.27+dot(lampRay,lampRay));
      float sky=(.64-.45*nRoom.x+.11*nRoom.y)/(.9+.38*max(0.,worldPoint.x-.65));
      float edge=min(8.-worldPoint.x,min(18.35-worldPoint.z,worldPoint.z-11.38));
      float recess=exp(-3.*length(vec2(edge,3.51-worldPoint.y)));
      float mantel=exp(-7.*abs(worldPoint.y-1.28))*smoothstep(17.3,17.76,worldPoint.z)
                   *(1.-smoothstep(1.41,1.56,abs(worldPoint.x-5.225)));
      float trim=exp(-3.1*max(0.,edge))*exp(-7.*abs(worldPoint.y-.075));
      irradiance+=PI*(vec3(.165,.112,.083)+sky*vec3(.42,.51,.65)+vec3(1.,.45,.125)*
           (3.8*recess+.78*lamp+.27*trim+.64*mantel)+vec3(1.,.239,.027)*f*flicker);
    `)
  }
  return mat
}

export function fireside(){
  const group=new T.Group()
  group.name='Listening room'
  let seed=97253
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const time={value:0}, flicker={value:1.12}
  const {wood,wool,noise}=textures(rand)
  const oak=finish({map:wood,bumpMap:wood,bumpScale:.002,roughness:.48},flicker)
  const linen=finish({map:wool,bumpMap:wool,bumpScale:.0015,roughness:.93},flicker)
  const rock=finish(concrete(),flicker)
  const paint=finish({},flicker)
  const metal=finish({metalness:.68,roughness:.34},flicker)
  const glow=new T.MeshBasicMaterial({vertexColors:true})
  const brass=0xc79963,iron=0x252325,walnut=0x9d6237
  const gold=new T.Color(4.6,1.91,.47),amber=new T.Color(2.8,.73,.07)
  const batches=new Map()
  function part(g,m,tint){
    if(g.index){const raw=g;g=raw.toNonIndexed();raw.dispose()}
    const {position:p,normal:n,uv}=g.attributes
    const c=new T.Color(tint)
    const rgb=new Float32Array(p.count*3)
    const base=rand()
    for(let i=0;i<p.count;i++){
      c.toArray(rgb,i*3)
      if(m===rock||m===oak||m===linen){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
        const side=Math.abs(n.getX(i))>.5,flat=Math.abs(n.getY(i))>.5
        if(m===oak)uv.setXY(i,(flat?z:y)*.38+base,(side?z:x)*1.46+base)
        else {
          const scale=m===rock?.51:2.85
          uv.setXY(i,(side?z:x)*scale+base,(flat?z:y)*scale)
        }
      }
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    if(!batches.has(m))batches.set(m,[])
    batches.get(m).push(g)
  }
  function box(m,c,x,y,z,w,h,d,r=0,yaw=0,lean=0){
    const g=r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d)
    part(g.rotateZ(lean).rotateY(yaw).translate(x,y,z),m,c)
  }
  function disk(m,c,x,y,z,r,h,angle=0,segments=32){
    part(new T.CylinderGeometry(r,r,h,segments).rotateZ(angle).translate(x,y,z),m,c)
  }
  // A steel-framed extension cantilevered into the hillside.
  box(rock,0x817970,4.32,-3.12,14.94,7.73,6.14,7.44)
  box(rock,0xc5c0bc,8.16,1.8,14.99,.32,3.6,7.22)
  box(rock,0xb1a798,4.28,1.8,18.51,7.55,3.6,.32)
  box(paint,iron,4.28,3.77,14.98,8.04,.34,7.5)
  box(paint,0x36241d,4.32,-.042,14.88,7.38,.065,7.05)
  for(let i=0;i<36;i++){
    const x=.65+(i+.5)*7.35/36
    let z=11.38
    while(z<18.349){
      const end=Math.min(z+1.25+2.4*rand(),18.35)
      box(oak,[0x90694e,0xa6754c,0x916046,0x926544][i%4],x,-.009,(z+end)/2,.201,.018,end-z-.002)
      z=end
    }
    box(oak,i%3?0x795039:0x6e4630,x,3.566,14.86,.198,.068,6.92)
  }
  for(const z of [11.44,13.14,14.87,16.6,18.29]){
    box(metal,iron,.644,1.77,z,.164,3.56,.063)
    box(metal,brass,.729,1.78,z,.008,3.4,.012)
    box(oak,0x6c4026,4.34,3.481,z,7.33,.12,.089)
  }
  for(const y of [.061,3.45])box(metal,iron,.624,y,14.85,.19,.115,7.02)
  // Narrow reflective edge catches on the full height pane.
  const glass=new T.MeshStandardMaterial({color:0x869caa,roughness:.16,metalness:.35,transparent:true,opacity:.055,depthWrite:false,side:T.DoubleSide})
  const pane=new T.Mesh(new T.PlaneGeometry(6.93,3.35),glass)
  pane.rotation.y=PI/2
  pane.position.set(.61,1.776,14.86)
  group.add(pane)
  for(const [a,b,low] of [[.65,4.65,0],[6.39,8,0],[4.65,6.39,3.22]]){
    box(rock,0xfff4de,(a+b)/2,(low+3.6)/2,11.396,b-a,3.6-low,.03)
    if(!low)box(oak,walnut,(a+b)/2,.053,11.422,b-a,.106,.04)
  }
  for(const z of [11.48,18.24]){
    box(glow,gold,4.32,3.42,z,7.2,.014,.019)
    box(metal,iron,4.32,3.44,z,7.2,.04,.045)
  }
  for(let i=0;i<64;i++){
    const z=11.44+i*.109
    box(oak,i%4?0x73442a:0x86573c,7.953,1.78,z,.095,3.55,.092)
  }
  box(glow,gold,7.875,3.428,14.86,.014,.019,6.92)
  for(let i=0;i<4;i++){
    const z=12.18+1.79*i
    disk(metal,iron,6.50,3.45,z,.067,.16)
    disk(glow,gold,6.50,3.367,z,.052,.008)
  }

  // Dry-laid split limestone. Opening, smoke chamber and lintel are separate
  // solids so the stone returns are visible even from the window.
  box(rock,0x87796c,center,.14,17.90,3.41,.28,.9,.018)
  box(rock,0xd4c3ae,center,.309,17.89,3.43,.063,.895,.01)
  box(paint,0x211414,center,.81,18.263,2.53,.956,.15)
  box(paint,0x33211a,center,.37,17.97,2.61,.055,.56)
  for(const dx of [-1,1]){
    box(metal,iron,center+dx*1.24,.81,17.98,.065,.96,.555)
    box(rock,0x7e7265,center+dx*1.44,.81,18.07,.37,.96,.55)
  }
  box(rock,0x7d7064,center,2.427,18.07,3.23,2.23,.54)
  for(let row=0;row<20;row++){
    const y=.42+row*.16
    for(const [a,b] of row<6?[[-1.62,-1.27],[1.27,1.62]]:[[-1.62,1.62]]){
      let x=a
      while(x<b-.001){
        const w=b-x<.94?b-x:.24+rand()*.67
        const tone=.77+.53*rand()
        box(rock,new T.Color(0xd5c7b9).multiplyScalar(tone),center+x+w/2,y,17.787-rand()*.043,w-.007,.153,.129)
        x+=w
      }
    }
  }
  box(metal,iron,center,1.266,17.927,2.53,.081,.48)
  box(oak,0x6c4225,center,1.376,17.693,3.38,.14,.34,.012)
  box(glow,amber,center,1.30,17.627,2.81,.017,.012)
  group.add(fire(time,noise))
  for(let i=0;i<122;i++){
    const t=rand()
    const coal=new T.IcosahedronGeometry(.019+.041*rand(),0)
    const tint=t<.38?0x372424:new T.Color(7*t*t,.5*t*t,.01)
    part(coal.translate(center+(rand()-.5)*2.34,.417,17.755+rand()*.40),t<.38?paint:glow,tint)
  }
  for(let i=0;i<7;i++){
    const x=center-.94+i*.296
    const log=new T.CylinderGeometry(.047,.066,.43,10)
    log.rotateZ(1.39).rotateY((rand()-.5)*.68)
    part(log.translate(x,.484+.048*(i%2),17.88+rand()*.17),oak,0x3a1c11)
  }
  // A pair of oversized vintage reel flanges hung on a brass spindle.
  const reel=new T.Shape()
  reel.absarc(0,0,.581,0,PI*2)
  for(let i=0;i<6;i++){
    const a=PI*i/3
    const hole=new T.Path()
    hole.absarc(.352*cos(a),.352*sin(a),.139,0,PI*2,true)
    reel.holes.push(hole)
  }
  for(const z of [17.546,17.663]){
    const flange=new T.ExtrudeGeometry(reel,{depth:.009,bevelSize:.003,bevelThickness:.002,bevelSegments:1,curveSegments:20})
    part(flange.translate(center,2.435,z),metal,brass)
  }
  for(const [r,h,color] of [[.184,.12,iron],[.091,.18,brass],[.055,.205,iron]]){
    part(new T.CylinderGeometry(r,r,h,40).rotateX(PI/2).translate(center,2.435,17.61),metal,color)
  }
  for(const r of [.526,.554,.178])part(new T.TorusGeometry(r,.005,6,72).translate(center,2.435,17.538),metal,0xffd394)
  for(const x of [2.27,7.41]){
    box(metal,iron,x,1.98,18.27,.131,1.37,.132,.014)
    box(glow,gold,x,1.98,18.19,.047,1.32,.045,.016)
  }

  // Stitched wool, dark oak and cognac leather. Turn the reading chair in
  // toward the hearth, with its own suspended reading light.
  box(linen,0xb0a38a,3.41,.012,14.02,3.6,.024,4.19,.009)
  for(const side of [-1,1])for(const [inset,w] of [[.086,.019],[.128,.005],[.24,.039]]){
    box(linen,0x4f4038,3.41+side*(1.8-inset),.024,14.02,w,.002,4.17)
    box(linen,0x4f4038,3.41,.024,14.02+side*(2.095-inset),3.58,.002,w)
  }
  function seat(x,z,n,angle,c){
    const len=n*.895
    function piece(m,tint,dx,y,dz,w,h,d,r=0,tilt=0){
      box(m,tint,x+dx*cos(angle)+dz*sin(angle),y,z-dx*sin(angle)+dz*cos(angle),w,h,d,r,angle,tilt)
    }
    piece(oak,0x613620,0,.191,0,1.05,.139,len+.39,.038)
    for(let i=0;i<n;i++){
      const offset=.895*(i-(n-1)*.5)
      piece(linen,c,.102,.359,offset,.817,.25,.882,.084,-.005)
      piece(linen,c,-.351,.581,offset,.287,.712,.882,.104,.157)
      piece(linen,0x694533,.51,.333,offset,.005,.005,.712)
    }
    for(const end of [-1,1]){
      piece(linen,c,-.014,.373,end*(len/2+.104),1.025,.494,.203,.073)
      for(const dx of [-.393,.393])piece(metal,brass,dx,.079,end*(len/2+.076),.051,.136,.051,.009)
    }
    piece(linen,n===1?0x45322e:0x91512b,-.097,.634,-len*.5+.267,.195,.447,.501,.083,.287)
  }
  seat(2.51,13.86,3,0,0xe1ceb0)
  seat(1.88,17.18,1,.746,0xac6033)
  disk(metal,iron,2.92,2.56,17.78,.006,1.97)
  disk(metal,brass,2.92,1.63,17.78,.038,.093)
  part(new T.CylinderGeometry(.125,.26,.246,48).translate(2.92,1.47,17.78),linen,0xf7d29c)
  disk(glow,gold,2.92,1.343,17.78,.251,.012)
  disk(metal,brass,2.92,1.589,17.78,.13,.013)
  box(rock,0x9a8b76,4.085,.391,14.84,.997,.085,1.737,.039)
  for(const z of [14.36,15.32]){
    disk(oak,walnut,4.085,.189,z,.238,.324)
    disk(metal,brass,4.085,.055,z,.235,.061)
  }
  // Album jacket, two stacked monographs and a small ceramic bowl.
  for(const [i,c] of [0x732c1a,0xd7b074,0x282b2c].entries()){
    const y=.455+i*.042
    box(paint,c,4.12,y,14.56,.342,.042,.341,.004,.1*i)
    box(paint,0xdfcaa9,4.121,y,14.56,.345,.028,.339,0,.1*i)
  }
  disk(paint,0xd5733c,4.12,.562,14.56,.084,.002)
  const bowl=[0,.076,.111,.142,.154,.144,.124,.086,0].map((r,i)=>new T.Vector2(r,[0,0,.021,.055,.096,.096,.059,.028,.017][i]))
  part(new T.LatheGeometry(bowl,48).translate(4.066,.434,15.31),paint,0xb89371)

  // Hi-fi cabinet with slotted LP bays, brushed amplifier and a tonearm
  // suspended over the lead-in groove. The two speakers face across the sofa.
  box(oak,0x492b1c,7.67,.395,14.68,.529,.639,3.124)
  for(const y of [.119,.657])box(oak,walnut,7.631,y,14.68,.57,.095,3.158,.01)
  for(const z of [13.152,13.91,14.68,15.45,16.21])box(oak,walnut,7.609,.38,z,.54,.49,.057)
  const colors=[0xd9c499,0x3b3737,0x26424c,0xcca04d,0x8a3025,0x387066,0xe7d8bb]
  for(const z of [13.204,13.965,15.507]){
    for(let i=0;i<41;i++){
      const x=7.37+.017*rand(),h=.292+.04*rand()
      box(paint,colors[Math.floor(rand()*colors.length)],x,.173+h/2,z+.016*i,.045,h,.014)
    }
  }
  for(const y of [.271,.45]){
    box(metal,0xa59c8b,7.487,y,15.063,.255,.141,.64,.008)
    for(const dz of [-.228,.228])disk(metal,iron,7.33,y,15.063+dz,.045,.063,PI/2)
    for(let i=0;i<14;i++)box(glow,i<11?amber:gold,7.357,y,14.98+i*.012,.004,.009,.006)
  }
  for(const z of [12.74,16.61]){
    box(oak,0x77472b,7.659,.593,z,.492,1.183,.494,.024)
    box(paint,iron,7.404,.593,z,.031,1.158,.456,.014)
    for(const [y,r] of [[.274,.172],[.689,.159],[.986,.064]]){
      for(const [x,scale,c] of [[7.376,1,brass],[7.359,.944,iron],[7.351,.735,0x766e63],[7.345,.351,iron]]){
        disk(metal,c,x,y,z,r*scale,.018,PI/2,40)
      }
    }
  }
  box(oak,0xb07d4f,7.571,.759,14.51,.396,.082,.573,.013)
  disk(metal,0x827c73,7.565,.821,14.432,.162,.041)
  disk(paint,0x141315,7.565,.846,14.432,.151,.011,0,64)
  disk(paint,0xc0442b,7.565,.854,14.432,.049,.007)
  disk(metal,brass,7.565,.862,14.432,.004,.023)
  disk(metal,iron,7.69,.84,14.715,.036,.08)
  box(metal,brass,7.589,.882,14.643,.264,.011,.013,0,-.605)
  box(paint,iron,7.483,.871,14.566,.032,.029,.017,0,-.605)
  // Three pressings framed in the timber slats.
  for(let i=0;i<3;i++){
    const z=13.58+i*1.095
    box(metal,iron,7.85,1.995,z,.097,.927,.882)
    box(paint,0xf3e6cd,7.798,1.995,z,.011,.859,.809)
    const tint=[0xbc4526,0x235152,0xe3a344][i]
    box(paint,tint,7.789,1.995,z,.009,.628,.628)
    disk(paint,iron,7.777,1.995,z,.264,.012,PI/2,64)
    disk(paint,0xf8dfb8,7.769,1.995,z,.083,.006,PI/2)
    disk(metal,brass,7.759,1.995,z,.011,.016,PI/2)
  }
  for(const [material,parts] of batches){
    const mesh=new T.Mesh(mergeGeometries(parts),material)
    mesh.castShadow=mesh.receiveShadow=material!==glow
    group.add(mesh)
    parts.forEach(g=>g.dispose())
  }
  group.userData.update=(seconds,reduced)=>{
    const t=reduced?0:seconds
    time.value=t
    flicker.value=1.12+.145*sin(t*7.4)+.085*sin(t*12.4+.245*sin(t*3.21))+.057*cos(t*26.1)
  }
  return group
}
