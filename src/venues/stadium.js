import * as T from 'three'
import { asset } from '../data/asset.js'
import { chapters } from '../data/catalog.mjs'

const { PI,sin,cos,atan2,hypot,abs,max,floor }=Math
const yard=.9144, endZone=60*yard, edge=80*.3048
const tiers=[
  // First step radius, elevation, step depth and rise, number of risers.
  {base:25,h:1.84,d:.76,rise:.385,count:50},
  {base:58,h:24.72,d:.81,rise:.405,count:7},
  {base:59.8,h:33.2,d:.755,rise:.54,count:30}
]

/** A continuous rounded-rectangle plan. Segment boundaries are also aisles.
 * +Z is north. One sector forms each half of the north end so the intake
 * tunnel can remove the front rows locally without cutting the south seats. */
function sectors(r,visit){
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const line=(x,z,u,v,part)=>visit(sx*x,sz*z,sx*u,sz*v,part,sx,sz)
    for(let i=0;i<4;i++)line(10+r,10*i,10+r,10*i+10,i)
    for(let i=0;i<6;i++){
      const a=i*PI/12,b=(i+1)*PI/12
      line(10+r*cos(a),40+r*sin(a),10+r*cos(b),40+r*sin(b),i+4)
    }
    line(10,40+r,0,40+r,10)
  }
}
const isBoard=(tier,part)=>tier===2&&(part===6||part===7)
export function eachSeat(mobile,emit){
  tiers.forEach(({base,h,d,rise,count},tier)=>{
    for(let row=0;row<count;row++){
      const r=base+(row+.5)*d
      sectors(r,(x,z,u,v,part,sx,sz)=>{
        if(isBoard(tier,part))return
        const length=hypot(u-x,v-z)
        const width=mobile?(tier===0?.71:.95):.48
        const n=floor((length-1.06)/width)
        const yaw=atan2(-sx*abs(v-z),-sz*abs(u-x))
        for(let j=0;j<n;j++){
          const k=.5+((j+.5)/n-.5)*(1-1.06/length)
          const X=x+(u-x)*k,Z=z+(v-z)*k
          if(part===10&&sz>0&&tier===0&&row<11&&abs(X)<4.1)continue
          if(((tier===0&&row>17&&row<25)||(tier===2&&row<5))&&part%2===1&&j*width<1.7)continue
          emit(X,h+rise*row,Z,yaw,tier,row)
        }
      })
    }
  })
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
  // Hand-drawn script mark fitted to the painted midfield roundel.
  const glyph=new Path2D('M3 32 Q18 33 26 25 C40 7 60 8 77 -3 Q87 -8 92 -13 C64 15 63 41 61 63 Q74 53 89 55 Q100 53 103 44 Q99 60 79 61 Q68 62 61 68 C58 91 67 105 90 78 L92 82 C70 111 40 108 45 78 C28 82 27 70 12 81 Q12 74 22 70 Q10 64 2 84 C-1 101 23 91 31 73 L35 77 C19 108 -8 108 -6 87 C-5 69 8 67 16 68 C24 64 32 48 43 34 Q55 17 70 10 Q59 16 45 23 Q16 45 3 32 Z M29 65 Q38 72 46 69 Q50 41 64 20 Q45 33 29 65 Z')
  ctx.fill(glyph,'evenodd')
  ctx.restore()
}

