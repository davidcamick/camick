import * as T from 'three'
import { chapters, padded } from '../data/catalog.mjs'
import { filmScreen } from '../world/filmScreen.js'
import { workshop, collection } from './museumCollection.js'
import { polishedFloor } from './museumSurfaces.js'
import { exhibits, filmWalls } from './museumPath.mjs'

const {PI,cos,sin}=Math
const signs=[-1,1]
const films=new Map(chapters[3].films.map(f=>[f.id,f]))

function architecture(kit){
  const {box,tube,pose,text,black,iron,bronze,gold,ebony,stone,warm,dim,burgundy}=kit
  // An indirectly lit barrel ceiling follows the passage. Brass reveals,
  // stepped coves and stone piers divide it into the three film bays.
  box(black,[0,4.248,9.75],[6.99,.10,19.59])
  for(const s of signs){
    box(stone,[3.468*s,2.1,9.75],[.136,4.2,19.5])
    box(ebony,[3.355*s,.139,9.75],[.1,.278,19.5])
    box(bronze,[3.348*s,.278,9.75],[.095,.02,19.5])
    box(dim,[3.299*s,.115,9.75],[.014,.024,19.5])
    box(black,[3.2*s,3.908,9.75],[.45,.63,19.5])
    box(gold,[3.132*s,3.593,9.75],[.254,.025,19.5])
    box(warm,[2.99*s,3.703,9.75],[.054,.079,19.5])
    for(let l=0;l<4;l++){
      const dx=2.87-.24*l
      box(l%2?black:ebony,[s*dx,3.894+.088*l,9.75],[.24,.37,19.5])
      box(bronze,[s*(dx-.119),3.721+.088*l,9.75],[.017,.031,19.5])
    }
    box(dim,[s*1.93,4,9.75],[.047,.045,19.5])
    for(let j=0;j<15;j++)box(iron,[s*(.06+.123*j),4.179,9.75],[.062,.1,19.5])
    for(const z of [1.05,5.6,11.6,17.6]){
      pose([3.4*s,0,z],-s*PI/2,()=>{
        box(ebony,[0,1.84,.082],[.56,3.68,.19])
        for(const d of signs){
          box(bronze,[d*.266,1.8,.18],[.027,3.6,.045])
          box(black,[d*.352,1.8,.029],[.063,3.6,.063])
          for(let i=0;i<4;i++)box(iron,[d*(.122+i*.037),1.8,.18],[.017,3.6,.03])
        }
        // Fluted glass sconces and the connecting yoke.
        box(bronze,[0,1.91,.242],[.082,1.17,.126])
        for(const d of signs)tube(gold,[0,1.88+d*.605,.272],[0,1.88+d*.51,.272],.105,.105)
        for(let i=-2;i<=2;i++){
          const x=i*.029,w=.339-.019*Math.abs(i)
          tube(i%2?dim:warm,[x,1.365,w],[x,2.395,w],.016,.016,10)
        }
      })
    }
    for(let j=0;j<19;j++)box(iron,[s*3.397,1.838,j+1.26],[.007,3.536,.008])
    for(const y of [1.12,2.88])box(iron,[s*3.397,y,9.75],[.008,.007,19.5])
  }
  // Repeated gallery arches, built from short fluted bronze segments.
  for(const z of [1.05,5.6,11.6,17.6]){
    const count=24
    const pt=i=>[3.219*cos(PI*i/count),3.356+.702*sin(PI*i/count)]
    for(let i=0;i<count;i++){
      const [x,y]=pt(i),[x1,y1]=pt(i+1)
      const size=Math.hypot(x1-x,y1-y)
      pose([.5*(x+x1),.5*(y+y1),z],0,()=>{
        box(ebony,[0,.28,0],[size+.034,.69,.396])
        for(const s of signs)box(bronze,[0,-.054,s*.191],[size+.021,.031,.027])
        box(iron,[0,-.062,0],[size+.033,.03,.206])
      },0,Math.atan2(y1-y,x1-x))
    }
  }
  // Folds are geometry, with progressively deeper gathers at the returns.
  box(black,[0,2.1,-.066],[6.8,4.2,.132])
  for(const s of signs){
    for(let i=0;i<16;i++){
      const x=2.051+i*.082,depth=.094+.075*sin(i*.34+.5)
      tube(burgundy,[s*x,.031,.35+depth],[s*x,3.52,.195+depth*.45],.084,.061,12)
    }
    box(gold,[s*2.042,1.75,.377],[.022,3.325,.023])
    box(black,[s*2.017,1.75,.192],[.041,3.42,.334])
  }
  box(ebony,[0,3.594,.132],[6.82,.367,.512])
  box(bronze,[0,3.418,.386],[6.81,.026,.044])
  box(dim,[0,3.453,.388],[4.15,.015,.024])
  // A continuous recessed wall behind the three brass frames. The two
  // banks of fluted lamps echo the sconces on the approach.
  box(ebony,[0,1.71,.065],[4.06,3.42,.13])
  for(const s of signs){
    box(bronze,[s*1.484,1.109,.146],[.57,.055,.04])
    for(let i=-3;i<=3;i++){
      const x=s*(1.484+i*.075),h=.484-.072*Math.abs(i)
      tube(i%2?gold:dim,[x,1.109-h,.188],[x,1.109+h,.188],.019,.019,8)
      for(const d of signs)box(bronze,[x,1.109+d*h,.189],[.049,.071,.052])
    }
  }
  // Entrance facing back toward the studio.
  pose([0,0,19.5],PI,()=>{
    box(stone,[0,2.1,-.05],[6.8,4.2,.10])
    box(ebony,[0,1.558,.065],[2.91,3.116,.131])
    for(const s of signs){
      box(iron,[s*.644,1.393,.138],[1.268,2.786,.024])
      box(black,[s*.644,1.38,.152],[1.157,2.688,.012])
      box(dim,[s*1.252,1.388,.154],[.014,2.733,.014])
      tube(gold,[s*.16,.818,.227],[s*.16,1.59,.227],.021)
      for(const y of [.836,1.566])tube(bronze,[s*.16,y,.15],[s*.16,y,.22],.017)
    }
    text('Exit to the studio',[0,2.943,.15],1.78,.214,(_,t)=>{
      t('RETURN TO STUDIO',890,112,106,{tracking:18})
    },1.15,1024)
  })
  for(const [x,z] of exhibits){
    tube(iron,[x,4.13,z],[x,3.85,z],.081,.081)
    tube(black,[x,3.855,z],[x,3.713,z],.107,.143)
    tube(warm,[x,3.712,z],[x,3.708,z],.112,.112)
  }
}
function endFrame({box,text,black,gold,bronze,dim},film,w,h){
  box(black,[0,-.152,-.032],[w+.133,h+.454,.052],.014)
  for(const s of signs){
    box(bronze,[s*(w/2+.054),-.152,0],[.024,h+.452,.029])
    box(gold,[s*(w/2+.034),0,.008],[.009,h+.076,.012])
    box(gold,[0,s*(h/2+.034),.008],[w+.076,.009,.012])
  }
  box(bronze,[0,h/2+.062,0],[w+.132,.023,.033])
  box(dim,[0,-h/2-.375,.004],[w+.13,.01,.021])
  text(film.title+' · screening',[0,-h/2-.227,.002],w,.282,(c,t)=>{
    const centre=w*500
    t(film.title,centre,98,142,{weight:500,tracking:1,max:w*1000-46})
    c.fillStyle='#edc78e';c.beginPath()
    c.moveTo(centre-257,189);c.lineTo(centre-257,251);c.lineTo(centre-207,220);c.fill()
    t('PLAY  /  '+film.duration,centre+47,222,67,{ink:'#edc78e',tracking:7})
  },1.23).userData.film=film.id
}
function screenings(root,kit,invalidate){
  const {box,pose,text,ebony,bronze,gold,black,dim}=kit
  filmWalls.forEach(([x,z,a,w,y,id],i)=>{
    const film=films.get(id),h=w*9/16
    pose([x,y,z],a,()=>{
      if(a===0)return endFrame(kit,film,w,h)
      box(ebony,[0,.109,-.165],[w+.542,h+.82,.11])
      box(black,[0,0,-.088],[w+.172,h+.168,.144],.02)
      for(const s of signs){
        box(bronze,[s*(w/2+.082),0,-.042],[.026,h+.152,.123])
        box(gold,[s*(w/2+.073),0,.006],[.013,h+.143,.014])
        box(bronze,[0,s*(h/2+.081),-.044],[w+.18,.025,.12])
        box(gold,[0,s*(h/2+.072),.006],[w+.143,.012,.014])
      }
      box(ebony,[0,h/2+.371,-.063],[w+.179,.454,.121],.007)
      box(dim,[0,-h/2-.129,-.053],[w-.05,.019,.01])
      text(film.title+' · marquee',[0,h/2+.37,.004],w,.399,(c,t)=>{
        const width=w*1000
        t(padded(i+1),145,204,119,{ink:'#e7b876',tracking:7})
        c.fillStyle='#bb854b';c.fillRect(347,97,4,200)
        t(film.title.toUpperCase(),width/2,148,148,{tracking:16,max:width-996})
        t(film.kind.toUpperCase(),width/2,301,66,{ink:'#edc78e',tracking:12,max:width-996})
        t(film.duration,width-209,205,103,{tracking:4,ink:'#dfc3a0'})
      },1.12,1536).userData.film=film.id
      // A brass play emblem sits below the projected image, outside its crop.
      box(black,[0,-h/2-.256,-.085],[1.156,.19,.065],.008)
      text('Project film '+padded(i+1),[0,-h/2-.26,-.046],1.1,.149,(c,t)=>{
        c.fillStyle='#ffe3b0';c.beginPath()
        c.moveTo(228,39);c.lineTo(228,112);c.lineTo(298,75);c.fill()
        t('PLAY FILM',626,77,68,{tracking:12})
      },.79,512).userData.film=film.id
    })
    const screen=filmScreen(film,w,h,invalidate)
    screen.position.set(x,y,z)
    screen.rotation.y=a
    root.add(screen)
  })
}

