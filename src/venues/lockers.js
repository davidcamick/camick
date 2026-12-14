import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { chapters } from '../data/catalog.mjs'
import { asset } from '../data/asset.js'

const {PI,sin,cos,abs}=Math, half=PI/2
const black=0x161619, steel=0x797479, graphite=0x2c2b32, cream=0xe9ded1, leather=0x901935
const hot=new T.Color(4.9,4,3.3), ice=new T.Color(3.3,4.1,6.1), ruby=new T.Color(2.4,.028,.031)
const V=(...args)=>new T.Vector3(...args)

// Static trim is batched by shape and finish. Local coordinates are in metres
// with +Z looking back up the Walk towards the entrance to the studio.
function builder(group,mobile) {
  const shapes={
    block:new T.BoxGeometry(),
    pipe:new T.CylinderGeometry(1,1,1,mobile?8:12),
    ball:new T.SphereGeometry(1,mobile?8:12,mobile?5:8),
    soft:new RoundedBoxGeometry(1,1,1,1,.12),
    shade:new T.CylinderGeometry(.63,1,1,8),
  }
  const buckets=new Map()
  const object=new T.Object3D()
  function place(shape,mat,c,x,y,z,w,h,d,rotation){
    const key=shape+mat.id
    if(!buckets.has(key))buckets.set(key,{shape,mat,parts:[]})
    object.position.set(x,y,z)
    object.scale.set(w,h,d)
    if(rotation?.isQuaternion)object.quaternion.copy(rotation)
    else object.rotation.set(...(rotation||[0,0,0]))
    object.updateMatrix()
    buckets.get(key).parts.push([object.matrix.clone(),new T.Color(c)])
  }
  function rod(mat,c,a,b,r){
    const v=V(...a),delta=V(...b).sub(v),length=delta.length()
    place('pipe',mat,c,...v.addScaledVector(delta,.5).toArray(),r,length,r,
      new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize()))
  }
  function flush(tag){
    for(const {shape,mat,parts} of buckets.values()){
      const mesh=new T.InstancedMesh(shapes[shape],mat,parts.length)
      parts.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
      mesh.name=tag+' · '+shape
      mesh.receiveShadow=true
      mesh.userData.dispose=()=>mesh.dispose()
      group.add(mesh)
    }
    buckets.clear()
  }
  const batches=new Map()
  function plane(mat,x,y,z,w,h,ry=0,rx=0,row=0,rows=1){
    const cosY=cos(ry),sinY=sin(ry),cosX=cos(rx),sinX=sin(rx)
    if(!batches.has(mat))batches.set(mat,{p:[],uv:[]})
    const {p,uv}=batches.get(mat)
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,0],[1,1],[0,1]]){
      const a=(u-.5)*w,b=(v-.5)*h
      p.push(x+cosY*a+sinY*sinX*b,y+cosX*b,z-sinY*a+cosY*sinX*b)
      uv.push(u,1.-(row+1-v)/rows)
    }
  }
  function finish(){
    for(const [mat,{p,uv}] of batches){
      const g=new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(p,3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv,2))
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,mat)
      mesh.name='Bryant–Denny · '+(mat.name||'surface')
      group.add(mesh)
    }
  }
  return {place,rod,flush,plane,finish,root:group}
}
function canvas(w,h,draw){
  const image=document.createElement('canvas')
  image.width=w;image.height=h
  const c=image.getContext('2d')
  draw(c,w,h)
  const tex=new T.CanvasTexture(image)
  tex.anisotropy=4
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

function sign(text,w,h,{bg='#18151a',fg='#fff8ef',font='Arial',size=.63,tracking=.035}={}){
  const map=canvas(w,h,(c,w,h)=>{
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}
    c.fillStyle=fg
    c.font='bold '+Math.round(h*size)+'px '+font
    c.textAlign='center'; c.textBaseline='middle'
    c.letterSpacing=Math.round(h*tracking)+'px'
    c.fillText(text,w*.5,h*.54,w*.935)
  })
  return new T.MeshBasicMaterial({map,alphaTest:.38})
}

// A hand drawn script for the illuminated canopy and the flag.
function drawScript(c,x,y,s,ink){
  c.save()
  c.translate(x,y);c.scale(s,s)
  c.fillStyle=ink
  c.beginPath()
  c.moveTo(.05,.41)
  c.bezierCurveTo(.02,.15,.61,.01,.84,.028)
  c.bezierCurveTo(.95,.076,.79,.119,.77,.286)
  c.bezierCurveTo(.68,.75,.699,.924,.936,.77)
  c.bezierCurveTo(.77,1.089,.515,1.018,.598,.646)
  c.lineTo(.434,.646)
  c.bezierCurveTo(.043,1.23,-.069,.879,.099,.719)
  c.bezierCurveTo(.055,.932,.251,.784,.34,.641)
  c.bezierCurveTo(.237,.642,.237,.537,.344,.455)
  c.lineTo(.318,.524);c.lineTo(.422,.531)
  c.bezierCurveTo(.524,.375,.633,.263,.738,.108)
  c.bezierCurveTo(.464,.169,.018,.443,.295,.295)
  c.bezierCurveTo(.169,.469,.065,.502,.05,.41)
  c.moveTo(.515,.532);c.lineTo(.616,.534);c.lineTo(.692,.272)
  c.closePath();c.fill('evenodd')
  c.restore()
}

// The same light colours are integrated into the floor and the jambs.
// Keep all radiance values in linear space until the shared lens pass.
const grain=`
float hash21(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float grid(vec2 p,vec2 radius){
  vec2 f=abs(fract(p)-.5);
  vec2 aa=max(fwidth(p),vec2(.00001));
  vec2 b=1.-smoothstep(radius-aa*.6,radius+aa*.6,f);
  return b.x*b.y;
}
`

