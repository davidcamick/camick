import * as T from 'three'
import { gameState, driveTime, plays, playIndex } from './drive.mjs'
import { pressLine } from './pressLine.js'

const { PI,sin,cos,atan2,hypot,abs,max,floor }=Math
const yard=.9144, endZone=60*yard, edge=80*.3048
// North is +Z, Alabama sideline is +X (west). Independently modelled bowl.
// Section layout: UA 2026 /documents/download/2026/6/10/2026__BDS_Map__Full_Detail__Updated_Draft_.pdf
// Row counts and approximate tier heights adapted from Stadium Seating Charts'
// "Bryant-Denny Stadium seat and sun data", USGS 3DEP flight of 4 Feb 2023,
// https://stadiumseatingcharts.com/bryant-denny-stadium/data/ CC BY 4.0
// https://creativecommons.org/licenses/by/4.0/ . Corners, overhangs and suites
// use interpolated profiles from stadium photographs, not survey-grade plans.
const mix=(a,b,f)=>a+(b-a)*f
const lerpPoint=([x,z],[u,v],t)=>[mix(x,u,t),mix(z,v,t)]
const north=1,west=1,east=-1
const signs=[-1,1]
const inner=[[41.7,0],[41.7,9.5],[41.7,19],[41.6,28.5],[41.5,38],
  [39.8,47.5],[34,56.7],[25,61.4],[13,64.36],[0,65]]
const outer=[[88,0],[87.8,15],[87.3,30],[86,44],[82.5,57],
  [75.25,68],[63,80.7],[42.4,95],[21.6,99],[0,99]]
const sectorDefs=[]
for(const sx of signs)for(const sz of signs){
  const point=([x,z])=>[sx*x,sz*z]
  const sector=(tier,idx,rows,y0,top,lo,hi,side,exit,section)=>{
    // Endpoints in each survey plane. The same points drive the crowd,
    // concrete treads and fences, so changing the rake never floats a row.
    const segment=v=>[lerpPoint(lo[0],hi[0],v),lerpPoint(lo[1],hi[1],v)]
    const line=i=>segment(i/rows).map(point)
    const y=i=>mix(y0,top,i/rows)
    sectorDefs.push({sx,sz,tier,idx,rows,y,line,side,exit,section})
  }
  // Match the asymmetrical section numbering on the 2026 ticket map.
  // 101–113 west, 114–121 north, 122–135 east, 136–142 south.
  // Interpolate along the existing rake instead of scaling the oval.
  const wn=sx===west, nn=sz===north
  const sides=wn&&!nn?6:7, ends=wn&&!nn?3:4
  const on=(arc,f)=>lerpPoint(arc[floor(f)],arc[Math.min(9,floor(f)+1)],f-floor(f))
  for(let i=0;i<sides+ends;i++){
    const fieldSuite=i>=sides
    const a=fieldSuite?7+(i-sides)*2/ends:7*i/sides
    const b=fieldSuite?7+(i+1-sides)*2/ends:7*(i+1)/sides
    const rows=fieldSuite?37:i===sides-1?42:61
    const section=wn?(nn?107+i:106-i+(fieldSuite?42:0)):(nn?128-i:129+i)
    const bounds=points=>[on(points,a),on(points,b)]
    sector(0,i,rows,fieldSuite?5.9:1.64,17.9,bounds(inner),bounds(outer),
      !fieldSuite,fieldSuite?12:21,section)
  }
  // Sideline and end-zone stands are four disconnected upper decks.
  // The press box is on the east. The opposite canopy drops slightly.
  for(let t=1;t<=2;t++){
    for(const side of [true,false]){
      const n=t===1?(side?8:6):(side?9:6)
      const start=side?(sx===east?29.05:28.25):28.47
      const rim=side?(sx===east?43.11:42.62):(sz===north?47.64:49.68)
      const count=side?30:sz===north?31:35
      const a=t===1?(side?73.7:91.2):(side?78.8:97.2)
      const b=t===1?a+5.3:a+(side?24.1:count*.92)
      function coord(i,dist,back){
        const u=i/n
        if(side)return [dist-10*u**3,u*(back?75.4:66.3)]
        return [u*(back?55:46),dist-10.4*u**3]
      }
      for(let k=0;k<n;k++){
        const cut=t===2&&k===n-1,penultimate=t===2&&k===n-2
        const rows=t===1?7:cut?8:penultimate?count-3:count
        const front=[coord(k,a,false),coord(k+1,a,false)]
        const back=front.map((q,j)=>lerpPoint(q,coord(k+j,b,true),t===1?1:rows/count))
        sector(t,k,rows,t===1?19.5:start,t===1?21.7:mix(start,rim,rows/count),
          front,back,side,t===2?1:-1,t!==2?0:
          side?(wn?(nn?809+k:k===8?860:808-k):(nn?838-k:839+k)):
            nn?(wn?818+k:829-k):(wn?859-k:848+k))
      }
    }
  }
}

export function eachSeat(mobile,emit){
  for(const {tier,rows,line,y,exit,idx,section} of sectorDefs)for(let row=0;row<rows;row++){
    const [[x,z],[u,v]]=line(row+.5)
    const length=hypot(u-x,v-z)
    const spacing=mobile?(tier===0?.78:.99):.435
    const n=floor((length-1.13)/spacing)
    // Orient the standing fans normal to each row.
    let yaw=atan2(v-z,x-u)
    if(x*sin(yaw)+z*cos(yaw)>0)yaw+=PI
    for(let j=0;j<n;j++){
      if(exit>=0&&row>=exit&&row<exit+(tier===0?8:5)&&j*spacing<1.82)continue
      const k=.5+((j+.5)/n-.5)*(1-1.13/length)
      const X=mix(x,u,k),Z=mix(z,v,k)
      if(tier===0&&(section===117||section===118)&&Z>0&&row<3&&abs(X)<5.48)continue
      if(tier===1&&X>73.1&&abs(Z)<6.4&&y(row)>20.3)continue
      emit(X,y(row),Z,yaw,tier,row,section)
    }
  }
}
// Packed triangles keep the entire three-level bowl down to a handful of
// draws. Lit and emissive parts use different batches, including HDR lamps.
function batch(root,name,map=null,lit=false){
  const xyz=[],uv=[],rgb=[],indices=[]
  const cache=new Map()
  function tint(c){
    if(typeof c!=='number')return c
    if(!cache.has(c))cache.set(c,new T.Color(c).toArray())
    return cache.get(c)
  }
  function quad(a,b,c,d,color,u0=0,u1=1,v0=0,v1=1){
    const k=xyz.length/3
    const t=tint(color)
    xyz.push(...a,...b,...c,...d)
    uv.push(u0,v0,u1,v0,u1,v1,u0,v1)
    for(let i=0;i<4;i++)rgb.push(t[0],t[1],t[2])
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  function wall(x,z,u,v,y,h,c,u0=0,u1=1,v0=0,v1=1){
    quad([x,y,z],[u,y,v],[u,y+h,v],[x,y+h,z],c,u0,u1,v0,v1)
  }
  function block(x,y,z,w,h,d,c,yaw=0){
    const ax=.5*w*cos(yaw),az=-.5*w*sin(yaw)
    const dx=.5*d*sin(yaw),dz=.5*d*cos(yaw)
    const a=[x-ax+dx,y-h/2,z-az+dz], b=[x+ax+dx,y-h/2,z+az+dz]
    const e=[x+ax-dx,y-h/2,z+az-dz], f=[x-ax-dx,y-h/2,z-az-dz]
    const A=[a[0],a[1]+h,a[2]],B=[b[0],b[1]+h,b[2]]
    const E=[e[0],e[1]+h,e[2]],F=[f[0],f[1]+h,f[2]]
    quad(a,b,B,A,c);quad(e,f,F,E,c)
    quad(b,e,E,B,c);quad(f,a,A,F,c)
    quad(A,B,E,F,c);quad(f,e,b,a,c)
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    if(map)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices)
    if(lit)geo.computeVertexNormals()
    const Material=lit?T.MeshLambertMaterial:T.MeshBasicMaterial
    const mesh=new T.Mesh(geo,new Material({vertexColors:true,map,side:T.DoubleSide}))
    mesh.name=name;root.add(mesh)
    return mesh
  }
  return {quad,wall,block,finish}
}