// All pitch coordinates are metres, including the 40-foot collegiate hash
// spacing, six-foot limit strip, and the hollow arc of the midfield emblem.
function pitch(root,mobile){
  const size=mobile?1024:2048
  const [ctx,map]=surface(size,size*2)
  const scale=size/72
  ctx.translate(size/2,size);ctx.scale(scale,scale)
  ctx.fillStyle='#45503c';ctx.fillRect(-36,-72,72,144)
  ctx.fillStyle='#538030';ctx.fillRect(-31,-61,62,122)
  const white='#ececdc',red='#9b1234'
  ctx.fillStyle=white;ctx.fillRect(-edge-1.82,-endZone-1.82,2*edge+3.64,2*endZone+3.64)
  for(let i=-10;i<10;i++){
    ctx.fillStyle=(i%2===0?'#6c983b':'#628e34')
    ctx.fillRect(-edge,i*5*yard,edge*2,5*yard+.05)
  }
  for(const s of [-1,1]){
    ctx.fillStyle=red;ctx.fillRect(-edge,(s>0?50:-60)*yard,2*edge,10*yard)
    ctx.save()
    if(s>0)ctx.rotate(PI)
    const label=s>0?'ALABAMA':'CRIMSON TIDE'
    type(ctx,label,0,-55.25*yard,42,6.62,white,'Georgia,serif')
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
      type(ctx,String(5-abs(i)),x-.71,-17.88,1.14,1.93,white)
      type(ctx,'0',x+.71,-17.88,1.14,1.93,white)
      if(!i)continue
      const q=Math.sign(i)
      ctx.beginPath()
      ctx.moveTo(x+q*1.61,-18.7);ctx.lineTo(x+q*2.23,-18.43)
      ctx.lineTo(x+q*1.61,-18.16);ctx.closePath();ctx.fill()
    }
    ctx.fillStyle=white
    for(let i=-45;i<=45;i+=2)ctx.fillRect(i,-27,1.2,.095)
    for(const i of [-25,25]){
      ctx.lineWidth=.19;ctx.strokeStyle=white
      ctx.beginPath();ctx.arc(i*yard,-11.9,2.03,0,2*PI);ctx.stroke()
      type(ctx,'SEC',i*yard,-11.9,3.54,2.14,white)
    }
    ctx.restore()
  }
  ctx.save();ctx.rotate(-PI/2)
  const disk=(r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,PI*2);ctx.fill()}
  disk(6.93,white);disk(6.73,red);disk(6.35,white);disk(4.59,red);disk(4.33,white)
  for(const side of [-1,1]){
    const letters=side<0?'ALABAMA':'CRIMSON TIDE'
    for(let i=0;i<letters.length;i++){
      ctx.save()
      ctx.rotate((i-(letters.length-1)/2)*(side<0?.289:-.218))
      type(ctx,letters[i],0,side*5.44,.88,1.02,red)
      ctx.restore()
    }
  }
  scriptA(ctx,0,.2,6.67,red)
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
      vec2 p=(vMapUv-.5)*vec2(72.,-144.);
      float dist=distance(cameraPosition,vec3(p.x,0.,p.y));
      float grain=sod(p*vec2(133.,76.));
      float tufts=sod(p*vec2(28.,19.));
      float clumps=sod(p*vec2(8.,6.));
      float irregularity=(grain-.5)*(1.-smoothstep(3.,14.,dist))+
        (tufts-.5)*.68*(1.-smoothstep(10.,35.,dist))+.25*(clumps-.5);
      float light=.80+.23*sod(p*.34)+.095*sod(p*.08);
      light*=1.-.51*smoothstep(25.,35.,abs(p.x));
      light*=1.-.55*smoothstep(54.,65.,abs(p.y));
      vec2 q=vec2(p.x,abs(p.y)-56.7);
      light*=1.-.67*(1.-smoothstep(.2,.81,length(q)));
      for(int i=0;i<2;i++){
        float f=i>0?1.:-1.;
        float dz=q.y+.22*abs(q.x);
        light*=1.-.21*(1.-smoothstep(.06,.31,abs(dz)))*(1.-smoothstep(0.,4.,f*q.x))*step(0.,f*q.x);
      }
      diffuseColor.rgb*=light*max(.14,1.+irregularity);
      diffuseColor.rgb+=vec3(.002,.004,.002)*grain;
    `)
  }
  const grassPlane=new T.PlaneGeometry(72,130).rotateX(-PI/2)
  const uv=grassPlane.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,.5+(uv.getY(i)-.5)*130/144)
  const field=new T.Mesh(grassPlane,grass)
  field.name='Saban Field • collegiate markings'
  root.add(field)
}


function suiteWindows(rand){
  const [ctx,map]=surface(1024,128)
  ctx.fillStyle='#181f29';ctx.fillRect(0,0,1024,128)
  for(let col=0;col<8;col++){
    const x=col*128
    const g=ctx.createLinearGradient(0,0,0,128)
    const warm=rand()>.45
    g.addColorStop(0,'#101317')
    g.addColorStop(.27,warm?'#725542':'#1d2d3a')
    g.addColorStop(.68,warm?'#d8a575':'#46555b')
    g.addColorStop(.92,'#16161a')
    ctx.fillStyle=g;ctx.fillRect(x+2,6,123,114)
    ctx.fillStyle=warm?'#ffedb4':'#96acc0'
    for(let i=0;i<3;i++)ctx.fillRect(x+14+i*40,19+rand()*4,13,3)
    for(let i=0;i<10;i++){
      const cx=x+rand()*117,cy=60+rand()*28
      ctx.fillStyle=rand()<.2?'#5c2225':'#242022'
      ctx.fillRect(cx,cy,14,38)
      ctx.beginPath();ctx.arc(cx+7,cy-6,5,0,PI*2);ctx.fill()
    }
    ctx.fillStyle='#1d2025';ctx.fillRect(x+64,0,3,128)
    ctx.fillRect(x,96,128,4)
  }
  map.wrapS=T.RepeatWrapping
  return map
}

function ribbon(label){
  const [ctx,map]=surface(2048,96)
  ctx.fillStyle='#af082d';ctx.fillRect(0,0,2048,96)
  for(let x=0;x<=2048;x+=512){
    scriptA(ctx,x+56,48,70,'#fff6ed')
    type(ctx,label,x+297,48,361,46)
    ctx.fillStyle='#e64152';ctx.fillRect(x+500,5,3,86)
  }
  ctx.fillStyle='#ff6e73';ctx.fillRect(0,0,2048,3);ctx.fillRect(0,92,2048,4)
  map.wrapS=T.RepeatWrapping
  return map
}

function buildBowl(root,stone,light,rand,mobile){
  const windows=batch(root,'Three tiers of suites',suiteWindows(rand))
  const boards=batch(root,'Ribbon display • Roll Tide',ribbon('ROLL TIDE'))
  const belt=batch(root,'Saban Field wall padding',ribbon('ALABAMA'))
  const points=r=>{
    const all=[]
    sectors(r,(x,z,u,v,part,sx,sz)=>all.push({x,z,u,v,part,sx,sz}))
    return all
  }
  const ring=(r,y,h,color,layer=stone,wrap=0,skip=()=>false)=>{
    sectors(r,(x,z,u,v,part,sx,sz)=>{
      if(skip(part,sz))return
      const length=wrap?hypot(x-u,z-v)/wrap:1
      const start=sx*sz>0?0:length
      layer.wall(x,z,u,v,y,h,color,start,length-start)
    })
  }
  // Lower wall stops short at the north tunnel mouth. No invisible end cap.
  for(const [r,y,h,c,m,w] of [
    [25,0,1.88,0x741329,stone,0],[24.92,.08,1.34,0xcca69b,belt,42],
    [24.94,1.46,.33,0xc1b1a2,stone,0],[24.93,1.76,.095,0x393639,stone,0]
  ]){
    ring(r,y,h,c,m,w,(part,sz)=>part===10&&sz>0)
    for(const s of [-1,1])m.wall(s*10,40+r,s*3.2,40+r,y,h,c,s>0?0:.19,s>0?.19:0)
  }
  tiers.forEach(({base,h,d,rise,count},tier)=>{
    let before=points(base)
    for(let row=0;row<count;row++){
      const after=points(base+d*(row+1)),y=h+row*rise
      const cut=tier===0&&row<11
      for(let k=0;k<before.length;k++){
        const {x,z,part,sz,sx}=before[k]
        const {x:X,z:Z}=after[k]
        let {u,v}=before[k],{u:U,v:V}=after[k]
        if(cut&&part===10&&sz>0)u=U=sx*3.8
        if(isBoard(tier,part))continue
        const shade=row%4===0?0x918782:0x766e67
        const step=row%3===0?0x534746:0x423c3b
        stone.quad([x,y,z],[u,y,v],[U,y,V],[X,y,Z],shade)
        stone.wall(X,Z,U,V,y,rise,step)
        const l=.54/hypot(x-u,z-v),L=.54/hypot(X-U,Z-V)
        const a=x+(u-x)*l,b=z+(v-z)*l,A=X+(U-X)*L,B=Z+(V-Z)*L
        const m=x+(X-x)*.45,n=z+(Z-z)*.45
        const M=a+(A-a)*.45,N=b+(B-b)*.45
        const color=0xc3b9ac
        stone.quad([m,y+rise*.5,n],[M,y+rise*.5,N],[A,y+rise*.5,B],[X,y+rise*.5,Z],color)
        if(row%4===0&&!mobile){
          stone.block(x,y+.39,z,.052,.78,.052,0x323135)
        }
        const exit=((tier===0&&row===18)||(tier===2&&row===0))&&part%2===1
        if(exit){
          const ht=tier===0?2.86:2.56
          const c=x+(u-x)*l*4.55,e=z+(v-z)*l*4.55
          stone.wall(x,z,c,e,y,ht,0x17151b)
          stone.wall(x,z,c,e,y+ht,.32,0x857e77)
          light.wall(x,z,c,e,y+ht+.14,.055,[1.5,.89,.51])
        }
      }
      before=after
    }
  })
  // Deep, stepped overhangs and the black aluminum reveals between suites.
  ring(63,21.0,12.4,0x28262a)
  for(const [r,y] of [[62.79,21.7],[62.97,27.42],[62.97,30.27]]){
    ring(r,y,2.31,[1.35,1.25,1.22],windows,30.3)
    ring(r-.1,y-.25,.27,0x9e978e)
    ring(r-.12,y+2.2,.12,0x242833)
    sectors(r-.2,(x,z,u,v)=>{
      const length=hypot(x-u,z-v)
      for(let k=0;k<length;k+=5.08){
        const a=k/length,X=x+(u-x)*a,Z=z+(v-z)*a
        stone.block(X,y+1.16,Z,.35,2.72,.35,0x433c39)
        if(rand()>.41)light.block(X,y+1.9,Z,.16,.09,.16,[3,2.6,1.83])
      }
    })
  }
  for(const [r,y,thick] of [[58,24.1,.66],[59.8,32.3,.95],[82.45,49.2,.57]]){
    const upper=y>30
    const back=points(r+(y>45?.5:5.51))
    let k=0
    sectors(r,(x,z,u,v,part)=>{
      const {x:X,z:Z,u:U,v:V}=back[k++]
      if(upper&&isBoard(2,part))return
      stone.quad([x,y,z],[u,y,v],[U,y,V],[X,y,Z],0x363438)
      stone.wall(x,z,u,v,y,thick,0xc2b6a6)
      stone.wall(x,z,u,v,y-.14,.14,0x443f42)
      stone.wall(x,z,u,v,y+thick,.5,0x696464)
    })
  }
  ring(57.87,23.5,1.12,[2.1,1.44,1.42],boards,49)
  ring(59.67,31.89,1.13,[1.7,1.21,1.18],boards,53,part=>isBoard(2,part))
  ring(82.39,49.77,1.09,0xada49d,stone,0,p=>isBoard(2,p))
  ring(82.44,50.85,.114,0x211e22,stone,0,p=>isBoard(2,p))
  // Stadium lights on trussed steel fascias directly above the last rows.
  const lamps=[]
  sectors(82.7,(x,z,u,v,part,sx,sz)=>{
    if(isBoard(2,part))return
    const yaw=atan2(-sx*abs(v-z),-sz*abs(u-x))
    const length=hypot(u-x,v-z)
    const w=length*.5,dx=(u-x)/length,dz=(v-z)/length
    const px=(x+u)*.5,pz=(z+v)*.5
    const alongSide=part<=4
    if(alongSide) {
      const r=points(87.6).find(p=>p.sx===sx&&p.sz===sz&&p.part===part)
      stone.quad([x,52.69,z],[u,52.69,v],[r.u,53.98,r.v],[r.x,53.98,r.z],0x3e3c3b)
      stone.wall(r.x,r.z,r.u,r.v,49.61,4.37,0x767174)
    }
    for(let i=-w;i<w-.1;i+=2.43){
      stone.block(px+dx*i,51.52,pz+dz*i,.15,2.91,.15,0x5c5653)
    }
    stone.block(px,52.85,pz,length,.2,.25,0x625d59,yaw)
    if(!alongSide&&part!==10&&part!==9)return
    const sets=alongSide?2:1
    for(let j=0;j<sets;j++){
      const offset=sets===1?0:(j-.5)*length*.64
      const X=px+offset*dx,Z=pz+offset*dz
      stone.block(X,53.01,Z,3.68,1.88,1.02,0x34373a,yaw)
      const bx=X+sin(yaw)*.61,bz=Z+cos(yaw)*.61
      for(let i=-2;i<=2;i++)for(const a of [-.38,.38])
        light.wall(bx+dx*(i*.7-.283),bz+dz*(i*.7-.283),bx+dx*(i*.7+.283),bz+dz*(i*.7+.283),
          52.73+a,.53,[10.2,10.46,10.9])
      lamps.push(bx,53.02,bz)
    }
  })
  windows.finish()
  boards.finish();belt.finish()
  return lamps
}


// Four corner LED boards. Each display is 67 × 30 feet. Video stills come
// from David's football portfolio, packed two wide in one dynamic atlas.
function cornerDisplays(root,stone,invalidate){
  const [ctx,map]=surface(2048,512)
  const screens=batch(root,'Corner videoboards',map)
  const films=chapters[1].films,pending=new Set()
  for(let i=0;i<2;i++){
    const x=i*1024
    ctx.fillStyle='#830c29';ctx.fillRect(x,0,1024,512)
    scriptA(ctx,x+902,234,153,'#fff9ee')
    type(ctx,'ROLL TIDE',x+902,384,184,24)
    ctx.fillStyle='#231724';ctx.fillRect(x,454,1024,58)
    type(ctx,'SABAN FIELD',x+164,482,244,27)
    type(ctx,'BRYANT–DENNY STADIUM',x+739,482,500,27)
    type(ctx,'ALABAMA',x+390,224,600,106)
    const img=new Image()
    pending.add(img)
    img.onload=()=>{
      if(!pending.delete(img))return
      ctx.drawImage(img,x,0,790,454)
      map.needsUpdate=true
      invalidate()
    }
    img.onerror=()=>pending.delete(img)
    img.src=asset(films[i?2:0].poster)
  }
  map.addEventListener('dispose',()=>{
    for(const img of pending)img.onload=img.onerror=null
    pending.clear()
  })
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=sx*50,z=sz*80,y=28.15
    const yaw=atan2(-sx,-sz),f=sin(yaw),r=cos(yaw)
    // The upper decks terminate either side of each board. Stepped
    // masonry piers and glazed return walls leave the corners open to sky.
    stone.block(x-2.7*f,28.3,z-2.7*r,31.2,13.6,2.65,0x26232b,yaw)
    stone.block(x-2.7*f,35.25,z-2.7*r,31.2,.38,2.72,0xa89d96,yaw)
    for(const sign of [-1,1]){
      const side=sign*13.11
      const X=x+r*side-f*1.73,Z=z-f*side-r*1.73
      stone.block(X,29.2,Z,4.1,15.6,2.8,0x764837,yaw)
      stone.block(X,37.18,Z,4.37,.46,3,0xc2b59f,yaw)
      for(let i=0;i<3;i++){
        stone.block(X+f*1.39,25.1+i*3.27,Z+r*1.39,2.74,2.23,.18,0x28262a,yaw)
        stone.block(X+f*1.44,26.45+i*3.27,Z+r*1.44,3.41,.28,.27,0xa99a83,yaw)
      }
      stone.block(X,39.6,Z,.09,4.6,.09,0xf1dfc7)
      stone.block(X+r*1.17,41.2,Z-f*1.17,2.35,1.19,.055,0xb91834,yaw)
      for(let i=0;i<4;i++){
        const u=sign*(16.1+i*1.97)
        const a=x+r*u-f*(5+i*6),b=z-f*u-r*(5+i*6)
        stone.block(a,31.3+2.1*i,b,1.41,10+i*3.51,6.8,0x504340,yaw)
        stone.block(a,36.38+3.85*i,b,1.75,.33,6.92,0xb2a49a,yaw)
      }
    }
    stone.block(x-.68*f,y,z-.68*r,21.32,10.91,1.3,0x17171d,yaw)
    stone.block(x-.68*f,y+5.58,z-.68*r,21.88,.22,1.8,0x828388,yaw)
    for(let i=0;i<5;i++){
      const offset=(i-2)*4.58
      stone.block(x+r*offset-f*1.8,26.6,z-f*offset-r*1.8,.67,11.9,1.45,0x494448,yaw)
    }
    const col=sx*sz===1?0:.5
    screens.wall(x-10.21*r,z+10.21*f,x+10.21*r,z-10.21*f,y-5.09,10.18,[1.57,1.61,1.7],col,col+.5)
  }
  screens.finish()
}

function goalposts(root,stone){
  const poleMaterial=new T.MeshStandardMaterial({color:0xffcd11,emissive:0xffc111,
    emissiveIntensity:.43,roughness:.38,metalness:.18})
  const [ctx,pad]=surface(512,512)
  ctx.fillStyle='#991437';ctx.fillRect(0,0,512,512)
  for(const c of [128,384]){
    scriptA(ctx,c,101,136,'#fff')
    ctx.save();ctx.translate(c,321);ctx.rotate(-PI/2)
    type(ctx,'ALABAMA',0,0,224,63)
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

function sideline(root,stone,lights){
  const [ctx,map]=surface(1024,128)
  ctx.fillStyle='#7b0a23';ctx.fillRect(0,0,1024,128)
  type(ctx,'CRIMSON TIDE',512,67,712,72)
  scriptA(ctx,79,65,76,'#fff');scriptA(ctx,945,65,76,'#fff')
  const plaques=batch(root,'Field tunnel signage',map)
  plaques.wall(4.1,64.681,-4.1,64.681,4.56,1.06,[1.67,1.56,1.52])
  plaques.wall(-6, -64.8,6,-64.8,1.82,1.6,[1.39,1.29,1.25])
  for(const s of [-1,1]){
    stone.block(s*3.55,2.8,64.95,.7,5.6,.48,0x78112c)
    stone.block(s*3.92,2.94,65,.15,5.89,.56,0xbab0a4)
    lights.block(s*3.22,2.33,64.7,.018,4.42,.09,[2.2,.12,.11])
    for(let k=0;k<7;k++){
      const z=(k-3)*8
      stone.block(32*s,.29,z,.61,.095,6,0xbac1c5)
      stone.block(32.36*s,.56,z,.074,.42,6,0x8b0c23)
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
  stone.block(0,5.13,65.72,8.22,1.24,2.02,0x32191c)
  stone.block(0,5.71,70,7.58,.24,9.8,0x414046)
  lights.block(0,4.52,64.71,6.4,.036,.061,[2.1,1.63,1.18])
  plaques.finish()
}

function glare(root,positions){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{pixels:{value:1000}},
    vertexShader:`
      uniform float pixels;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(pixels*19./max(1.,-p.z),1.,220.);
      }`,
    fragmentShader:`
      void main(){
        vec2 r=gl_PointCoord-.5;
        float d=length(r);
        float halo=pow(max(0.,1.-d*2.),4.);
        float flare=exp(-80.*abs(r.y))*max(0.,1.-abs(r.x)*2.);
        gl_FragColor=vec4(.62,.77,1.,.39*halo+.3*flare);
      }`
  })
  const points=new T.Points(g,m)
  points.name='Stadium floodlight bloom'
  const dims=new T.Vector2()
  points.onBeforeRender=r=>{m.uniforms.pixels.value=r.getDrawingBufferSize(dims).y}
  root.add(points)
}

export function stadium(mobile=false,invalidate=()=>{}){
  const root=new T.Group()
  root.name='Saban Field at Bryant-Denny Stadium'
  let seed=2431
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const stone=batch(root,'Stadium structure',null,true)
  const lights=batch(root,'Field lights')
  pitch(root,mobile)
  const lamps=buildBowl(root,stone,lights,rand,mobile)
  cornerDisplays(root,stone,invalidate)
  sideline(root,stone,lights)
  goalposts(root,stone)
  stone.finish()
  lights.finish()
  glare(root,lamps)
  return root
}

