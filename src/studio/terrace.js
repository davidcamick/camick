import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { scope, bearing, elevation } from './house.mjs'

const {sin,cos,PI,exp}=Math
const tau=PI*2
const vec=(...args)=>new T.Vector3(...args)
const bell=x=>exp(-x*x)

// Eight separate grain patterns, each with its own latewood, knots, and
// shallow checking along the fibres. The same grain controls microrelief.
function cedar(rand){
  const w=1024,h=512,pixels=new Uint8ClampedArray(w*h*4)
  for(let n=0;n<8;n++){
    const roots=Array.from({length:3},()=>[rand()*w,rand()*76-6,rand()*8+3])
    const grain=Float32Array.from({length:1024},rand)
    for(let j=0;j<64;j++)for(let i=0;i<w;i++){
      const p=((64*n+j)*w+i)*4
      let v=j+1.8*sin(i*.009+j*.037)+.6*sin(i*.033+2*n)+.2*sin(i*.064+j*.1)
      let mark=0
      for(const [x,y,r] of roots){
        const a=(i-x)/(3*r),b=(j-y)/r,d=a*a+b*b
        if(d>12)continue
        v+=b*r*exp(-.36*d)
        mark+=exp(-d*2)*(.34+.13*sin(d*29))
      }
      const ring=.5+.5*sin(v*.54+sin(v*.84+i*.002)+n+.11*sin(i*.12))
      const tone=.61+.14*grain[(v*3+100)|0]+.19*rand()-.14*ring**4-mark
      const frost=rand()**65*bell((Math.min(j,63-j)-6)/8)
      pixels[p]=(tone+.16*frost)*255
      pixels[p+1]=(tone*.9+.07*rand()+.33*frost)*255
      pixels[p+2]=(tone*.86+.055+.51*frost)*255
      pixels[p+3]=255
    }
  }
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),w,h)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

