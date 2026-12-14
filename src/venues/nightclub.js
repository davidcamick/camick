import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { asset } from '../data/asset'
import { concrete } from '../studio/materials'
import { ledWalls, lightShow, jets } from './clubFX'

const { PI, sin, cos }=Math
const Y=new T.Vector3(0,1,0)
const makeColor=value=>Array.isArray(value)?new T.Color(...value):new T.Color(value)
const ivory=[3.2,2.76,2.09],red=[3.7,.015,.057],blue=[.023,1.4,3.4],teal=[.1,2.6,1.44]
const steel=0x626270, carbon=0x25242d, dark=0x0c0c13
const sideTone=s=>s<0?red:blue
function mesh(parent,geometry,material){
  const m=new T.Mesh(geometry,material)
  parent.add(m)
  return m
}

// Collapse stationary rigging and control surface parts to two draws per zone.
function fabrication(parent,mat,lit){
  const parts=[[],[]]
  function put(g,color,x,y,z,q){
    if(q)g.applyQuaternion(q)
    g.translate(x,y,z)
    const c=makeColor(color)
    const colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3){colors[i]=c.r;colors[i+1]=c.g;colors[i+2]=c.b}
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts[Array.isArray(color)?1:0].push(g)
  }
  const box=(color,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>{
    const shape=new T.BoxGeometry(w,h,d)
    if(rx||ry||rz)shape.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)))
    put(shape,color,x,y,z)
  }
  const ball=(c,x,y,z,w,h,d)=>put(new T.SphereGeometry(1,15,11).scale(w,h,d),c,x,y,z)
  const tube=(color,a,b,r,r2=r,n=8)=>{
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const g=new T.CylinderGeometry(r2,r,dir.length(),n)
    const q=new T.Quaternion().setFromUnitVectors(Y,dir.normalize())
    put(g,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,q)
  }
  const finish=()=>{
    for(let i=0;i<2;i++){
      if(!parts[i].length)continue
      mesh(parent,mergeGeometries(parts[i]),i?lit:mat)
      parts[i].forEach(g=>g.dispose())
      parts[i]=[]
    }
  }
  return {put,box,ball,tube,finish}
}

// Printed wayfinding, backlit project monitor and exit plates. The monitor
// loads frames from the actual event edits embedded in the portable build.
function sign(parent,x,y,z,yaw,w,h,title,kicker='',color='#e6edf7',preview='',invalidate){
  const surface=document.createElement('canvas')
  surface.width=preview?1024:768
  surface.height=Math.round(surface.width*h/w)
  const ctx=surface.getContext('2d')
  const tex=new T.CanvasTexture(surface)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const {width:W,height:H}=surface
  function paint(image){
    ctx.fillStyle='#10101a';ctx.fillRect(0,0,W,H)
    if(image){
      ctx.drawImage(image,0,0,W,H)
      const grad=ctx.createLinearGradient(0,H*.3,0,H)
      grad.addColorStop(0,'#06060d00');grad.addColorStop(1,'#050613ee')
      ctx.fillStyle=grad;ctx.fillRect(0,0,W,H)
    }
    const top=preview ? .82 : kicker ? .61 : .50
    ctx.textAlign=preview?'left':'center'
    ctx.textBaseline='middle'
    ctx.fillStyle=color
    ctx.font='900 '+H*(preview ? .149 : kicker ? .49 : .59)+'px Arial'
    ctx.fillText(title,preview?W*.055:W*.5,top*H,W*.89)
    if(kicker){
      ctx.font='bold '+H*(preview ? .044 : .111)+'px monospace'
      ctx.fillStyle='#ffc6be'
      ctx.fillText(kicker,preview?W*.06:W*.5,(preview ? .63 : .20)*H,W*.91)
    }
    if(preview){
      ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.beginPath();ctx.arc(W*.89,H*.8,H*.071,0,PI*2);ctx.stroke()
      ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(W*.88,H*.77);ctx.lineTo(W*.906,H*.8);ctx.lineTo(W*.88,H*.83);ctx.fill()
    }
    tex.needsUpdate=true
  }
  paint()
  if(preview){
    const picture=new Image()
    picture.onload=()=>{paint(picture);invalidate?.()}
    tex.addEventListener('dispose',()=>{picture.onload=null})
    picture.src=asset('/assets/portfolio/'+preview+'-sm.webp')
  }
  const m=mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,color:new T.Color(1.26,1.26,1.26)}))
  if(preview)m.userData.film=preview
  m.rotation.y=yaw;m.position.set(x,y,z)
}