function material(fragment, uniforms={}){
  return new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 pos;varying vec2 tex;
      void main(){
        pos=position;tex=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 pos;varying vec2 tex;
      uniform float clock;
      ${grain}
      ${fragment}`
  })
}

function photo(src,invalidate,mural=false){
  const texture=new T.TextureLoader().load(asset(src),invalidate)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  if(!mural)return new T.MeshBasicMaterial({map:texture,color:new T.Color(1.44,1.44,1.44)})
  // Original sideline photograph printed as a duotone architectural mural.
  const mat=material(`
    uniform sampler2D original;
    void main(){
      float light=dot(texture(original,vec2(tex.x,.15+tex.y*.69)).rgb,vec3(.33));
      float h=pow(1.-tex.y,1.7);
      vec3 base=mix(vec3(.013,.005,.012),vec3(.23,.008,.018),h);
      vec3 lit=vec3(.92,.21,.086)*pow(light,.61)*(.69+h);
      gl_FragColor=vec4(base+lit,1.);
    }`,{original:{value:texture}})
  // The shared teardown also traverses the conventional map property.
  mat.map=texture
  return mat
}

// World-space shading for the interior fixtures. The soft contact bands and
// highlights follow the actual spacing of overhead strips and tunnel ribs.
function fittedFinish(clock){
  const mat=new T.MeshBasicMaterial()
  mat.onBeforeCompile=shader=>{
    shader.uniforms.dashTime=clock
    const interfaceSource='varying vec3 fixturePos,fixtureNormal;\n'
    shader.vertexShader=interfaceSource+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fixturePos=(instanceMatrix*vec4(position,1.)).xyz;
      mat3 m=mat3(instanceMatrix);
      fixtureNormal=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
    `)
    shader.fragmentShader=interfaceSource+'uniform float dashTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=fixturePos,n=normalize(fixtureNormal);
      vec3 v=normalize(cameraPosition-p);
      float rim=pow(max(0.,1.-abs(dot(v,n))),3.);
      float intensity=.59+.34*n.y;
      float toe=mix(.31,1.,smoothstep(.0,.35,p.y));
      vec3 light=vec3(.98,.91,.84);
      if(p.z<80.05){
        float stripe=pow(.5+.5*cos((p.z-65.)*12.56637),4.);
        float chase=pow(.5+.5*cos(p.z*1.65+dashTime*7.),4.);
        light=mix(vec3(.48,.52,.69),vec3(.9,1.18,1.8),stripe);
        light+=vec3(.72,.08,.13)*chase;
        intensity+=.25;
      }else if(p.z<94.02){
        float pool=pow(.5+.5*cos(p.x*2.0944),3.);
        intensity+=.31*pool;
        float along=max(abs(p.x)-8.32,(abs(p.z-87.)-6.24)*step(3.5,abs(p.x)));
        intensity*=1.-.49*smoothstep(.06,.78,along);
        vec3 r=reflect(-v,n);
        intensity+=.39*pow(.5+.5*cos((p.x+r.x*1.75)*2.0944),19.)*smoothstep(.35,1.,r.y);
      }else{
        light=mix(vec3(.82,.68,.65),vec3(1.52,.25,.23),smoothstep(3.8,6.4,abs(p.x)));
      }
      diffuseColor.rgb=diffuseColor.rgb*light*toe*max(.24,intensity)+rim*.049;
    `)
  }
  return mat
}

function floors(plane,clock){
  // Low-gloss rubber in the tunnel and locker spaces, light-catching epoxy in
  // the foyer, and herringbone pavers interrupted by granite inlays outdoors.
  const surface=material(`
    void main(){
      vec2 p=pos.xz;
      float x=abs(p.x),z=p.y;
      float mottling=hash21(floor(p*147.))-.5;
      vec3 c;
      if(z>=104.){
        vec2 diag=vec2(p.x+p.y,p.y-p.x)*3.42;
        vec2 block=floor(diag);
        vec2 over=mod(block.x-block.y,4.)<2.?vec2(1.,0.):vec2(0.,1.);
        float odd=mod(block.x-block.y,2.);
        if(over.y>0.)odd=1.-odd;
        vec2 k=block-over*odd;
        vec2 bricks=(diag-k)/(1.+over);
        float lum=.42+.74*hash21(k);
        float seam=grid(bricks,vec2(.48));
        c=vec3(.29,.106,.052)*lum*mix(.38,1.,seam);
        if(abs(x-2.8)<.18||abs(x-4.32)<.18)
          c=vec3(.34,.268,.204)*mix(.53,1.,grid(vec2(.5,z*1.38),vec2(.493)));
        if(x>4.56&&x<10.)c=vec3(.051,.078,.032)*(.9+mottling*.36);
        float shade=smoothstep(104.,112.,z);
        c*=mix(vec3(.33,.28,.36),vec3(1.12,.91,.74),shade);
        float l=length(vec2(x-4.94,mod(z-106.5,6.)-3.));
        c+=vec3(.17,.083,.029)*exp(-l*.96);
        float s=x-4.46;
        c*=1.-.45*exp(-s*s*4.);
      }else if(z>94.){
        c=vec3(.019,.015,.016);
        float reflectivity=pow(1.-normalize(cameraPosition-pos).y,3.);
        c+=vec3(.10,.072,.061)*reflectivity*(.9+.1*cos(z*3.));
        c+=vec3(.19,.005,.007)*exp(-abs(6.32-x)*1.28);
        c+=vec3(.096,.042,.038)*exp(-abs(6.32-x)*1.63)*smoothstep(-.1,.8,cos((z-96.9)*1.496));
      }else if(z>=80.){
        c=vec3(.036,.031,.034)*(.77+.18*cos(p.x*2.0944));
        float gap=min(8.49-x,abs(z-87.)<6.8&&x<3.5?8.:6.35-abs(z-87.));
        c*=mix(.27,1.,smoothstep(-.1,.44,gap));
        c*=.82+.18*grid(p*1.25,vec2(.497));
        c+=vec3(.014,.011,.011)*pow(.5+.5*cos(p.x*2.0944),4.);
      }else{
        float edge=smoothstep(2.06,2.1,x);
        c=mix(vec3(.022,.023,.031),vec3(.156,.17,.21),edge);
        float sweep=pow(.5+.5*cos(1.65*z+clock*7.),4.);
        vec3 rib=vec3(.098,.14,.23)+vec3(.16,.028,.018)*sweep;
        c+=rib*(.76+.24*cos((z-65.)*12.56637))*exp(-abs(3.2-x)*.98);
        c+=vec3(.5,.38,.24)*exp(-(z-65.)*.95);
      }
      c*=1.+.22*mottling;
      gl_FragColor=vec4(c,1.);
    }`,{clock})
  plane(surface,0,0,72.5,6.4,15,0,-half)
  plane(surface,0,0,87,19,14,0,-half)
  plane(surface,0,0,99,13,10,0,-half)
  plane(surface,0,0,128,150,48,0,-half)
}

function starCeiling(plane,clock){
  // A texture contains only the ink mask. Analytic dots retain stable shape as
  // the camera travels below the canopy, with an LED chase across the field.
  const mask=canvas(512,512,(c,w,h)=>{
    c.fillStyle='#000';c.fillRect(0,0,w,h)
    drawScript(c,0,0,w,'#fff')
  })
  const panel=material(`
    uniform sampler2D mark;
    void main(){
      vec2 p=tex*vec2(195.,150.);
      vec2 cell=floor(p);
      float speed=4.+5.*hash21(vec2(cell.x,31.));
      float tail=mod(cell.y+clock*speed+hash21(vec2(cell.x,0.))*42.,32.);
      float chase=smoothstep(24.,32.,tail)*step(.19,hash21(vec2(cell.x,1.)));
      vec2 inkUV=(cell/vec2(195.,150.)-.5)*vec2(1.43,1.06)+.5;
      float ink=texture(mark,vec2(1.-inkUV.x,inkUV.y)).r;
      float dotMask=1.-smoothstep(.237,.28+min(.17,length(fwidth(p))*.14),length(fract(p)-.5));
      dotMask=mix(dotMask,.23,smoothstep(.61,1.66,length(fwidth(p))));
      float glow=max(ink,chase);
      vec3 c=vec3(.006,.005,.009)+vec3(4.48,3.81,3.24)*glow*dotMask;
      gl_FragColor=vec4(c,1.);
    }`,{mark:{value:mask},clock})
  panel.map=mask
  // The world +Z edge is the lower edge of the script from the entry.
  plane(panel,0,4.28,99,12.86,9.99,PI,half)
}

function foyer(build,interior,luminous,photos,clock,invalidate){
  const {plane,place}=build
  const box=(...args)=>place('block',interior,...args)
  const glow=(...args)=>place('block',luminous,...args)
  starCeiling(plane,clock)
  const mural=photo('/assets/clients/ALABAMA.jpg',invalidate,true)
  const title=sign('ALABAMA   /   FOOTBALL',1024,100,{size:.56,bg:null,tracking:.13})
  const prompt=sign('D A V I D   C A M I C K     /     F I L M S',1024,100,{size:.46,bg:null})
  for(const s of [-1,1]){
    const facing=-s*half
    box(black,s*6.56,2.18,99,.16,4.36,10)
    plane(mural,s*6.475,2.10,99,9.98,4.16,facing)
    box(black,s*6.41,4.07,99,.15,.41,10)
    box(black,s*6.42,.055,99,.14,.11,10)
    glow(ruby,s*6.39,.14,99,.035,.024,9.99)
    glow(hot,s*6.39,3.87,99,.028,.018,9.99)
    for(let i=0;i<2;i++){
      const z=96.9+4.2*i
      const index=(s===1?0:2)+(1-i)
      box(0x0e0f14,s*6.419,1.65,z,.14,2.02,3.54)
      box(steel,s*6.357,1.65,z,.04,1.973,3.484)
      plane(photos[index],s*6.33,1.65,z,3.45,1.94,facing)
      plane(prompt,s*6.41,2.99,z,3.26,.318,facing)
      for(const dz of [-1.87,1.87])glow(ruby,s*6.43,1.76,z+dz,.024,2.48,.028)
    }
    // The transition into the white locker banks is framed by two luminous
    // jambs with a low transom to open up the room beyond it.
    box(0x121013,s*4.61,2.14,94.078,3.72,4.28,.119)
    box(0x121013,s*4.56,2.14,104,3.82,4.28,.32)
    plane(mural,s*4.60,1.92,94.145,3.64,3.8)
    glow(ruby,s*2.79,1.58,94.165,.041,3.16,.044)
    glow(hot,s*2.69,1.61,103.82,.027,3.19,.037)
  }
  box(black,0,3.72,94,5.52,1.15,.28)
  box(black,0,3.72,104,5.31,1.15,.33)
  plane(title,0,3.64,94.155,4.72,.461)
  glow(ruby,0,3.143,94.146,5.61,.038,.042)
  build.flush('North entrance')
}

function playerTunnel(build,interior,luminous,clock){
  const {plane,place}=build
  const box=(...args)=>place('block',interior,...args)
  const chase=new T.MeshBasicMaterial()
  chase.onBeforeCompile=shader=>{
    shader.uniforms.dashTime=clock
    shader.vertexShader='varying float depthStation;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      depthStation=instanceMatrix[3].z;
    `)
    shader.fragmentShader='varying float depthStation;uniform float dashTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float phase=pow(.5+.5*cos(depthStation*1.65+dashTime*7.),4.);
      diffuseColor.rgb=mix(diffuseColor.rgb*.32,diffuseColor.rgb*1.64,phase);
    `)
  }
  const word=sign('B A M A',2048,512,{bg:'#0e1429',fg:'#d6e0ff',size:1.28,tracking:.02})
  box(0x131824,0,4.59,72.5,6.65,.18,15)
  box(0x131824,0,3.85,79.95,6.4,1.38,.14)
  plane(sign('S A B A N   F I E L D',1024,150,{bg:null,size:.6}),0,3.49,80.03,4.01,.54)
  for(const s of [-1,1]){
    box(graphite,3.27*s,2.25,72.5,.12,4.5,15)
    if(s<0)plane(word,-3.188,1.69,72.5,14.88,3.33,half)
    for(let i=0;i<30;i++){
      const z=65.25+i*.5
      if(s>0){
        box(0x252a35,3.154,2.19,z,.105,4.36,.084)
        place('block',chase,ice,3.092,2.135,z,.018,4.19,.021)
        box(0x566880,3.19,2.17,z+.092,.023,4.20,.064)
      }else{
        box(black,-3.17,3.86,z,.069,1.14,.098)
      }
      if(i%3===1)place('block',chase,ice,s*3.15,.124,z,.056,.049,.442)
    }
    place('block',luminous,ice,s*3.117,3.44,72.5,.038,.03,15)
    box(steel,2.08*s,.003,72.5,.022,.0058,15)
  }
  for(let i=0;i<30;i++){
    const z=65.25+.5*i
    box(0x21232d,0,4.31,z,6.37,.224,.143)
    box(0x8797ac,0,4.22,z+.082,6.35,.026,.031)
    place('block',chase,ice,0,4.19,z,6.31,.012,.046)
    if(i%6===1){
      box(0xbfc0c6,0,.002,z,4.12,.003,.053)
      box(0x9b2037,0,.002,z+.067,4.12,.003,.043)
    }
  }
  build.flush('Tunnel')
}


// Backpadded individual lockers with upholstered seats, a metal hanging rail,
// numbered lightbox, curved upper divider and a recessed illuminated lintel.
function changingRoom(build,interior,luminous,photos){
  const {place,plane,rod}=build
  const box=(...args)=>place('block',interior,...args)
  const header=sign('C R I M S O N   T I D E',1024,128,{size:.64,bg:null})
  let slot=0
  const badge=new T.MeshBasicMaterial({map:canvas(512,96*30,(c,w)=>{
    const h=96
    for(let slot=0;slot<30;slot++){
      c.save();c.translate(0,slot*h)
      c.fillStyle='#151419';c.fillRect(0,0,w,h)
      for(const s of [0,1]){
        c.fillStyle='#af1a38'
        c.fillRect(s*456,0,55,h)
        c.fillStyle='#f4ede9'
        for(let j=0;j<5;j++)c.fillRect(65+326*s,12+j*17,56,3)
      }
      c.fillStyle='#f3ede6';c.fillRect(142,6,228,55)
      c.fillStyle='#32151c';c.font='900 34px Georgia';c.textAlign='center'
      c.fillText('ALABAMA',256,47)
      c.fillStyle='#c9c1b9';c.fillRect(181,76,150,4)
      c.fillStyle='#f4ede9';c.font='bold 36px Arial'
      for(const x of [27,483])c.fillText(String(slot+1).padStart(2,'0'),x,61)
      c.restore()
    }
  })})
  const logo=new T.MeshBasicMaterial({map:canvas(512,512,(c,w,h)=>{
    drawScript(c,0,0,h,'#cb213f')
  }),alphaTest:.25})
  function bank(x,z,n,yaw,width){
    const ux=cos(yaw),uz=-sin(yaw),vx=sin(yaw),vz=cos(yaw)
    const loc=(a,y,d)=>[x+a*ux+d*vx,y,z+a*uz+d*vz]
    function part(shape,c,a,y,d,w,h,t,rx=0){
      place(shape,interior,c,...loc(a,y,d),w,h,t,[rx,yaw,0,'YXZ'])
    }
    const plate=(...args)=>part('block',...args)
    const pitch=width/n
    plate(black,0,1.68,.075,width,3.36,.15)
    plate(0xb6aaa2,0,.226,.467,width,.38,.731)
    plate(0x423433,0,.046,.458,width,.085,.734)
    plate(0xb5998e,0,1.69,.36,width,.12,.58)
    plate(cream,0,1.77,.32,width,.06,.63)
    plate(0x272427,0,2.996,.37,width,.47,.78)
    plate(0x3b3737,0,3.43,.24,width,.56,.42)
    plate(0xab9c95,0,2.757,.38,width,.047,.73)
    place('block',luminous,hot,...loc(0,2.718,.48),width,.032,.055,[0,yaw,0])
    place('block',luminous,new T.Color(1.56,1.29,1.03),...loc(0,1.628,.44),width,.018,.035,[0,yaw,0])
    for(let i=0;i<=n;i++){
      const a=i*pitch-width/2
      plate(cream,a,1.09,.405,.045,1.336,.623)
      plate(cream,a,2.165,.341,.041,.879,.492)
      plate(cream,a,2.682,.262,.043,.169,.298)
      plate(cream,a,2.617,.48,.041,.218,.202,-.53)
      plate(0xfff4e4,a,1.033,.713,.018,1.202,.03)
      plate(cream,a,.51,.788,.032,.151,.264)
      if(i===n)continue
      const b=a+pitch*.5
      part('soft',leather,b,1.043,.242,pitch-.064,1.121,.161)
      part('soft',0x951832,b,.508,.611,pitch-.048,.126,.591)
      plate(0x601122,b,2.238,.17,pitch-.044,.983,.063)
      plate(0x452c2d,b,1.947,.197,pitch-.047,.28,.048)
      plane(badge,...loc(b,1.713,.667),pitch-.025,.146,yaw,0,slot++,30)
      plate(0x8f8377,b,.311,.837,.15,.05,.01)
      plate(0x352c26,b,.308,.844,.119,.028,.011)
      rod(interior,0xdedbd5,loc(b-pitch*.45,2.46,.43),loc(b+pitch*.45,2.46,.43),.014)
      for(const k of [-1,1]){
        rod(interior,0xdedbd5,loc(b+pitch*.39*k,2.46,.427),loc(b+pitch*.39*k,2.47,.222),.011)
        rod(interior,0xe2dad1,loc(b+pitch*.39*k,2.46,.427),loc(b+pitch*.39*k,2.335,.427),.012)
      }
      // Leave some bays empty. Rubbed metal, bare hooks and kit alternate.
      if(i%5===2||i%7===5){
        part('ball',0xa31028,b,1.97,.475,.171,.167,.19)
        part('ball',0x251d21,b,1.929,.574,.135,.093,.108)
        plate(0xf4ede5,b,2.133,.483,.03,.007,.122)
        for(const k of [-1,1]){
          rod(interior,0xb4b1b1,loc(b+.143*k,1.978,.523),loc(b+.124*k,1.881,.701),.009)
          rod(interior,0xb4b1b1,loc(b+.142*k,1.927,.513),loc(b+.124*k,1.848,.697),.009)
        }
        for(const h of [1.852,1.886])plate(0xc4c0c2,b,h,.702,.267,.013,.012)
      }
      if(i%4===0){
        for(let k=0;k<2;k++)part('soft',k?0xe2d8ce:0xddd3cc,b-.033,.616+k*.055,.627,.338,.054,.257)
      }
    }
  }
  for(const s of [-1,1]){
    box(0xa79c95,s*9.51,1.9,87,.15,3.8,14)
    bank(s*9.344,87,15,-half*s,12.38)
    for(const z of [80,94]){
      const part=z===80?6.35:6.94
      box(0xc3b7ae,s*(9.5-part*.5),1.87,z+(z===80?-.035:.035),part,3.74,.069)
      const f=z===80?1:-1
      plane(logo,s*8.041,1.73,z+f*.013,.896,.896,f<0?PI:0)
      box(graphite,s*5.75,1.69,z+f*.065,3.609,2.068,.112)
      plane(photos[(z===80?0:2)+(s===1?0:1)],s*5.75,1.69,z+f*.125,3.45,1.94,f<0?PI:0)
      plane(header,s*5.75,2.992,z+f*.027,3.31,.414,f<0?PI:0)
      box(0x191518,s*5.75,.092,z+f*.032,5.45,.18,.061)
    }
    box(0x15151c,s*3.208,1.551,80.07,.118,3.102,.147)
    place('block',luminous,ice,s*3.181,1.551,80.15,.023,3.102,.023)
  }
  box(0xa49790,0,3.787,87,19.04,.13,14.04)
  for(let j=0;j<15;j++)box(0x70625f,0,3.713,80+j,18.76,.023,.013)
  for(let i=-8;i<=8;i++)box(0x70625f,i,3.718,87,.012,.022,14.02)
  for(let i=-2;i<=2;i++){
    for(let j=-2;j<=2;j++){
      const x=i*3,z=87+j*2.74
      box(0x817776,x,3.69,z,.101,.046,2.231)
      place('block',luminous,hot,x,3.658,z,.072,.023,2.165)
      if(abs(j)===1){
        box(0x3b3635,x+1.522,3.681,z,.444,.07,.457)
        for(let k=0;k<8;k++)box(0xb8b2ad,x+1.525,3.64,z-.182+k*.053,.435,.021,.034)
      }
    }
  }
  build.flush('Locker banks')
}


// The north facade and the Walk are compressed in depth to fit the venue
// changeover. The colonnade, glass grid and stone bands enclose a short
// axial path through the entrance, without a change in walking height.
function northEnd(build,outdoor,light){
  const {plane,place,rod}=build
  const block=(...args)=>place('block',outdoor,...args)
  const emit=(...args)=>place('block',light,...args)
  const chalk=0xb3a99e, brick=0x853f30, oxide=0x564639
  const facing=material(`
    void main(){
      vec2 p=vec2(pos.x/0.304,pos.y/0.096);
      p.x+=mod(floor(p.y),2.)*.5;
      float s=grid(p,vec2(.485,.446));
      float warm=hash21(floor(p));
      vec3 base=vec3(.169,.058,.043)*(.58+.74*warm);
      vec3 c=mix(vec3(.224,.154,.123),base,mix(s,.88,smoothstep(.65,2.,fwidth(p.y))));
      float h=pow(.5+.5*cos(pos.x*1.52),3.);
      c*=.39+.61*smoothstep(1.,8.,pos.y);
      c+=vec3(.33,.154,.069)*h*exp(-max(0.,pos.y-1.12)*.54);
      gl_FragColor=vec4(c,1.);
    }`)
  const glass=material(`
    void main(){
      vec3 V=normalize(pos-cameraPosition);
      vec2 p=vec2(pos.x/1.5,pos.y/1.77);
      float pane=hash21(floor(p));
      vec3 col=mix(vec3(.029,.064,.095),vec3(.24,.26,.29),
        smoothstep(-.02,.52,V.y+(.5-pane)*.14));
      float sun=pow(max(0.,dot(V,normalize(vec3(-.79,.31,.54)))),20.);
      col+=vec3(.84,.39,.12)*sun;
      vec2 f=fract(p);
      float window=step(.87,pane)*smoothstep(.78,.81,f.y);
      col+=vec3(1.44,.99,.53)*window*grid(p*vec2(1.,1.),vec2(.48,.415));
      col*=.48+pane*.37;
      gl_FragColor=vec4(col,1.);
    }`)
  const archTitle=sign('THE UNIVERSITY OF ALABAMA',2048,144,{size:.68,font:'Georgia',bg:null,fg:'#321c17',tracking:.072})
  const stadium=sign('BRYANT–DENNY STADIUM',2048,152,{size:.73,font:'Georgia',bg:null,tracking:.124})
  plane(archTitle,0,4.73,106.586,15.62,1.12)
  plane(stadium,0,17.88,104.749,20.78,1.54)
  // Entry portico and pair of recessed open doors
  block(chalk,0,4.751,105.26,17.46,1.38,2.61)
  block(0xe6dcca,0,5.49,105.31,17.76,.17,2.91)
  block(0x867366,0,5.681,105.18,17.51,.195,2.67)
  emit(hot,0,4.039,106.339,17.31,.033,.081)
  block(graphite,0,3.588,104.188,5.349,.913,.312)
  plane(sign('A L A B A M A    /    F O O T B A L L',1024,128,{size:.43,bg:null}),0,3.553,104.353,4.778,.632)
  block(0x1a1a1d,0,10.19,103.81,21,12.6,.69)
  plane(glass,0,10.49,104.17,20.98,12.56)
  for(let i=-7;i<=7;i++)block(0x43454c,i*1.5,10.49,104.22,.111,12.65,.165)
  for(let i=3;i<10;i++)block(0x464447,0,i*1.77,104.225,21,.085,.17)
  block(brick,0,17.98,103.88,21.1,2.56,1.52)
  plane(facing,0,17.98,104.653,21,2.551)
  for(const y of [16.64,19.231])block(chalk,0,y,103.97,21.3,.249,1.67)
  for(const s of [-1,1]){
    block(black,s*6.578,2.13,103.993,7.86,4.242,.342)
    plane(glass,s*6.581,2.05,104.173,7.71,4.029)
    for(let j=0;j<=7;j++){
      block(0x474747,s*(2.76+j*1.095),1.99,104.274,.084,4.054,.141)
    }
    for(const y of [.214,2.588,3.55])block(steel,s*6.523,y,104.263,7.775,.109,.16)
    block(0x2b2828,s*2.72,1.56,104.803,.123,3.11,1.32)
    block(steel,s*2.624,1.47,105.18,.044,.84,.047)
    for(const y of [1.083,1.864])block(steel,s*2.662,y,105.18,.084,.04,.047)
    for(const x of [4.93,8.02]){
      block(chalk,s*x,2.07,105.675,.85,4.152,1.01)
      block(0xe1d6cb,s*x,.33,105.678,1.04,.657,1.14)
      block(0x736459,s*x,.074,105.68,1.1,.148,1.211)
      emit(hot,s*x,3.805,106.217,.33,.047,.094)
    }
    // Red brick stair towers, separated by the curtain wall.
    for(let j=0;j<5;j++){
      const x=s*(13.48+j*8.34),h=j===0?21.24:j===1?15.58:12.86
      block(brick,x,h/2,103.74,5.958,h,2.824)
      plane(facing,x,h/2,105.16,5.936,h)
      for(const y of [.67,4.28,h-1.27,h-.077]){
        block(chalk,x,y,103.794,6.16,.313,2.966)
      }
      block(0xd8cbbf,x,.42,103.918,6.16,.814,2.983)
      for(const dx of [-1.56,0,1.56]){
        block(0x322e2d,x+dx,8.085,105.185,.776,5.805,.082)
        plane(glass,x+dx,8.086,105.24,.628,5.68)
        for(let i=0;i<5;i++)block(0x777775,x+dx,5.361+i*1.35,105.271,.763,.047,.069)
        block(chalk,x+dx,11.063,105.259,.978,.246,.19)
        block(chalk,x+dx,5.12,105.259,.877,.194,.23)
      }
      block(black,x+s*4.162,h*.42,103.521,2.566,h*.84,.838)
      plane(glass,x+s*4.154,h*.42,103.95,2.51,h*.84)
      for(let i=0;i<8;i++)block(steel,x+s*4.154,i*1.74,104.037,2.491,.099,.12)
      for(const dx of [-1.64,1.64]){
        emit(hot,x+dx,1.02,105.227,.323,.132,.113)
        block(black,x+dx,1.214,105.214,.427,.282,.176)
      }
    }
    const banner=sign('ROLL TIDE',1024,212,{bg:'#981435',fg:'#fff1df',font:'Georgia',tracking:.084})
    plane(banner,13.45*s,15.186,105.212,5.06,1.023)
  }
  const crest=new T.MeshBasicMaterial({map:canvas(512,512,(c,w,h)=>{
    c.fillStyle='#f4ede6';c.beginPath();c.arc(256,256,255,0,PI*2);c.fill()
    c.fillStyle='#a71837';c.beginPath();c.arc(256,256,245,0,PI*2);c.fill()
    drawScript(c,79,69,371,'#fff6ed')
  }),alphaTest:.35})
  plane(crest,0,12.951,104.398,4.682,4.682)

  // Sculpted team monument. A pair of figures, shoulder-to-shoulder,
  // raise a fabric-shaped flag above the entrance.
  const bronze=new T.MeshStandardMaterial({color:0xffffff,roughness:.47,metalness:.26})
  const sphere=(x,y,z,w,h,d,rotation)=>place('ball',bronze,oxide,x,y,z,w,h,d,rotation)
  block(chalk,0,5.888,105.62,3.348,.234,1.81)
  for(const s of [-1,1]){
    const x=s*.582
    sphere(x,7.31,105.72,.383,.585,.264,[0,0,-.126*s])
    sphere(x,7.666,105.712,.526,.25,.331)
    sphere(x,6.936,105.701,.396,.31,.32)
    sphere(x-s*.042,8.052,105.738,.246,.302,.269)
    sphere(x-s*.071,8.011,105.941,.171,.187,.117)
    sphere(x-s*.037,8.193,105.668,.26,.198,.243)
    for(const d of [-1,1]){
      const knee=[x+s*d*.296,6.481,105.755+d*.166]
      const hip=[x+s*d*.164,6.98,105.723]
      const foot=[x+s*d*.391,6.051,105.719+d*.099]
      rod(bronze,oxide,hip,knee,.156)
      sphere(...knee,.139,.144,.134)
      rod(bronze,oxide,knee,foot,.108)
      sphere(foot[0],6.076,foot[2]+.037,.135,.105,.228)
    }
    const elbow=[x-s*.384,8.023,105.926],hand=[0,8.441+.125*s,105.916]
    rod(bronze,oxide,[x-s*.279,7.652,105.767],elbow,.137)
    rod(bronze,oxide,elbow,hand,.087)
    sphere(...hand,.092,.123,.089)
    const arm=[x+s*.557,7.201,105.893]
    rod(bronze,oxide,[x+s*.29,7.66,105.72],arm,.138)
    rod(bronze,oxide,arm,[x+s*.242,6.9,105.93],.105)
    sphere(x+s*.24,6.847,105.931,.107,.138,.106)
  }
  rod(bronze,oxide,[0,7.387,105.933],[0,10.112,105.933],.031)
  const cloth=new T.PlaneGeometry(1.826,1.131,22,5)
  const positions=cloth.attributes.position
  for(let i=0;i<positions.count;i++){
    const u=positions.getX(i)+.913
    positions.setXYZ(i,u,positions.getY(i)-.046*u,.13*sin(u*5.8))
  }
  cloth.computeVertexNormals()
  const fabric=new T.MeshStandardMaterial({side:T.DoubleSide,map:canvas(512,320,(c,w,h)=>{
    c.fillStyle='#9d1934';c.fillRect(0,0,w,h)
    drawScript(c,108,11,319,'#fff2e9')
  })})
  const flag=new T.Mesh(cloth,fabric)
  flag.position.set(0,9.456,105.933)
  build.root.add(flag)
  build.flush('Walk of Champions · portico')

  // Beyond the near brick buildings the upper rim follows a shallow curve.
  for(let i=-13;i<=13;i++){
    const x=i*3.89,y=21.95-.028*i*i,z=99.1-.121*i*i
    const yaw=i*.061
    block(0x706964,x,y-2.751,z,4.524,10.582,2.41,[0,yaw,0])
    block(0x413b3a,x,y+3.945,z+.47,4.597,2.831,2.06,[0,yaw,0])
    block(0xb8afa7,x,y+5.24,z+.731,4.543,.412,2.56,[0,yaw,0])
    block(chalk,x,y-.535,z+1.018,.411,11.414,1.537,[0,yaw,0])
    emit(hot,x,y+4.865,z+1.784,3.742,.069,.081,[0,yaw,0])
    if(i%2===0){
      place('pipe',outdoor,steel,x,y+7.28,z,.036,4.076,.036)
      block(0x981831,x+.873,y+8.61,z,1.715,1.013,.053,[.092,sin(x)*.36,-.084])
    }
  }
  build.flush('Upper rim')
}


// Granite championship stones, hedge borders, black lantern posts and
// a crowd held behind the crimson velvet rails on the approach.
function plaza(build,outdoor,light,mobile){
  const {place,plane,rod}=build
  const block=(...args)=>place('block',outdoor,...args)
  const emit=(...args)=>place('block',light,...args)
  const green=[0x374b32,0x2a3925,0x364629]
  const plaqueYears=[2020,2017,2015,2012,2011,2009,1992,1979,1978,1973,1965,1964]
  const banner=sign('ALABAMA',1024,156,{bg:'#94102c',size:.691,font:'Georgia',tracking:.066})
  const theWalk=sign('W A L K    O F    C H A M P I O N S',1536,188,{bg:'#212026',fg:'#d8b780',font:'Georgia',size:.41})
  let seed=14296
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const body=[0x8d1125,0xa92232,0x841533,0xd12938,0xeddfc9,0x211d26,0xe9e7eb]
  const skin=[0xb76f47,0xeabe97,0x915131,0x6e412a,0xc88462]
  const pick=a=>a[Math.floor(rand()*a.length)]
  plane(theWalk,0,.014,128.58,4.32,.53,0,-half)
  plane(theWalk,0,.014,109.07,4.32,.53,0,-half)
  for(const s of [-1,1]){
    block(0xbbb1a9,s*4.751,.093,120,.431,.182,29.4)
    block(0x71645e,s*9.645,.166,120,.218,.329,29.2)
    block(0x293929,s*9.433,.372,120,.694,.746,29.2)
    for(let j=0;j<6;j++){
      const year=plaqueYears[j*2+(s+1)*.5]
      const plaque=new T.MeshBasicMaterial({map:canvas(384,256,(c,w,h)=>{
        c.fillStyle='#211f21';c.fillRect(0,0,w,h)
        c.strokeStyle='#ad9163';c.lineWidth=6;c.strokeRect(5,5,w-10,h-10)
        c.fillStyle='#ccb589';c.textAlign='center'
        c.font='bold 32px Georgia';c.fillText('NATIONAL',192,54)
        c.font='bold 118px Georgia';c.fillText(String(year),192,169)
        c.font='bold 32px Georgia';c.fillText('CHAMPIONS',192,225)
      })})
      plane(plaque,s*1.22,.015,111.96+j*3.11,1.361,.907,0,-half)
    }
    for(let i=0;i<5;i++){
      const z=109.5+i*6,x=5.085*s
      for(const [r,h,y] of [[.229,.228,.126],[.145,.785,.564],[.174,.097,.938],[.061,3.56,2.51],[.165,.137,4.119],[.191,.048,4.244],[.251,.056,4.73],[.044,.29,4.992]]){
        place('pipe',outdoor,black,x,y,z,r,h,r)
      }
      place('shade',light,hot,x,4.49,z,.222,.442,.222)
      place('shade',outdoor,black,x,4.834,z,.259,.181,.259)
      for(const a of [-1,1])for(const b of [-1,1])
        rod(outdoor,black,[x+.151*a,4.259,z+.151*b],[x+.098*a,4.708,z+.098*b],.014)
      const treeX=(11+rand()*4.6)*s
      place('pipe',outdoor,0x362621,treeX,2.462,z,.221,5.16,.219)
      for(let b=0;b<(mobile?9:17);b++){
        const u=6.283*rand(),v=rand()*2.56
        place('ball',outdoor,pick(green),treeX+cos(u)*v,5.33+rand()*2.91,z+sin(u)*v,1.46+rand(),1.403+rand(),1.61)
      }
    }
    for(let i=0;i<14;i++){
      const z=107.21+i*1.958,x=4.421*s
      place('pipe',outdoor,0x222029,x,.561,z,.039,1.112,.039)
      place('pipe',outdoor,steel,x,.049,z,.171,.073,.171)
      place('ball',outdoor,0x9b7751,x,1.119,z,.071,.072,.071)
      if(!i)continue
      for(let j=0;j<4;j++){
        const spot=k=>[x,1.054-.174*sin(k*PI/4),z-k*.4895]
        rod(outdoor,leather,spot(j),spot(j+1),.029)
      }
    }
    for(let i=0;i<5;i++){
      const z=110.171+4.954*i
      plane(banner,4.391*s,.604,z,3.106,.473,-s*half)
    }
    for(let row=0;row<(mobile?1:2);row++){
      for(let j=0;j<43;j++){
        const z=107.22+j*.612+rand()*.083
        if(row===0&&Math.abs((z-103.5)%6-3)>2.53)continue
        const x=(5.44+row*.618+rand()*.126)*s
        const skinTone=pick(skin),jersey=pick(body),hair=pick([0x221716,0x2b211e,0xd4a569,0x514137])
        const pants=pick([0x242332,0x493b3a,0x393946,0x312d36])
        const h=1.48+rand()*.31
        place('soft',outdoor,jersey,x,h*.67,z,.308,h*.336,.462,[0,rand()*.56-.28,0])
        place('ball',outdoor,skinTone,x-.033*s,h*.924,z,.142,.172,.129)
        place('ball',outdoor,hair,x,h*.98,z,.149,.098,.138)
        if(rand()<.35){
          place('ball',outdoor,jersey,x-.071*s,h*.983,z,.218,.044,.144)
          place('ball',outdoor,jersey,x-.009*s,h*1.001,z,.154,.082,.147)
        }
        for(const k of [-1,1]){
          const foot=[x+rand()*.138,.05,z+k*.134],elbow=[x-.184*s,h*.693+rand()*.356,z+k*.273]
          rod(outdoor,pants,[x,h*.572,z+.104*k],foot,.101)
          rod(outdoor,jersey,[x,h*.79,z+k*.158],elbow,.081)
          const hand=[x-.4*s,h*.62+rand()*.611,z+.208*k]
          rod(outdoor,skinTone,elbow,hand,.061)
          if(rand()<.27){
            block(black,...hand,.036,.182,.098)
            if(rand()<.19)emit(ice,hand[0]-.018*s,hand[1]+.062,hand[2],.019,.018,.019)
          }
        }
      }
    }
    // Campus massing beyond the walk, visible when turning back.
    for(let k=0;k<9;k++){
      const x=s*(12.94+k*5.531),h=5+rand()*15
      block(0x52362c,x,h*.5,143,5.594,h,8.01)
      block(0x827970,x,h,143,5.71,.454,8.251)
      for(let m=1;m<h/2.5;m++)for(let n=-1;n<=1;n++)
        emit(rand()<.24?new T.Color(.8,.55,.34):0x282d35,x+n*1.762,m*2.461,138.955,1.064,1.34,.157)
    }
  }
  const out=sign('←    R E T U R N    T O    S T U D I O',1024,119,{bg:'#171719',size:.48})
  plane(out,0,3.299,134.764,6.113,.701,PI)
  block(graphite,0,3.292,134.942,9.146,.809,.331)
  block(0x1d1b20,0,1.461,137.09,9.11,3.371,.24)
  for(const s of [-1,1])block(black,s*4.455,1.447,135.846,.247,2.911,2.324)
  for(let i=0;i<4;i++){
    const z=134.869+i*.539
    emit(hot,0,2.851,z,8.856,.029,.042)
    for(const s of [-1,1])emit(hot,s*4.311,1.449,z,.039,2.85,.042)
  }
  plane(sign('CAMICK',1024,245,{size:.86,bg:null}),0,1.586,136.937,4.061,.976,PI)
  build.flush('Walk of Champions · parade')
}

export function lockers(mobile=false,invalidate=()=>{}){
  const scene=new T.Group(),exterior=new T.Group(),rooms=new T.Group()
  scene.name='Alabama football · Walk of Champions to players’ tunnel'
  exterior.name='North approach'
  rooms.name='Players’ entrance'
  scene.add(exterior,rooms)
  const clock={value:0}
  const outdoor=new T.MeshStandardMaterial({roughness:.77,metalness:.045})
  const luminous=new T.MeshBasicMaterial()
  const interior=fittedFinish(clock)
  const photos=chapters[1].films.map(f=>{
    const mat=photo(f.poster,invalidate)
    mat.userData.film=f.id
    return mat
  })
  const approach=builder(exterior,mobile)
  const inside=builder(rooms,mobile)
  northEnd(approach,outdoor,luminous)
  plaza(approach,outdoor,luminous,mobile)
  approach.finish()
  floors(inside.plane,clock)
  foyer(inside,interior,luminous,photos,clock,invalidate)
  changingRoom(inside,interior,luminous,photos)
  playerTunnel(inside,interior,luminous,clock)
  inside.finish()
  scene.userData.update=(t,reduced,camera)=>{
    clock.value=reduced?0:t
    // Never render the simplified back of the approach above the real bowl.
    exterior.visible=!camera||camera.position.z>79
  }
  return scene
}