function surface(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return [canvas.getContext('2d'),map]
}

function type(ctx,message,x,y,w,h,color='#fff',face='Arial'){
  ctx.save()
  ctx.fillStyle=color
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='900 100px '+face
  ctx.translate(x,y)
  ctx.scale(w/max(ctx.measureText(message).width,1),h/74)
  ctx.fillText(message,0,2)
  ctx.restore()
}

function scriptA(ctx,x,y,width,color){
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(width/100,width/100)
  ctx.fillStyle=color
  // Script pennant, hook and cross stroke of the painted A.
  ctx.fill(new Path2D('M-44 -24 C-24 -23 -19 -43 3 -43 C18 -43 23 -43 39 -56 C18 -28 24 -7 18 9 C24 8 35 3 41 -7 C39 5 31 15 16 20 C13 32 19 42 30 29 C26 41 8 51 3 35 L2 23 C-9 23 -15 15 -24 20 L-33 31 C-41 42 -32 46 -25 31 C-26 46 -46 54 -50 42 C-52 36 -47 25 -36 23 C-22 4 -15 -20 9 -30 C-5 -30 -22 -7 -44 -24 Z M-17 8 Q-9 6 2 11 C7 -4 4 -15 21 -35 C1 -27 -9 -3 -17 8 Z'),'evenodd')
  ctx.restore()
}

// Custom varsity block alphabet for the broad chamfered end-zone lettering.
const glyphs={
  A:'M0 10V8H.8L3 0H7L9.2 8H10V10H6V8H6.9L6.6 7H3.4L3.1 8H4V10ZM4 5H6L5 1.7Z',
  L:'M0 0H5V2H3.8V8H7V6H9.7V10H0V8H1V2H0Z',
  B:'M0 0H8L9.6 1.6V4L8.4 5L9.6 6V8.4L8 10H0V8H1V2H0ZM3.7 2V4H6.8V2ZM3.7 6V8H6.8V6Z',
  M:'M0 0H3.6L5 4L6.4 0H10V2H9.35V8H10V10H6V8H7V4L5 8L3 4V8H4V10H0V8H.65V2H0Z',
  C:'M1.9 0H8.1L9.6 1.5V3.8H6.8V2.1H3.2V7.9H6.8V6.2H9.6V8.5L8.1 10H1.9L.4 8.5V1.5Z',
  R:'M0 0H8L9.5 1.5V4.6L7.9 6H7L8.9 8H10V10H6.8L4.3 6H3.7V8H4.6V10H0V8H1V2H0ZM3.7 2V4H6.9V2Z',
  I:'M1 0H9V2H6.5V8H9V10H1V8H3.5V2H1Z',
  S:'M2 0H8L9.5 1.5V3.2H6.8V2.1H3.2V3.5L8.2 4.5L9.5 5.6V8.6L8 10H2L.5 8.5V6.8H3.2V7.9H6.8V6.4L1.8 5.4L.5 4.2V1.5Z',
  O:'M2 0H8L9.6 1.6V8.4L8 10H2L.4 8.4V1.6ZM3.2 2.1V7.9H6.8V2.1Z',
  N:'M0 0H3.5L7 5.8V2H6.2V0H10V2H9.3V10H6.8L3 4.2V8H3.9V10H0V8H.7V2H0Z',
  T:'M0 0H10V3.4H7.8V2H6.4V8H7.6V10H2.4V8H3.6V2H2.2V3.4H0Z',
  D:'M0 0H7.7L9.6 1.9V8.1L7.7 10H0V8H1V2H0ZM3.7 2V8H6.8V2Z',
  E:'M0 0H9.7V3.2H7V2H3.8V4H6.5V6H3.8V8H7V6.8H9.7V10H0V8H1V2H0Z'
}
function lettering(ctx,str,x,y,w,h,color){
  ctx.save()
  ctx.fillStyle=color
  ctx.translate(x-w/2,y-h/2)
  const advance=w/str.length
  for(let i=0;i<str.length;i++){
    if(str[i]===' ')continue
    ctx.save()
    ctx.translate((i+.047)*advance,0)
    ctx.scale(advance*.091,h/10)
    ctx.fill(new Path2D(glyphs[str[i]]),'evenodd')
    ctx.restore()
  }
  ctx.restore()
}
function pitch(root,mobile){
  const size=mobile?1024:2048
  const [ctx,map]=surface(size,size*2)
  const scale=size/90
  ctx.translate(size/2,size);ctx.scale(scale,scale)
  ctx.fillStyle='#495629';ctx.fillRect(-45,-90,90,180)
  ctx.fillStyle='#507433';ctx.fillRect(-33,-62,66,124)
  const white='#f0f1e3',red='#a31834'
  ctx.fillStyle=white;ctx.fillRect(-edge-1.82,-endZone-1.82,2*edge+3.64,2*endZone+3.64)
  for(let i=-10;i<10;i++){
    ctx.fillStyle=(i%2===0?'#548d3c':'#538737')
    ctx.fillRect(-edge,i*5*yard,edge*2,5*yard+.05)
  }
  for(const s of [-1,1]){
    ctx.fillStyle=red;ctx.fillRect(-edge,(s>0?50:-60)*yard,2*edge,10*yard)
    ctx.save()
    if(s>0)ctx.rotate(PI)
    const label=s>0?'ALABAMA':'CRIMSON TIDE'
    lettering(ctx,label,0,-55*yard,s>0?43.32:45.12,6.86,white)
    ctx.restore()
  }
  ctx.fillStyle=white
  for(let i=-50;i<=50;i++){
    if(i%5===0)ctx.fillRect(-edge,i*yard-.055,2*edge,abs(i)===50?.22:.11)
    else for(const s of [-1,1]){
      for(const x of [6.096,edge-.74])ctx.fillRect(s*x-.305,i*yard-.054,.61,.108)
      ctx.fillRect(s*7.14-.05,i*yard-.05,.1,.1)
    }
  }
  for(const s of [-1,1]){
    ctx.save();ctx.rotate(s*PI/2)
    for(let i=-4;i<=4;i++){
      const x=i*10*yard
      ctx.save()
      ctx.translate(x,-17.88)
      ctx.rotate(PI)
      type(ctx,String(5-abs(i)),-.75,0,1.23,2.02,white)
      type(ctx,'0',.75,0,1.23,2.02,white)
      ctx.restore()
      if(!i)continue
      const q=Math.sign(i)
      ctx.beginPath()
      ctx.moveTo(x+q*1.61,-18.7);ctx.lineTo(x+q*2.23,-18.43)
      ctx.lineTo(x+q*1.61,-18.16);ctx.closePath();ctx.fill()
    }
    ctx.fillStyle=white
    // Wide crimson coaches’ boxes flank the white boundary. The
    // slashed limit strip separates media from the team areas.
    ctx.fillStyle=red;ctx.fillRect(-30*yard,-31.7,60*yard,5.49)
    ctx.fillStyle=white
    ctx.fillRect(-30*yard,-31.78,60*yard,.11)
    ctx.fillRect(-30*yard,-28.09,60*yard,.09)
    for(let x=-29.8*yard;x<30*yard;x+=.76){
      ctx.beginPath();ctx.moveTo(x-.24,-31.68);ctx.lineTo(x-.1,-31.68)
      ctx.lineTo(x+.31,-31.1);ctx.lineTo(x+.17,-31.1);ctx.fill()
    }
    type(ctx,s>0?'ALABAMA':'CRIMSON TIDE',0,-29.61,10.5,1.65,white)
    for(let x=-55;x<55;x+=1.85)if(abs(x)>28)ctx.fillRect(x,-27,.99,.095)
    for(const i of [25]){
      ctx.lineWidth=.19;ctx.strokeStyle=white
      ctx.beginPath();ctx.arc(i*yard,-11.9,2.16,0,2*PI);ctx.stroke()
      type(ctx,'SEC',i*yard,-11.9,3.82,2.28,white)
    }
    ctx.restore()
  }
  ctx.save();ctx.rotate(-PI/2)
  const disk=(r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,PI*2);ctx.fill()}
  disk(6.93,white);disk(6.73,red);disk(4.52,white);disk(4.36,red);disk(4.25,white)
  for(const side of [-1,1]){
    const letters=side<0?'ALABAMA':'CRIMSON TIDE'
    for(let i=0;i<letters.length;i++){
      ctx.save()
      ctx.rotate((i-(letters.length-1)/2)*(side<0?.289:-.218))
      type(ctx,letters[i],0,side*5.61,.88,1.12,white)
      ctx.restore()
    }
  }
  for(const s of [-1,1]){
    ctx.fillStyle=white;ctx.beginPath();ctx.arc(s*5.45,0,.41,0,2*PI);ctx.fill()
  }
  scriptA(ctx,0,.16,6.11,red)
  ctx.restore()
  const grass=new T.MeshBasicMaterial({map})
  grass.onBeforeCompile=shader=>{
    shader.fragmentShader=`
      float blades(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.0973,.1099));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float sod(vec2 p){
        vec2 a=floor(p),b=smoothstep(vec2(0.),vec2(1.),fract(p));
        return mix(mix(blades(a),blades(a+vec2(1.,0.)),b.x),
                   mix(blades(a+vec2(0.,1.)),blades(a+1.),b.x),b.y);
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=(vMapUv-.5)*vec2(90.,-180.);

      // Divots and scorch marks are measured in field metres. A derivative
      // footprint fades fine detail before it aliases in the high suite view.
      float pix=max(length(dFdx(p)),length(dFdy(p)));
      vec2 local=p+vec2(.021*sod(p*4.6),.033*sod(p*2.7));
      float tufts=sod(local*vec2(26.,24.));
      float clumps=sod(p*vec2(6.,3.));
      float irregularity=(tufts-.5)*.42*(1.-smoothstep(.009,.09,pix))+
        (clumps-.5)*.22*(1.-smoothstep(.13,.4,pix));
      float tug=sod(vec2(p.x*.23,p.y*.11));
      float tracks=sod(vec2(p.x*.16,p.y*2.72));
      float mow=.026*sin(p.y*1.37+tug*.28)+.06*(tracks-.5);
      float wornLane=(1.-smoothstep(2.,14.,abs(p.x)))*(.5+.5*tug);
      float wear=smoothstep(.67,.887,sod(p*vec2(2.78,2.03)))*(.25+.75*wornLane);
      float light=.85+.17*sod(p*.34)+.14*tug+mow;
      light*=1.-.32*wear;
      // Broad overlapping pools from the four quadrants and both east
      // and west lighting bridges. Keep whites clean under the stadium LEDs.
      light*=1.06+.05*cos(p.y*.18)+.04*cos(p.x*.21);
      light*=1.-.58*smoothstep(27.,42.,abs(p.x));
      light*=1.-.53*smoothstep(54.,65.,abs(p.y));
      light*=1.-.31*smoothstep(29.5,33.1,abs(p.x))*(1.-smoothstep(25.,27.,abs(p.y)));
      vec2 q=vec2(p.x,abs(p.y)-56.7);
      light*=1.-.67*(1.-smoothstep(.2,.81,length(q)));
      for(int i=0;i<2;i++){
        float f=i>0?1.:-1.;
        float dz=q.y+.22*abs(q.x);
        light*=1.-.21*(1.-smoothstep(.06,.31,abs(dz)))*(1.-smoothstep(0.,4.,f*q.x))*step(0.,f*q.x);
      }
      diffuseColor.rgb*=light*max(.14,1.+irregularity)*vec3(.9,1.02,.975);
      diffuseColor.rgb+=vec3(.036,.012,.003)*wear;
      diffuseColor.rgb+=vec3(.010,.004,.0015)*wornLane;
    `)
  }
  const grassPlane=new T.PlaneGeometry(90,130).rotateX(-PI/2)
  const uv=grassPlane.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,.5+(uv.getY(i)-.5)*130/180)
  const field=new T.Mesh(grassPlane,grass)
  field.name='Saban Field • collegiate markings'
  root.add(field)
}

