import * as T from 'three'
import { projects, padded } from '../data/catalog.mjs'
import { concrete } from '../studio/materials.js'
import { stations, lift } from './labPath.mjs'

const { PI, cos, sin, abs } = Math
const sides = [-1, 1], TAU = PI * 2
const globeY = 3.89, globeR = 1.78
const blue = [1.63, 4.72, 5.36], warm = [5.1, 2.05, .66]
const copper = 0xbc7d47, steel = 0x9fa6a6, carbon = 0x252931, slate = 0x535865, black = 0x101418
const common = `
  float sq(float x){ return x*x; }
  float bell(float t,float r){ return exp2(-sq(t/r)); }
  float sat(float v){ return clamp(v,0.,1.); }
  float hash(vec2 p) {
    vec3 t=fract(p.xyx*vec3(.1031,.1030,.0973));
    t+=dot(t,t.yxz+33.33); return fract((t.x+t.y)*t.z);
  }
  // Area-averaged stripe at a prescribed width. Subpixel seams, rows of LEDs
  // and vent holes soften into one continuous strip at a shallow angle.
  float band(float d,float width){
    float k=max(.00001,fwidth(d));
    return sat((width+.5*k-abs(d))/k)*min(1.,2.*width/k);
  }
  vec3 bump(vec3 p,vec3 n,float h) {
    vec3 a=dFdx(p),b=dFdy(p),u=cross(b,n),v=cross(n,a);
    float scale=dot(u,a);
    return normalize(n-sign(scale)*(u*dFdx(h)+v*dFdy(h))/max(abs(scale),1.e-8));
  }`