function corridor(group,kit,invalidate){
  const {box,tube}=kit
  // Service corridor. Cases and cable looms live in recessed loading bays.
  box(0x31313a,0,-.09,21,5.5,.18,18)
  box(carbon,0,4.06,21,5.5,.12,18)
  box(carbon,0,2,30.1,5.5,4,.2)
  for(const s of [-1,1]){
    box(0x545363,s*.599,1.35,29.93,1.17,2.7,.13)
    box(steel,s*.59,1.07,29.843,1.08,.101,.061)
    box(teal,s*1.22,1.36,29.8,.031,2.72,.035)
    box(steel,s*2.38,.12,21,.06,.24,18)
    box(sideTone(s),s*2.335,.24,21,.025,.026,18)
    for(let i=0;i<4;i++){
      const x=s*(1.21+i*.25)
      tube(i===1?0x80302e:steel,[x,3.66,12],[x,3.66,30],i===0?.12:.052)
    }
    for(let i=0;i<9;i++){
      const z=13+i*2
      box(steel,s*2.36,1.93,z,.055,3.86,.053)
      box(0x515161,s*1.55,3.48,z,1.15,.04,.069)
      box(steel,s*1,3.74,z,.04,.56,.04)
      if((z<18||z>21)&&i%2===0)box(sideTone(s),s*2.3,1.63,z,.036,2.78,.054)
      box(0xd6b550,s*2.12,.003,z,.064,.004,1.97)
    }
    for(let i=0;i<8;i++)box(0xe3cc7a,s*(.23+.36*i),.005,12.33,.17,.009,.5,0,-.6)
  }
  const cover=new T.MeshStandardMaterial({color:0x79798a,roughness:1,...concrete()})
  for(const [x,z,d] of [[2.5,21,18],[-2.5,13.75,3.5],[-2.5,20.75,3.5],[-2.5,28,4],[-3.99,21,18]]){
    const g=new T.BoxGeometry(.24,4,d)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*d/3,uv.getY(i)*4/3)
    mesh(group,g,cover).position.set(x,2,z)
  }
  for(const z of [15.5,19,22.5,26]){
    box(steel,-3.04,1.9,z,1.32,3.8,.14)
    box(0x2c2731,-2.78,3.21,z,1.37,.17,.18)
  }
  for(const z of [16.56,17.96,23.45,24.91])for(let j=0;j<(z>24?3:2);j++){
    const y=.53+.84*j
    box(carbon,-3.01,y,z,1.08,.802,1.34)
    for(const side of [-1,1]){
      box(steel,-3.01,y+.393*side,z,1.11,.039,1.38)
      box(steel,-2.44,y,z+side*.66,.05,.79,.043)
      box(steel,-2.435,y+.17,z+side*.41,.052,.126,.088)
      box(0x101018,-2.42,y-.04,z+side*.39,.025,.15,.267)
      box(steel,-2.398,y-.017,z+side*.39,.03,.038,.209)
      if(j===0)tube(dark,[-2.67,.073,z+side*.54],[-2.56,.073,z+side*.54],.074)
    }
    box(steel,-2.46,y+.18,z,.046,.036,1.33)
    box(j===1?0xffbd36:0x7bdcfb,-2.443,y-.19,z,.067,.059,.341,0,0,.04)
  }
  for(let z=13;z<30;z+=2.9){
    box(steel,0,3.88,z,2.3,.19,.27)
    box(z===13?red:ivory,0,3.776,z,2.17,.033,.215)
  }
  box(dark,2.345,1.65,19.5,.09,1.89,3.26)
  sign(group,2.292,1.65,19.5,-PI/2,3.1,1.743,'Live & events','02   /   NIGHTLIFE    +    PERFORMANCE    •    07 FILMS','#fff','villa-vlog-dimes',invalidate)
  sign(group,2.366,1.63,25,-PI/2,2.1,.92,'ARTIST ACCESS','STAGE   01     /     CREW ONLY')
  sign(group,-2.356,1.59,20.36,PI/2,1.27,.65,'STAGE  →','HOUSE LEFT')
  sign(group,0,1.93,29.851,PI,1.71,.44,'STUDIO')
  sign(group,0,2.99,29.88,PI,.79,.25,'EXIT','','#80ffd9')
  box(carbon,0,3.42,12.16,4.81,1.19,.39)
  box(red,0,2.807,12.33,4.81,.039,.068)
  sign(group,0,3.34,12.37,2*PI,3.03,.57,'MAIN STAGE','','#ffd7c9')
  for(const s of [-1,1])box(red,s*2.35,1.404,12.24,.042,2.81,.043)
  kit.finish()
}