function suiteWindows(rand){
  const [ctx,map]=surface(2048,192)
  ctx.fillStyle='#0c111a';ctx.fillRect(0,0,2048,192)
  for(let col=0;col<16;col++){
    const x=col*128
    const g=ctx.createLinearGradient(0,0,0,192)
    const warm=rand()>.37
    g.addColorStop(0,'#090a11')
    g.addColorStop(.3,warm?'#6c5140':'#20313c')
    g.addColorStop(.65,warm?'#c09666':'#384e65')
    g.addColorStop(.92,'#1c1b24')
    ctx.fillStyle=g;ctx.fillRect(x+2,6,123,180)
    ctx.fillStyle=warm?'#ffdfae':'#aac9e2'
    for(let i=0;i<3;i++)ctx.fillRect(x+14+i*40,21+rand()*7,19,3.7)
    // Interior monitors, a recessed bar, and the guests before the glass.
    if(rand()>.55){
      ctx.fillStyle='#151619';ctx.fillRect(x+12,42,72,42)
      ctx.fillStyle=rand()<.6?'#6b9047':'#5386b7';ctx.fillRect(x+14,45,68,36)
      ctx.fillStyle='#d4d6c8';ctx.fillRect(x+42,45,1.7,36)
    }
    ctx.fillStyle='#352b27';ctx.fillRect(x+3,126,122,50)
    ctx.fillStyle='#a48a59';ctx.fillRect(x+4,124,120,3)
    for(let i=0;i<8;i++){
      const cx=x+rand()*111,cy=72+rand()*41
      ctx.fillStyle=rand()<.3?'#5c232a':rand()>.75?'#ae9b8e':'#1f1b1d'
      ctx.fillRect(cx,cy,17,56)
      ctx.fillStyle=rand()<.5?'#382626':'#5c4131'
      ctx.beginPath();ctx.arc(cx+8,cy-7,7.3,0,PI*2);ctx.fill()
    }
    ctx.fillStyle='#151822';ctx.fillRect(x+64,0,3,192)
    ctx.fillRect(x,142,128,4)
    ctx.fillStyle='#bac0cd40';ctx.fillRect(x+68,1,1,190)
    ctx.fillRect(x+1,141,125,1)
  }
  map.wrapS=T.RepeatWrapping
  return map
}