const planeVert = `
  varying vec3 p;
  varying vec2 st;
  void main(){
    st=uv;
    p=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
function maps(){
  // Never dispose the shared studio textures when changing worlds.
  const {map,bumpMap} = concrete(true)
  const color = map.clone(), height = bumpMap.clone()
  color.needsUpdate = height.needsUpdate = true
  return {paint:{value:color},relief:{value:height}}
}
function hardware(uniforms){
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec2 finish;
      varying vec3 p,n,tint;
      varying vec2 rm;
      void main(){
        mat4 m=modelMatrix*instanceMatrix;
        p=(m*vec4(position,1.)).xyz;
        n=normalize(mat3(m)*normal);
        tint=instanceColor;
        rm=finish;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: common+`
      varying vec3 p,n,tint;
      varying vec2 rm;
      uniform sampler2D paint,relief;
      void main(){
        if(rm.x<0.) { gl_FragColor=vec4(tint,1.); return; }
        vec3 N=normalize(n), V=normalize(cameraPosition-p);
        vec2 uv=abs(N.y)>.52?p.xz:(abs(N.x)>.52?p.zy:p.xy);
        uv*=vec2(.39,rm.y>.4?1.69:.39);
        vec2 wear=texture2D(relief,uv).rg;
        float stone=texture2D(paint,uv).r;
        float rough=clamp(rm.x+.15*(wear.g-.35),.05,.91);
        N=bump(p,N,(.00024+.003*sq(1.-rm.y))*wear.r);
        vec3 R=reflect(-V,N);
        float x=abs(p.x), h=p.y, z=p.z, radius=length(p.xz);
        float cabin=smoothstep(13.17,14.15,z);
        float floorAO=.27+.73*smoothstep(.0,.5,h);
        float task=bell(length(p.xz-vec2(0.,6.05))-4.48,.9)*bell(h-1.45,.76);
        float inner=bell(radius,4.2);
        float side=bell(x-6.93,1.75);
        float down=bell(x-4.3,.98)*bell(h-6.2,1.);
        vec3 sky=vec3(.24,.34,.42);
        vec3 teal=vec3(.11,.76,1.);
        vec3 amber=vec3(1.,.47,.135);
        vec3 toBall=vec3(0.,3.89,.0)-p;
        vec3 L=normalize(toBall);
        float ball=inner*bell(h-3.89,3.4)*(.22+max(0.,dot(L,N)));
        float sconces=bell(fract((z+2.3)/2.50+.5)-.5,.21)*side;
        float edge=bell(length(p.xz-vec2(0.,6.05))-3.8,.26)*bell(h-.82,.23);
        vec3 key=teal*(2.4*ball+.58*task+.24*side+.11*inner+1.12*down)
          +amber*(sconces*1.04+edge*.61+.76*bell(z+2.8,1.05)*bell(x-3.58,1.45));
        key+=sky*(.36+.18*N.y+.14*N.z);
        key+=cabin*(vec3(.33,.30,.27)*(.42+max(N.y,0.))+
          amber*(bell(x-1.31,.47)+.34*bell(h-2.91,.27)));
        float shine=.06+.26*rough;
        // Broad light cards in the brushed metal. Match the luminous ceiling
        // bars, adjacent rack strips, globe and the golden lift handrails.
        vec3 env=sky*(.084+.11*sat(R.y));
        env+=teal*(.21+1.02*bell(R.y-.70,shine))*bell(abs(R.x)-.44,shine);
        env+=teal*(.04+inner*1.68)*bell(1.-dot(R,L),.23+shine);
        env+=vec3(.57,.84,1.)*bell(R.y-.94,shine)*(.44+down);
        env+=amber*(.13+side+cabin*.74)*bell(R.y-.035,shine*.52);
        env+=amber*(.24+side*.52+cabin*.93)*bell(abs(R.x)-.77,shine*.45);
        float F=pow(sat(1.-dot(V,N)),5.);
        vec3 base=tint*clamp(1.+(stone-.27)*(1.62-rm.y),.35,1.64);
        vec3 lit=base*key*(1.-rm.y*.54);
        lit+=env*mix(mix(vec3(.032),tint,rm.y),vec3(.65),F)*sq(1.-rough*.64);
        gl_FragColor=vec4(lit*floorAO,1.);
      }`
  })
}

// Use an instanced draw per primitive, including the high-radiance inlays.
// The two lift door assemblies have their own local transforms.
function fabrication(root, surface){
  const batches = new Map(), base = new T.Matrix4(), color = new T.Color()
  const position = new T.Vector3(), quaternion = new T.Quaternion(), size = new T.Vector3()
  const yAxis = new T.Vector3(0,1,0)
  const group = (x,y,z,yaw,build,pitch=0,roll=0) => {
    const saved=base.clone()
    base.multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z))
    build()
    base.copy(saved)
  }
  function stamp(kind,tone,rough=.42,metal=.68){
    let batch=batches.get(kind)
    if(!batch){batch={matrices:[],colors:[],finish:[]};batches.set(kind,batch)}
    const matrix=new T.Matrix4().compose(position,quaternion,size).premultiply(base)
    const emissive=Array.isArray(tone)
    batch.matrices.push(matrix)
    batch.colors.push(...(emissive?tone:color.setHex(tone).toArray()))
    batch.finish.push(emissive?-1:rough,metal)
  }
  function box(tone,x,y,z,w,h,d,r,m){
    position.set(x,y,z);quaternion.identity();size.set(w,h,d);stamp('box',tone,r,m)
  }
  function pipe(tone,a,b,r,rough=.33,metal=.72){
    const dir=new T.Vector3(...b).sub(position.set(...a))
    position.addScaledVector(dir,.5)
    size.set(r,dir.length(),r)
    quaternion.setFromUnitVectors(yAxis,dir.normalize())
    stamp('pipe',tone,rough,metal)
  }
  function disc(tone,x,y,z,r,h){
    position.set(x,y,z);quaternion.identity();size.set(r,h,r);stamp('disc',tone,.23,.79)
  }
  function surfacePlane(name,w,h,x,y,z,material){
    const mesh = new T.Mesh(new T.PlaneGeometry(w,h),material)
    mesh.applyMatrix4(base.clone().multiply(new T.Matrix4().makeTranslation(x,y,z)))
    mesh.name=name
    root.add(mesh)
    return mesh
  }
  function finish(){
    for(const [kind,b] of batches){
      const geometry=kind==='box'?new T.BoxGeometry():new T.CylinderGeometry(1,1,1,kind==='disc'?64:9)
      const mesh=new T.InstancedMesh(geometry,surface,b.matrices.length)
      mesh.name='Lab • '+kind
      geometry.setAttribute('finish',new T.InstancedBufferAttribute(new Float32Array(b.finish),2))
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(b.colors),3)
      b.matrices.forEach((mat,i)=>mesh.setMatrixAt(i,mat))
      root.add(mesh)
    }
    batches.clear()
  }
  return {group,box,pipe,disc,surfacePlane,finish}
}

function resinFloor(scene,mobile,textures) {
  const mirror=new T.PerspectiveCamera(), flip=new T.Matrix4().makeScale(1,-1,1)
  mirror.matrixAutoUpdate=false
  const projection=new T.Matrix4(), reflected={value:null}
  const material=new T.ShaderMaterial({
    uniforms:{...textures,vp:{value:projection},reflected,
      desks:{value:stations.map(s=>new T.Vector4(s.x,s.z,s.nx,s.nz))}},
    vertexShader:planeVert,
    fragmentShader:common+`
      uniform sampler2D relief,paint,reflected;
      uniform mat4 vp;
      uniform vec4 desks[5];
      varying vec3 p;
      void main(){
        vec2 uv=p.xz/3.3;
        vec2 wear=texture2D(relief,uv).rg;
        vec2 panel=p.xz/1.1+vec2(.5,.0);
        vec2 rim=.5-abs(fract(panel)-.5);
        float seam=band(min(rim.x,rim.y),.0035);
        vec3 N=bump(p,vec3(0.,1.,0.),wear.r*.0032-seam*.00086);
        vec3 V=normalize(cameraPosition-p);
        float angle=sat(dot(N,V));
        vec4 v=vp*vec4(p,1.);
        vec2 source=v.xy/v.w*.5+.5+N.xz*(.029-.025*angle);
        float lod=(1.-angle)*.87+.88+wear.g*1.98;
        vec3 reflectedLight=textureLod(reflected,source,lod).rgb*.78+
          textureLod(reflected,source,lod+1.8).rgb*.22;
        float x=abs(p.x), z=p.z, r=length(p.xz);
        float border=min(6.93-x,min(z+2.91,14.-z));
        if(x<1.37&&z>11.)border=min(1.8-x,17.2-z);
        float ao=(.35+.65*smoothstep(-.05,.64,border))*smoothstep(.8,1.61,r);
        for(int i=0;i<5;i++){
          vec2 q=p.xz-desks[i].xy;
          vec2 local=abs(vec2(dot(q,desks[i].wz*vec2(1.,-1.)),dot(q,desks[i].zw)-.08));
          float dist=length(max(vec2(0.),local-vec2(1.04,.37)));
          ao*=.18+.82*smoothstep(0.,.59,dist);
        }
        vec3 albedo=texture2D(paint,uv).rgb*vec3(.116,.142,.15);
        float shade=.83+.23*hash(floor(panel));
        vec3 paintLight=vec3(.49,.74,.86)+bell(r,3.85)*vec3(.21,.73,1.24)
           +vec3(1.,.39,.105)*(.47*bell(x-6.71,.61)+.43*smoothstep(13.,14.5,z));
        vec3 col=albedo*shade*paintLight+min(vec3(2.2),reflectedLight)*(.135+.37*pow(1.-angle,3.));
        col*=ao*(1.-seam*.77);
        float lane=band(x-1.46,.014)*smoothstep(6.5,7.08,z)*(1.-smoothstep(13.64,13.69,z));
        float orbit=band(r-1.67,.018)+.32*band(r-1.77,.009);
        col+=vec3(.85,.43,.124)*lane*ao*.63+vec3(.12,.48,.66)*orbit*ao;
        gl_FragColor=vec4(col,1.);
      }`
  })
  const floor=new T.Mesh(new T.PlaneGeometry(15.4,20.6),material)
  floor.name='Burnished floor • planar reflection'
  floor.rotation.x=-PI*.5;floor.position.z=7.08
  let target
  scene.add(floor)
  floor.userData.dispose=()=>target?.dispose()
  return (renderer,camera)=>{
    const {width,height}=renderer.domElement
    const scale=Math.min(.62,Math.sqrt((mobile?268000:610000)/(width*height)))
    if(!target){
      const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
      target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
        generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
      reflected.value=target.texture
    }
    target.setSize(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)))
    mirror.matrix.copy(flip).multiply(camera.matrixWorld).multiply(flip)
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    mirror.updateMatrixWorld(true)
    projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const previous=renderer.getRenderTarget()
    floor.visible=false
    try {
      renderer.setRenderTarget(target)
      renderer.render(scene,mirror)
    } finally {
      renderer.setRenderTarget(previous)
      floor.visible=true
    }
  }
}

function panel(width,height,draw,res=1024,strength=1){
  const c=document.createElement('canvas')
  c.width=res;c.height=Math.round(res*height/width)
  const ctx=c.getContext('2d')
  ctx.scale(c.width/width,c.height/height)
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  const text=(label,x,y,size,color='#e9f6fa',bold=false,align='left')=>{
    ctx.font=(bold?'600 ':'500 ')+size+'px '+(bold?'Helvetica, Arial, sans-serif':'Menlo, Consolas, monospace')
    ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(label,x,y)
  }
  draw(ctx,rect,text)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshBasicMaterial({map,color:new T.Color(strength,strength,strength)})
}

function dashboard(i,mobile) {
  const [name,kind]=projects[i]
  const action=['Detect plays','Sync cameras','Training log','Shop Ahead','Field reports'][i]
  const summary=['Broadcast to timeline','Multi-camera sync','Jump tracking','Business pitch','Inventory alerts'][i]
  const key=['#ff9363','#65e5f8','#b8dd86','#ffd070','#8fc3fc'][i]
  const ice='#b7d9e5',dim='#557789',grid='#243f4b'
  return panel(1024,555,(c,rect,text)=>{
    rect(0,0,1024,555,'#071522')
    rect(0,0,1024,59,'#112532')
    rect(0,0,9,59,key)
    text('DC    /    DEVELOPMENT',32,39,24,ice)
    text('0'+(i+1)+'    /    05',992,39,22,key,false,'right')
    text(name,31,142,71,'#f0f8fc',true)
    text(kind.toUpperCase(),991,138,24,ice,false,'right')
    rect(32,169,960,1,dim)
    for(let j=0;j<48;j++)rect(36+13*j,201,1,249,'#142836')
    for(let j=0;j<20;j++)rect(36,201+13*j,612,1,'#142836')
    const line=(points,width,color)=>{
      c.beginPath()
      points.forEach(([x,y],n)=>n?c.lineTo(x,y):c.moveTo(x,y))
      c.strokeStyle=color;c.lineWidth=width;c.stroke()
    }
    const circle=(x,y,r,width,color,start=0,end=TAU)=>{
      c.beginPath();c.arc(x,y,r,start,end)
      c.lineWidth=width;c.strokeStyle=color;c.stroke()
    }
    if(i<2){
      // Two related Premiere workflows. Clip detection and multicamera alignment.
      for(let j=0;j<5;j++){
        const y=242+40*j
        text((j===4?'A':'V')+(j+1),43,y+19,16,ice)
        if(j===4){
          for(let x=93;x<641;x+=3){
            const v=3+12*abs(sin(x)*cos(x*.08))
            rect(x,y+13-v,2,v*2,key)
          }
        }else{
          let x=87+(i?j*29:0)
          for(let k=0;x<623;k++){
            const w=Math.min(638-x,44+abs(111*cos(k*2.3+j*9)))
            rect(x,y,w,29,k===1?key:j%2?'#316378':'#215264')
            rect(x,y,w,2,k===1?'#ffe5c8':ice)
            if(w>73)text('C'+padded(4+j*8+k),x+6,y+21,15,k===1?'#131f2c':ice)
            x+=w+6
          }
        }
      }
      for(let x=90;x<640;x+=16)rect(x,203,1.7,((x-90)%64)?6:14,dim)
      rect(315,217,2,229,'#f7f3de')
      rect(310,213,12,9,'#f7f3de')
    }else if(i===2){
      for(let j=0;j<3;j++) {
        const r=88-21*j
        circle(177,327,r,16,grid)
        circle(177,327,r,16,[key,'#63bcc8','#ffac73'][j],-1.57,3.4-j*.91)
      }
      text('↑',177,342,47,ice,true,'center')
      const points=[]
      for(let j=0;j<13;j++){
        const x=325+24*j,y=398-11*j+18*sin(1.7*j)
        rect(x-4,y,8,421-y,'#366474')
        points.push([x,y])
        circle(x,y,4,3,key)
      }
      line(points,3,key)
    }else if(i===3){
      const list=['SEARCH','CART','CHECKOUT','PICKUP']
      list.forEach((item,j)=>{
        const x=46+153*j
        rect(x,276,128,92,'#142f3c')
        rect(x,276,128,3,key)
        text('0'+(j+1),x+12,311,19,key)
        text(item,x+12,349,20,ice)
        if(j!==3)rect(x+128,322,25,3,key)
      })
      for(let j=0;j<86;j++)rect(58+j*6,399,2+j%3,j%4?24:35,dim)
    }else{
      for(let j=0;j<9;j++){
        const x=39+67*j
        let y=200+13*(j%4)
        for(let k=0;k<5;k++){
          const h=12+33*abs(sin(j+k*4))
          rect(x,y,51,h,grid);y+=h+11
        }
      }
      line([[45,389],[201,389],[201,268],[403,268],[403,356],[595,356]],4,key)
      for(const [x,y] of [[201,389],[403,268],[595,356]]){
        circle(x,y,19,2,key);circle(x,y,5,7,'#f7bb81')
      }
    }
    rect(686,199,1,246,dim)
    text(action,723,234,32,key,true)
    const code=[
      ['findPlays(feed)','  .byQuarter()','  .toSequence()'],
      ['align(cameras)','  .timecode()','  .sync()'],
      ['log(session)','  .jumpHeight','  .history'],
      ['order.basket','  .checkout()','  .collect()'],
      ['check(stock)','  .shortages()','  .notify()']
    ][i]
    code.forEach((s,j)=>text(s,723,285+35*j,22,j===0?ice:'#78c1cc'))
    for(let j=0;j<36;j++)rect(724+7*j,408,4,22,j<18+i*4?key:dim)
    rect(32,475,960,1,dim)
    text(summary,34,524,25,'#c3dbea')
    text('OPEN PROJECT    ↗',990,524,24,key,false,'right')
  },mobile?768:1024,1.13)
}

function workstations(kit,mobile) {
  const {group,pipe,box,surfacePlane}=kit
  const keys=panel(640,218,(_,rect,text)=>{
    rect(0,0,640,218,'#0c0f12')
    const rows=['1234567890-=','QWERTYUIOP[]','ASDFGHJKL;','ZXCVBNM,./']
    for(let j=0;j<4;j++){
      const row=rows[j],x0=(640-row.length*43)/2
      for(let i=0;i<row.length;i++){
        const x=x0+i*43,y=10+j*40
        rect(x,y,38,35,'#29333a')
        rect(x,y,38,1,'#98bbc6')
        text(row[i],x+19,y+24,16,'#cfe3ed',false,'center')
      }
    }
    rect(169,174,301,29,'#354856')
  },512,.47)
  stations.forEach(({x,y,z,yaw,w,h},i)=>{
    group(x,0,z,yaw,()=>{
      box(black,0,.45,.048,1.91,.89,.60)
      box(slate,0,.77,.12,2.4,.14,1.08)
      box(black,0,.86,.12,2.4,.04,1.08)
      box(copper,0,.792,.662,2.39,.054,.01)
      box(warm,0,.775,.669,2.28,.013,.009)
      box(carbon,0,.39,.371,1.81,.49,.052)
      for(const s of sides){
        box(slate,s*1.04,.36,.06,.075,.72,.8)
        box(steel,s*1.04,.32,.459,.046,.64,.014)
        box(black,s*1.04,.05,.08,.12,.10,.86)
        for(let j=0;j<7;j++)box(black,.75*s,.23+j*.046,.401,.21,.022,.016)
        pipe(steel,[s*.6,.88,-.16],[s*.6,1.61,-.16],.044)
        box(carbon,s*.6,.899,-.095,.28,.038,.47)
      }
      box(black,0,y,-.083,w+.12,h+.115,.152)
      box(steel,0,y,-.018,w+.062,h+.058,.028)
      box(black,0,y,-.008,w+.053,h+.052,.013)
      const terminal=surfacePlane(projects[i][0],w,h,0,y,0,dashboard(i,mobile))
      terminal.userData.project=i
      // Short-travel keyboard, trackball and backlit function pad.
      group(-.09,.902,.419,0,()=>{
        box(slate,0,0,0,.59,.204,.037)
        surfacePlane('Keycaps',.571,.194,0,0,.0191,keys)
      },-PI*.5-.10)
      box(black,.39,.89,.42,.273,.021,.278)
      box(slate,.39,.917,.42,.085,.041,.135)
      box(black,.39,.937,.397,.003,.007,.084)
      for(let j=0;j<3;j++){
        const x=-.99+j*.122
        pipe(steel,[x,.88,.31],[x,.936,.31],.041)
        box(j===i%3?warm:blue,x,.89,.469,.087,.02,.045)
      }
      for(let j=0;j<4;j++) {
        box(black,.69+j*.098,.883,.386,.019,.007,.32)
        box(steel,.69+j*.098,.907,.32+.082*cos(i+j),.074,.041,.052)
      }
    })
  })
}


// A physical light installation above the terminals. The continents are a
// deliberately coarse stencil for the dots, separate from the fine graticule.
function atlas(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#000';ctx.fillRect(0,0,1024,512)
  ctx.scale(1024/360,-512/180);ctx.translate(180,-90)
  const outlines=[
    '-168,65 -163,71 -150,71 -141,69 -133,70 -116,68 -101,69 -95,64 -92,57 -84,54 -78,52 -80,59 -76,63 -66,59 -62,54 -56,51 -65,47 -60,44 -70,43 -75,39 -76,35 -81,31 -80,25 -82,26 -84,30 -88,30 -91,29 -95,30 -98,26 -96,20 -91,19 -90,21 -87,21 -89,17 -83,15 -82,10 -78,8 -79,7 -86,11 -95,16 -101,17 -106,22 -110,29 -115,32 -110,22 -113,24 -117,32 -122,37 -124,42 -125,49 -129,54 -140,60 -151,59 -162,56 -158,60 -166,62',
    '-95,78 -89,82 -70,83 -65,79 -77,74 -88,72 -95,76',
    '-88,69 -78,74 -68,71 -61,66 -65,63 -77,67',
    '-124,73 -119,78 -110,78 -108,73 -104,78 -100,74 -100,71 -114,70',
    '-74,77 -60,82 -37,84 -18,81 -21,71 -38,65 -45,60 -51,63 -54,71 -62,76',
    '-85,23 -78,22 -74,20 -79,20 -84,22',
    '-74,20 -70,19 -69,18 -73,18',
    '-78,8 -75,11 -70,12 -61,10 -57,6 -51,4 -48,0 -43,-2 -35,-7 -39,-16 -40,-21 -47,-25 -51,-31 -55,-35 -58,-38 -62,-41 -65,-49 -69,-53 -67,-55 -74,-53 -75,-45 -72,-37 -71,-28 -70,-19 -75,-15 -80,-6 -81,-2',
    '-17,15 -16,24 -10,29 -6,35 3,37 12,37 12,33 21,31 25,32 33,31 37,23 44,12 51,11 48,4 42,-2 39,-10 40,-17 35,-24 31,-30 20,-35 16,-31 12,-17 13,-9 9,0 9,4 1,5 -8,4 -13,8',
    '45,-14 50,-12 48,-22 44,-26 43,-20',
    '-9,36 -9,44 -1,44 -5,48 3,51 7,54 12,57 14,54 20,55 24,59 18,60 14,56 7,58 5,62 12,68 23,71 40,69 48,68 61,69 65,73 73,72 79,74 91,77 105,77 113,73 131,71 142,72 156,71 165,69 179,68 179,63 166,61 160,56 156,51 156,59 145,59 139,55 141,49 135,43 128,39 129,34 125,36 122,40 118,39 121,34 121,29 114,22 109,21 106,19 109,12 105,9 100,15 104,2 100,6 98,15 92,22 88,22 85,18 81,14 78,8 74,12 72,20 66,25 58,25 52,28 57,22 55,17 44,13 40,21 36,28 36,36 28,36 26,42 21,40 21,37 17,44 12,45 17,40 15,37 10,43 5,43 0,40 -4,36',
    '-5,50 -4,54 -6,58 0,58 0,54 2,52 -1,50',
    '-10,52 -9,55 -6,55 -6,52',
    '-24,65 -19,66 -13,65 -16,63',
    '130,31 134,34 139,35 142,43 145,44 143,37 138,34',
    '95,5 103,1 108,-6 115,-8 108,-8 100,-6',
    '109,2 119,7 117,-3 113,-4',
    '120,18 123,16 125,7 122,9',
    '132,-2 143,-4 151,-10 143,-9 136,-5',
    '113,-22 115,-17 123,-15 131,-12 137,-16 142,-11 146,-19 153,-26 152,-33 146,-39 138,-35 132,-32 126,-32 117,-35 114,-31',
    '167,-43 174,-39 177,-37 174,-41 169,-46 166,-46'
  ]
  ctx.fillStyle='#fff'
  for(const path of outlines){
    ctx.beginPath()
    for(const pair of path.split(' '))ctx.lineTo(...pair.split(',').map(Number))
    ctx.closePath();ctx.fill()
  }
  return new T.CanvasTexture(canvas)
}

function projection(scene,kit,clock,mobile) {
  const {disc,box,pipe,group}=kit
  for(const [r,y,h,tone] of [
    [1.09,.055,.11,black],[1.041,.125,.03,steel],[.99,.179,.084,carbon],
    [.91,.232,.022,blue],[.86,.269,.053,slate],[.67,.31,.036,blue],
    [2.37,6.74,.065,steel],[2.30,6.61,.21,carbon],[2.21,6.49,.03,blue],
    [2.15,6.426,.1,black],[1.67,6.366,.024,[.32,1.11,1.92]],[1.53,6.33,.052,slate]
  ])disc(tone,0,y,0,r,h)
  for(let j=0;j<24;j++)group(0,0,0,j*TAU/24,()=>{
    box(slate,0,6.62,2.32,.27,.19,.17)
    if(j%3===0)pipe(steel,[0,6.71,2.11],[0,7.03,2.11],.074)
    box(j%3?steel:blue,0,.337,.43,.037,.019,.39)
  })
  const globe=new T.Group()
  globe.name='The projection table'
  globe.position.y=globeY
  globe.rotation.order='XYZ'
  globe.rotation.x=.46
  globe.rotation.z=-.17
  scene.add(globe)
  const body=new T.Mesh(new T.SphereGeometry(globeR,mobile?64:96,mobile?36:60),new T.ShaderMaterial({
    uniforms:{land:{value:atlas()},clock},
    transparent:true,depthWrite:true,
    vertexShader:`
      varying vec2 st;
      varying vec3 local,eye;
      void main(){
        st=uv;
        local=normal;
        eye=mat3(transpose(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:common+`
      varying vec2 st;
      varying vec3 local,eye;
      uniform sampler2D land;
      uniform float clock;
      void main(){
        vec2 grid=st*vec2(36.,18.);
        float line=min(abs(fract(grid.x+.5)-.5),abs(fract(grid.y+.5)-.5));
        float latitude=band(line,.009);
        vec2 cells=st*vec2(232.,116.);
        vec2 dotUV=(floor(cells)+.5)/vec2(232.,116.);
        float continent=textureLod(land,dotUV,1.15).r;
        float core=length(fract(cells)-.5);
        float aa=clamp(length(fwidth(cells))*.45,.027,.44);
        float dotValue=1.-smoothstep(.29-aa,.29+aa,core);
        float density=hash(floor(cells));
        float limb=1.-sat(dot(normalize(local),normalize(eye-1.78*local)));
        float pulse=bell(st.y-.48-.32*cos(clock*.32),.031);
        vec3 blue=vec3(.08,.66,1.);
        vec3 col=blue*(.064+latitude*.31+1.73*pow(limb,3.5)+.22*pulse);
        col+=continent*vec3(.29,1.47,1.83)*(.14+dotValue*(.4+.85*density))*(.91+pulse);
        col+=continent*vec3(3.,1.38,.1)*step(.95,density)*dotValue;
        col+=vec3(.002,.026,.044)*(.38+.62*local.y);
        gl_FragColor=vec4(col,.87);
      }`
  }))
  body.renderOrder=1
  globe.add(body)

  // Glowing city beacons with travelling pulses on arced great circle links.
  function at(lon,lat) {
    const a=(180+lon)*PI/180, b=lat*PI/180
    return new T.Vector3(-cos(a)*cos(b),sin(b),sin(a)*cos(b))
  }
  const origin=at(-87.57,33.21)
  const destinations=[[-84.39,33.75],[-118.24,34.05],[-74.01,40.71],[-97.75,30.26],[-.13,51.5],[-46.64,-23.55],[-122.41,37.77],[139.69,35.68]]
  const arcs=[],beacons=[],sparks=[]
  const lines=new T.LineBasicMaterial({color:new T.Color(2.11,.74,.17),transparent:true,opacity:.81,depthWrite:false,blending:T.AdditiveBlending})
  for(const [lon,lat] of destinations){
    const end=at(lon,lat),path=[]
    const angle=origin.angleTo(end)
    for(let j=0;j<=48;j++){
      const u=j/48
      path.push(origin.clone().lerp(end,u).normalize().multiplyScalar(globeR+.032+.34*angle*sin(PI*u)))
    }
    sparks.push(...path[0].toArray())
    arcs.push(path)
    const link=new T.Line(new T.BufferGeometry().setFromPoints(path),lines)
    link.renderOrder=2
    globe.add(link)
    beacons.push(...path.at(-1).toArray())
  }
  beacons.push(...origin.multiplyScalar(globeR+.035).toArray())
  function points(data,tone,size) {
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(data,3))
    const particles=new T.Points(geometry,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{tone:{value:tone},size:{value:size}},
      vertexShader:`
        uniform float size;
        void main(){
          vec4 pos=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*pos;
          gl_PointSize=clamp(size/max(1.,-pos.z),1.8,13.);
        }`,
      fragmentShader:`
        uniform vec3 tone;
        void main(){
          vec2 d=gl_PointCoord-.5;
          gl_FragColor=vec4(tone*exp(-16.*dot(d,d)),1.);
        }`
    }))
    particles.frustumCulled=false
    particles.renderOrder=3
    globe.add(particles)
    return geometry.attributes.position
  }
  points(beacons,[4.62,2.45,.47],46)
  const signals=points(sparks,[4.81,3.38,1.02],57)
  return t=>{
    globe.rotation.y=-.24+.083*t
    for(let i=0;i<arcs.length;i++){
      const path=arcs[i],k=48*((t*(.164+.019*i)+.245*i)%1)
      const a=path[Math.floor(k)],b=path[Math.ceil(k)],s=k%1
      signals.setXYZ(i,a.x+s*(b.x-a.x),a.y+s*(b.y-a.y),a.z+s*(b.z-a.z))
    }
    signals.needsUpdate=true
  }
}