// Steel theatre rig, speaker arrays, evacuated photographer pit, dais and
// balcony fascia. Tube sections use rectangular webs for the distant spans.
function room(group,kit){
  const {box,tube}=kit
  box(0x17121e,0,-1.91,-17.5,48,.32,59)
  box(0x111119,0,15.31,-17.5,48,.5,59)
  box(0x251a27,0,6.72,-47.2,48,16.96,.4)
  box(carbon,0,-.985,5.38,23,1.97,13.26)
  box(steel,0,-.12,-1.262,23,.24,.05)
  box(0x252539,0,6.19,12,48,5.93,.16)
  box(dark,0,12.22,12,48,6.1,.16)
  for(const s of [-1,1]){
    const c=sideTone(s)
    box(0x2a2231,s*13.22,1.6,12,21.56,3.21,.16)
    box(0x241629,s*24.2,6.72,-17.5,.4,16.96,59)
    box(0x14101d,s*21.25,3.75,-21.68,5.54,1.3,38.54)
    box(c,s*18.43,4.19,-21.68,.044,.059,38.54)
    box(c,s*18.43,3.18,-21.68,.044,.046,38.54)
    box(steel,s*18.59,5.44,-21.68,.055,.053,38.54)
    for(let i=0;i<=38;i++){
      box(steel,s*18.59,4.92,-2.54-i,.035,1.06,.037)
      box(i%4===0?ivory:c,s*18.42,3.67,-2.54-i,.085,.69,.067)
    }
    // Curved line arrays, flying points and downstage wedges
    for(let i=0;i<13;i++){
      const angle=i*.043
      const x=s*10.93,y=10.12-7.82*sin(angle),z=-.72-7.82*(1-cos(angle))
      box(carbon,x,y,z,1.28,.32,1.02,angle)
      box(steel,x,y+.133,z,1.29,.021,1.038,angle)
      box(0x18161d,x,y,z-.45,1.21,.30,.155,angle)
      box(c,x-s*.62,y-.03,z,.054,.055,.151)
    }
    for(const dx of [-.41,.41])tube(steel,[s*10.93+dx,10.29,-.75],[s*10.93+dx,15,-.75],.022)
    for(let z=0;z<12;z+=2){
      box(0x1c1a23,s*10.92,.69,z,1.22,1.38,1.92)
      box(steel,s*10.31,1.24,z,.055,.045,1.97)
      box(c,s*10.235,.047,z,.039,.024,1.97)
    }
    for(const x of [2.9,6.91,9.5]){
      box(dark,s*x,.086,-1.06,.24,.172,.34)
      tube(steel,[s*x,.145,-1.06],[s*x,.23,-1.06],.076,.046,16)
      box(c,s*x,.087,-.883,.094,.03,.012)
    }
    for(let i=0;i<6;i++){
      const x=s*(.75+1.83*i)
      box(carbon,x,.093,-1.025,.69,.184,.36,-.09)
      box(i%2?c:ivory,x,.171,-.91,.51,.044,.14,-.15)
    }
    for(let i=0;i<5;i++){
      const z=3-i*9.85
      box(steel,s*22.64,8,z,1.56,15.,.62)
      box(c,s*22.,11.5,z,.49,6.7,.06)
    }
  }
  box(carbon,0,3.74,-43.75,48,1.32,6.5)
  box(steel,0,5.46,-40.6,37,.052,.052)
  for(let i=-18;i<=18;i++)box(steel,i,4.95,-40.6,.044,1.05,.044)
  for(const y of [3.18,4.17])box([1.27,.42,.89],0,y,-40.44,39.1,.091,.084)
  box(steel,0,-1.24,-2.94,35.77,1.02,.085)
  box(carbon,0,-1.23,-2.87,35.8,.91,.094)
  box(steel,0,-.64,-2.925,35.82,.07,.069)
  for(let i=-17;i<18;i++)box(0x464859,i,-1.184,-2.8,.045,1.13,.05)
  for(const z of [3.68,.45,-8,-17,-26,-34.1,-40.54]){
    const y=z>0?8.9:z< -40?7.8:11.8
    for(const dy of [-.22,.22])for(const dz of [-.22,.22])box(steel,0,y+dy,z+dz,39,.075,.075)
    for(let i=-19;i<=19;i++){
      box(steel,i,y,z+.22,.047,1.13,.047,0,0,i%2?.428*PI:-.428*PI)
      if(i%3===0){
        box(steel,i,y+(15-y)*.5,z,.026,15-y,.026)
        box(i%6===0?ivory:sideTone(i),i,y-.277,z+.26,.81,.085,.079)
      }
    }
  }
  for(const s of [-1,1])box(steel,16.9*s,11.23,-18,.41,.51,45)
  kit.finish()
}