// Separate scoring from each panel's geometry. Repaint the ledger only on
// a clock tick; don't stream 60 full textures per second to a mobile GPU.
function ribbon(fixed){
  const [ctx,map]=surface(2048,128)
  let previous=''
  const refresh=state=>{
    const touchdown=state.tdAge>=0
    const stamp=state.clock+state.down
    if(stamp===previous)return
    previous=stamp
    ctx.fillStyle=fixed?'#91132e':'#980822'
    ctx.fillRect(0,0,2048,128)
    for(let j=0;j<4;j++){
      const x=j*512
      if(fixed){
        for(let k=0;k<5;k++){
          ctx.fillStyle='#4d051866';ctx.fillRect(x+k*102.4,0,3,128)
        }
        if(j===0){
          ctx.fillStyle='#f2e7da';ctx.fillRect(x,55,171,15);ctx.fillRect(x+341,55,171,15)
          ctx.strokeStyle='#f5efdf';ctx.lineWidth=5
          ctx.beginPath();ctx.ellipse(x+256,64,71,56,0,0,2*PI);ctx.stroke()
          type(ctx,'SEC',x+256,65,121,80)
        }else type(ctx,['','YETI','REGIONS','ALABAMA'][j],x+256,66,j===1?272:397,j===1?75:58,'#f7eee1')
      }else if(touchdown){
        ctx.fillStyle=j%2?'#a30728':'#ffeede';ctx.fillRect(x,0,512,128)
        if(j%2)type(ctx,'TOUCHDOWN',x+256,66,452,74)
        else for(let i=1;i<4;i++)scriptA(ctx,x+i*128,64,93,'#9e0024')
      }else if(j===1){
        ctx.fillStyle='#171521';ctx.fillRect(x,0,512,128)
        type(ctx,'Q4',x+53,65,66,63)
        type(ctx,state.clock,x+167,65,127,67,'#ffe1b6')
        type(ctx,state.down,x+371,65,219,53)
      }else if(j===3){
        ctx.fillStyle='#c45108';ctx.fillRect(x+256,0,256,128)
        type(ctx,'ALA',x+68,66,93,45)
        type(ctx,String(state.bama),x+185,66,97,68)
        type(ctx,'TEN',x+322,66,96,45)
        type(ctx,String(state.tennessee),x+442,66,96,68)
      }else{
        scriptA(ctx,x+69,64,90,'#fff6ed')
        type(ctx,j===0?'ROLL TIDE':'ALABAMA',x+310,65,348,61)
      }
    }
    map.needsUpdate=true
  }
  refresh(gameState(0))
  return {map,refresh}
}

