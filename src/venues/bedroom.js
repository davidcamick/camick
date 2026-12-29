import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { asset } from '../data/asset.js'
import { aboutPhotos } from '../data/photos.mjs'
import { memories } from './bedroomPath.mjs'

const {PI,sin,cos,abs,max,min}=Math
const west=PI/2,east=-west,tau=2*PI
const iron=0x25242a,ink=0x121317,gold=0xc39150,oak=0x9b6042,coffee=0x573325,ivory=0xffefd6
const amber=new T.Color(4.5,1.84,.46),butter=new T.Color(2.4,1.29,.47),ice=new T.Color(.38,1.65,2.1)

// Texture frequencies are tied to metric dimensions as opposed to each prop.
function clothAndTimber(rnd){
  function repeat(pixel){
    const data=new Uint8ClampedArray(256*256*4)
    for(let y=0,i=0;y<256;y++)for(let x=0;x<256;x++,i+=4){
      data[i]=data[i+1]=data[i+2]=pixel(x,y)
      data[i+3]=255
    }
    const tex=new T.DataTexture(new Uint8Array(data.buffer),256,256)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.minFilter=T.LinearMipmapLinearFilter
    tex.magFilter=T.LinearFilter
    tex.anisotropy=4;tex.generateMipmaps=true;tex.needsUpdate=true
    return tex
  }
  const veins=Float32Array.from({length:256},rnd)
  const timber=repeat((x,y)=>{
    const u=x*PI/128,v=y*PI/128
    const t=y+3*sin(2*v+u)+.68*sin(7*v-3*u)+sin(3*v)
    const b=Math.floor(t),p=t-b
    return 174+33*((1-p)*veins[b&255]+p*veins[(b+1)&255])+26*sin(t*PI/16)+16*sin(8*v+2*sin(u))+24*rnd()
  })
  const linen=repeat((x,y)=>140+31*sin((x+y)*PI/4)+31*cos((y-x)*PI/2)+80*rnd())
  return {timber,linen}
}