// Two players, a four-channel mixer, cue rings, faders and foldback monitors.
function consoleRig(group,kit){
  const {box,tube}=kit
  const z=1.27
  box(0x282930,0,.51,z,3.91,1.02,1.24)
  box(steel,0,.977,z,3.976,.044,1.31)
  box(steel,0,.074,z,3.976,.044,1.31)
  for(let i=-6;i<=6;i++)box(i%3===0?steel:dark,i*.31,.501,z+.63,.037,.9,.026)
  for(const s of [-1,1]){
    const x=s*.674
    box(dark,x,1.085,z,.71,.133,.811)
    tube(carbon,[x,1.15,z+.089],[x,1.201,z+.089],.207,.198,36)
    tube(sideTone(s),[x,1.20,z+.089],[x,1.208,z+.089],.189,.189,36)
    tube(steel,[x,1.207,z+.089],[x,1.212,z+.089],.175,.175,36)
    tube(dark,[x,1.212,z+.089],[x,1.216,z+.089],.145,.145,36)
    tube(teal,[x,1.216,z+.089],[x,1.217,z+.089],.05,.05,19)
    box(carbon,x,1.23,.955,.431,.297,.068,-.68)
    box([.011,.124,.33],x,1.236,.989,.401,.25,.029,-.68)
    for(let i=0;i<24;i++){
      const amplitude=.038*(1+sin(i*2.7)+.051*i)
      box(i%4?blue:ivory,x+(i-12)*.015,1.24,1.02,.012,.012+amplitude,.005,-.68)
    }
    for(let i=0;i<8;i++)box([red,blue,teal,ivory][i%4],x-.23+i*.067,1.159,z+.366,.05,.019,.038)
    for(let i=0;i<5;i++)tube(steel,[x+.28,1.155,z-.237+i*.085],[x+.28,1.194,z-.237+i*.085],.023)
    box(steel,s*1.69,1.318,z-.074,.048,.671,.063)
    box(dark,s*1.69,1.63,z-.074,.435,.606,.424,0,-s*.7)
    const a=sin(-s*.7),b=cos(.7)
    for(const [height,r] of [[1.544,.148],[1.81,.064]]){
      const pt=d=>[s*1.69+a*d,height,z-.074+b*d]
      tube(steel,pt(.213),pt(.224),r,r,24)
      tube(dark,pt(.224),pt(.239),r*.91,r*.87,24)
      tube(carbon,pt(.239),pt(.25),r*.34,r*.29,24)
    }
    // Braided black cables make soft loops down to stage boxes.
    for(let j=0;j<3;j++){
      const a=s*(1.19+j*.049),k=j*.062
      const path=new T.CatmullRomCurve3([
        new T.Vector3(a,1.03,1.52),new T.Vector3(a+s*.14,1.131+k,1.84),
        new T.Vector3(a+s*.17,.86,1.969+k),new T.Vector3(a-.16,.357+k,1.991+k),
        new T.Vector3(a-.27,.4+k,1.958),new T.Vector3(a-.26,.62,1.892)
      ])
      kit.put(new T.TubeGeometry(path,28,.009,6,false),j===1?0x892839:dark,0,0,0)
    }
  }
  box(carbon,0,1.093,z,.55,.146,.84)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.124
    for(let j=0;j<5;j++)tube(steel,[x,1.162,z-.311+j*.079],[x,1.219,z-.311+j*.079],.021,.019)
    for(let j=0;j<11;j++)box(j<8?teal:red,x+.038,1.17,z-.26+j*.022,.014,.015,.014)
    box(dark,x,1.168,z+.197,.023,.013,.259)
    box(0xaca9ad,x,1.191,z+.222+.081*sin(i*7.),.076,.031,.05)
  }
  kit.finish()
}