function buildBowl(root,stone,light,rand,mobile){
  const windows=batch(root,'Skyboxes and press windows',suiteWindows(rand))
  const strip=ribbon(false)
  const boards=batch(root,'Ribbon display • Roll Tide',strip.map)
  const belt=batch(root,'West and east field walls',ribbon(true).map)
  const [placards,sectionMap]=surface(2048,1024)
  placards.fillStyle='#302d35';placards.fillRect(0,0,2048,1024)
  const sections=batch(root,'Lower and upper portal numbers',sectionMap)
  let counter=0
  // Facades take a run of two points. UV winding is always toward the field.
  const face=(m,[[x,z],[u,v]],y,h,c,w=0)=>{
    const d=w?hypot(x-u,z-v)/w:1
    const start=(u-x)*z>(v-z)*x?d:0
    m.wall(x,z,u,v,y,h,c,start,d-start)
  }
  const panel=(m,[[x,z],[u,v]],y,h,c,which)=>{
    const low=(which%4)*.25,high=low+.25
    const flip=(u-x)*z>(v-z)*x
    m.wall(x,z,u,v,y,h,c,flip?high:low,flip?low:high)
  }
  const ledge=([[x,z],[u,v]],[[X,Z],[U,V]],a,b,c)=>stone.quad(
    [x,a,z],[u,a,v],[U,b,V],[X,b,Z],c)
  const rod=(a,b,width,c)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const s=width*.5/hypot(dx,dz),nx=dz*s,nz=-dx*s
    stone.quad([a[0]-nx,a[1],a[2]-nz],[b[0]-nx,b[1],b[2]-nz],
      [b[0]+nx,b[1],b[2]+nz],[a[0]+nx,a[1],a[2]+nz],c)
    if(abs(dy)>0)stone.quad([a[0],a[1],a[2]],[b[0],b[1],b[2]],
      [b[0],b[1]+width,b[2]],[a[0],a[1]+width,a[2]],c)
  }
  // Vertical concrete risers with aisle ramps and black section entry portals.
  for(const {sx,sz,idx,tier,line,rows,y,exit,side,section} of sectorDefs){
    const front=line(0),rear=line(rows)
    if(tier===0&&side){
      face(stone,front,0,1.72,0xa4927e)
      panel(belt,line(-.09),.05,1.29,[.87,.88,.85],idx)
      face(stone,line(-.05),1.42,.25,0xc0afa0)
    }
    for(let i=0;i<rows;i++){
      const a=line(i),b=line(i+1),base=y(i),top=y(i+1)
      const [[x,z],[u,v]]=a,[[X,Z],[U,V]]=b
      ledge(a,b,base,base,i%3?0x928983:0xa39993)
      face(stone,b,base,top-base,i%8?0x675852:0x6e6360)
      const k=.64/hypot(u-x,v-z),K=.64/hypot(U-X,V-Z)
      ledge([[x,z],lerpPoint(a[0],a[1],k)],[[X,Z],lerpPoint(b[0],b[1],K)],
        base+.045,top+.045,0xd8cec4)
      if(!mobile&&i%3===0&&i+3<=rows){
        const [p,q]=line(i+3)[0]
        stone.block(x,base+.51,z,.067,1.02,.067,0x4d4a4a)
        rod([x,base+1,z],[p,y(i+3)+1,q],.055,0x515052)
      }
      if(i===exit){
        const h=tier===0?2.28:2.46
        const door=[[x,z],lerpPoint(a[0],a[1],Math.min(.87,4.28*k))]
        face(stone,door,base,h,0x15161b)
        face(stone,door,base+h,.39,0xbcb8ad)
        face(light,door,base+h+.41,.055,[1.85,1.57,1.13])
        const [start,end]=door
        const [pa,pb]=sx*sz>0?[start,end]:[end,start]
        const X=counter%8,Y=floor(counter/8)
        const next=section===142?101:section===860?801:section+1
        type(placards,section+'   '+next,128+256*X,32+64*Y,211,33)
        sections.wall(pa[0]*.997,pa[1]*.997,pb[0]*.997,pb[1]*.997,base+h-.26,.62,
          [1.1,1.06,1.02],X/8,(X+1)/8,1-(Y+1)/16,1-Y/16)
        counter++
        // Railings flank the concrete vomitories and continue uphill above
        // their rear corners. The gaps are also removed from the crowd.
        const topStep=Math.min(rows,i+7)
        const topSide=line(topStep)
        for(const side of [0,1]){
          const [x,z]=door[side], [X,Z]=lerpPoint(...topSide,side*Math.min(.87,4.28*k))
          const y1=base+h+.44,y2=y(topStep)+1.08
          stone.quad([x,base,z],[X,y(topStep),Z],[X,y2,Z],[x,y1,z],0x9b978e)
          rod([x,y1+.08,z],[X,y2+.08,Z],.08,0xcec3a8)
        }
        for(const p of door)stone.block(p[0],base+h*.5,p[1],.18,h+.38,.18,0x9f9892)
      }
    }
    if(tier===0){
      // Glazed club levels. West has Founders and Ivory suites, while the
      // east has a separate projecting press block and darker mullions.
      const windowLevel=(row,bottom,h,brightness)=>{
        const faceLine=line(row)
        face(windows,faceLine,bottom,h,brightness,48)
        face(stone,line(row-.14),bottom+h,.24,0xc4bdb8)
        for(let k=0;k<4;k++){
          const [a,b]=lerpPoint(...faceLine,k/4)
          stone.block(a,bottom+h/2,b,.22,h+.1,.22,0x484648)
        }
      }
      if(sx===west&&idx===0)continue
      face(stone,line(rows+.46),17.8,11.44,0x191921)
      windowLevel(rows-.65,17.94,2.49,[1.27,1.21,1.14])
      windowLevel(rows-.65,20.67,2.36,[1.26,1.24,1.18])
      windowLevel(rows-.81,23.26,2.36,[1.51,1.29,1.08])
      windowLevel(rows-.81,25.87,2.74,[1.38,1.23,1.14])
    }else{
      const h=y(0)
      if(tier===1){
        face(stone,line(rows),h,2.56,0x282334)
        ledge(line(rows),line(rows+3),21.88,21.88,0x272728)
      }
      ledge(line(-.3),line(tier===1?13:12),h-1.1,h-1.1,0x2a292a)
      face(stone,front,h-1.24,1.99,0x9c9994)
      face(stone,line(-.08),h+.73,.16,0xc6bcae)
      if(tier===1||side)panel(boards,line(-.14),h-1.24,1.04,[1.53,1.26,1.31],idx+(tier===2?2:0))
      if(tier===2){
        // Press boxes are stacked below the upper-deck truss. At night the
        // narrow handrails and aisle lights pick out the different levels.
        if(!(sx===west&&idx===0&&side)){
          const frontGlass=line(2.9)
          for(const y0 of [22.39,24.82]){
            face(windows,frontGlass,y0,2.14,[1.26,1.15,1.08],49)
            face(stone,line(2.62),y0-.23,.24,0xa29689)
            face(stone,line(2.57),y0+.44,.043,0xaaa9a0)
            face(stone,line(2.56),y0+.13,.049,0x252731)
            const start=lerpPoint(...line(2.61),.37)
            const stop=lerpPoint(...line(2.61),.47)
            face(light,[start,stop],y0+1.784,.074,[2.4,1.88,1.11])
            for(const f of [0,.333,.667]){
              const [x,z]=lerpPoint(...line(2.81),f)
              stone.block(x,y0+1.055,z,.136,2.22,.126,0x1b1d23)
            }
          }
          const [x,z]=line(2.58)[0]
          stone.block(x,24.45,z,.236,4.87,.248,0x2c2f34)
        }
        const t=y(rows)
        face(stone,rear,t-.06,1.07,0xaba49a)
        face(stone,line(rows-.07),t+1.06,.19,0x656468)
        const [[x,z],[u,v]]=rear
        for(let j=0;j<=4;j++)stone.block(mix(x,u,j/4),t+1.52,mix(z,v,j/4),.071,1.02,.071,0x5e5e63)
        face(stone,rear,t+1.93,.066,0x43464a)
        if(idx>=(side?5:3)){
          // Tiered returns at the open corners. Their exposed concrete
          // undersides trace the rake rather than bridging the air gaps.
          const [a,b]=front[1],[c,d]=rear[1]
          stone.quad([a,h-1.1,b],[c,t-1.25,d],[c,t+.81,d],[a,h+.81,b],0xaaa49e)
          rod([a,h+.82,b],[c,t+.82,d],.15,0xd2c9bd)
        }
      }
    }
  }
  function lampsAt(x,y,z,yaw,count){
    const dx=cos(yaw),dz=-sin(yaw),f=sin(yaw),r=cos(yaw)
    const w=count*.65
    stone.block(x,y,z,w+.44,1.97,1.11,0x2c3032,yaw)
    const px=x+f*.61,pz=z+r*.61
    for(let i=0;i<count;i++)for(const h of [-.39,.39]){
      const m=(i-(count-1)/2)*.65
      light.wall(px+dx*(m-.27),pz+dz*(m-.27),px+dx*(m+.27),pz+dz*(m+.27),
        y+h-.242,.49,[13.2,13.4,14.8])
    }
  }
  for(const sx of signs){
    const isPress=sx===east
    const top=isPress?50.52:49.43
    const forward=sx*(isPress?86.8:85.7)
    const rear=sx*105.3
    const yaw=-sx*PI/2
    // The long cantilevered side roofs cover stadium rows 15/16 and up.
    // The end-zone bleachers remain fully open above the corner boards.
    const n=isPress?16:15
    const span=isPress?119:116
    for(let i=0;i<n;i++){
      const a=(i/n-.5)*span,b=a+span/n
      const c=(a+b)/2
      const h=top-.68*(abs(c)/span)**2
      stone.block((forward+rear)*.5,h,c,abs(forward-rear),.47,b-a+.065,0x888889)
      stone.block(forward,h-.42,c,.67,1.4,b-a+.085,0xd2d1cc)
      stone.block(forward+.13*sx,h-1.44,c,.69,.42,b-a+.08,0x585a5b)
      stone.block(rear,45.92,c,1.02,7.21,b-a+.1,0x43474c)
      stone.block((rear+forward)*.5,h-.61,a,abs(rear-forward),1.58,.51,0xaca99e)
      stone.block(rear-1.6*sx,45.6,a,1.08,7.86,.81,0x6d6e72)
      rod([rear-2*sx,h-4.3,a],[forward,h-.5,a],.34,0x817f7e)
      // Front lamp access catwalk, cross-braces and handrail.
      stone.block(forward+1.24*sx,h+.22,c,.14,.11,b-a+.04,0x24272a)
      stone.block(forward+1.24*sx,h+1.19,c,.056,.069,b-a+.04,0x666367)
      for(const end of [a,c]){
        stone.block(forward+1.24*sx,h+.64,end,.065,1.19,.065,0x54585c)
        const high=h-1.81,lo=h-3.12
        rod([forward+2*sx,high,end],[forward+2*sx,lo,end+(b-a)*.51],.15,0x5b5e67)
        rod([forward+2*sx,lo,end],[forward+2*sx,high,end+(b-a)*.51],.15,0x595c67)
      }
      stone.block(forward+2*sx,h-3.14,c,.21,.17,b-a+.04,0x7d7776)
      light.block(forward+.2*sx,h-1.64,c,.08,.085,b-a-.15,[1.28,.009,.021])
      if(i%4===0)light.block(forward+1.22*sx,h+1.29,a,.1,.14,.14,[4.2,.025,.03])
      lampsAt(forward-.84*sx,h-.72,c,yaw,i%3===0?9:5)
      if(i%3===0){
        stone.block(forward,h-2.63,c,.82,1.96,1.32,0x26262b)
        for(let k=0;k<4;k++)stone.block(forward-.4*sx,h-2.06-.38*k,c,.07,.029,1.22,0x5b5b5c)
      }
    }
    if(isPress){
      // Northeast press level is set into the open edge of the east deck.
      stone.block(-81.1,30.94,61.96,4.26,6.26,33,0x38383f,.34)
      for(let k=0;k<2;k++)windows.wall(-83.92,45.99,-73.67,76.35,28.95+2.34*k,2.01,[1.73,1.91,2.21],0,1.54)
    }
  }
  for(const sz of signs){
    const y=sz===north?49.24:51.15
    for(let i=-4;i<=4;i++){
      const x=i*9.63,z=sz*((sz>0?126.8:129.1)-i*i*.153)
      stone.block(x,y-.64,z,.33,3.49,.34,0x838485)
      stone.block(x,y+1.24,z,9.67,.23,.45,0xb3aea8)
      if(i%2===0)lampsAt(x,y+1.29,z-.52*sz,sz===north?PI:0,6)
    }
  }
  windows.finish();boards.finish();belt.finish();sections.finish()
  return strip.refresh
}
function cornerDisplays(root,stone){
  const [ctx,map]=surface(768,384)
  const screens=batch(root,'Corner videoboards',map)
  let last=''
  const paint=state=>{
    const stamp=state.clock+state.down+state.play
    if(stamp===last)return
    last=stamp
    const touchdown=state.tdAge>=0
    ctx.fillStyle='#160e15';ctx.fillRect(0,0,768,384)
    const tile=(x,w,c,d)=>{
      const grad=ctx.createLinearGradient(x,0,x+w,280)
      grad.addColorStop(0,c);grad.addColorStop(1,d)
      ctx.fillStyle=grad;ctx.fillRect(x,0,w,284)
      ctx.fillStyle='#fff1'
      for(let k=0;k<3;k++){
        ctx.beginPath()
        ctx.moveTo(x+65*k,280);ctx.lineTo(x+90+65*k,0)
        ctx.lineTo(x+117+65*k,0);ctx.lineTo(x+22+65*k,280);ctx.fill()
      }
    }
    tile(0,294,'#6b051a','#ce0830')
    tile(474,294,'#ff8400','#b34700')
    type(ctx,'ALABAMA',147,51,241,49)
    type(ctx,'TENNESSEE',621,51,252,46)
    type(ctx,String(state.bama),147,184,212,142)
    type(ctx,String(state.tennessee),621,184,212,142)
    type(ctx,'Q4',384,56,91,53,'#c2bec5')
    type(ctx,state.clock,384,183,151,74,'#ffdfaa')
    ctx.fillStyle=touchdown?'#ad0125':'#050711'
    ctx.fillRect(0,285,768,99)
    if(touchdown){
      type(ctx,'TOUCHDOWN',384,333,466,53)
      scriptA(ctx,71,336,70,'white')
      scriptA(ctx,697,336,70,'white')
    }else{
      type(ctx,state.down,161,333,244,50)
      type(ctx,state.play,542,333,352,46,'#ffede5')
    }
    map.needsUpdate=true
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=sx*57.35,z=sz*76.04,y=23.22
    const yaw=atan2(-sx*.73,-sz*.684),f=sin(yaw),r=cos(yaw)
    // The upper decks terminate either side of each board. Stepped
    // masonry piers and glazed return walls leave the corners open to sky.
    stone.block(x-2.7*f,y-.22,z-2.7*r,30.4,11.64,2.65,0x272730,yaw)
    stone.block(x-2.7*f,y+5.61,z-2.7*r,30.83,.53,2.72,0xa39a93,yaw)
    for(const sign of [-1,1]){
      const side=sign*12.68
      const X=x+r*side-f*1.73,Z=z-f*side-r*1.73
      stone.block(X,y,Z,4.28,12.29,2.6,0x35343a,yaw)
      for(let i=0;i<8;i++)
        stone.block(X+f*1.28,y-4.88+i*1.39,Z+r*1.28,3.9,.27,.1,0x15151a,yaw)
      const ax=X-8*f,az=Z-8*r
      stone.block(ax,29.1,az,1.28,9.72,1.29,0x847d76,yaw)
      stone.block(ax,34.1,az,1.49,.31,1.57,0xc8b9a5,yaw)
    }
    stone.block(x-.68*f,y,z-.68*r,21.32,10.91,1.3,0x17171d,yaw)
    stone.block(x-.68*f,y+5.58,z-.68*r,21.88,.22,1.8,0x828388,yaw)
    for(let i=0;i<5;i++){
      const offset=(i-2)*4.58
      stone.block(x+r*offset-f*1.8,22.89,z-f*offset-r*1.8,.67,11.9,1.45,0x494448,yaw)
    }
    screens.wall(x+.16*f-10.21*r,z+.16*r+10.21*f,x+.16*f+10.21*r,z+.16*r-10.21*f,y-4.57,9.14,[1.24,1.31,1.46],0,1)
  }
  screens.finish()
  return paint
}