function glass(){
  // The cap, gaskets and polished edges read even head-on. The tall face
  // reflects more of the sky as the viewer moves parallel to the railing.
  return new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      varying vec3 point,axis;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        axis=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 point,axis;
      void main(){
        vec3 v=normalize(point-cameraPosition),n=normalize(axis);
        vec3 r=reflect(v,n);
        float grazing=pow(max(0.,1.-abs(dot(v,n))),4.);
        float gold=pow(max(0.,dot(r,normalize(vec3(-1.,.32,.48)))),12.);
        vec3 sky=mix(vec3(.08,.17,.18),vec3(.67,.86,1.),smoothstep(-.2,.16,r.y));
        float mist=1.-smoothstep(.04,.17,point.y);
        gl_FragColor=vec4(sky+vec3(2.7,.99,.21)*gold,.072+.44*grazing+.15*mist);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}

export function terrace(){
  const group=new T.Group(),batches=new Map()
  group.name='Ridge terrace'
  let seed=462726
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const map=cedar(rand)
  // The studio irradiance field ends at the glass line. Outside, add the
  // unobstructed blue sky and a little light bounced from the snowy ground.
  function finish(roughness,metalness=0,opts={}){
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,...opts})
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>',`
        #include <lights_fragment_maps>
        vec3 surfaceUp=inverseTransformDirection(normal,viewMatrix);
        irradiance+=PI*vec3(.29,.36,.47)*(.72+.28*surfaceUp.y);
      `)
    }
    return m
  }
  const wood=finish(.65,0,{map,bumpMap:map,bumpScale:.003,roughnessMap:map})
  const satin=finish(.33,.55),matte=finish(.77)
  const cloth=finish(.94,0,{side:T.DoubleSide})
  const pane=glass(),bulb=new T.MeshBasicMaterial({vertexColors:true})
  const iron=0x353535,black=0x191a1d,brass=0xc29352,bronze=0x735639
  const glow=new T.Color(4.8,1.9,.46)
  function add(g,m,hex){
    if(!g.attributes.color){
      const rgb=new Float32Array(g.attributes.position.count*3)
      const tint=new T.Color(hex)
      for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i)
      g.setAttribute('color',new T.BufferAttribute(rgb,3))
    }
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    if(!batches.has(m))batches.set(m,[])
    batches.get(m).push(g)
  }
  function box(m,hex,x,y,z,w,h,d,r=0){
    const geo=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    add(geo.translate(x,y,z),m,hex)
  }
  const up=vec(0,1,0)
  function rod(m,hex,a,b,r,s=r,sides=12){
    const q=new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize())
    const mid=a.clone().lerp(b,.5)
    add(new T.CylinderGeometry(s,r,a.distanceTo(b),sides).applyQuaternion(q).translate(...mid),m,hex)
  }

  // Across-grain drainage gaps and recessed fasteners over a continuous
  // insulated structural cassette. Vary the cut and weathering per board.
  function boards(across,start,end,size,north){
    const count=Math.round((end-start)/.15),step=(end-start)/count
    const at=(u,v)=>north?[v,u]:[u,v]
    const [cx,cz]=at(across,(start+end)/2)
    const [width,depth]=at(size,end-start)
    const slab=(hex,y,h,edge)=>box(matte,hex,cx,y,cz,width-edge,h,depth-edge)
    slab(0x312d2a,-.167,.274,.008)
    slab(0x17181a,-.286,.035,0)
    for(let j=0;j<count;j++){
      const mid=start+(j+.5)*step
      const [x,z]=at(across,mid)
      const g=new T.BoxGeometry(size-.004,.034,step-.005,12,1,1)
      const {uv,position:p}=g.attributes
      const rgb=[],row=Math.floor(rand()*8),flip=rand()>.5
      const tone=new T.Color(0x886143).multiplyScalar(.76+rand()*.46)
      for(let k=0;k<p.count;k++){
        const u=p.getX(k)/size,v=p.getZ(k)/step
        uv.setXY(k,.50+(flip?u:-u)*.97,(row+.50+v*.89)/8)
        const [px,pz]=at(across+p.getX(k),mid)
        const soot=bell((px+8.60)/.63)*bell((pz-7.89)/1.15)
        const lamp=bell((px+8.7)/.36)*bell((pz-9.39)/.38)
        const scale=(.99-.36*soot-.2*Math.pow(2*u,8))*(p.getY(k)<0?.4:1)
        rgb.push(tone.r*scale+.43*lamp,tone.g*scale+.17*lamp,tone.b*scale+.02*lamp)
      }
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      if(north)g.rotateY(PI/2)
      add(g.translate(x,-.017,z),wood)
      for(const side of [-1,1]){
        const [sx,sz]=at(across+side*(size*.5-.126),mid)
        add(new T.CircleGeometry(.006,7).rotateX(-PI/2).translate(sx,.001,sz),satin,iron)
      }
    }
  }
  boards(-9.89,-14.05,10.86,3.78,false)
  boards(-12.525,-8,7.8,3.05,true)

  function rail(x,z,length,alongX,inward){
    const parts=Math.ceil(length/1.49),span=length/parts
    const at=(u,v,d=0)=>alongX?[x+u,v,z+d*inward]:[x+d*inward,v,z+u]
    const trim=(m,hex,u,y,d,w,h,t)=>box(m,hex,...at(u,y,d),alongX?w:t,h,alongX?t:w)
    trim(satin,iron,length/2,.047,0,length,.094,.095)
    trim(satin,black,length/2,.066,.048,length,.022,.009)
    trim(bulb,new T.Color(1.84,.83,.24),length/2,.072,.054,length,.006,.003)
    trim(satin,iron,length/2,1.06,0,length,.028,.039)
    trim(satin,bronze,length/2,1.075,0,length,.004,.036)
    for(let j=0;j<parts;j++){
      const u=(j+.5)*span
      const g=new T.PlaneGeometry(span-.013,.971)
      if(!alongX)g.rotateY(PI/2)
      add(g.translate(...at(u,.574)),pane,0xffffff)
      for(const side of [-1,1]){
        trim(satin,0x507176,u+side*(span/2-.009),.574,0,.004,.962,.014)
        const q=u+side*(span/2-.2)
        trim(satin,iron,q,.124,0,.082,.11,.036)
        trim(satin,bronze,q,.149,.018,.048,.019,.004)
      }
    }
    // Accumulation is discontinuous along the inside edge, with uneven
    // tongues of windblown snow and a scalloped, tapering leading edge.
    const n=parts*16
    const drift=new T.PlaneGeometry(1,1,n,6)
    const p=drift.attributes.position
    for(let k=0;k<p.count;k++){
      const u=(k%(n+1))/n*length,v=Math.floor(k/(n+1))/6
      const wind=sin(u*1.7+z)+sin(u*.9+x)+.26*sin(u*5.4)
      const depth=.20+.064*wind+.05*rand()
      const h=(.033+.021*wind+.008*rand())*(1-v*v)-.006*v
      p.setXYZ(k,...at(u,h,.045+depth*v))
    }
    if((alongX?inward:-inward)<0){
      const a=drift.index.array
      for(let i=0;i<a.length;i+=3)[a[i],a[i+1]]=[a[i+1],a[i]]
    }
    drift.computeVertexNormals()
    add(drift,matte,0xc3d3e2)
  }
  rail(-11.73,-14,24.81,false,1)
  rail(-11.73,-14,19.48,true,1)
  rail(-11.73,10.81,3.73,true,-1)
  rail(7.75,-14,3,false,-1)

  // Survey scope trained across the valley, away from the setting sun.
  // Splayed timber legs sandwich sliding extension rails with brass fittings.
  const origin=vec(scope[0],0,scope[1]),centre=y=>origin.clone().add(vec(0,y,0))
  for(let j=0;j<3;j++){
    const a=tau*j/3+.3,radial=vec(sin(a),0,cos(a)),side=vec(cos(a),0,-sin(a))
    const leg=(y,d=0)=>centre(y).addScaledVector(radial,.53-.38*y).addScaledVector(side,d)
    rod(matte,black,leg(0),leg(.066),.028,.022)
    rod(matte,0x87512a,leg(.06),leg(.86),.021,.018,8)
    for(const s of [-.026,.026])rod(matte,0x794427,leg(.38,s),leg(1.216,s),.015,.019,8)
    for(const y of [.079,.41,1,1.20])rod(satin,brass,leg(y-.014),leg(y+.014),y<.1?.024:.044)
    rod(satin,bronze,leg(.46),centre(.41),.008)
  }
  rod(satin,black,centre(.4),centre(.42),.163,.153,24)
  rod(satin,bronze,centre(1.19),centre(1.24),.121,.095,24)
  rod(satin,black,centre(1.24),centre(1.34),.051)
  rod(satin,brass,centre(1.27),centre(1.29),.064)
  const axis=vec(-sin(bearing)*cos(elevation),sin(elevation),-cos(bearing)*cos(elevation))
  const cross=axis.clone().cross(up).normalize()
  const mount=(d,y=1.51,s=0)=>centre(y).addScaledVector(axis,d).addScaledVector(cross,s)
  rod(satin,brass,mount(0,1.32,-.088),mount(0,1.32,.088),.024)
  for(const s of [-1,1]){
    rod(satin,brass,mount(0,1.32,s*.085),mount(0,1.51,s*.085),.021)
    rod(satin,black,mount(0,1.51,s*.06),mount(0,1.51,s*.115),.031)
    rod(satin,brass,mount(0,1.51,s*.114),mount(0,1.51,s*.122),.022)
  }
  for(const [color,a,b,r,s] of [
    [brass,-.255,.31,.049,.069],[bronze,.31,.44,.077,.081],
    [brass,.424,.441,.083],[0x182c36,.441,.443,.074],
    [black,-.12,-.072,.059],[black,.065,.112,.066],
    [bronze,-.269,-.234,.055],[black,-.36,-.266,.034],
    [brass,-.397,-.36,.024],[black,-.436,-.393,.031],[0x213344,-.437,-.435,.018]
  ])rod(satin,color,mount(a),mount(b),r,s,32)
  for(let i=0;i<6;i++)rod(satin,bronze,mount(-.345+i*.009),mount(-.341+i*.009),.035)
  for(const d of [-.10,.08])rod(satin,iron,mount(d,1.56),mount(d,1.616),.009)
  rod(satin,black,mount(-.145,1.61),mount(.14,1.61),.016,.024)
  rod(satin,brass,mount(.14,1.61),mount(.16,1.61),.027)

  // Low teak settee looking straight into the valley.
  for(const z of [6.83,8.89]){
    for(const x of [-8.94,-8.39])box(satin,iron,x,.194,z,.05,.388,.058)
    box(satin,iron,-8.67,.029,z,.61,.056,.058)
    box(satin,iron,-8.67,.36,z,.61,.06,.058)
    box(satin,iron,-8.318,.564,z,.046,.61,.041)
  }
  for(let i=0;i<7;i++)box(wood,0xa0653f,-8.96+i*.101,.41,7.86,.094,.051,2.52,.008)
  for(let i=0;i<4;i++)box(wood,0xa36d45,-8.36,.503+.107*i,7.86,.055,.1,2.52,.009)
  const moss=0x455047
  for(const z of [7.23,8.49]){
    box(cloth,moss,-8.693,.486,z,.622,.109,1.245,.039)
    const back=new RoundedBoxGeometry(.132,.39,1.244,2,.051)
    add(back.rotateZ(-.12).translate(-8.477,.725,z),cloth,0x505646)
  }
  // Wool throw follows the seat, rolls over its front welt, then hangs in
  // free folds. The warp stripes follow the actual shape down to the fringe.
  const rag=new T.PlaneGeometry(1,1,56,42),rgb=[]
  const yarn=(u,v)=>{
    const length=.86*v+.024*sin(9*u+v)+.012*sin(26*u)
    const t=Math.max(0,length-.44)
    const arc=Math.min(t/.075,PI/2)
    const fold=.017*sin(28*u+2*v)+.008*cos(43*u-v*2)
    const x=-8.55-Math.min(.44,length)-(.075+fold)*sin(arc)
    const y=.566-.075*(1-cos(arc))-Math.max(0,t-.075*PI/2)+fold*cos(arc)
    return vec(x,y,7.39+.726*(u-.5)+.105*v)
  }
  for(let k=0;k<rag.attributes.position.count;k++){
    const i=k%57,j=Math.floor(k/57)
    rag.attributes.position.setXYZ(k,...yarn(i/56,j/42))
    const red=(i%14<6)!==(j%14<6)
    const stripe=i%14===7||j%14===7
    const c=new T.Color(stripe?0xdbc8a5:red?0x893b28:i%14<6?0x451f20:0xab5431)
    c.multiplyScalar(.78+rand()*.3)
    rgb.push(c.r,c.g,c.b)
  }
  rag.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  rag.computeVertexNormals()
  add(rag,cloth)
  for(let i=0;i<=38;i++){
    const start=yarn(i/38,1)
    rod(cloth,0xdcc9a1,start,start.clone().add(vec(-.007,-.049-.021*rand(),rand()*.016)),.003,.002,5)
  }

  // A warm pool of lantern light beside the seat. The wood beneath it has
  // matching baked colour so this accent costs no additional per-pixel light.
  const lx=-8.71,lz=9.39
  box(satin,black,lx,.033,lz,.29,.066,.29,.009)
  for(const sx of [-1,1])for(const sz of [-1,1])
    box(satin,iron,lx+.127*sx,.247,lz+.127*sz,.014,.378,.014)
  box(satin,black,lx,.449,lz,.289,.036,.289,.008)
  box(satin,bronze,lx,.471,lz,.152,.012,.152)
  add(new T.TorusGeometry(.077,.007,7,28).rotateY(PI/2).translate(lx,.497,lz),satin,iron)
  rod(bulb,glow,vec(lx,.066,lz),vec(lx,.356,lz),.076,.075,24)
  rod(bulb,new T.Color(11,5,1.3),vec(lx,.354,lz),vec(lx,.384,lz),.021,.001)
  const mx=-8.666,mz=8.71
  box(wood,0x80512d,mx,.553,mz,.33,.024,.39,.007)
  const cup=[[0,0],[.041,0],[.048,.007],[.052,.098],[.05,.101],[.046,.1],[.043,.01],[0,.01]]
  add(new T.LatheGeometry(cup.map(p=>new T.Vector2(...p)),28).translate(mx,.565,mz),satin,0xd9d3c2)
  add(new T.TorusGeometry(.029,.006,8,24).rotateY(PI/2).translate(mx,.62,mz-.052),satin,0xe9e1cd)
  rod(satin,0x38241a,vec(mx,.644,mz),vec(mx,.647,mz),.046,.046,24)

  for(const [material,parts] of batches){
    const geometry=mergeGeometries(parts)
    parts.forEach(p=>p.dispose())
    const mesh=new T.Mesh(geometry,material)
    mesh.castShadow=mesh.receiveShadow=material!==pane&&material!==bulb
    group.add(mesh)
  }
  return group
}
