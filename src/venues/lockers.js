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
  // A continuous curved cheek at the end of every locker divider. Extrude
  // in the local X direction so the same part rotates around all four walls.
  const cheek=new T.Shape()
  cheek.moveTo(-.082,1.68)
  cheek.lineTo(-.617,1.68)
  cheek.lineTo(-.617,2.33)
  cheek.bezierCurveTo(-.617,2.57,-.508,2.704,-.286,2.704)
  cheek.lineTo(-.082,2.704)
  cheek.closePath()
  const divider=new T.ExtrudeGeometry(cheek,{
    depth:.036,curveSegments:mobile?5:9,bevelEnabled:false
  }).translate(0,0,-.018).rotateY(half)
  const shapes={
    divider,
    jacket:new T.CylinderGeometry(.48,.43,1,8),
    face:new T.SphereGeometry(1,8,5),
    limb:new T.CylinderGeometry(.85,1,1,6,1,true),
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
  function rod(mat,c,a,b,r,shape='pipe'){
    const v=V(...a),delta=V(...b).sub(v),length=delta.length()
    place(shape,mat,c,...v.addScaledVector(delta,.5).toArray(),r,length,r,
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
  function plane(mat,x,y,z,w,h,ry=0,rx=0,row=0,rows=1,crop=1,column=0,columns=1){
    const cosY=cos(ry),sinY=sin(ry),cosX=cos(rx),sinX=sin(rx)
    if(!batches.has(mat))batches.set(mat,{p:[],uv:[]})
    const {p,uv}=batches.get(mat)
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,0],[1,1],[0,1]]){
      const a=(u-.5)*w,b=(v-.5)*h
      p.push(x+cosY*a+sinY*sinX*b,y+cosX*b,z-sinY*a+cosY*sinX*b)
      uv.push((.5+crop*(u-.5)+column)/columns,1.-(row+1-v)/rows)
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
      if(p.z>=104.2){
        float stripe=pow(.5+.5*cos((p.z-104.)*12.56637),10.);
        float move=pow(.5+.5*cos(p.z*1.65+dashTime*4.),4.);
        float showRed=smoothstep(-.67,.51,cos(dashTime*.69+.4));
        light=mix(vec3(.42,.51,.65),vec3(1.45,.089,.12),showRed);
        light*=.51+stripe*.64+move*.32;
        light+=vec3(.32,.16,.08)*smoothstep(122.,126.,p.z);
        intensity+=.3;
      }else if(p.z<80.04){
        float stripe=pow(.5+.5*cos((p.z-65.)*2.51327),2.);
        light=vec3(.78,.7,.67)*(.55+.41*stripe);
        light+=vec3(.39,.012,.022)*smoothstep(2.1,4.15,p.y);
        light+=vec3(1.,.74,.57)*exp(-max(0.,p.z-65.)*.54);
        intensity+=.18;
      }else if(p.z<94.02){
        float pool=pow(.5+.5*cos(p.x*2.0944),3.);
        intensity+=.31*pool;
        float ax=abs(p.x),az=abs(p.z-87.);
        float along=max(ax-18.86,(az-6.12)*step(6.8,ax));
        if(ax>6.3&&az>1.45)along=max(along,7.24-ax);
        intensity*=1.-.47*smoothstep(.06,.78,along);
        // Local linear shelf light and a narrow shadow below the shelf.
        float shelf=exp(-abs(1.63-p.y)*5.)*step(6.45,ax);
        intensity*=1.-.3*shelf;
        intensity+=.25*exp(-abs(2.61-p.y)*4.)*step(6.45,ax);
        light+=vec3(.055,.034,.018);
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
      if(z>=126.){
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
        if(abs(x-2.8)<.18||abs(x-4.984)<.18)
          c=vec3(.34,.268,.204)*mix(.53,1.,grid(vec2(.5,z*1.38),vec2(.493)));
        if(x>5.1816&&x<10.8)c=vec3(.051,.078,.032)*(.9+mottling*.36);
        if(p.x>5.49&&p.x<8.2332)c=vec3(.32,.218,.147)*grid(p*vec2(.73,.61),vec2(.495));
        float shade=smoothstep(126.,134.,z);
        c*=mix(vec3(.33,.28,.36),vec3(1.12,.91,.74),shade);
        float l=length(vec2(x-4.94,mod(z-128.5,6.)-3.));
        c+=vec3(.17,.083,.029)*exp(-l*.96);
        float s=x-4.82;
        c*=1.-.45*exp(-s*s*4.);
      }else if(z>104.){
        float walk=smoothstep(1.78,1.8,x);
        float pulse=pow(.5+.5*cos(1.65*z+clock*4.),4.);
        float showRed=smoothstep(-.67,.51,cos(clock*.69+.4));
        vec3 bar=mix(vec3(.26,.4,.68),vec3(.85,.016,.031),showRed);
        float reflections=.28+.18*cos((z-104.)*12.56637)+pulse*.49;
        c=mix(vec3(.034,.03,.034),vec3(.159,.161,.172),walk);
        c+=bar*(.18+walk*.71)*(.29+reflections)*exp(-abs(2.64-x)*1.12);
        c+=vec3(.33,.23,.17)*exp(-(126.-z)*.95);
      }else if(z>94.){
        c=vec3(.019,.015,.016);
        float reflectivity=pow(1.-normalize(cameraPosition-pos).y,3.);
        c+=vec3(.10,.072,.061)*reflectivity*(.9+.1*cos(z*3.));
        c+=vec3(.19,.005,.007)*exp(-abs(6.32-x)*1.28);
        c+=vec3(.096,.042,.038)*exp(-abs(6.32-x)*1.63)*smoothstep(-.1,.8,cos((z-96.9)*1.496));
      }else if(z>=80.){
        c=vec3(.036,.031,.034)*(.77+.18*cos(p.x*2.0944));
        float gap=min(18.92-x,x<3.2?8.:(x<6.4?6.89:6.11)-abs(z-87.));
        if(abs(z-87.)>1.55)gap=min(gap,x<6.41?6.41-x:x-7.29);
        c*=mix(.27,1.,smoothstep(-.1,.44,gap));
        c*=.82+.18*grid(p*1.25,vec2(.497));
        c+=vec3(.014,.011,.011)*pow(.5+.5*cos(p.x*2.0944),4.);
      }else{
        float edge=smoothstep(2.56,2.58,x);
        float light=pow(.5+.5*cos((z-65.)*2.51327),3.);
        c=mix(vec3(.067,.055,.057),vec3(.17,.016,.023),edge);
        c*=.91+.27*light;
        c+=vec3(.13,.08,.065)*exp(-abs(2.4-x)*1.24)*light;
        c+=vec3(.43,.32,.24)*exp(-(z-65.)*.89);
      }
      c*=1.+.22*mottling;
      gl_FragColor=vec4(c,1.);
    }`,{clock})
  plane(surface,0,0,72.5,6.4,15,0,-half)
  plane(surface,0,0,87,40,14,0,-half)
  plane(surface,0,0,99,13,10,0,-half)
  plane(surface,0,0,115,5.34,22,0,-half)
  plane(surface,0,0,189,220,126,0,-half)
}

function starCeiling(plane,clock){
  // Fixed perforations and a diffuse light box, as in the Armstrong panels.
  // Trails are drilled holes in sheet metal, so they stay fixed as you move.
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
      float tail=mod(cell.y+hash21(vec2(cell.x,0.))*42.,speed+25.);
      float chase=smoothstep(24.,32.,tail)*step(.19,hash21(vec2(cell.x,1.)));
      vec2 inkUV=(cell/vec2(195.,150.)-.5)*vec2(1.43,1.06)+.5;
      float ink=texture(mark,vec2(1.-inkUV.x,inkUV.y)).r;
      float dotMask=1.-smoothstep(.237,.28+min(.17,length(fwidth(p))*.14),length(fract(p)-.5));
      dotMask=mix(dotMask,.23,smoothstep(.61,1.66,length(fwidth(p))));
      float glow=max(ink,step(.035,chase));
      // 14 x 14 less the two edge returns either side of the opening.
      vec2 panels=tex*14.;
      if(panels.y<1.&&(panels.x<1.||panels.x>13.))glow=0.;
      glow*=.92+.08*hash21(floor(panels));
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
      box(0x0e0f14,s*6.419,1.65,z,.14,1.74,2.812)
      box(steel,s*6.357,1.65,z,.04,1.606,2.753)
      plane(photos[index],s*6.33,1.65,z,2.7,1.519,facing)
      plane(prompt,s*6.41,2.784,z,2.58,.252,facing)
      for(const dz of [-1.43,1.43])glow(ruby,s*6.43,1.65,z+dz,.024,1.745,.021)
    }
    // The transition into the white locker banks is framed by two luminous
    // jambs with a low transom to open up the room beyond it.
    box(0x121013,s*4.61,2.14,94.078,3.72,4.28,.119)
    box(0x121013,s*4.56,2.14,104,3.82,4.28,.32)
    plane(mural,s*4.60,1.92,94.145,3.64,3.8)
    plane(mural,s*4.57,1.92,103.826,3.7,3.8,PI)
    glow(ruby,s*2.79,1.58,94.165,.041,3.16,.044)
    glow(hot,s*2.69,1.61,103.82,.027,3.19,.037)
  }
  box(black,0,3.72,94,5.52,1.15,.28)
  box(black,0,3.828,104,5.31,.922,.33)
  plane(title,0,3.64,94.155,4.72,.461)
  glow(ruby,0,3.143,94.146,5.61,.038,.042)
  build.flush('North entrance')
}

// The INBOUND experience is separate from the short players' runout.
// Daktronics specifies an asymmetric 72 ft face, from 8 ft to 11 ft.
// A perspective ray from the brushed wall hits the same graphic as the LED
// wall opposite it, avoiding a second full scene pass for the reflection.
function arrivalTunnel(build,interior,luminous,clock,photos){
  const {plane,place}=build
  const box=(...args)=>place('block',interior,...args)
  const span=72*.3048
  const message=canvas(2048,384,(c,w,h)=>{
    c.fillStyle='#000';c.fillRect(0,0,w,h)
    c.font='1000 504px Impact, Arial Black, Arial'
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff'
    c.letterSpacing='70px'
    c.fillText('BAMA',w*.50,h*.56,w*1.02)
    c.lineWidth=3
    for(let k=0;k<5;k++){
      c.strokeStyle='#465678'
      c.strokeText('BAMA',w*.50+k*5,h*.56+k*3,w*1.02)
    }
  })
  const arrival=material(`
    uniform sampler2D lettering;
    uniform sampler2D etched;
    uniform sampler2D film;
    vec3 wall(vec3 xyz){
      float u=(125.9728-xyz.z)/21.9456;
      float v=(xyz.y-.032)/(2.4384+.9144*u);
      if(u<0.||u>1.||v<0.||v>1.)return vec3(.012,.014,.019);
      float red=smoothstep(-.67,.51,cos(clock*.69+.4));
      vec2 uv=vec2(u,v);
      float m=texture(lettering,uv).r;
      vec2 f=vec2(fract(u*4.+.022*sin(clock*.8)),v);
      f.x=mix(f.x,1.-f.x,step(1.,mod(u*4.,2.)));
      vec3 footage=texture(film,f).rgb;
      float picture=dot(footage,vec3(.25,.61,.14));
      float trail=pow(.5+.5*cos((u*11.+v*.29-clock*.84)*6.2832),17.);
      vec3 ground=mix(vec3(.012,.021,.086),vec3(.17,.004,.012),red);
      vec3 ink=mix(vec3(1.81,2.22,3.41),vec3(3.01,.091,.057),red);
      vec3 light=ground+ink*(m*(.75+.21*picture)+.082*trail+.113*picture);
      float insert=smoothstep(.32,.91,sin(clock*1.46))*.78;
      light=mix(light,footage*1.46+ink*(.05+.22*m),insert);
      // Fine-pitch LED grid resolves only from very close range.
      float d=length(fwidth(xyz));
      float cells=grid(xyz.zy/.0019,vec2(.419));
      light*=mix(.69+.31*cells,1.,smoothstep(.0005,.004,d));
      return light;
    }
    void main(){
      bool mirror=pos.x>0.;
      vec3 p=pos;
      if(mirror){
        vec3 ray=normalize(pos-cameraPosition);
        float d=(pos.x+2.632)/max(.002,ray.x);
        p+=vec3(-ray.x,ray.yz)*d;
      }
      vec3 c=wall(p);
      if(mirror){
        float stripe=.5+.5*cos((pos.z-104.)*12.56637);
        float metal=hash21(floor(pos.zy*vec2(90.,540.)));
        c=c*.26+vec3(.041,.044,.052)*(.8+metal*.27)+vec3(.21,.22,.24)*pow(stripe,7.);
        vec2 signUV=vec2(fract((pos.z-104.)/5.5),pos.y/2.95);
        float decal=texture(etched,signUV).r;
        c+=vec3(.51,.55,.67)*decal;
      }
      gl_FragColor=vec4(c,1.);
    }`,{clock,lettering:{value:message},film:{value:photos[0].map},
      etched:{value:canvas(512,512,(c,w,h)=>{
        c.fillStyle='#000';c.fillRect(0,0,w,h);drawScript(c,21,39,460,'#fff')
      })}})
  for(const s of [-1,1]){
    box(0x1a1a21,s*2.718,1.951,115,.152,3.905,22.004)
    plane(arrival,s*2.632,1.746,115,span,3.47,-s*half)
    box(steel,s*1.835,.005,115,.04,.009,21.94)
  }
  box(0x181c29,0,3.666,115,5.533,.34,22.)
  const chase=new T.MeshBasicMaterial()
  chase.onBeforeCompile=shader=>{
    shader.uniforms.dashTime=clock
    shader.vertexShader='varying float depthStation;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      depthStation=instanceMatrix[3].z;
    `)
    shader.fragmentShader='varying float depthStation;uniform float dashTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float phase=pow(.5+.5*cos(depthStation*1.65+dashTime*4.),4.);
      float red=smoothstep(-.67,.51,cos(dashTime*.69+.4));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(5.2,.066,.052),red)*(.34+phase*.95);
    `)
  }
  // Half-metre polished ribs, vertical grazers, parallel soffit reflections.
  for(let i=0;i<44;i++){
    const z=104.25+.5*i
    const y=(8+3*(125.97-z)/span)*.3048+.072
    box(0x333745,2.544,y*.5,z,.144,y,.10)
    box(0x9097a4,2.463,y*.5,z+.072,.062,y,.043)
    box(0x181821,0,y+.116,z,5.23,.207,.119)
    box(0x9497a4,0,y+.032,z+.085,5.22,.031,.05)
    place('block',chase,ice,2.454,y*.5,z,.031,y-.073,.039)
    place('block',chase,ice,0,y+.008,z,5.14,.014,.021)
    place('block',chase,ice,-2.55,y+.018,z,.149,.041,.282)
    if(i%6===1){
      box(0xc6c5ca,0,.005,z,3.63,.01,.047)
      box(0x991436,0,.005,z+.068,3.63,.01,.042)
    }
  }
  // A ramped soffit follows the changing display height.
  box(0x434652,0,3.335,115,5.284,.387,22.022,[Math.atan(.9144/span),0,0])
  box(0x16151b,0,2.987,125.9,5.48,.875,.205)
  build.flush('Inbound · mirrored Walk of Champions tunnel')

  // The opaque entrance graphics and etched doors shield the locker room
  // during the approach. Opening distance follows the visitor in either direction.
  const panes=[]
  const frosting=canvas(1024,640,(ctx,w,h)=>{
    ctx.fillStyle='#20232b';ctx.fillRect(0,0,w,h)
    for(let i=0;i<83;i++){
      const x=12*i+12,y=10+((351*i+13)%510)
      ctx.fillStyle=i%3?'#575b68':'#a3aaad'
      ctx.fillRect(x,y,3,19+(i*31)%168)
    }
    drawScript(ctx,223,47,570,'#fff')
  })
  const face=new T.MeshBasicMaterial({map:frosting,side:T.DoubleSide})
  for(const s of [-1,1]){
    const g=new T.PlaneGeometry(2.65,3.34)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5+(s>0?.5:0))
    const door=new T.Mesh(g,face)
    door.name='Etched glass · team entrance'
    door.position.set(1.325*s,1.67,103.97)
    build.root.add(door)
    panes.push(door)
  }
  // The video panel and its mirrored reflection share one silent decoder.
  // Hold on a still for motion-sensitive visitors and data saver connections.
  let video,movie
  const stop=()=>{
    if(!video)return
    video.pause()
    video.onloadeddata=video.onerror=null
    video.removeAttribute('src');video.load()
    arrival.uniforms.film.value=photos[0].map
    movie?.dispose()
    movie=video=null
  }
  arrival.addEventListener('dispose',stop)
  let unavailable=false
  return (camera,reduced)=>{
    const z=camera?.position.z??0
    if(!reduced&&z>100&&z<146&&!unavailable&&!navigator.connection?.saveData){
      if(!video){
        video=document.createElement('video')
        video.muted=true;video.loop=true;video.playsInline=true
        video.onloadeddata=()=>{
          movie=new T.VideoTexture(video)
          movie.colorSpace=T.SRGBColorSpace
          arrival.uniforms.film.value=movie
        }
        video.onerror=()=>{unavailable=true;stop()}
        video.src=asset('/assets/portfolio/hype-loop.mp4')
        video.play().catch(()=>{unavailable=true;stop()})
      }
    }else if(video)stop()
    const d=Math.abs((camera?.position.z??109)-104)
    const u=T.MathUtils.smoothstep(d,.92,5.1)
    panes.forEach((door,k)=>{door.position.x=(k===0?-1:1)*(1.325+2.663*(1-u))})
  }
}

// Reverse channel letters hang below the black ceiling, readable in the
// direction of the field. Block outlines keep the bevels and cut-outs solid.
function runoutLetters(root){
  const paths={
    A:['0:4 2:0 6:0 8:4 8:10 6:10 6:7 2:7 2:10 0:10','3:2 5:2 6:5 2:5'],
    B:['0:0 7:0 8:1 8:4 7:5 8:6 8:9 7:10 0:10','2:2 6:2 6:4 2:4','2:6 6:6 6:8 2:8'],
    C:['0:1 1:0 7:0 8:1 8:3 6:3 6:2 2:2 2:8 6:8 6:7 8:7 8:9 7:10 1:10 0:9'],
    E:['0:0 8:0 8:2 2:2 2:4 6:4 6:6 2:6 2:8 8:8 8:10 0:10'],
    H:['0:0 2:0 2:4 6:4 6:0 8:0 8:10 6:10 6:6 2:6 2:10 0:10'],
    I:['0:0 8:0 8:2 5:2 5:8 8:8 8:10 0:10 0:8 3:8 3:2 0:2'],
    M:['0:0 2:0 4:5 6:0 8:0 8:10 6:10 6:5 4:9 2:5 2:10 0:10'],
    N:['0:0 2:0 6:6 6:0 8:0 8:10 6:10 2:4 2:10 0:10'],
    O:['0:1 1:0 7:0 8:1 8:9 7:10 1:10 0:9','2:2 6:2 6:8 2:8'],
    P:['0:0 7:0 8:1 8:6 7:7 2:7 2:10 0:10','2:2 6:2 6:5 2:5']
  }
  const outlines=[]
  for(const [row,word] of ['BE A','CHAMPION'].entries()){
    for(const [index,letter] of [...word].entries()){
      if(letter===' ')continue
      const contours=paths[letter].map(path=>path.split(' ').map(pair=>{
        const [x,y]=pair.split(':').map(Number)
        return new T.Vector2((index*9.5+4.75-word.length*4.75+x-4)*.062,4.075-(y+row*12)*.061)
      }))
      const shape=new T.Shape(contours[0])
      shape.holes=contours.slice(1).map(points=>new T.Path(points))
      outlines.push(shape)
    }
  }
  const geo=new T.ExtrudeGeometry(outlines,{depth:.151,bevelSegments:2,bevelSize:.005,bevelThickness:.005})
  const mesh=new T.Mesh(geo,[
    new T.MeshBasicMaterial({color:new T.Color(3.84,3.75,3.54)}),
    new T.MeshBasicMaterial({color:0xbfada7})
  ])
  mesh.name='BE A CHAMPION · suspended letters'
  mesh.position.z=69.43
  root.add(mesh)
}

function playerTunnel(build,interior,luminous,photos){
  const {plane,place,rod}=build
  const box=(...args)=>place('block',interior,...args)
  const glow=(...args)=>place('block',luminous,...args)
  const mural=material(`
    uniform sampler2D source;
    void main(){
      vec2 uv=vec2(tex.x,tex.y*.64+.16);
      float grey=dot(texture(source,uv).rgb,vec3(.25,.6,.15));
      float light=.50+.31*smoothstep(-.7,1.,cos((pos.z-65.)*2.51327));
      float edge=pow(1.-tex.y,3.);
      vec3 col=mix(vec3(.017,.02,.025),vec3(.516,.49,.478),pow(grey,.66));
      col=mix(col*light,vec3(.687,.647,.631),edge)*(.96+.06*hash21(floor(pos.zy*841.)));
      gl_FragColor=vec4(col,1.);
    }`,{source:{value:photos[3].map}})
  box(0x101014,0,4.588,72.5,6.65,.18,15)
  box(0x97192f,0,3.813,79.811,6.4,1.431,.58)
  plane(sign('R O L L    T I D E',1024,150,{bg:null,size:.66}),0,3.48,80.113,4.014,.593)
  // Looking back into the locker entrance, the matching seals are aligned
  // across the door lintel and floor mat. The white jamb letters face the field.
  const seal=new T.MeshBasicMaterial({map:canvas(768,768,(c,w,h)=>{
    const ring=(r,color)=>{
      c.beginPath();c.arc(384,384,r,0,PI*2);c.fillStyle=color;c.fill()
    }
    ring(382,'#fff4e5');ring(369,'#941132');ring(255,'#fff5ee')
    drawScript(c,167,168,442,'#9c1032')
    c.font='bold 68px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff4e7'
    for(const [word,sign] of [['ALABAMA',1],['CRIMSON TIDE',-1]]){
      for(let i=0;i<word.length;i++){
        c.save();c.translate(384,384);c.rotate(sign*(i-(word.length-1)/2)*.271)
        c.fillText(word[i],0,-sign*311);c.restore()
      }
    }
  }),alphaTest:.34})
  plane(seal,0,3.789,79.497,1.317,1.317,PI)
  box(0x911531,0,.006,78.658,4.78,.012,2.427)
  plane(seal,0,.015,78.658,1.978,1.978,PI,-half)
  for(const s of [-1,1]){
    const vertical=new T.MeshBasicMaterial({map:canvas(256,1024,c=>{
      c.fillStyle='#fff5eb';c.textAlign='center';c.font='900 226px Arial'
      const word=s===1?'ROLL':'TIDE'
      for(let i=0;i<4;i++)c.fillText(word[i],128,214+i*256,231)
    }),alphaTest:.3})
    plane(vertical,s*2.987,1.59,79.482,.571,2.551,PI)
    box(0xa21430,s*3.071,1.536,79.712,.682,3.071,.421)
    box(0x242127,s*2.716,1.558,79.744,.056,3.115,.472)
    box(0x312d2e,s*2.827,1.482,79.098,.087,2.941,.801)
    glow(hot,s*1.729,3.075,79.619,.182,.059,.172)
  }
  runoutLetters(build.root)
  for(const x of [-1.99,-.785,.785,1.99])rod(interior,steel,[x,4.41,69.5],[x,3.281,69.5],.009)
  box(0x9e122c,0,3.681,68.836,6.5,1.68,.302)
  for(const s of [-1,1]){
    // Recessed utility doors interrupt the player graphics below the red band.
    for(const [z,w] of [[78.42,3.16],[74.15,2.14],[70.37,3.57]]){
      box(0xc9c2b8,s*3.253,1.194,z,.105,2.387,w)
      box(0x262023,s*3.142,.093,z,.133,.186,w)
      if(z!==74.15)plane(mural,s*3.189,1.291,z,w-.022,2.136,-s*half)
    }
    for(const [z,w] of [[76.03,1.62],[72.619,1.03]]){
      box(0x322e31,s*4.584,1.209,z,.064,2.419,w+.154)
      box(0x2b292d,s*3.837,.023,z,1.554,.055,w+.154)
      for(const dir of [-1,1]){
        box(0x47474c,s*3.834,1.181,z+w*.5*dir,1.461,2.362,.08)
        box(0x93949a,s*3.124,1.187,z+w*.5*dir,.143,2.375,.052)
      }
      glow(hot,s*3.846,2.361,z,.661,.033,.081)
      box(0x212025,s*3.87,2.414,z,1.622,.046,w+.156)
    }
    box(0xc31433,s*3.242,3.424,74.32,.221,2.149,11.32)
    glow(hot,s*3.094,2.361,74.338,.047,.041,11.34)
    for(let k=0;k<3;k++){
      const x=s*(1.71+k*.143)
      rod(interior,0x57565e,[x,4.367,68.9],[x,4.367,79.74],.044)
    }
    // The spring frame and crimson canopy of the last stretch to daylight.
    box(0x95132c,s*3.086,1.451,66.96,.117,2.911,3.923)
    for(let i=0;i<10;i++){
      const z=65.197+.39*i
      box(0x671224,s*3.022,1.395,z,.031,2.786,.028)
      box(0xbd193b,s*1.479,2.968,z,3.169,.074,.391,[0,0,-s*.123])
      rod(interior,0x4d3135,[s*3.036,.035,z],[s*3.036,2.756,z-.34],.014)
    }
    box(0x8e162f,s*3.06,1.581,79.79,.237,3.162,.466)
  }
  for(let i=0;i<5;i++){
    const z=69.81+i*2.161
    box(0x231e21,0,4.111,z,6.366,.18,.153)
    for(const s of [-1,1]){
      for(let k=0;k<5;k++){
        const width=k===0?2.451:1.211
        const x=s*(2.753-width*.5),tz=z+k*.4322
        box(0x322c2f,x,4.02,tz,width+.052,.083,.117)
        glow(hot,x,3.966,tz,width,.03,.065)
      }
      box(steel,s*2.484,4.178,z,.074,.327,.426)
    }
  }
  build.flush('Runout · Be a Champion')
}

// Backpadded individual lockers with upholstered seats, a metal hanging rail,
// numbered lightbox, curved upper divider and a recessed illuminated lintel.
function changingRoom(build,interior,luminous,photos){
  const {place,plane,rod}=build
  const box=(...args)=>place('block',interior,...args)
  // Number/name pairs from rolltide.com/sports/football/roster/2026.
  // The floor plan, count and bay assignments are estimates based on the
  // photographed banks. Both sides share one texture for all 120 plaques.
  const kit=[
    "0:Pierre:LB:Ala 1:Thompkins:DL:Calif 1:Coleman-Williams:WR:Ala 2:Brown:DB:Calif 3:Brooks:WR:NJ 3:Sabb:DB:NJ 4:Hill:RB:Miss 4:Metz:LB:Ga 5:Lee:DB:Calif 5:Rogers:WR:NC",
    "6:Morgan:DB:Ala 6:Riley:RB:Ala 7:Scott:WR:Pa 7:Woodson:LB:Va 8:Hill:LB:Ohio 8:Morgan:WR:Ala 9:Pritchett:TE:SC 9:Umeozulu:LB:Md 10:Mack:QB:Calif 10:Edwards:DB:Md",
    "11:Griffin:LB:Ga 11:Kaawa:QB:Hawai'i 12:Mincey:DB:Fla 12:Russell:QB:Texas 13:Gazzaniga:QB:Calif 13:Taylor:DB:Fla 14:Henry:DL:Calif 14:Henderson:WR:Miss 15:Johnson:LB:Ga 15:Thomalla:QB:Neb",
    "16:Edmonds:DB:Ga 17:Brown:RB:Texas 17:Gibson:DB:Ala 18:Hubbard:DB:Miss 18:Sutter:TE:Ill 19:Cooper:QB:Ala 19:McDonald:DB:Calif 20:Latham:LB:Ala 20:Keith:RB:Ala 21:Mathis:WR:Ga",
    "22:Bingley-Jones:DL:NC 23:Chirgwin:WR:Calif 23:Jones:LB:NC 24:Kelley:DB:Ohio 24:Sabb:WR:NJ 25:Mboumoua:DL:Quebec 25:Terry:RB:Ala 26:Johnson:DL:Ala 26:Walker:WR:Ala 27:Sansing:DB:Ala",
    "28:O'Neal:DB:Ga 29:Moore:RB:Texas 29:Sherman:DB:Ala 29:Jackson:RB:Ala 30:Meadows:WR:Nev 31:Mollison:WR:Ala 31:Talty:PK:Ill 32:Asparuhov:P:Calif 32:Hanson:DB:Ala 33:Watford:P:Ala",
    "33:Landry:WR:Fla 34:Hill:DB:Ala 34:Hall:LB:Ala 35:Sanders:LB:Calif 36:Reese:LB:Ala 36:Washington:RB:Ga 37:Hall:WR:Ala 38:McCutcheon:DB:Ala 39:Ivie:LB:Ala 40:Ford:TE:Okla",
    "40:Craig:LB:Va 41:Matthews:LB:Ala 42:Jackson:WR:Ala 43:Gable:DB:Ala 44:Wilson:DL:Miss 45:Williams:SN:Ga 46:Fox:TE:Ala 47:Deutsch:SN:Wis 50:Poe:OL:Texas 52:Waldrep:OL:Ala",
    "53:Smith:OL:Ala 54:James:OL:Fla 55:Rozier:SN:Miss 55:Delgatty:OL:Calif 57:Fretwell:OL:Ga 59:Martin:OL:Ala 61:Stangle:SN:Md 62:Peterson:OL:Ala 63:Cooley:OL:Miss 64:Carroll:OL:Pa",
    "65:Miller:OL:Calif 66:Graham:OL:Ga 68:Roby:OL:Ala 69:Hickman:OL:Ala 70:Sanders:OL:Ala 71:Brooks:OL:Iowa 72:Haywood:OL:Texas 75:Fields:OL:La 77:Lloyd:OL:Calif 79:Strayhorn:OL:Mich",
    "80:Shuttlesworth:TE:Ala 81:Edwards:TE:Calif 82:Whisenhunt:LB:Ala 83:Ross:WR:Ga 85:Sammarco:TE:Ohio 86:Cascone:TE:Ga 87:Lewis:TE:La 88:Faga:DL:Ala 88:Lindsey:TE:Ala 90:Simmons:DL:Miss",
    "90:Quinn:PK:Ireland 91:Smith:DL:Ala 92:Beaman:DL:Ala 93:Franklin:DL:Ala 94:Hill:DL:Mo 95:Green:P:Ala 95:Black:DL:Ga 97:Underwood:DL:Ala 98:Cornelius:PK:Ala 99:Green:DL:Texas"
  ].join(' ').split(' ').map(label=>label.split(':'))
  let slot=0
  const badge=new T.MeshBasicMaterial({map:canvas(1536,2160,(c)=>{
    const w=512,h=96
    for(let slot=0;slot<kit.length;slot++){
      c.save();c.scale(.75,.75);c.translate(Math.floor(slot/30)*w,(slot%30)*h)
      c.fillStyle='#151419';c.fillRect(0,0,w,h)
      for(const s of [0,1]){
        c.fillStyle='#af1a38'
        c.fillRect(s*456,0,55,h)
        c.fillStyle='#f4ede9'
        for(let j=0;j<5;j++)c.fillRect(65+326*s,12+j*17,56,3)
      }
      c.fillStyle='#f3ede6';c.fillRect(142,6,228,55)
      c.fillStyle='#32151c';c.font='900 34px Georgia';c.textAlign='center'
      c.fillText(kit[slot][1].toUpperCase(),256,47,218)
      c.fillStyle='#ddd8cb';c.font='bold 22px Arial'
      c.fillText(kit[slot][2]+'   /   '+kit[slot][3].toUpperCase(),256,86,211)
      c.fillStyle='#f4ede9';c.font='bold 36px Arial'
      for(const x of [27,483])c.fillText(kit[slot][0],x,61)
      c.restore()
    }
  })})
  const logo=new T.MeshBasicMaterial({map:canvas(512,512,(c,w,h)=>{
    drawScript(c,0,0,h,'#cb213f')
  }),alphaTest:.25})
  const numerals=new T.MeshBasicMaterial({map:canvas(1024,1024,c=>{
    c.fillStyle='#fff4e7';c.textAlign='center';c.font='900 79px Georgia'
    for(let n=0;n<100;n++)c.fillText(String(n),102.4*(.5+n%10),102.4*Math.floor(n/10)+76,88)
  }),alphaTest:.28})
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
      part('divider',cream,a,0,0,1,1,1)
      plate(0xfff4e4,a,1.033,.713,.018,1.202,.03)
      plate(cream,a,.51,.788,.032,.151,.264)
      if(i===n)continue
      const b=a+pitch*.5
      part('soft',leather,b,1.043,.242,pitch-.064,1.121,.161)
      part('soft',0x951832,b,.508,.611,pitch-.048,.126,.591)
      plate(0x601122,b,2.238,.17,pitch-.044,.983,.063)
      plate(0x452c2d,b,1.947,.197,pitch-.047,.28,.048)
      plane(badge,...loc(b,1.713,.667),pitch-.025,.146,yaw,0,slot%30,30,1,Math.floor(slot/30),4)
      const number=Number(kit[slot++][0])
      plate(0x8f8377,b,.311,.837,.15,.05,.01)
      plate(0x352c26,b,.308,.844,.119,.028,.011)
      rod(interior,0xdedbd5,loc(b-pitch*.45,2.46,.43),loc(b+pitch*.45,2.46,.43),.014)
      for(const k of [-1,1]){
        rod(interior,0xdedbd5,loc(b+pitch*.39*k,2.46,.427),loc(b+pitch*.39*k,2.47,.222),.011)
        rod(interior,0xe2dad1,loc(b+pitch*.39*k,2.46,.427),loc(b+pitch*.39*k,2.335,.427),.012)
      }
      // Leave some bays empty. Rubbed metal, bare hooks and kit alternate.
      if(slot%3===0){
        part('soft',0xa11131,b,2.099,.354,.442,.683,.138)
        for(const k of [-1,1]){
          part('soft',0xa51134,b+k*.226,2.315,.361,.158,.229,.145)
          plate(0xf4eee7,b+k*.254,2.236,.436,.095,.016,.012)
          rod(interior,steel,loc(b,2.514,.431),loc(b+k*.235,2.416,.362),.008)
        }
        plane(numerals,...loc(b,2.141,.428),.326,.344,yaw,0,Math.floor(number/10),10,1,number%10,10)
      }else if(i%5===2||i%7===5){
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
    // The main dressing aisle opens sideways into a pair of wraparound
    // bays. A player coming from either wing can see the field entrance.
    box(0xa79c95,s*19.89,1.86,87,.19,3.72,14)
    bank(s*19.805,87,16,-s*half,12.13)
    box(0x25252a,s*6.47,3.24,87,.759,.965,3.29)
    for(const z of [80,94]){
      const f=z===80?1:-1,yaw=f===1?0:PI
      const width=z===80?16.75:17.17
      box(0xc3b7ae,s*(19.9-width/2),1.865,z-f*.056,width,3.731,.113)
      bank(s*13.163,z+f*.065,15,yaw,11.58)
      const wingZ=87-4.32*f
      box(cream,s*6.465,1.86,wingZ,.167,3.72,5.36)
      bank(s*6.542,wingZ,7,s*half,5.33)
      box(0x29282d,s*6.343,3.26,wingZ,.14,.912,5.361)
      box(0x28252a,s*6.354,1.412,87-f*1.674,.146,2.826,.133)
      box(0x6b6765,s*6.368,.085,wingZ,.124,.176,5.358)
      plane(logo,s*6.361,1.53,wingZ,1.286,1.286,-s*half)
      const x=s*4.55
      box(0x18171f,x,1.682,z+f*.071,1.584,3.364,.164)
      plane(photos[(z===80?0:2)+(s===1?0:1)],x,1.67,z+f*.18,1.42,2.58,yaw,0,0,1,.31)
      for(const k of [-1,1]){
        box(steel,x+k*.737,1.67,z+f*.152,.022,2.647,.018)
        place('block',luminous,ice,x,1.67+k*1.308,z+f*.157,1.455,.012,.023)
      }
    }
    box(0x15151c,s*3.208,1.551,80.07,.118,3.102,.147)
    place('block',luminous,ice,s*3.181,1.551,80.15,.023,3.102,.023)
    build.flush('Locker wing '+(s===-1?'east':'west'))
  }
  box(0xafa29b,0,3.787,87,39.97,.13,14.04)
  for(let j=0;j<15;j++)box(0x70625f,0,3.713,80+j,39.87,.023,.013)
  for(let i=-19;i<=19;i++)box(0x70625f,i,3.718,87,.012,.022,14.02)
  for(let i=-6;i<=6;i++){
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


// The portico sits at the south end of the 100-yard Walk. The exterior
// shares a local frame offset by 22 m to meet the long mirrored tunnel.
function northEnd(build,outdoor,light,clock){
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
      vec3 V=normalize(pos+vec3(0.,0.,22.)-cameraPosition);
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
  const archTitle=sign('UNIVERSITY OF ALABAMA',2048,144,{size:.68,font:'Georgia',bg:null,fg:'#321c17',tracking:.072})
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
  const number=sign('18      92',768,192,{bg:null,fg:'#998168',font:'Georgia',size:.77,tracking:.027})
  plane(number,0,7.444,106.013,1.699,.421)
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
    const arm=s===1?[x+.651,7.991,105.893]:[x-.557,7.201,105.893]
    const fist=s===1?[x+.825,8.373,106.051]:[x-.242,6.9,105.93]
    rod(bronze,oxide,[x+s*.29,7.66,105.72],arm,.138)
    rod(bronze,oxide,arm,fist,.105)
    sphere(...fist,.107,.138,.106)
    if(s===1)rod(bronze,oxide,fist,[x+.901,8.612,106.122],.036)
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
  const silk=canvas(384,224,(c,w,h)=>{
    c.fillStyle='#9c1430';c.fillRect(0,0,w,h)
    drawScript(c,72,11,205,'#f7f3ea')
  })
  const flutter=new T.MeshBasicMaterial({map:silk,side:T.DoubleSide})
  flutter.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=clock
    shader.vertexShader='uniform float elapsed;varying float fold;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=instanceMatrix[3].x*.54-elapsed*3.51;
      float wind=uv.x*8.2+phase+.56*uv.y;
      transformed.z+=uv.x*(.21*sin(wind)+.077*cos(wind*1.41));
      transformed.y+=uv.x*(.117*sin(wind*.61)-.09);
      fold=.8+.2*cos(wind+.12);
    `)
    shader.fragmentShader='varying float fold;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb*=fold;
    `)
  }
  const flags=new T.InstancedMesh(new T.PlaneGeometry(1.74,1.01,19,5).translate(.87,0,0),flutter,13)
  flags.userData.dispose=()=>flags.dispose()
  flags.name='Crimson flags · north rim'
  build.root.add(flags)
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
      const pose=new T.Matrix4().makeRotationY(.11+.36*sin(x))
      flags.setMatrixAt((i+12)/2,pose.setPosition(x,y+8.61,z))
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
  const plaqueYears=[2020,2017,2015,2012,2011,2009,1992,1979,1978,1973,1965,1964,1961,1941,1934,1930,1926,1925]
  const banner=sign('ALABAMA',1024,156,{bg:'#94102c',size:.691,font:'Georgia',tracking:.066})
  const theWalk=sign('W A L K    O F    C H A M P I O N S',1536,188,{bg:'#212026',fg:'#d8b780',font:'Georgia',size:.41})
  let seed=14296
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const body=[0x8d1125,0xa92232,0x841533,0xd12938,0xeddfc9,0x211d26,0xe9e7eb]
  const skin=[0xb76f47,0xeabe97,0x915131,0x6e412a,0xc88462]
  const pick=a=>a[Math.floor(rand()*a.length)]
  plane(theWalk,0,.014,192.21,4.32,.53,0,-half)
  plane(theWalk,0,.014,109.07,4.32,.53,0,-half)
  // Eighteen national title stones run down the centre. Offset smaller
  // stones share the gapped pattern on each side of the main procession.
  const stone=new T.MeshBasicMaterial({map:canvas(1920,1920,(c,w,h)=>{
    c.textAlign='center'
    plaqueYears.forEach((year,i)=>{
      c.save();c.translate(640*(i%3),320*Math.floor(i/3))
      c.fillStyle='#242327';c.fillRect(0,0,640,320)
      c.strokeStyle='#927353';c.lineWidth=5;c.strokeRect(6,6,628,308)
      c.strokeStyle='#755f47';c.lineWidth=2;c.strokeRect(17,17,606,286)
      c.fillStyle='#c9a67a'
      c.font='bold 31px Georgia';c.fillText('A L A B A M A',320,66)
      c.font='bold 158px Georgia';c.fillText(String(year),320,216)
      c.font='bold 34px Georgia';c.fillText('NATIONAL CHAMPIONS',320,277)
      c.restore()
    })
  })})
  for(let i=0;i<plaqueYears.length;i++){
    const z=112.18+i*4.47
    plane(stone,0,.015,z,2.364,1.182,0,-half,Math.floor(i/3),6,1,i%3,3)
    for(const s of [-1,1]){
      block(0x726867,s*1.936,.004,z,.951,.012,.731)
      block(0x383035,s*1.936,.009,z,.896,.011,.683)
      for(let k=-1;k<=1;k++)block(0xbba98a,s*1.936,.012,z+.113*k,.526-.091*Math.abs(k),.01,.025)
    }
  }
  // Five fixed bronze silhouettes mark the west side, each on a stepped
  // masonry plinth. Visitors see the earliest title near University Blvd.
  const coaches=[
    ['WALLACE WADE','1925   1926   1930'],
    ['FRANK THOMAS','1934   1941'],
    ['PAUL W. BRYANT','1961  1964  1965  1973  1978  1979'],
    ['GENE STALLINGS','1992'],
    ['NICK SABAN','2009  2011  2012  2015  2017  2020']
  ]
  const bronze=new T.MeshStandardMaterial({metalness:.27,roughness:.55})
  const oxide=0x665142
  const names=new T.MeshBasicMaterial({map:canvas(768,1280,(c,w,h)=>{
    c.fillStyle='#271e1c';c.fillRect(0,0,w,h);c.textAlign='center'
    for(let i=0;i<5;i++){
      const y=i*256
      c.strokeStyle='#8c6a50';c.lineWidth=6;c.strokeRect(8,y+8,752,240)
      c.fillStyle='#e7cea7';c.font='bold 66px Georgia';c.fillText(coaches[i][0],384,y+103,694)
      c.font='bold 36px Georgia';c.fillText(coaches[i][1],384,y+191,698)
    }
  })})
  for(let i=0;i<5;i++){
    const z=181.5-15*i,x=8.23
    const ball=(a,y,b,w,h,d)=>place('ball',bronze,oxide,x+a,y,z+b,w,h,d)
    block(0x827973,x,.077,z,4.01,.155,4.56)
    block(0x9a9187,x,.245,z,2.16,.254,2.58)
    block(0x7d4434,x,.944,z,1.87,1.241,2.254)
    block(0xb6aa98,x,1.582,z,2.073,.205,2.431)
    block(0x514335,x,1.741,z,1.644,.118,1.745)
    plane(names,x-.948,.973,z,1.79,.596,-half,0,i,5)
    ball(0,3.502,0,.281,.658,.461)
    ball(-.036,3.925,0,.307,.266,.526)
    ball(0,3.099,0,.322,.323,.391)
    ball(-.051,4.297,0,.221,.283,.201)
    ball(-.138,4.209,0,.142,.126,.154)
    ball(-.261,4.264,0,.043,.071,.052)
    if(i<3){
      ball(-.063,4.465,0,.356,.037,.304)
      ball(-.038,4.535,0,.242,.152,.218)
    }
    for(const side of [-1,1]){
      const hip=[x,3.18,z+side*.179]
      const knee=[x+.102*side-.076,2.522,z+side*.219]
      const foot=[x+side*.223,1.881,z+side*.257]
      rod(bronze,oxide,hip,knee,.162)
      rod(bronze,oxide,knee,foot,.133)
      ball(foot[0]-x-.094,1.894,side*.257,.234,.094,.129)
      ball(knee[0]-x,2.512,side*.219,.14,.157,.141)
      const shoulder=[x,3.922,z+side*.402]
      const elbow=[x+.021,3.463,z+side*.557]
      const hand=[x-.316,side===1&&i===4?3.841:3.216,z+side*.276]
      rod(bronze,oxide,shoulder,elbow,.135)
      rod(bronze,oxide,elbow,hand,.109)
      ball(.021,3.463,side*.557,.117,.119,.117)
      ball(-.316,hand[1],side*.276,.103,.124,.104)
    }
  }
  build.flush('National champions · west walk')
  for(const s of [-1,1]){
    block(0xbbb1a9,s*5.251,.093,150.26,.431,.182,89.93)
    block(0x71645e,s*10.645,.166,150.26,.218,.329,89.93)
    block(0x293929,s*10.433,.372,150.26,.694,.746,89.93)
    for(let i=0;i<15;i++){
      const z=109.5+i*6,x=5.305*s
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
    for(let i=0;i<46;i++){
      const z=107.21+i*1.958,x=4.801*s
      place('pipe',outdoor,0x222029,x,.561,z,.039,1.112,.039)
      place('pipe',outdoor,steel,x,.049,z,.171,.073,.171)
      place('ball',outdoor,0x9b7751,x,1.119,z,.071,.072,.071)
      if(!i)continue
      for(let j=0;j<4;j++){
        const spot=k=>[x,1.054-.174*sin(k*PI/4),z-k*.4895]
        rod(outdoor,leather,spot(j),spot(j+1),.029)
      }
    }
    for(let i=0;i<17;i++){
      const z=110.171+4.954*i
      plane(banner,4.771*s,.604,z,3.106,.473,-s*half)
    }
    for(let row=0;row<(mobile?1:2);row++){
      for(let j=0;j<141;j++){
        const z=107.22+j*.612+rand()*.083
        if(Math.abs((z-103.5)%6-3)>2.53)continue
        if(s===1&&Math.abs((z-114)%15-7.5)<2.31)continue
        if(row>0&&rand()<.43)continue
        const x=(5.64+row*.618+rand()*.126)*s
        const skinTone=pick(skin),jersey=pick(body),hair=pick([0x221716,0x2b211e,0xd4a569,0x514137])
        const pants=pick([0x242332,0x493b3a,0x393946,0x312d36])
        const h=1.48+rand()*.31
        place('jacket',outdoor,jersey,x,h*.67,z,.34,h*.336,.51,[0,rand()*.56-.28,0])
        place('face',outdoor,skinTone,x-.033*s,h*.924,z,.142,.172,.129)
        place('face',outdoor,hair,x,h*.98,z,.149,.098,.138)
        if(rand()<.35){
          place('face',outdoor,jersey,x-.071*s,h*.983,z,.218,.044,.144)
          place('face',outdoor,jersey,x-.009*s,h*1.001,z,.154,.082,.147)
        }
        for(const k of [-1,1]){
          const foot=[x+rand()*.138,.05,z+k*.134],elbow=[x-.184*s,h*.693+rand()*.356,z+k*.273]
          rod(outdoor,pants,[x,h*.572,z+.104*k],foot,.101,'limb')
          rod(outdoor,jersey,[x,h*.79,z+k*.158],elbow,.081,'limb')
          const hand=[x-.4*s,h*.62+rand()*.611,z+.208*k]
          rod(outdoor,skinTone,elbow,hand,.061,'limb')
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
      block(0x52362c,x,h*.5,204,5.594,h,8.01)
      block(0x827970,x,h,204,5.71,.454,8.251)
      for(let m=1;m<h/2.5;m++)for(let n=-1;n<=1;n++)
        emit(rand()<.24?new T.Color(.8,.55,.34):0x282d35,x+n*1.762,m*2.461,199.955,1.064,1.34,.157)
    }
  }
  const out=sign('←    R E T U R N    T O    S T U D I O',1024,119,{bg:'#171719',size:.48})
  plane(out,0,3.299,195.444,6.113,.701,PI)
  block(graphite,0,3.292,195.622,9.146,.809,.331)
  block(0x1d1b20,0,1.461,197.77,9.11,3.371,.24)
  for(const s of [-1,1])block(black,s*4.455,1.447,196.526,.247,2.911,2.324)
  for(let i=0;i<4;i++){
    const z=195.549+i*.539
    emit(hot,0,2.851,z,8.856,.029,.042)
    for(const s of [-1,1])emit(hot,s*4.311,1.449,z,.039,2.85,.042)
  }
  plane(sign('CAMICK',1024,245,{size:.86,bg:null}),0,1.586,197.617,4.061,.976,PI)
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
  exterior.position.z=22
  const approach=builder(exterior,mobile)
  const inside=builder(rooms,mobile)
  northEnd(approach,outdoor,luminous,clock)
  plaza(approach,outdoor,luminous,mobile)
  approach.finish()
  floors(inside.plane,clock)
  foyer(inside,interior,luminous,photos,clock,invalidate)
  changingRoom(inside,interior,luminous,photos)
  const doors=arrivalTunnel(inside,interior,luminous,clock,photos)
  playerTunnel(inside,interior,luminous,photos)
  inside.finish()
  // The enclosed wings are invisible outside a narrow angle through the
  // central door. Keep the shell in view while culling the detailed contents.
  const kitMeshes=rooms.children.filter(mesh=>mesh.name.startsWith('Locker wing')&&
    !mesh.name.endsWith('block'))
  scene.userData.update=(t,reduced,camera)=>{
    clock.value=reduced?0:t
    doors(camera,reduced)
    // Never render the simplified back of the approach above the real bowl.
    const z=camera?.position.z
    exterior.visible=!camera||z>98.78
    for(const mesh of kitMeshes)mesh.visible=!camera||z>=76&&z<=98
  }
  return scene
}