function goalposts(root,stone){
  const poleMaterial=new T.MeshStandardMaterial({color:0xffcd11,emissive:0xffc111,
    emissiveIntensity:.43,roughness:.38,metalness:.18})
  const [ctx,pad]=surface(512,512)
  ctx.fillStyle='#991437';ctx.fillRect(0,0,512,512)
  for(const c of [128,384]){
    scriptA(ctx,c,101,136,'#fff')
    ctx.save();ctx.translate(c,321);ctx.rotate(-PI/2)
    type(ctx,'ROLL TIDE',0,0,224,63)
    ctx.restore()
  }
  const padded=new T.MeshStandardMaterial({color:0xffeae5,map:pad,roughness:.6})
  function mesh(geometry,material,x,y,z){
    const object=new T.Mesh(geometry,material)
    object.position.set(x,y,z)
    root.add(object)
    return object
  }
  const crossbar=new T.CylinderGeometry(.077,.077,5.81,20).rotateZ(PI/2)
  const upright=new T.CylinderGeometry(.039,.062,9.144,14)
  const padGeometry=new T.CylinderGeometry(.238,.24,1.99,32)
  for(const s of [-1,1]){
    const z=s*endZone
    const gooseneck=new T.CatmullRomCurve3([[0,.08,56.7],[0,1.91,56.7],[0,2.39,56.62],
      [0,2.76,56.38],[0,2.99,55.95],[0,3.048,55.55],[0,3.048,endZone]]
      .map(([x,y,Z])=>new T.Vector3(x,y,s*Z)))
    mesh(new T.TubeGeometry(gooseneck,27,.099,18),poleMaterial,0,0,0)
    mesh(padGeometry,padded,0,.995,s*56.7).rotation.y=-PI*.5
    mesh(crossbar,poleMaterial,0,3.048,z)
    for(const sign of [-1,1]){
      const x=sign*2.8194
      mesh(upright,poleMaterial,x,7.62,z)
      stone.block(x+.19,12.13,z,.46,.072,.115,0xff5519)
      for(const yds of [50,60])stone.block(sign*(edge+.083),.229,s*yds*yard,.105,.457,.105,0xf35b1a)
    }
  }
}