// Evaluate a finite spotlight inside a bounded volume. The camera ray stops
// at the front of each case. Soft falloff at both ends avoids cone seams.
function haze(root,mobile) {
  const clock={value:0}
  const beams=new T.ShaderMaterial({
    side:T.FrontSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    defines:{STEPS:mobile?6:11},
    vertexShader:`
      varying vec3 local,eye;
      void main(){
        mat4 m=modelMatrix*instanceMatrix;
        local=position;
        eye=cameraPosition-m[3].xyz;
        gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 local,eye;
      void main(){
        vec3 dir=normalize(local-eye);
        float stepSize=1.79/float(STEPS);
        float energy=0.;
        for(int i=0;i<STEPS;i++){
          vec3 p=local+dir*stepSize*(.5+float(i));
          float distanceFromBulb=.815-p.y;
          float width=.107+distanceFromBulb*.335;
          float light=exp2(-3.9*dot(p.xz,p.xz)/max(.0001,width*width));
          energy+=light*smoothstep(.0,.068,distanceFromBulb)*
            (1.-smoothstep(1.21,1.63,distanceFromBulb))/(.19+distanceFromBulb*distanceFromBulb);
        }
        gl_FragColor=vec4(vec3(.069,.049,.028)*energy*stepSize,1.);
      }`
  })
  const lights=new T.InstancedMesh(new T.CylinderGeometry(.127,.726,1.627,20),beams,4)
  const motes=[]
  let seed=44
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  exhibits.forEach(([x,z],i)=>{
    lights.setMatrixAt(i,new T.Matrix4().makeTranslation(x,2.894,z))
    for(let j=0;j<(mobile?42:97);j++){
      const h=rand()*1.59
      motes.push(x+(rand()-.5)*(.19+.49*h),3.65-h,z+(rand()-.5)*(.19+.49*h))
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(motes,3))
  root.add(lights,new T.Points(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock},
    vertexShader:`
      uniform float clock;
      varying float opacity;
      void main(){
        vec3 p=position;
        float phase=dot(p,vec3(37.,91.,11.));
        p.x+=.045*sin(phase+clock*.52);
        p.y+=.108*sin(phase+clock*.32);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(3./-view.z,1.,2.);
        opacity=(.21+.17*sin(phase+clock))*(1.-smoothstep(1.,6.,-view.z));
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){gl_FragColor=vec4(vec3(.94,.76,.52),opacity);}
    `
  })))
  root.userData.update=(t,reduced)=>{clock.value=reduced?0:t}
}

export function museum(mobile,invalidate) {
  const group=new T.Group()
  group.name='Original films • Cinema gallery'
  const kit=workshop(group,mobile)
  architecture(kit)
  collection(kit,mobile)
  screenings(group,kit,invalidate)
  kit.finish()
  polishedFloor(group,mobile)
  haze(group,mobile)
  return group
}