function liftCar(scene,kit,surface) {
  const {group,box,pipe,surfacePlane}=kit
  const {front,back,half}=lift
  const d=back-front, mid=.5*(front+back)
  box(carbon,0,3.08,mid,3.61,.16,d)
  box(carbon,0,1.5,back+.05,3.65,3,.10)
  box(black,0,2.91,mid,2.67,.18,1.91)
  box([1.06,1.09,1.12],0,2.79,mid,2.47,.063,1.69)
  box(black,0,4.83,front,14.55,3.9,.24)
  box(slate,0,2.76,front,3.64,.34,.25)
  box(copper,0,2.57,front,3.22,.046,.24)
  for(const side of sides){
    box(slate,side*half,1.52,mid,.12,3.04,d,.31,.77)
    box(carbon,side*(half-.09),.47,mid,.1,.94,d)
    for(let j=0;j<=4;j++){
      box(black,side*(half-.056),1.97,front+j*.8,.023,2,.026)
    }
    for(const z of [front+.14,back-.18]){
      box(warm,side*(half-.09),1.92,z,.07,1.92,.053)
      pipe(steel,[side*1.71,.97,z],[side*1.57,.97,z],.033)
    }
    pipe(copper,[side*1.57,.97,front+.14],[side*1.57,.97,back-.18],.047)
    box(slate,.66*side,1.28,back-.031,1.29,2.56,.064,.3,.86)
    box(steel,1.32*side,1.28,back-.055,.039,2.56,.056)
    box(black,1.53*side,1.28,back-.066,.36,2.56,.079)
    box(blue,1.46*side,1.28,back-.11,.036,2.41,.023)
    box(slate,4.26*side,1.48,front,5.33,2.98,.25)
    box(carbon,4.27*side,1.47,front-.1,5.20,2.68,.07)
    box(black,1.51*side,1.34,front,.38,2.66,.39)
    box(warm,1.349*side,1.34,front-.20,.048,2.59,.031)
    box(steel,1.49*side,1.34,front+.19,.33,2.67,.036)
    box(warm,1.349*side,1.34,front+.195,.048,2.59,.041)
    for(let j=0;j<13;j++)box(black,side*(5.01+.126*j),1.42,front-.16,.062,2.64,.19)
  }
  const returnSign=panel(960,150,(_,rect,text)=>{
    rect(0,0,960,150,'#0b141b')
    text('↑   RETURN TO STUDIO',480,94,60,'#deefff',false,'center')
  },512)
  group(0,0,back-.077,PI,()=>surfacePlane('Studio',2.21,.34,0,2.03,0,returnSign))
  group(0,0,front-.208,PI,()=>surfacePlane('Studio',2.43,.38,0,2.82,0,returnSign))
  const title=panel(900,160,(_,rect,text)=>{
    rect(0,0,900,160,'#131519')
    text('B4    /    DEVELOPMENT',450,104,60,'#ffbf7b',false,'center')
  },512)
  surfacePlane('Level B4',2.05,.36,0,2.765,front+.169,title)
  const doors=sides.map(side=>{
    const door=new T.Group()
    door.name='Elevator • '+(side===1?'right':'left')
    const k=fabrication(door,surface)
    k.box(steel,0,1.29,0,1.332,2.58,.09,.29,.87)
    for(const face of sides){
      k.box(slate,0,1.44,.047*face,1.21,2.17,.02,.24,.86)
      k.box(black,-.584*side,1.44,.058*face,.058,2.17,.012)
      k.box(warm,-.584*side,1.44,.066*face,.022,2.17,.012)
      for(let j=0;j<4;j++)k.box(carbon,0,.081+j*.054,.052*face,1.31,.019,.014)
    }
    k.finish()
    door.position.z=front
    scene.add(door)
    return door
  })
  return z=>{
    const progress=1-T.MathUtils.smoothstep(abs(z-front),.83,1.96)
    doors.forEach((door,i)=>door.position.x=sides[i]*(.667+progress*1.35))
  }
}