// The north runout is centred on the uprights. Masonry piers and low
// ramp walls open onto the field. The south wall has continuous suites.
function fieldLevel(root,stone,lights){
  const [ctx,map]=surface(1024,512)
  let seed=278
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  ctx.fillStyle='#896b61';ctx.fillRect(0,0,1024,512)
  for(let row=0;row<32;row++)for(let i=-1;i<=22;i++){
    const x=(i+(row%2)*.5)*48,y=row*16
    const shade=.73+.47*rand()
    ctx.fillStyle='rgb('+floor(115*shade)+','+floor(60*shade)+','+floor(45*shade)+')'
    ctx.fillRect(x,y,46.5,14.42)
    ctx.fillStyle='rgba(39,28,22,.34)'
    ctx.fillRect(x,y,46.5,1.55)
    for(let n=0;n<11;n++)ctx.fillRect(x+rand()*44,y+rand()*12,rand()*7,1)
  }
  map.wrapS=map.wrapT=T.RepeatWrapping
  const brick=batch(root,'Brick ramps and field suites',map,true)
  const [lcd,display]=surface(2048,512)
  const led=batch(root,'Field-level LED and game clocks',display)
  lcd.fillStyle='#98072d';lcd.fillRect(0,0,2048,512)
  lcd.fillStyle='#07080b';lcd.fillRect(0,0,2048,250)
  lettering(lcd,'BAMA',512,124,816,176,'#ff2947')

  lcd.fillStyle='#f8f6ee'
  for(const [x,w] of [[0,64],[964,60],[1024,426],[1622,426]])lcd.fillRect(x,365,w,28)
  lettering(lcd,'CRIMSON TIDE',512,379,866,150,'#fff')
  lcd.strokeStyle='#fff';lcd.lineWidth=12
  lcd.beginPath();lcd.ellipse(1536,379,71,107,0,0,2*PI);lcd.stroke()
  type(lcd,'SEC',1536,379,122,142)
  const move=(sx,sz,t)=>[sx*t,sz*(t<13?65-t*.049:64.363-(t-13)*.2469)]
  const between=(layer,sx,sz,i,j,y,h,color,offset=0,u=0,v=1,low=0,high=1)=>{
    const [x,z]=move(sx,sz,i),[a,b]=move(sx,sz,j)
    const forward=sx*sz<0
    layer.wall(x,z-offset*sz,a,b-offset*sz,y,h,color,forward?u:v,forward?v:u,low,high)
  }
  for(const sz of signs)for(const sx of signs){
    for(const [i,j] of [[sz===north?3.2:0,13],[13,25]]){
      between(brick,sx,sz,i,j,0,5.9,0xffffff,0,0,(j-i)/4.28,0,2.48)
      between(stone,sx,sz,i,j,5.7,.19,0xd8cec0,.07)
      between(stone,sx,sz,i,j,5.43,.27,0x3b3739,.04)
      between(stone,sx,sz,i,j,1.38,.17,0xbfaa90,.09)
      between(stone,sx,sz,i,j,3.86,.14,0xaea093,.11)
      between(stone,sx,sz,i,j,1.6,2.24,0x232937,.03)
      for(let k=0;k<4;k++){
        const a=mix(i,j,k/4),b=mix(i,j,(k+1)/4)
        between(stone,sx,sz,a+.13,b-.13,1.86,1.87,k%2===0?0x45505c:0x353841,.056)
        between(lights,sx,sz,a+.38,b-.38,3.45,.043,[.82,.58,.29],.076)
        const [x,z]=move(sx,sz,a)
        stone.block(x,2.77,z-.08*sz,.25,2.91,.26,0x372f31)
      }
      between(stone,sx,sz,i,j,4.09,1.22,0x181821,.048)
      between(led,sx,sz,i+.22,j-.22,4.16,1.02,[1.31,1.17,1.14],.11,
        i===13?0:.5,i===13?.5:1,.015,.47)
      // The crimson field padding and white horizontal stripe continue
      // below the glazed rooms across the north and south end zones.
      between(led,sx,sz,i,j,.015,1.42,[.87,.84,.8],.14,
        i===13?.5:0,i===13?1:.5,.01,.477)
      between(stone,sx,sz,i,j,6.77,.042,0x404044,.015)
      for(let x=i;x<j;x+=1.3){
        const [u,v]=move(sx,sz,x)
        stone.block(u,6.28,v,.055,1.02,.055,0x555455)
      }
    }
    // Thick brick wing walls cover the change of rake at the field boxes.
    brick.wall(sx*25,sz*61.4,sx*31.6,sz*68.04,1.63,4.28,0xffffff,0,2.3,0,1.83)
    const signZ=sz*61.03
    stone.block(25.95*sx,4.06,signZ,2.72,2.68,.46,0x161620,-sx*sz*.27)
    between(led,sx,sz,24.95,26.97,3.19,1.84,[2.1,1.68,1.18],.49,.613,.89,.505,.99)
    if(sz===north){
      const x=sx*3.2
      // Taper the short ramps outward at the carpet edge.
      brick.quad([x,0,65.02],[sx*5.1,0,62.06],[sx*5.1,1.14,62.06],[x,3.22,65.02],
        0xffffff,0,1,0,1)
      const a=[x,3.22,65.02],b=[sx*5.1,1.14,62.06]
      stone.quad(a,b,[sx*5.45,1.14,62.06],[sx*3.55,3.22,65.02],0xd2b49e)
      stone.quad([sx*5.45,0,62.06],[sx*3.55,0,65.02],[sx*3.55,3.22,65.02],[sx*5.45,1.14,62.06],0x70372c)
      stone.block(sx*5.26,.56,62.07,.35,1.12,.13,0x744136)
      stone.block(sx*3.54,2.81,64.85,.73,5.65,.65,0x682c2a)
      brick.wall(sx*3.19,64.511,sx*3.86,64.511,0,5.64,0xffffff,0,.16,0,2.48)
      stone.block(sx*3.54,5.62,64.79,.85,.25,.76,0xb8ab98)
      lights.block(sx*3.22,2.32,64.51,.027,4.32,.046,[2.55,.08,.072])
    }
  }
  stone.block(0,5.19,65.21,7.96,1.38,1.16,0x191922)
  led.wall(3.31,64.57,-3.31,64.57,4.53,1.3,[1.88,.87,.82],.003,.498,.515,.999)
  stone.block(0,5.91,67.1,8.38,.21,4.81,0xd0c2b0)
  lights.block(0,4.51,64.6,6.42,.027,.061,[2.1,1.63,1.18])
  led.finish();brick.finish()
  let last=''
  return state=>{
    if(last===state.clock)return
    last=state.clock
    lcd.fillStyle='#040407';lcd.fillRect(1180,0,740,254)
    type(lcd,state.clock,1538,127,502,170,'#ff5746','monospace')
    display.needsUpdate=true
  }
}
function sideline(root,stone,lights){
  const clock=fieldLevel(root,stone,lights)
  for(const s of [-1,1]){
    for(let k=0;k<7;k++){
      const z=(k-3)*8
      stone.block(32*s,.29,z,.61,.095,6,0xbac1c5)
      stone.block(32.36*s,.56,z,.074,.42,6,s===west?0x8b0c23:0xff8200)
      for(const sign of [-1,1]){
        stone.block(32*s,.15,z+sign*2.5,.4,.3,.085,0x252931)
        stone.block(32.4*s,.35,z+sign*2.5,.1,.68,.11,0x17161a)
      }
      if(k%2===0){
        stone.block(31.7*s,.79,z+3.5,1.06,1.58,.84,0x24272f)
        for(let i=-3;i<=3;i++)stone.block(31.16*s,.79+i*.167,z+3.5,.037,.096,.79,0x151617)
      }
    }
  }
  return clock
}
// Reserves turn toward midfield, behind the edge of the visitors' path.
// The uniform and sideline credential geometry shares the structure batch.
function reserves(root,stone,mobile){
  const [ctx,map]=surface(1024,256)
  const jerseys=batch(root,'Sideline jersey numbers',map)
  let seed=34632
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const s of signs){
    const home=s===west
    ctx.fillStyle=home?'#a01436':'#f5efe9'
    ctx.fillRect(0,home?0:128,1024,128)
    for(let i=0;i<16;i++)type(ctx,1+((i*13+36)%96)+'',i*64+32,home?64:192,51,81,home?'#f6f5ed':'#ff8200')
    const count=mobile?68:93
    for(let i=0;i<count;i++){
      const lane=i%2===0
      const z=(i/(count-1)-.5)*52+(rand()-.5)*.31
      const depth=lane?29.65+rand()*.83:33.11+rand()*1.72
      const yaw=atan2(-s*depth,-z*.86)+(rand()-.5)*.51
      const c=cos(yaw),d=sin(yaw)
      const staff=rand()<.16
      const h=(staff?.88:.935)+rand()*.116
      const point=(X,Y,Z)=>[s*depth+c*X+d*Z,h*Y,z+c*Z-d*X]
      const jersey=staff?(rand()<.5?0x262633:home?0x98112e:0xe86904):home?0xa01436:0xf5efe9
      const pants=staff?0xb29e8c:home?0xe9e6da:0xff8200
      const hat=staff?0x201e27:home?0x9e1737:0xfffaf2
      const skin=[0x663f2d,0xb27a56,0x925236,0x613728,0xd59a6d][floor(rand()*5)]
      const n=mobile?5:7
      const loop=(row,i)=>{
        const [x,y,z,w,b]=row,a=(i+.5)*2*PI/n
        return point(x+w*sin(a),y,z+b*cos(a))
      }
      function ring(a,b,color){
        for(let k=0;k<n;k++)stone.quad(loop(a,k),loop(a,k+1),loop(b,k+1),loop(b,k),color)
      }
      for(const q of signs){
        const shift=q*(.13+.046*rand()),splay=rand()*.18-.06
        ring([shift,.03,splay,.083,.148],[shift,.13,splay-.05,.072,.078],0x19181d)
        ring([shift,.13,splay-.05,.061,.069],[q*.119,.56,0,.079,.095],staff?pants:skin)
        ring([q*.119,.55,0,.097,.11],[q*.095,.988,0,.128,.137],pants)
        const abduction=.27+.09*rand()
        ring([q*abduction,.813,.13,.045,.058],[q*.265,1.29,.01,.084,.081],skin)
        ring([q*.265,1.22,.01,.089,.085],[q*.226,1.49,0,.102,.113],jersey)
      }
      ring([0,.94,0,.195,.149],[0,1.46,0,.301,.179],jersey)
      ring([0,1.46,0,.301,.179],[0,1.52,0,.106,.11],jersey)
      ring([0,1.48,.022,.086,.088],[0,1.7,.038,.132,.123],skin)
      ring([0,1.64,.017,.146,.141],[0,1.756,0,.139,.134],hat)
      ring([0,1.756,0,.139,.134],[0,1.811,0,.089,.089],hat)
      ring([0,1.811,0,.089,.089],[0,1.835,0,.001,.001],hat)
      if(staff){
        stone.quad(point(-.117,1.696,.105),point(.117,1.696,.105),
          point(.102,1.695,.224),point(-.102,1.695,.224),hat)
        stone.quad(point(-.051,1.163,.169),point(.051,1.163,.169),
          point(.051,1.29,.179),point(-.051,1.29,.179),0xd4d3ca)
      }else{
        const stripe=home?0xf5f5ea:0xff8200
        const outline=[[1.651,.166],[1.761,.138],[1.818,.093],[1.841,0],[1.818,-.092],[1.761,-.138]]
        for(let j=1;j<outline.length;j++){
          const a=outline[j-1],b=outline[j]
          stone.quad(point(-.017,...a),point(.017,...a),point(.017,...b),point(-.017,...b),stripe)
        }
        for(const t of signs){
          for(const y of [1.544,1.611])
            stone.quad(point(t*.123,y,.065),point(0,y,.204),point(0,y+.012,.204),point(t*.123,y+.012,.065),0x63696e)
          stone.quad(point(t*.097,1.541,.127),point(t*.104,1.544,.111),
            point(t*.129,1.674,.065),point(t*.118,1.674,.077),0x565b61)
        }
        const u=floor(rand()*16)/16
        jerseys.quad(point(-.108,1.09,.168),point(.108,1.09,.168),
          point(.108,1.42,.179),point(-.108,1.42,.179),0xffffff,
          u,u+1/16,home?.5:0,home?1:.5)
      }
      stone.quad(point(-.39,.004,-.24),point(.39,.004,-.24),point(.34,.004,.22),point(-.3,.004,.22),0x24311d)
    }
  }
  jerseys.finish()
}
// North end-zone national championship flags. Year list from UA's
// record book https://rolltide.com/documents/download/2025/7/28/2025_Record_Book.pdf
function flags(root,stone,light){
  const years=[1925,1926,1930,1934,1941,1961,1964,1965,1973,1978,1979,1992,2009,2011,2012,2015,2017,2020]
  const [c,map]=surface(1536,480)
  const cloth=batch(root,'Championship flags',map)
  const pieces=13
  for(let i=0;i<years.length;i++){
    const u=i%6,v=floor(i/6)
    const px=u*256,py=v*160
    c.fillStyle='#a51535';c.fillRect(px,py,256,160)
    scriptA(c,px+128,py+52,85,'#fff8e7')
    type(c,String(years[i]),px+129,py+121,161,45,'#fff9ee')
    const x=(i-8.5)*5.38,z=127.52-.00164*x*x,y=50.1
    stone.block(x,y+2.1,z,.057,6.8,.065,0xa1a09a)
    light.block(x,y+5.56,z,.093,.108,.114,[1.49,.75,.33])
    for(let s=0;s<pieces;s++){
      const a=s/pieces,b=(s+1)/pieces
      cloth.wall(x-a*2.87,z+a*.52,x-b*2.87,z+b*.52,y+3.47,1.78,
        [.51,.48,.51],(u+a)/6,(u+b)/6,(2-v)/3,(3-v)/3)
    }
  }
  const mesh=cloth.finish()
  mesh.geometry.computeBoundingSphere()
  mesh.geometry.boundingSphere.radius+=.7
  const point=mesh.geometry.attributes.position,rest=point.array.slice()
  return t=>{
    for(let i=0;i<years.length;i++){
      const p=i*pieces*4
      const gust=t*4.4+i*.71
      const drift=sin(t*.714+.26*i)
      for(let j=0;j<pieces;j++)for(let edge=0;edge<2;edge++){
        const f=(j+edge)/pieces
        const wave=f*(.34*sin(gust-f*7.2)+.12*sin(gust*1.55-f*13.)+.41*drift)
        for(const k of [p+4*j+edge,p+4*j+3-edge]){
          point.setXYZ(k,rest[k*3]+.065*wave,
            rest[k*3+1]-.29*f+.18*wave,rest[k*3+2]+wave)
        }
      }
    }
    point.needsUpdate=true
  }
}

export function stadium(mobile=false,invalidate=()=>{}){
  const root=new T.Group()
  root.name='Saban Field at Bryant-Denny Stadium'
  let seed=2431
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const stone=batch(root,'Stadium structure',null,true)
  const lights=batch(root,'Field lights')
  pitch(root,mobile)
  const ribbons=buildBowl(root,stone,lights,rand,mobile)
  const scoreboard=cornerDisplays(root,stone)
  const timeDisplays=sideline(root,stone,lights)
  reserves(root,stone,mobile)
  goalposts(root,stone)
  const wind=flags(root,stone,lights)
  const markers=pressLine(root,stone,lights,mobile,batch,surface,type,scriptA)
  stone.finish()
  lights.finish()
  root.userData.update=(t,reduced)=>{
    const now=reduced?12:t
    const state=gameState(now)
    wind(now)
    scoreboard(state)
    ribbons(state)
    timeDisplays(state)
    const clock=driveTime(now)
    markers(state,plays[playIndex(clock)],clock)
  }
  root.userData.update(0,false)
  return root
}