// A soft projection of the actual corner glazing on every surface. Use the
// same local coordinates for the wall wash, computer spill and reading lamp.
function finish(params){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,...params})
  mat.customProgramCacheKey=()=> 'bedroom-v1'
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_maps>',`
      #include <lights_fragment_maps>
      vec3 p=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 sun=normalize(vec3(-.61,.323,-1.));
      vec2 pane=p.xy+sun.xy*p.z/(-sun.z);
      float blur=.016+.009*p.z;
      vec2 frame=abs(pane-vec2(-2.5,1.7))-vec2(.926,1.31);
      float aperture=1.-smoothstep(-blur,blur,max(frame.x,frame.y));
      aperture*=smoothstep(.019-blur,.045+blur,min(abs(pane.x+2.5),abs(pane.y-2.35)));
      float direct=aperture*max(dot(sun,n),0.);
      vec3 ray=vec3(-2.67,1.85,.27)-p;
      float sky=(.54+max(dot(n,normalize(ray)),0.))/(1.+dot(ray,ray)*.16);
      vec3 lamp=vec3(3.05,1.19,3.84)-p;
      float warm=(.25+max(dot(n,normalize(lamp)),0.))/(.13+dot(lamp,lamp));
      vec3 screen=vec3(-3.13,1.17,3.9)-p;
      float cool=(.14+max(dot(n,normalize(screen)),0.))/(.2+dot(screen,screen));
      vec3 shelf=vec3(3.15,1.67,clamp(p.z,4.52,5.89))-p;
      float pool=(.09+max(dot(n,normalize(shelf)),0.))*smoothstep(-.02,.16,shelf.y)/(.09+dot(shelf,shelf));
      float strip=exp(-2.9*length(vec2(p.z-.31,p.y-2.75)))*smoothstep(-1.7,-1.15,p.x);
      float desk=exp(-2.6*length(vec2(p.x+3.13,p.y-1.93)))*smoothstep(2.47,2.82,p.z);
      float base=min(min(3.5-abs(p.x),p.y),p.z);
      float wall=mix(.60,1.,smoothstep(.0,.42,base));
      vec3 indirect=vec3(.163,.123,.096)+vec3(.68,.58,.48)*sky+vec3(.12,.35,.54)*cool;
      indirect+=vec3(1.,.50,.19)*(.55*warm+.24*pool+2.4*strip+1.6*desk);
      irradiance+=PI*(wall*indirect+direct*vec3(3.6,1.68,.53));
      reflectedLight.directSpecular+=vec3(.42,.25,.13)*direct*pow(max(dot(n,normalize(sun+normalize(cameraPosition-p))),0.),28.)*(1.-roughnessFactor);
    `).replace('#include <opaque_fragment>',`
      // Project both ends of the visible ray into window space. Only the
      // segment inside the aperture picks up suspended golden-hour haze.
      vec2 eyePane=cameraPosition.xy+sun.xy*cameraPosition.z/(-sun.z);
      vec2 delta=pane-eyePane;
      vec2 inv=mix(vec2(-1.),vec2(1.),step(vec2(0.),delta))/max(abs(delta),vec2(.00001));
      vec2 t0=(vec2(-3.42,.39)-eyePane)*inv,t1=(vec2(-1.59,3.)-eyePane)*inv;
      vec2 lo=min(t0,t1),hi=max(t0,t1);
      float path=max(0.,min(1.,min(hi.x,hi.y))-max(0.,max(lo.x,lo.y)));
      float forward=max(0.,dot(normalize(p-cameraPosition),sun));
      outgoingLight+=vec3(.021,.011,.004)*path*length(vViewPosition)*(.44+2.6*pow(forward,5.));
      #include <opaque_fragment>
    `)
  }
  return mat
}

function artwork(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return {canvas,ctx,map,w,h}
}
function inkText(ctx,words,x,y,font,tint='#ffebc9',limit=1800){
  ctx.font=font;ctx.fillStyle=tint;ctx.fillText(words,x,y,limit)
}

// An original two-ink travel print. The stepped tower, Art Deco crown and
// circular hotel silhouette are cut out over a warm Georgia sky.
function atlanta(rand){
  const a=artwork(1024,624),c=a.ctx
  const grad=c.createLinearGradient(0,0,0,445)
  grad.addColorStop(0,'#1f4856');grad.addColorStop(.65,'#ee9c64');grad.addColorStop(1,'#fee4a6')
  c.fillStyle=grad;c.fillRect(0,0,a.w,a.h)
  c.fillStyle='#ffe6ab';c.beginPath();c.arc(355,269,117,0,tau);c.fill()
  for(let i=0;i<6;i++)c.fillRect(rand()*810,rand()*140+100,rand()*192,2+i%3)
  for(let i=0;i<65;i++){
    c.fillStyle=i<34?'#9e6360':'#754c49'
    c.fillRect(rand()*1024,280+rand()*100,10+rand()*78,210)
  }
  function tower(x,y,w,steps=0){
    c.fillStyle='#213341';c.fillRect(x,y,w,450-y)
    for(let i=1;i<=steps;i++)c.fillRect(x+i*5,y-i*14,w-i*10,16)
    c.fillStyle='#c39067'
    for(let row=y+8;row<438;row+=11)for(let u=x+5;u<x+w-2;u+=8)
      if(rand()<.38)c.fillRect(u,row,3,5)
  }
  for(const t of [[33,254,83],[122,193,60,3],[174,292,97],[276,312,47],[391,202,58,2],[492,161,75,4],[589,266,54,2],[704,219,66],[759,314,63],[853,234,67,1],[919,287,83]])tower(...t)
  c.fillStyle='#213341'
  c.beginPath();c.moveTo(512,106);c.lineTo(529,24);c.lineTo(547,106);c.fill()
  c.fillRect(696,211,82,14);c.fillRect(709,202,56,11);c.fillRect(735,173,3,32)
  for(let i=0;i<73;i++){c.beginPath();c.arc(rand()*1024,447,19+rand()*19,0,tau);c.fill()}
  c.fillRect(0,450,1024,174);c.textAlign='center'
  inkText(c,'A T L A N T A',512,554,'bold 100px Georgia, serif')
  inkText(c,'G   E   O   R   G   I   A',512,601,'500 24px sans-serif')
  return a
}

function desktop(code,rnd){
  const surface=artwork(768,432),c=surface.ctx
  c.fillStyle='#101822';c.fillRect(0,0,768,432)
  c.fillStyle='#202e37';c.fillRect(0,0,768,38);c.fillRect(0,38,134,394)
  for(let i=0;i<3;i++){c.fillStyle=['#ed9a87','#f8bc5e','#65c79f'][i];c.beginPath();c.arc(16+16*i,18,5,0,tau);c.fill()}
  inkText(c,code?'camick.org   /   studio.js':'ALABAMA   /   Gameday selects',154,24,'16px monospace')
  for(let i=0;i<13;i++){
    c.fillStyle=['#9ba3ad','#43b1d3','#f4d7a4'][i%3];c.fillRect(11,53+24*i,8,8)
    c.fillStyle='#778494';c.fillRect(30+i%2*12,54+24*i,30+rnd()*52,5)
  }
  if(code){
    const rows=['const lens = new THREE.PerspectiveCamera()','const world = new THREE.Scene()','','function sunrise(time) {','  const hours = Math.sin(time * 0.5)','  sun.position.y = hours','  world.add(sun)','  renderer.render(world, lens)','}','','function frame(time) {','  sunrise(time)','  requestAnimationFrame(frame)','}','','frame(0)']
    rows.forEach((line,i)=>{
      inkText(c,''+(i+1),151,65+22*i,'14px monospace','#8b94ae')
      inkText(c,line,187,65+22*i,'16px monospace',['#d899ce','#9bd8db','#b6c0d0','#f3d28a'][i%4])
    })
  }else{
    for(let row=0;row<5;row++)for(let x=163;x<680;){
      const w=22+rnd()*94
      c.fillStyle=row>2?'#308782':['#508bbb','#9c64a8','#a78659'][row]
      c.fillRect(x,256+row*31,Math.min(w,708-x),27)
      c.fillStyle='#d3e3ed'
      for(let j=1;j<Math.min(w,708-x);j+=2)c.fillRect(x+j,266+row*31,1,11*rnd())
      x+=w+3
    }
    c.fillStyle='#eba365';c.fillRect(373,236,2,178)
    for(let j=0;j<52;j++){c.fillStyle=j>41?'#ff986d':'#6bc38a';c.fillRect(732,402-6*j,14,4)}
  }
  return surface
}

export function createBedroom(mobile,invalidate=()=>{},tourOnly=false){
  let seed=38677
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const scene=new T.Scene()
  scene.name='David’s bedroom'
  scene.background=new T.Color(.58,.68,.82)
  scene.add(new T.HemisphereLight(0xffebd5,0x8a6153,.38))
  const key=new T.DirectionalLight(0xffedce,.43)
  key.position.set(-4,4,-1);scene.add(key)
  const {timber,linen}=clothAndTimber(rnd)
  const paint=finish({}),metal=finish({metalness:.43,roughness:.38})
  const wood=finish({map:timber,bumpMap:timber,bumpScale:.0018,roughness:.48})
  const wool=finish({map:linen,bumpMap:linen,bumpScale:.001,roughness:.87})
  const glow=new T.MeshBasicMaterial({vertexColors:true})
  const batches=new Map()
  const updates=[]
  const add=(o,x,y,z,parent=scene)=>{o.position.set(x,y,z);parent.add(o);return o}
  let root=scene
  function part(m,tint,g,x=0,y=0,z=0){
    if(g.index){const indexed=g;g=indexed.toNonIndexed();indexed.dispose()}
    g.translate(x,y,z)
    const {position:p,normal:n,uv}=g.attributes,col=new T.Color(tint)
    const rgb=new Float32Array(p.count*3),offset=rnd()
    for(let i=0;i<p.count;i++){
      col.toArray(rgb,i*3)
      if(m===wood||m===wool){
        const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
        const side=abs(n.getX(i))>.5,floor=abs(n.getY(i))>.5
        if(m===wood)uv.setXY(i,(floor?w:v)*.43+offset,(side?w:u)*1.97+offset)
        else uv.setXY(i,(side?w:u)*2.5+offset,(floor?w:v)*2.5)
      }
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    if(!batches.has(root))batches.set(root,new Map())
    const set=batches.get(root)
    if(!set.has(m))set.set(m,[])
    set.get(m).push(g)
  }
  const box=(m,c,x,y,z,w,h,d,r=0,yaw=0,roll=0,tilt=0)=>{
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    part(m,c,g.rotateX(tilt).rotateZ(roll).rotateY(yaw),x,y,z)
  }
  const oval=(m,c,x,y,z,w,h,d,roll=0,yaw=0,n=12)=>part(m,c,
    new T.SphereGeometry(1,n,max(5,n>>1)).scale(w,h,d).rotateZ(roll).rotateY(yaw),x,y,z)
  const tube=(m,c,x,y,z,r,h,roll=0,top=r,n=20)=>part(m,c,
    new T.CylinderGeometry(top,r,h,n).rotateZ(roll),x,y,z)
  const cord=(m,c,r,points,n=6)=>part(m,c,new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),points.length*3,r,n))
  function print(a,x,y,z,w,h,yaw=0,tint=.91){
    const m=new T.MeshBasicMaterial({map:a.map,color:new T.Color(tint,tint,tint)})
    const o=add(new T.Mesh(new T.PlaneGeometry(w,h),m),x,y,z)
    o.rotation.y=yaw
    return o
  }
  function photo(a,name,x,y,w,h){
    const image=new Image()
    image.decoding='async'
    const clean=()=>{image.onload=image.onerror=null;a.map.removeEventListener('dispose',clean)}
    a.map.addEventListener('dispose',clean)
    image.onload=()=>{
      clean()
      const scale=max(w/image.width,h/image.height),sw=image.width*scale,sh=image.height*scale
      a.ctx.save();a.ctx.beginPath();a.ctx.rect(x,y,w,h);a.ctx.clip()
      a.ctx.drawImage(image,x+(w-sw)*.5,y+(h-sh)*.5,sw,sh)
      a.ctx.restore();a.map.needsUpdate=true;invalidate()
    }
    image.onerror=clean;image.src=asset(name)
  }
  function label(text,x,y,z,width,yaw=0,code){
    const a=artwork(512,70),c=a.ctx
    c.fillStyle='#2d211c';c.fillRect(0,0,512,70)
    c.textAlign='center'
    inkText(c,text,256,46,'bold 30px monospace','#ffe0a4',484)
    const o=print(a,x,y,z,width,width*70/512,yaw)
    if(code!=null)o.userData.keepsake=code
    return o
  }
  const contact=artwork(128,128)
  const grad=contact.ctx.createRadialGradient(64,64,1,64,64,64)
  grad.addColorStop(0,'rgba(18,7,3,.84)');grad.addColorStop(.58,'rgba(18,7,3,.55)');grad.addColorStop(1,'rgba(18,7,3,0)')
  contact.ctx.fillStyle=grad;contact.ctx.fillRect(0,0,128,128)
  const occlusion=new T.MeshBasicMaterial({map:contact.map,transparent:true,depthWrite:false})
  function shadow(x,z,w,d,y=.003){
    const o=add(new T.Mesh(new T.PlaneGeometry(w,d),occlusion),x,y,z)
    o.rotation.x=-west
  }
  // Window seat, west corner and passage. Separate, recessed trim returns
  // give the light source a real depth from either end of the room.
  box(paint,coffee,0,-.07,4,7.1,.09,8.08)
  box(paint,coffee,0,3.46,4,7.1,.04,8.08)
  for(let i=0;i<34;i++){
    const x=-3.5+(i+.5)*7/34
    for(let z=0;z<8;){
      const end=min(8,z+1+2*rnd())
      box(wood,[0xbb8156,0xb17750,0x986443][i%3],x,-.015,(z+end)/2,.203,.03,end-z-.002)
      z=end
    }
    box(wood,i%4?0x805339:0x754931,x,3.394,4,.201,.09,8)
  }
  box(paint,0xe1cdaf,3.56,1.68,3.17,.12,3.37,6.35)
  box(paint,0xdbcdb5,-3.56,1.68,4.30,.12,3.37,4)
  box(paint,0x554039,.99,1.68,-.08,5.03,3.4,.16)
  for(let i=0;i<58;i++)box(wood,i%5?0x75452c:0x805036,-1.48+.086*i,1.67,.019,.078,3.34,.044)
  box(wood,coffee,1.03,2.84,.18,4.65,.07,.35)
  box(glow,butter,1.03,2.795,.297,4.6,.013,.022)
  for(const s of [-1,1]){
    box(paint,0xded0b5,s*2.25,1.69,6.37,2.5,3.38,.14)
    box(wood,coffee,s*1.089,1.7,7.2,.177,3.4,1.85)
    box(wood,oak,s*1.047,1.38,6.284,.133,2.76,.139)
    box(wood,coffee,s*2.25,.085,6.265,2.5,.17,.07)
    box(wood,coffee,s*3.449,.085,3.16,.106,.17,6.3)
  }
  box(wood,oak,0,2.73,6.28,2.23,.114,.14)
  box(paint,0xded0b5,0,3.04,6.37,2,.68,.14)
  // Matching opening at the studio threshold. Leave the passage clear
  // below the lintel for the moving leaves and the view back into the house.
  box(wood,coffee,0,3.005,8,2.04,.79,.38)
  for(const z of [.2,2.3,4.32,6.14]){
    box(wood,coffee,0,3.251,z,7,.207,.135)
    for(const x of [-2.15,2.15]){
      tube(metal,iron,x,3.119,z,.077,.061)
      tube(glow,butter,x,3.083,z,.055,.012)
    }
  }
  for(const [y,h] of [[.167,.334],[3.19,.32],[2.35,.048]]){
    box(wood,coffee,-2.50,y,-.017,2,h,.155)
    box(wood,coffee,-3.51,y,1.14,.155,h,2.36)
  }
  for(const x of [-3.45,-2.5,-1.555])box(metal,iron,x,1.675,.01,.064,2.72,.12)
  for(const z of [1.15,2.26])box(metal,iron,-3.49,1.675,z,.12,2.72,.067)
  box(wood,oak,-2.5,.36,.064,2.04,.056,.314)
  box(wood,oak,-3.43,.36,1.2,.314,.056,2.37)
  for(let i=0;i<17;i++){
    const x=-1.74+.026*i
    box(wool,i%2?0xf0d9b1:0xe6cda6,x,1.59,.18+.064*cos(i*.93),.055,3.085,.115,.017,.59*sin(i*.93))
  }
  for(let i=0;i<14;i++){
    const z=2.05+.032*i
    box(wool,ivory,-3.34+.065*cos(i),1.59,z,.113,3.085,.067,.019,.6*sin(i))
  }

  // Five photographs are printed independently, with a warm rag-paper mat.
  const photos=[
    [0,1.68,.90,1.35],[2.09,1.76,.74,1.11],
    [1.05,1.81,1.04,.693],[2.98,1.55,.60,.75],[-.942,1.54,.60,.90]
  ]
  photos.forEach(([x,y,w,h],i)=>{
    box(wood,i%2?coffee:iron,x,y,.082,w+.16,h+.16,.092)
    box(metal,gold,x,y,.126,w+.122,h+.122,.015)
    box(paint,ivory,x,y,.137,w+.113,h+.113,.012)
    const a=artwork(mobile?384:640,Math.round((mobile?384:640)*h/w))
    photo(a,aboutPhotos[i].src,0,0,a.w,a.h)
    const o=print(a,x,y,.145,w,h,0,.81)
    o.name=aboutPhotos[i].title
  })
  const ig=artwork(768,288),c=ig.ctx
  c.fillStyle='#29201c';c.fillRect(0,0,ig.w,ig.h)
  c.strokeStyle='#ffc384';c.lineWidth=11
  c.beginPath();c.roundRect(54,78,134,134,36);c.stroke()
  c.beginPath();c.arc(121,145,32,0,tau);c.stroke()
  c.fillStyle='#ffc384';c.beginPath();c.arc(160,106,8,0,tau);c.fill()
  inkText(c,'I N S T A G R A M',223,118,'27px monospace','#edb989')
  inkText(c,'@davidcamick',220,186,'bold 62px sans-serif')
  box(metal,gold,1.05,1.02,.077,1.095,.45,.074)
  print(ig,1.05,1.02,.121,1.04,.39).userData.profile=true

  // Warm, hand-blocked runner. Each border follows the outside of the pile.
  box(wool,0x8d4737,0,.009,3.4,3.15,.018,4.76)
  for(const s of [-1,1]){
    for(const d of [.028,.108,.141]){
      box(wool,0xe0ad75,s*(1.575-d),.019,3.4,.011,.002,4.75-d*2)
      box(wool,0xe0ad75,0,.019,3.4+s*(2.38-d),3.15-d*2,.002,.011)
    }
    for(let i=0;i<27;i++)box(wool,i%3?0x543734:0xf1ca98,s*1.50,.019,1.2+i*.168,.045,.002,.045,0,.785)
  }

  // Desktop, two separate displays, compact PC, keyboard and mouse.
  box(wood,oak,-3.035,.765,4.245,.912,.072,3.47,.021)
  for(const z of [2.86,5.66]){
    box(wood,coffee,-3.08,.363,z,.76,.726,.56)
    for(let i=0;i<3;i++){
      box(wood,oak,-2.691,.153+i*.225,z,.037,.214,.54,.006)
      box(metal,gold,-2.655,.20+i*.225,z,.04,.016,.14)
    }
  }
  box(wood,oak,-3.318,1.976,4.24,.364,.048,3.48)
  box(glow,butter,-3.18,1.943,4.24,.016,.012,3.413)
  for(let i=0;i<19;i++){
    const h=.177+.17*rnd()
    box(wool,[0x62463a,0x544548,0x996544,0xb39669,0x2c4559][i%5],-3.31,2+h*.5,2.73+i*.046,.21,h,.043)
    box(paint,gold,-3.199,2+h-.05,2.73+i*.046,.006,.009,.039)
  }
  for(const z of [3.48,4.27]){
    box(metal,iron,-3.234,.821,z,.235,.031,.245,.012)
    box(metal,iron,-3.284,1.016,z,.051,.386,.072)
    box(metal,ink,-3.192,1.19,z,.051,.453,.785,.016)
    const screen=desktop(z===4.27,rnd)
    if(z===3.48)photo(screen,'/assets/portfolio/bama-cinematic-sm.webp',310,43,329,185)
    print(screen,-3.165,1.19,z,.75,.422,west,1.36).userData.keepsake=50
  }
  box(metal,0x324338,-3.105,.992,2.817,.372,.38,.185,.014)
  for(let i=0;i<18;i++)box(metal,ink,-3.24+i*.017,1.017,2.912,.008,.287,.004)
  box(wood,oak,-2.916,.875,2.817,.014,.132,.18)
  oval(glow,ice,-2.904,.869,2.85,.005,.004,.004)
  box(wool,ink,-2.827,.808,3.95,.454,.011,1.16)
  box(metal,iron,-2.788,.829,3.863,.16,.02,.461,.008)
  for(let i=0;i<5;i++)for(let j=0;j<15;j++)
    box(paint,i===0?0x728089:0xaeb3b1,-2.849+.029*i,.845,3.66+j*.029,.024,.014,.025)
  oval(paint,0xe3e1da,-2.779,.838,4.211,.059,.029,.033)
  label('MY EDITING DESK',-2.571,.763,3.91,.46,west,50)
  shadow(-2.70,3.93,2.64,2.82)

  if(!tourOnly){
    // The moving gantry follows the exact outer contour of the vase. A lathed
    // surface is progressively revealed one ring at a time under the hot end.
    const printerX=-3.05,printerZ=5.32
    box(metal,iron,printerX,.854,printerZ,.57,.106,.58,.013)
    box(metal,0x9f7d49,printerX,.913,printerZ,.397,.01,.406)
    for(const s of [-1,1])for(const u of [-1,1]){
      box(metal,iron,printerX+s*.255,1.155,printerZ+u*.267,.037,.56,.037)
      tube(metal,gold,printerX+s*.222,1.155,printerZ+u*.235,.006,.549)
    }
    box(metal,0x424748,printerX,1.445,printerZ,.568,.057,.58,.012)
    box(glow,ice,printerX,1.414,printerZ,.407,.006,.012)
    tube(paint,0xc47c40,printerX,1.626,printerZ,.143,.127,west)
    for(const s of [-1,1])tube(metal,iron,printerX+s*.072,1.626,printerZ,.153,.02,west)
    tube(metal,gold,printerX,1.626,printerZ,.034,.182,west)
    const vase=(u)=>.072+.038*sin(u*6.14)-.009*cos(11*u)
    const levels=100,steps=48
    const shape=Array.from({length:levels+1},(_,i)=>new T.Vector2(vase(i/levels),.253*i/levels))
    const clay=new T.LatheGeometry(shape,steps)
    // LatheGeometry indexes each angular column first. Order by layer instead.
    const source=clay.index.array,index=[]
    for(let i=0;i<levels;i++)for(let j=0;j<steps;j++){
      const k=(j*levels+i)*6
      for(let n=0;n<6;n++)index.push(source[k+n])
    }
    clay.setIndex(index)
    const model=add(new T.Mesh(clay,new T.MeshStandardMaterial({color:0xe47a2e,emissive:0x723412,side:T.DoubleSide})),printerX,.918,printerZ)
    model.name='Printing a vase'
    const rails=add(new T.Group(),printerX,.918,printerZ)
    root=rails
    for(const s of [-1,1])box(metal,0xb5bbc1,0,.054,s*.032,.495,.012,.012)
    const head=add(new T.Group(),0,0,0,rails)
    root=head
    box(paint,0xa8afb0,0,.063,0,.101,.083,.104,.012)
    tube(metal,gold,0,.011,0,.003,.022,0,.014)
    box(glow,ice,.053,.074,0,.003,.011,.066)
    root=scene
    updates.push((t,reduced)=>{
      const phase=reduced?.61:.04+.96*((t%70)/70),layer=Math.floor(phase*levels)
      clay.setDrawRange(0,Math.floor(phase*levels*steps)*6)
      const a=phase*levels*tau,r=vase(phase)
      rails.position.y=.918+(layer+1)*.253/levels
      head.position.x=r*sin(a);rails.position.z=printerZ+r*cos(a)
    })
    label('3D PRINTER',-2.571,.763,5.32,.44,west,51)
  }

  // David at the edit. The posture is modelled around real points of contact
  // with the keys, armrests, seat and floor rather than a standing rig.
  const skin=0xdba17e,hoodie=0x676847,hair=0x331f19
  const chair=-2.34
  box(wool,iron,chair,.473,3.91,.51,.102,.53,.05)
  box(wool,iron,chair+.227,.741,3.91,.087,.556,.443,.043,0,-.12)
  tube(metal,iron,chair,.24,3.91,.056,.397)
  for(let i=0;i<5;i++){
    const a=tau*i/5
    box(metal,iron,chair+.175*sin(a),.102,3.91+.175*cos(a),.046,.047,.35,0,a)
    oval(metal,ink,chair+.31*sin(a),.057,3.91+.31*cos(a),.04,.05,.04)
  }
  const hoodieBody=new T.LatheGeometry([[.208,.533],[.19,.565],[.212,.62],[.208,.73],[.219,.935],[.209,1.027],[.17,1.091],[.082,1.146]].map(p=>new T.Vector2(...p)),24)
  part(wool,hoodie,hoodieBody.scale(.76,1,1).rotateZ(.14),-2.259,0,3.91)
  oval(wool,0x434435,-2.303,1.021,3.91,.091,.122,.166,.34)
  oval(wool,hoodie,-2.358,1.087,3.91,.135,.067,.166,.2)
  tube(paint,skin,-2.468,1.145,3.91,.064,.111)
  oval(paint,skin,-2.483,1.267,3.91,.107,.136,.087,.18)
  oval(paint,skin,-2.578,1.252,3.91,.03,.023,.017)
  oval(wool,hair,-2.46,1.335,3.91,.131,.115,.113)
  for(let i=0;i<49;i++){
    const a=i*2.4,b=i/49,r=Math.sqrt(1-b*b)
    oval(wool,i%3?hair:0x462922,-2.466+.13*r*sin(a),1.317+.114*b+.01*sin(9*a),3.91+.105*r*cos(a),.029,.038,.028,.53*sin(a),a,8)
  }
  for(const s of [-1,1]){
    oval(paint,skin,-2.44,1.256,3.91+.083*s,.023,.032,.017)
    oval(paint,ink,-2.573,1.275,3.91+.039*s,.006,.004,.009)
    oval(paint,hair,-2.57,1.292,3.91+.04*s,.008,.005,.018)
    oval(wool,0x2d3342,-2.51,.56,3.91+s*.116,.279,.096,.103)
    oval(wool,0x303645,-2.741,.332,3.91+s*.14,.071,.238,.077,.061)
    box(wool,ivory,-2.808,.081,3.91+s*.155,.269,.119,.121,.045)
    box(paint,0xe8ddd0,-2.808,.026,3.91+s*.155,.275,.042,.125,.019)
    const handZ=s===1?4.21:3.78
    cord(wool,hoodie,.077,[[-2.395,1.014,3.91+s*.188],[-2.351,.868,3.91+s*.246],[-2.38,.79,3.91+s*.254],[-2.52,.84,3.91+s*.245],[-2.676,.884,handZ]],11)
    oval(paint,skin,-2.738,.89,handZ,.079,.029,.047)
    for(let i=-2;i<=1;i++)oval(paint,skin,-2.8,.871,handZ+.018*i,.046,.012,.01,.24)
  }
  cord(metal,ink,.012,[[-2.443,1.244,3.8],[-2.444,1.411,3.814],[-2.447,1.459,3.91],[-2.445,1.411,4.006],[-2.443,1.244,4.02]])
  for(const s of [-1,1])oval(metal,iron,-2.44,1.254,3.91+.108*s,.063,.069,.027)

  // The low bed, stitched duvet, folded blanket and open laptop.
  box(wood,coffee,2.285,.217,2.27,2.294,.331,1.944,.037)
  box(wood,oak,3.388,.6,2.27,.16,1.2,2.03,.033)
  for(let i=0;i<6;i++)box(wool,0x956343,3.29,.825,1.444+i*.33,.094,.629,.326,.046)
  box(wool,ivory,2.253,.468,2.27,2.211,.268,1.89,.11)
  shadow(2.24,2.29,3.3,2.87,.022)
  const quilt=new T.PlaneGeometry(2.47,2.23,mobile?42:70,mobile?34:58).rotateX(-west)
  const v=quilt.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),z=v.getZ(i)
    const X=Math.max(0,-x-1.045),Z=max(0,abs(z)-.929)
    const fold=.009*sin(x*23+z*2)+.012*cos(x*7+z*12)+.005*sin(43*z+9*x)
    v.setXYZ(i,x+X*.79,fold-1.56*(X+Z)+.011*cos(25*x)*cos(25*z),z-Math.sign(z)*Z*.77)
  }
  quilt.computeVertexNormals()
  part(wool,0xf1dfc3,quilt,2.161,.649,2.27)
  for(const z of [1.82,2.72]){
    box(wool,ivory,2.97,.792,z,.525,.242,.79,.113,0,.361)
    box(wool,0x47534e,2.744,.808,z,.232,.433,.475,.092,0,-.29)
  }
  box(wool,0xc78255,1.39,.691,2.27,.461,.061,2.042,.023)
  for(const z of [1.244,3.296])box(wool,0xc78255,1.39,.514,z,.461,.391,.052,.019)
  for(const x of [1.212,1.258,1.56])box(wool,0xf8c989,x,.722,2.27,.018,.005,2.033)
  box(metal,0xacaeb3,1.793,.74,2.92,.277,.018,.405,.009)
  box(paint,ink,1.836,.752,2.92,.144,.01,.371)
  box(metal,iron,1.954,.877,2.92,.016,.272,.403,.008,0,-.196)
  const laptop=print(desktop(true,rnd),1.944,.88,2.92,.383,.222,east,1.38)
  laptop.rotation.order='ZXY';laptop.rotation.z=-.196;laptop.userData.keepsake=52
  if(!tourOnly){
    box(wood,coffee,3.395,2.1,2.27,.10,1.29,2.065)
    box(paint,ivory,3.334,2.1,2.27,.04,1.209,1.971)
    print(atlanta(rnd),3.307,2.1,2.27,1.82,1.11,east,.678).userData.keepsake=54
  }
  box(wood,oak,3.043,.365,3.84,.693,.73,.708,.02)
  for(let i=0;i<3;i++){
    box(wood,coffee,2.695,.19+.205*i,3.84,.029,.195,.668)
    box(metal,gold,2.661,.207+.205*i,3.84,.054,.022,.205)
  }
  tube(metal,gold,3.05,.752,3.84,.13,.041)
  tube(metal,gold,3.05,.975,3.84,.016,.433)
  tube(glow,butter,3.05,1.203,3.84,.209,.31,0,.134,36)
  tube(metal,gold,3.05,1.05,3.84,.211,.012)
  shadow(3.05,3.84,1.34,1.18)
  if(!tourOnly){
    // Lion. A soft halo of individually tapered tufts breaks up the outline
    // around the folded paws, wiry beard, ears and curled tail.
    shadow(.76,2.28,1.29,1.62,.022)
    oval(wool,0x655041,.76,.077,2.28,.361,.075,.463,0,0,32)
    part(wool,0x957454,new T.TorusGeometry(.36,.07,10,36).rotateX(-west).scale(.856,1,1.147),.76,.122,2.28)
    const lion=add(new T.Group(),.76,.123,2.28)
    lion.name='Lion, sound asleep';root=lion
    const blonde=0xe7b461,cream=0xffda91
    oval(wool,blonde,.046,.13,-.061,.157,.124,.248,-.1,.12,20)
    oval(wool,0xc6964c,.105,.123,-.166,.145,.119,.129)
    cord(wool,blonde,.043,[[.14,.11,-.203],[.027,.081,-.28],[-.091,.078,-.219],[-.118,.113,-.08]])
    for(const s of [-1,1]){
      oval(wool,cream,-.145+s*.042,.058,.195,.044,.039,.102)
      const x=-.042+s*.086
      tube(wool,blonde,x,.244,.127,.053,.145,-s*.19,.006,8)
      tube(wool,0xb17d48,x,.256,.15,.034,.094,-s*.19,.004,8)
    }
    oval(wool,blonde,-.072,.156,.148,.124,.097,.115,0,0,18)
    oval(wool,cream,-.13,.118,.221,.078,.063,.064)
    for(let i=0;i<(mobile?155:299);i++){
      const a=i*2.399,b=rnd(),r=Math.sqrt(1-b*b),head=i%2
      const x=head?-.072+.114*r*sin(a):.046+.149*r*sin(a)
      const y=head?.156+.089*b:.132+.115*b
      const z=head?.148+.105*r*cos(a):-.056+.229*r*cos(a)
      oval(wool,i%4?blonde:cream,x,y,z,.011,.024+rnd()*.026,.013,-1.84+b*1.45,a-PI/2,6)
    }
    for(const s of [-1,1]){
      const x=-.13+.046*s,z=.24+.027*s
      cord(paint,0x4e2b18,.005,[[x-.017,.181,z-.009],[x,.174,z],[x+.016,.181,z+.009]])
    }
    oval(paint,ink,-.166,.127,.268,.026,.02,.017,0,-.54)
    root=scene
    updates.push((t,reduced)=>lion.scale.y=1+(reduced?0:.024*sin(2.04*t)))
    box(wool,0xb12a24,.76,.14,2.76,.23,.097,.018,.008)
    label('LION',.76,.142,2.771,.209,0,55)
  }

  // Camera cabinet with a viewfinder, grip, lens mount, ribbed focus rings,
  // glass elements at different depths and the cream 70–200 zoom.
  box(wood,coffee,3.258,1.018,5.23,.46,2.036,1.81,.023)
  box(wood,oak,3.004,1.35,5.23,.099,.672,1.718)
  for(const z of [4.35,6.11])box(wood,coffee,2.997,1.349,z,.33,.748,.056)
  for(const y of [1.017,1.713])box(wood,oak,3.02,y,5.23,.49,.055,1.815,.009)
  box(glow,butter,2.861,1.678,5.23,.016,.012,1.701)
  for(const z of [4.66,5.23,5.8]){
    box(wood,oak,3.015,.494,z,.061,.897,.547,.009)
    box(metal,gold,2.972,.825,z,.036,.036,.05)
  }
  function lens(z,r,h,long){
    const x=2.855,base=1.046
    tube(metal,long?ivory:ink,x,base+h/2,z,r,h)
    for(const f of [.18,.565,.87])tube(metal,iron,x,base+h*f,z,r*1.049,h*.178)
    tube(metal,0xb38e55,x,base+h*.415,z,r*1.018,.006)
    tube(metal,0x214861,x,base+h+.002,z,r*.877,.005)
  }
  lens(4.61,.062,.31,true);lens(4.88,.058,.153,false);lens(5.69,.057,.134,false)
  box(wool,ink,2.888,1.114,5.24,.087,.137,.197,.018)
  box(paint,iron,2.852,1.12,5.167,.105,.126,.059,.018)
  box(metal,ink,2.881,1.191,5.264,.092,.054,.07,.013)
  tube(metal,iron,2.875,1.192,5.179,.021,.021)
  tube(metal,0xea7331,2.839,1.115,5.264,.052,.018,west)
  tube(metal,ink,2.788,1.115,5.264,.049,.092,west)
  for(let i=0;i<4;i++)tube(metal,iron,2.762+i*.016,1.115,5.264,.052,.007,west)
  tube(metal,0x24516d,2.738,1.115,5.264,.042,.011,west)
  oval(glow,ice,2.73,1.131,5.255,.003,.006,.009)
  const brand=artwork(256,64)
  brand.ctx.textAlign='center';inkText(brand.ctx,'SONY',128,52,'bold 58px serif','#ffffff')
  print(brand,2.833,1.196,5.264,.056,.014,east)
  label('SONY α7 V',2.77,1.015,5.263,.35,east,53)
  label('70–200 mm',2.77,1.015,4.61,.268,east,53)
  label('28–70 mm',2.77,1.015,4.908,.243,east,53)
  label('35 mm',2.77,1.015,5.69,.238,east,53)

  // The view has real parallax across the two sides of the corner window.
  // The nearer spruce trees stand clear of the distant atmospheric layers.
  const sky=add(new T.Mesh(new T.SphereGeometry(120,20,13),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
    void main(){dir=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
    void main(){
      vec3 v=normalize(dir);
      float r=length(v-normalize(vec3(-.61,.323,-1.)));
      vec3 color=mix(vec3(1.9,1.31,.76),vec3(.17,.34,.68),smoothstep(.05,.8,v.y));
      color+=vec3(1.,.52,.16)*(.019/(.00081+r*r)+6.*(1.-smoothstep(.022,.027,r)));
      gl_FragColor=vec4(color,1.);
    }`
  })),0,0,0)
  sky.renderOrder=-20
  for(let i=0;i<4;i++){
    const ridge=new T.PlaneGeometry(150,30,112,1)
    const p=ridge.attributes.position
    for(let j=0;j<113;j++)p.setY(j,3.6+i*2+sin(j*.16+i)+.84*cos(j*.43)+.38*rnd())
    const r=19+i*12
    part(glow,[0x7d7972,0xa5978b,0xb9a99a,0xecbd96][i],ridge.rotateY(.74),-r,0,-r)
  }
  for(let i=0;i<51;i++){
    const x=-6-rnd()*18,z=-13+rnd()*23,h=2+rnd()*5
    for(let n=0;n<6;n++){
      tube(glow,n%3?0x4a514b:0x756e58,x,h*(n*.113+.275)-1.7,z,(.185-.017*n)*h,h*.37,0,0,8)
    }
  }
  // Brass planter and long arching leaves sit in silhouette against the glass.
  tube(paint,0xad5738,-2.99,.268,.609,.19,.538,0,.262)
  tube(paint,coffee,-2.99,.54,.609,.244,.017)
  for(let i=0;i<17;i++){
    const a=i*2.4,h=.83+.83*rnd(),x=-2.99+.31*sin(a),z=.609+.31*cos(a)
    cord(paint,0x52603d,.009,[[-2.99,.422,.609],[-2.99,.88,.609],[x,h,z]])
    oval(paint,i%2?0x718350:0x405639,x,h,z,.122,.25,.024,-.64,a)
  }
  shadow(-2.99,.609,1,1)
  // Sparse dust catches the same projection used by the furniture shader.
  const specks=new T.BufferGeometry(),points=[]
  for(let i=0;i<(mobile?240:560);i++){
    const z=5.5*rnd(),y=.43+2.53*rnd()-.323*z
    if(y>0)points.push(-3.4+1.79*rnd()+.61*z,y,z)
  }
  specks.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const clock={value:0}
  scene.add(new T.Points(specks,new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock;varying float strength;
    void main(){
      float f=dot(position,vec3(4.4,23.,1.5))+.31*clock;
      vec3 p=position+.105*vec3(sin(f),cos(f),sin(f*.54));
      float d=distance(cameraPosition,p);
      strength=(.02+.34*pow(.5+.5*cos(3.*f),5.))*smoothstep(.25,.86,d);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp(6.8/max(d,.2),1.,6.);
    }`,
    fragmentShader:`varying float strength;
    void main(){gl_FragColor=vec4(1.3,.73,.22,strength*(1.-smoothstep(.02,.5,length(gl_PointCoord-.5))));}`
  })))
  updates.push((t,reduced)=>clock.value=reduced?0:t)
  for(const [parent,set] of batches)for(const [material,parts] of set){
    const geometry=mergeGeometries(parts)
    parent.add(new T.Mesh(geometry,material))
    for(const g of parts)g.dispose()
  }
  // The CPU pick volumes and keyboard sightline checks use one definition.
  // Suppress color/depth writes so the target remains a transparent hit area.
  const hidden=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
  hidden.visible=false
  for(const [code,x,y,z,w,h,d] of memories){
    if(code<50||tourOnly&&[51,54,55].includes(code))continue
    const o=add(new T.Mesh(new T.BoxGeometry(w,h,d),hidden),x,y,z)
    o.userData.keepsake=code
  }
  return {scene,update(t,reduced){for(const update of updates)update(t,reduced)}}
}