function hall(kit,clock,mobile) {
  const {group,box,pipe,surfacePlane}=kit
  const server=new T.ShaderMaterial({
    uniforms:{clock},vertexShader:planeVert,
    fragmentShader:common+`
      uniform float clock;
      varying vec2 st;
      varying vec3 p;
      void main(){
        vec2 unit=st*vec2(2.,24.);
        vec2 row=fract(unit);
        float id=hash(floor(unit)+floor(p.xz)*13.);
        float shade=.66+id*.52;
        vec2 gap=min(row,1.-row);
        vec3 color=vec3(.014,.027,.033)*shade;
        float grille=band(fract(row.x*34.)-.5,.28)*band(fract(row.y*5.)-.5,.28);
        color*=1.-.58*grille;
        color+=vec3(.02,.045,.064)*band(row.y-.917,.023);
        color*=smoothstep(.012,.086,gap.x)*smoothstep(.0,.06,gap.y);
        float signal=.68+.32*sin(clock*1.63+67.*id);
        float channel=band(row.x-.137,.024)*band(row.y-.5,.183);
        vec3 on=id>.80?vec3(2.2,.56,.16):vec3(.19,1.8,2.38);
        color+=on*channel*(.33+signal*.85);
        float strip=band(row.x-.76,.124)*band(row.y-.64,.054);
        color+=strip*(id>.39?vec3(.08,.32,.37):vec3(.03,.064,.093));
        color*=.39+.61*bell(st.y-.45,.41);
        gl_FragColor=vec4(color,1.);
      }`
  })
  const overview=panel(1280,690,(_,rect,text)=>{
    rect(0,0,1280,690,'#0a1820')
    text('DAVID CAMICK    /    04',64,85,35,'#efb474')
    text('Development',57,215,102,'#d3f6ff',true)
    rect(65,263,1150,2,'#43626a')
    projects.forEach(([name,kind],j)=>{
      const y=335+72*j
      text(padded(j+1),63,y,32,'#79c7dc')
      text(name,170,y,44,'#eef3f7',true)
      text(kind,1210,y,32,'#a6c8cf',false,'right')
    })
  },mobile?768:1024)
  const source=[
    [
      'function groupPlays(clips) {',
      '  const sequence = new Map()',
      '  for (const clip of clips) {',
      '    const key = clip.quarter',
      '    const plays = sequence.get(key) || []',
      '    plays.push(clip)',
      '    sequence.set(key, plays)',
      '  }',
      '  return sequence',
      '}'
    ],[
      'function align(cameras) {',
      '  const times = cameras.map(c => c.timecode)',
      '  const start = Math.min(...times)',
      '  return cameras.map(camera => ({',
      '    source: camera.id,',
      '    offset: camera.timecode - start,',
      '    length: camera.duration',
      '  }))',
      '}'
    ]
  ]
  const prints=projects.slice(0,2).map(([name],i)=>panel(768,430,(_,rect,text)=>{
    rect(0,0,768,430,'#091520')
    text(name+'   /   '+(i?'sync.js':'timeline.js'),30,50,28,'#ffb476')
    rect(30,73,708,2,'#345e71')
    source[i].forEach((line,n)=>{
      const y=116+30*n
      text(padded(n+1),32,y,18,'#6694aa')
      let start=83
      for(const word of line.split(/(\b(?:function|const|new|for|of|return)\b)/)){
        const keyword=/^(function|const|new|for|of|return)$/.test(word)
        text(word,start,y,23,keyword?'#f0aa7b':n===0?'#77dbe8':'#b4dbe3')
        start+=word.length*13.85
      }
    })
  },mobile?512:768,.83))
  for(const s of sides){
    box(black,7.22*s,3.5,5.5,.28,7.0,17.4)
    for(let j=0;j<7;j++){
      const z=-1.55+2.37*j
      group(7.06*s,0,z,-s*PI*.5,()=>{
        box(carbon,0,1.59,.082,2.27,3.16,.152)
        surfacePlane('Server bank',2.14,2.81,0,1.56,.16,server)
        box(slate,0,3.145,.14,2.37,.163,.209)
        for(const d of sides){
          box(steel,1.09*d,1.58,.169,.039,2.91,.068)
          box(black,1.17*d,3.54,.109,.049,6.88,.22)
        }
        box([1.76,.68,.21],1.17,1.61,.228,.019,2.79,.016)
        box(black,0,4.1,.135,2.32,1.68,.122)
        surfacePlane('Editor',2.22,1.24,0,4.14,.202,prints[(j+1)%2])
        box(copper,0,5.19,.137,2.37,.043,.14)
        for(let k=0;k<6;k++)box(slate,0,5.41+.21*k,.08,2.36,.092,.191)
      })
    }
    group(s*3.48,1.56,13.851,PI,()=>{
      surfacePlane('Development projects',2.62,1.41,0,0,0,overview)
    })
    box(carbon,s*4.27,2.01,-2.45,5.11,4,.99)
    for(let j=0;j<2;j++) {
      const x=s*(2.99+j*2.45)
      box(black,x,1.63,-1.89,2.35,3.23,.159)
      surfacePlane('Server bank',2.15,2.91,x,1.62,-1.804,server)
      box(slate,x,4.2,-2.41,2.37,1.79,.94)
      surfacePlane('Code wall',2.22,1.24,x,4.18,-1.92,prints[j])
      box(warm,x,3.24,-1.81,2.23,.027,.074)
      for(let k=0;k<3;k++){
        pipe(k===1?copper:steel,[x-.29+k*.29,5.1,-2.51],[x-.29+k*.29,7,-2.51],.093)
      }
    }
    for(const x of [1.72,4.23,6.76]){
      box(black,s*x,3.47,-1.84,.16,6.92,.241)
      box(warm,s*x,3.58,-1.706,.032,6.5,.049)
    }
    for(let j=0;j<5;j++){
      const x=(5.11+j*.301)*s
      pipe(j===1?copper:slate,[x,6.58,-2.8],[x,6.58,13.87],.107)
    }
    for(let j=0;j<5;j++){
      const z=.14+j*2.81
      box(carbon,4.28*s,6.66,z,.41,.64,2.58)
      box(blue,4.28*s,6.296,z,.132,.096,2.21)
      box(steel,4.28*s,6.54,z-1.26,.49,.056,.051)
      box(slate,4.28*s,6.54,z+1.26,.49,.056,.051)
    }
  }
  box(black,0,3.5,-3.1,15.4,7,.2)
  box(carbon,0,1.63,-2.93,3.58,3.26,.151)
  surfacePlane('Projects',3.28,1.77,0,1.66,-2.84,overview)
  box(black,0,7.11,5.56,15.42,.22,17.42)
  for(let i=0;i<35;i++)box(carbon,0,6.945,-2.91+i*.492,14.47,.11,.12)
  for(let i=0;i<4;i++){
    const z=3.49+i*3.13
    box(black,0,6.68,z,14.21,.46,.31)
    box(slate,0,6.43,z,13.57,.053,.43)
    for(const s of sides){
      pipe(steel,[6.68*s,5.12,z],[5.39*s,6.46,z],.092)
      box(copper,2.89*s,6.39,z,.032,.05,.433)
    }
    box([.96,1.63,2.03],0,6.363,z,4.33,.071,.12)
  }
}