function performer(parent,mat,lit){
  const root=new T.Group()
  root.position.set(.014,0,2.247)
  parent.add(root)
  const {tube,ball,finish}=fabrication(root,mat,lit)
  const skin=0xbd7852, fabric=0x252735
  const trunk=new T.Group()
  trunk.position.y=.923
  root.add(trunk)
  const torso=fabrication(trunk,mat,lit)
  torso.tube(fabric,[0,-.103,0],[0,.495,-.055],.197,.221,23)
  torso.ball(fabric,0,.47,-.052,.262,.112,.156)
  torso.tube(skin,[0,.51,-.047],[0,.621,-.057],.076,.071,16)
  torso.finish()
  const head=new T.Group()
  head.position.set(0,.702,-.071)
  trunk.add(head)
  const h=fabrication(head,mat,lit)
  h.ball(skin,0,0,0,.099,.133,.107)
  h.ball(skin,0,-.048,-.018,.082,.084,.093)
  h.ball(0x8c4e36,0,-.014,-.104,.017,.028,.023)
  h.ball(0x33221e,0,.044,.021,.106,.101,.099)
  h.ball(dark,0,.091,.003,.119,.095,.121)
  h.ball(fabric,0,.054,-.117,.104,.013,.089)
  h.box(dark,0,.008,-.093,.18,.041,.021)
  h.tube(0x65372b,[-.026,-.074,-.106],[.026,-.074,-.106],.004)
  const arms=[]
  for(const s of [-1,1]){
    h.tube(dark,[s*.108,.003,0],[s*.145,.003,0],.065,.069,23)
    h.tube(steel,[s*.146,.003,0],[s*.153,.003,0],.058,.055,23)
    h.tube(dark,[s*.154,.003,0],[s*.165,.003,0],.049,.045,23)
    h.tube(steel,[s*.134,.024,0],[s*.118,.133,0],.012)
    h.tube(steel,[s*.118,.133,0],[s*.054,.192,0],.012)
    tube(0x24212b,[s*.163,.074,s*.07],[s*.11,.934,0],.077,.119,16)
    ball(0x24212b,s*.164,.069,s*.073-.04,.083,.067,.143)
    ball(0xd1cace,s*.164,.031,s*.073-.04,.085,.027,.152)
    const arm=new T.Group(),elbow=new T.Group()
    arm.position.set(s*.213,.452,-.064)
    trunk.add(arm);arm.add(elbow)
    const upper=fabrication(arm,mat,lit),lower=fabrication(elbow,mat,lit)
    upper.ball(fabric,0,0,0,.091,.092,.082)
    upper.tube(fabric,[0,0,0],[0,-.246,0],.091,.069,16)
    upper.tube(skin,[0,-.237,0],[0,-.332,0],.058,.05,16)
    elbow.position.y=-.33
    lower.ball(skin,0,0,0,.053,.051,.052)
    lower.tube(skin,[0,0,0],[0,-.312,0],.051,.033,16)
    lower.tube(dark,[0,-.25,0],[0,-.274,0],.041,.04,16)
    lower.ball(skin,0,-.352,0,.043,.075,.025)
    for(let i=0;i<4;i++)lower.tube(skin,[(i-1.5)*.018,-.397,0],[(i-1.5)*.019,-.457,.018],.009,.006)
    lower.ball(skin,.039*s,-.342,.007,.017,.044,.016)
    upper.finish();lower.finish()
    arms.push({arm,elbow,s})
  }
  h.tube(steel,[-.055,.192,0],[.055,.192,0],.011)
  h.finish();finish()
  return beat=>{
    const bounce=cos(beat*2*PI)
    const lift=1-T.MathUtils.smoothstep(beat%16,2,6)+T.MathUtils.smoothstep(beat%16,13,16)
    trunk.rotation.x=-.15+.036*bounce
    trunk.rotation.z=.041*sin(beat*PI*.5)
    trunk.position.y=.919+.011*bounce
    head.rotation.set(-.091+.087*bounce,.35*sin(beat*.76),.03*bounce)
    for(const {s,arm,elbow} of arms){
      const up=s<0?0:lift
      arm.rotation.set(.51+up*2.09+.057*bounce,0,s*(.23+up*.51))
      elbow.rotation.set(1.08-up*.65,.13*sin(beat),-.36*s)
    }
  }
}