function atmosphere(scene,mobile,clock) {
  // Evaluate each beam in its own bounded volume. Its base and direction
  // move with the actual fixture, including the upward-facing table.
  const shafts=[
    [0,.33,0,2.52,.34,1.47,1],
    [0,6.31,0,-2.17,.89,1.73,1],
  ]
  for(const s of sides)for(const z of [.14,5.76,11.38])shafts.push([s*4.28,6.235,z,-5.3,.14,1.17,0])
  const volume=new T.InstancedMesh(new T.BoxGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    defines:{STEPS:mobile?6:10},
    vertexShader:`
      varying vec3 local,eye;
      varying vec2 beam;
      attribute vec2 cone;
      void main(){
        vec3 scale=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        local=position;
        eye=(cameraPosition-instanceMatrix[3].xyz)/scale;
        beam=cone;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 local,eye;
      varying vec2 beam;
      void main(){
        vec3 d=normalize(local-eye);
        vec3 t=mix(vec3(1.e4),(sign(d)*.5-local)*sign(d)/max(abs(d),vec3(1.e-6)),step(vec3(.00001),abs(d)));
        float portion=min(t.x,min(t.y,t.z))/float(STEPS);
        float light=0.;
        for(int i=0;i<STEPS;i++){
          vec3 p=local+d*portion*(float(i)+.5);
          float u=.5-p.y;
          if(beam.x<0.)u=1.-u;
          float radius=mix(abs(beam.x),.5,u);
          float value=exp2(-3.7*dot(p.xz,p.xz)/(radius*radius));
          light+=value*(1.-smoothstep(.56,1.,u))*smoothstep(0.,.048,u)/(.16+u*u);
        }
        vec3 tint=mix(vec3(.033,.078,.091),vec3(.043,.198,.26),beam.y);
        gl_FragColor=vec4(tint*light*portion,1.);
      }`
  }),shafts.length)
  const cone=[]
  shafts.forEach(([x,y,z,h,r,w,type],i)=>{
    const matrix=new T.Matrix4().makeScale(2*w,abs(h),2*w).setPosition(x,y+.5*h,z)
    volume.setMatrixAt(i,matrix)
    cone.push((h>0?-1:1)*r/(2*w),type)
  })
  volume.geometry.setAttribute('cone',new T.InstancedBufferAttribute(new Float32Array(cone),2))
  scene.add(volume)
  const particles=[]
  let seed=17
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<(mobile?310:840);i++)particles.push(12*random()-6,6*random()+.25,14*random()-1)
  const dust=new T.BufferGeometry()
  dust.setAttribute('position',new T.Float32BufferAttribute(particles,3))
  const motes=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying float amount;
      uniform float clock;
      void main(){
        vec3 q=position;
        float phase=dot(position,vec3(34.1,12.9,81.7));
        q.y+=.19*sin(clock*.47+phase);
        q.x+=.14*sin(clock*.26+phase*.84);
        vec4 eye=modelViewMatrix*vec4(q,1.);
        amount=(.08+.05*sin(phase+clock))*(1.-smoothstep(2.,9.,-eye.z));
        gl_PointSize=clamp(5./max(.1,-eye.z),1.,2.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float amount;
      void main(){gl_FragColor=vec4(amount*vec3(.55,.8,.91),1.);}`
  }))
  scene.add(motes)
}

export function createLab(mobile) {
  const scene=new T.Scene()
  scene.name='B4 • Development'
  scene.background=new T.Color(0x060c14)
  const clock={value:0}, textures=maps()
  const surface=hardware(textures), kit=fabrication(scene,surface)
  const doors=liftCar(scene,kit,surface)
  hall(kit,clock,mobile)
  workstations(kit,mobile)
  const spin=projection(scene,kit,clock,mobile)
  atmosphere(scene,mobile,clock)
  kit.finish()
  const reflect=resinFloor(scene,mobile,textures)
  return {
    scene, reflect,
    update(t,reduced,camera){
      clock.value=reduced?0:t
      spin(clock.value)
      doors(camera.position.z)
    }
  }
}