export function nightclub(mobile=false,invalidate){
  const group=new T.Group()
  group.name='Live • backstage to main stage'
  const uniforms={beat:{value:0}}
  const body=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.21})
  body.onBeforeCompile=shader=>{
    shader.uniforms.clubBeat=uniforms.beat
    shader.fragmentShader='uniform float clubBeat;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 wp = cameraPosition - (vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 wn = inverseTransformDirection(normal,viewMatrix);
      float edge = pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),3.);
      vec3 ink=mix(vec3(1.,.02,.08),vec3(.017,.34,1.),smoothstep(-1.,1.,wp.x));
      float pulse=.62+.38*pow(1.-fract(clubBeat),3.);
      float spill=0.;
      if(wp.z>12.) {
        float d=length(vec2(abs(wp.x)-2.34,wp.y-.23));
        spill=exp(-d*2.)*.38+exp(-abs(wp.z-12.)*.9)*.11;
        if(wn.y>.9)spill+=.06*exp(-pow(abs(abs(wp.x)-1.43),2.));
        outgoingLight+=diffuseColor.rgb*vec3(.23,.2,.27);
      }else{
        float proximity=abs(wp.z+1.)+.22*abs(wp.x);
        spill=.036*exp(-proximity*.29);
        if(wn.y>.9&&abs(wp.y)<.02)spill+=.062*pow(.5+.5*sin(wp.x*3.14+cos(wp.z*.72)*.4),5.);
      }
      outgoingLight+=ink*(spill+.094*edge)*pulse;
      #include <opaque_fragment>
    `)
  }
  const lit=new T.MeshBasicMaterial({vertexColors:true})
  const kit=fabrication(group,body,lit)
  corridor(group,kit,invalidate)
  room(group,kit)
  consoleRig(group,kit)
  const perform=performer(group,body,lit)
  ledWalls(group,uniforms)
  lightShow(group,uniforms,([x,y,z],s)=>{
    kit.box(dark,x,y+.241,z,.417,.31,.414)
    kit.box(steel,x,y+.385,z,.072,.31,.072)
    kit.tube(carbon,[x,y+.256,z],[x,y,z],.172,.143,12)
    kit.tube(sideTone(s),[x,y,z],[x,y-.013,z],.101,.099,12)
  },mobile)
  kit.finish()
  jets(group,uniforms,mobile)
  function light(x,y,z,c,intensity,radius){
    const node=new T.PointLight(c,intensity,radius,2)
    node.position.set(x,y,z)
    group.add(node)
    return node
  }
  const left=light(-2.43,3.52,1.42,0xff3256,36,9)
  const right=light(2.75,2.91,.41,0x3aaeff,41,10)
  light(.05,2.61,3.44,0xffd2c3,3.7,4)
  light(0,3.29,20,0xa6b8ff,15,11)
  light(0,2.42,14.91,0xff2558,11,8)
  group.userData.update=(t,reduced)=>{
    const b=reduced?2.67:t*128/60
    uniforms.beat.value=b
    perform(b)
    const pulse=(1-b%1)**3
    left.intensity=33+9*pulse+7*sin(b*.48)
    right.intensity=36+12*pulse-10*sin(b*.48)
  }
  group.userData.update(0,false)
  return group
}
