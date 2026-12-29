import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { floors } from './elevator.mjs'

// The same car is rendered at both ends of the shaft. Shade it in cabin
// coordinates, so even its brushed reflections survive the change of scene.
const black=0, bronze=1, steel=2, wood=3, stone=4, diffuser=5, light=6, glass=7, display=8
const vertexShader=`
  attribute vec2 fitting;
  uniform vec2 gap;
  varying vec3 p, n, view;
  varying vec2 part, label;
  void main(){
    part=fitting;
    p=position;
    // The four doors carry their own inlay, window and half of the display.
    // Signed slot number identifies the left/right leaf of each pair.
    float slide=abs(part.y)>1.5?gap.y:gap.x;
    p.x+=sign(part.y)*1.215*slide;
    n=normal;
    label=vec2(position.x*n.z/1.12,(position.y-1.695)/.245)+.5;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    view=(vec4(-mv.xyz,0.)*modelViewMatrix).xyz;
    gl_Position=projectionMatrix*mv;
  }`

const fragmentShader=`
  uniform float floorHeight;
  uniform sampler2D readout;
  varying vec3 p, n, view;
  varying vec2 part, label;
  float lobe(float d){return 1./(1.+d*d);}
  float hash(vec2 q){
    vec3 a=fract(q.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z)-.5;
  }
  void main(){
    // The leaves retract into narrow pockets behind the landing wall.
    if(abs(part.y)>.5&&abs(p.x)>1.205)discard;
    vec3 warm=vec3(1.,.61,.285);
    vec3 cold=vec3(.39,.63,.95);
    vec3 V=normalize(view),N=normalize(n);
    float fres=pow(1.-clamp(dot(V,N),0.,1.),4.);
    float y=p.y;
    vec2 edge=abs(p.xz-vec2(0.,1.6));
    // Fixed shaft lamps travel past each narrow pane behind reeded glass.
    // Their direction and position depend on the actual car altitude.
    float dy=abs(fract((y+floorHeight*3.45)/3.45+.11)-.5)*3.45;
    float sweep=lobe(5.2*dy);
    float k=part.x;
    vec3 c;
    if(k>7.5){
      c=texture2D(readout,label).rgb*1.28;
    }else if(k>6.5){
      float flute=p.x+p.z;
      float ribs=sin(490.*flute)*(1.-smoothstep(.002,.015,fwidth(flute)));
      c=cold*(.055+.37*sweep+1.55*lobe(18.*dy))*(1.+.24*ribs);
      c+=warm*(.03+.33*fres);
    }else if(k>5.5)c=vec3(3.3,1.9,.78);
    else if(k>4.5)c=vec3(1.65,1.32,.96);
    else{
      vec3 R=reflect(-V,N);
      // A soft overhead panel, side reveals and a low amber wash. Evaluate
      // their reflected shapes separately from the diffuse bounce light.
      vec2 top=p.xz+R.xz*(2.82-y)/max(.01,R.y)-vec2(0.,1.6);
      float soft=smoothstep(.02,.24,R.y)*lobe(top.x*1.24)*lobe(top.y*1.24);
      float across=abs(N.z)>.5?p.x:p.z;
      float glint=lobe((R.x+R.z*.74-.04)*6.)+.45*lobe((R.x+R.z*.62+.63)*11.);
      float side=lobe((1.24-edge.x)*11.)+lobe((1.41-edge.y)*12.);
      float wash=.085+.28*smoothstep(0.,2.8,y)+.12*side+.082*lobe((y-.19)*8.);
      float ao=.55+.45*smoothstep(0.,.28,min(1.43-edge.x,1.61-edge.y));
      float scratch=hash(floor(vec2(across*6.,y*790.)))*(1.-smoothstep(.001,.005,fwidth(y)));
      vec3 reflected=warm*(.016+.12*glint+.08*side+.16*fres)+vec3(.72,.64,.52)*soft;
      reflected+=cold*(.016+.085*sweep+.12*lobe(R.x*5.));
      if(k>3.5){
        vec2 q=p.xz;
        float vein=sin(q.x*8.+q.y*4.+sin(5.*q.y)+.25*sin(q.x*18.+q.y*13.));
        float speck=hash(floor(q*360.))*(1.-smoothstep(.001,.006,length(fwidth(q))));
        c=vec3(.036,.031,.029)*(1.+.25*speck+.48*lobe(vein*26.));
        c+=reflected*.11+warm*.11*lobe((edge.x-1.28)*15.);
      }else if(k>2.5){
        float grain=across+.006*sin(4.*y+2.*across)+.014*sin(y*1.86+across*9.);
        float band=sin(68.*grain)+.54*sin(104.*grain)+.17*sin(422.*grain);
        c=vec3(.39,.135,.054)*wash*(.87+.17*band)+reflected*.083;
      }else if(k>1.5){
        c=vec3(.23,.21,.2)*wash+reflected*.29;
        c*=1.+scratch*.115;
      }else if(k>.5){
        c=(vec3(.32,.19,.085)*wash+reflected*vec3(1.,.71,.40))*(1.+scratch*.094);
      }else c=vec3(.019,.017,.016)*wash+reflected*.037;
      c*=ao;
    }
    gl_FragColor=vec4(c,1.);
  }`

function enamel(width,height){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  function clear(){
    ctx.fillStyle='#141413'
    ctx.fillRect(0,0,width,height)
    map.needsUpdate=true
  }
  function type(text,x,y,px,color='#fff0d6',align='center'){
    ctx.fillStyle=color
    ctx.textAlign=align
    ctx.font='500 '+px+'px Arial'
    ctx.fillText(text,x,y)
  }
  clear()
  return {ctx,map,type,clear}
}

const stops=[6,0,4]
const amber='#ffbb6e'
function annunciator(screen){
  let previous
  return (height,level)=>{
    const at=Math.round(height)
    const id=at+':'+level
    if(id===previous)return
    previous=id
    const destination=floors[level]
    const floor=at<0?'B'+(-at):at?'01':'G'
    const {type,clear,ctx}=screen
    clear()
    type(floor,225,156,109,amber)
    ctx.fillStyle='#936332'
    ctx.fillRect(418,46,3,132)
    type(destination?destination.name.toUpperCase():'SELECT FLOOR',754,110,48)
    type(destination?'L E V E L    '+destination.sign:'←   SIDE BUTTONS   →',754,171,35,amber)
  }
}

// Each raised key has its own touch surface. The two banks share a single
// enamel atlas, repainted only on floor, selection or pointer changes.
function buttonFaces({clear,ctx:c,type},zone){
  let lastLevel,lastAim
  return (level,aim)=>{
    if(level===lastLevel&&aim===lastAim)return
    lastLevel=level;lastAim=aim
    clear()
    for(const [i,code] of stops.entries()){
      const y=100+i*200
      const here=level==null&&zone===code
      const pressed=level===code
      const lit=pressed||(!here&&aim===code)
      const finish=c.createLinearGradient(0,y-100,0,y+100)
      finish.addColorStop(0,lit?'#794825':'#302d2b')
      finish.addColorStop(1,lit?'#3e2515':'#171513')
      c.fillStyle=finish;c.fillRect(0,y-100,512,200)
      c.beginPath();c.arc(100,y,69,0,Math.PI*2)
      c.strokeStyle=lit?'#fff1c8':here?'#736c60':amber
      c.lineWidth=lit?8:5
      c.shadowColor='#ff892d';c.shadowBlur=lit?22:here?0:8;c.stroke()
      c.shadowBlur=0
      c.fillStyle=lit?amber:'#181615';c.fill()
      type(floors[code].sign,100,y+20,57,lit?'#21160b':here?'#bdae99':'#fff2dd')
      type(code===4?'Development':floors[code].name,196,y+(here||pressed?2:16),45,here?'#cebea8':'#fff7e7','left')
      if(here||pressed)type(here?'HERE':'SELECTED',198,y+49,27,amber,'left')
    }
  }
}

export function createLiftCar(zone=0,tourOnly=false){
  const car=new T.Group()
  car.name='Through lift • Studio / Development / Chapel'
  const pieces=[]
  let slot=0
  const add=(kind,geo,x,y,z)=>{
    const data=new Float32Array(geo.attributes.position.count*2)
    for(let i=0;i<data.length;i+=2){data[i]=kind;data[i+1]=slot}
    geo.setAttribute('fitting',new T.BufferAttribute(data,2))
    pieces.push(geo.translate(x,y,z))
  }
  const box=(kind,x,y,z,w,h,d)=>add(kind,new T.BoxGeometry(w,h,d),x,y,z)
  const plate=(map,x,y,z,width,height,yaw=0,row=null)=>{
    const geo=new T.PlaneGeometry(width,height)
    if(row!=null){
      const uv=geo.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setY(i,(2-row+uv.getY(i))/3)
    }
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map}))
    mesh.position.set(x,y,z)
    mesh.rotation.y=yaw
    car.add(mesh)
    if(row!=null){
      mesh.userData.floor=stops[row]
      car.userData.buttons.push(mesh)
    }
  }
  const sides=[-1,1]
  car.userData.buttons=[]
  const screen=enamel(1024,224),buttons=tourOnly?null:enamel(512,600)
  const indicate=annunciator(screen),illuminate=buttons&&buttonFaces(buttons,zone)

  // Honed stone floor, inset bronze edge, coffered ceiling and luminous raft.
  box(stone,0,-.036,1.6,2.88,.096,3.2)
  box(black,0,2.92,1.6,2.9,.12,3.2)
  box(bronze,0,2.843,1.6,1.96,.046,2.097)
  box(black,0,2.813,1.6,1.925,.026,2.065)
  box(diffuser,0,2.796,1.6,1.845,.015,1.98)
  for(const s of sides){
    box(bronze,s*1.165,.013,1.6,.014,.003,2.72)
    box(bronze,0,.013,1.6+1.36*s,2.344,.003,.014)
    box(bronze,s*.53,2.784,1.6,.018,.015,1.98)
    box(black,s*1.461,1.43,1.6,.082,2.86,3.2)
    box(bronze,s*1.411,.095,1.6,.044,.16,3.07)
    box(light,s*1.395,.188,1.6,.015,.021,2.932)
    box(bronze,s*1.412,2.783,1.6,.042,.16,3.07)
    for(const end of sides){
      const z=1.6+end*.88
      box(wood,s*1.407,1.45,z,.036,2.50,1.126)
      for(let i=0;i<13;i++){
        box(wood,s*1.384,1.45,z+(i-6)*.085,.024,2.5,.069)
      }
      box(glass,s*1.393,1.45,1.6+end*.248,.026,2.5,.122)
      box(light,s*1.374,1.45,1.6+end*1.422,.018,2.49,.023)
      box(bronze,s*1.32,.922,z+end*.265,.16,.053,.046)
    }
    add(bronze,new T.CylinderGeometry(.038,.038,2.56,16).rotateX(Math.PI/2),s*1.249,.922,1.6)
    box(bronze,s*1.388,1.446,1.6,.04,2.48,.372)
    box(black,s*1.367,1.446,1.6,.026,2.452,.338)
    if(tourOnly)continue
    box(bronze,s*1.349,1.55,1.6,.067,1.075,.889)
    box(black,s*1.314,1.55,1.6,.016,1.039,.853)
    for(let i=0;i<3;i++){
      const y=1.55+(1-i)*.319
      box(bronze,s*1.291,y,1.6,.036,.307,.775)
      plate(buttons.map,s*1.272,y,1.6,.768,.3,-s*Math.PI/2,i)
    }
    for(let i=0;i<5;i++)box(steel,s*1.351,2.202+i*.013,1.6,.009,.005,.206)
  }
  for(const end of sides){
    const z=end===1?0:3.2
    box(steel,0,.003,z,2.49,.028,.265)
    box(black,0,.018,z,2.41,.003,.039)
    box(black,0,2.696,z,2.85,.282,.229)
    box(black,0,2.71,z+end*.116,2.88,.324,.074)
    box(light,0,2.565,z+end*.156,2.416,.019,.011)
    for(const s of sides){
      box(black,s*1.314,1.28,z,.21,2.56,.222)
      box(bronze,s*1.315,1.278,z+end*.116,.23,2.556,.074)
      box(black,s*1.311,1.278,z+end*.154,.183,2.52,.014)
      box(light,s*1.235,1.278,z+end*.164,.019,2.485,.012)
      slot=s*(end===1?2:1)
      box(steel,s*.603,1.279,z,1.201,2.55,.074)
      box(black,s*.005,1.279,z,.011,2.55,.076)
      for(const face of sides){
        box(bronze,s*.034,1.28,z+face*.04,.031,2.53,.012)
        box(black,s*.891,1.39,z+face*.041,.199,2.03,.015)
        box(glass,s*.891,1.39,z+face*.05,.159,1.992,.01)
        for(const v of sides)box(bronze,s*(.891+v*.091),1.39,z+face*.051,.012,2.027,.01)
        for(let i=0;i<3;i++)box(bronze,s*.602,.08+i*.031,z+face*.042,1.181,.014,.013)
      }
      box(bronze,s*.293,1.695,z+end*.049,.578,.273,.018)
      add(display,new T.PlaneGeometry(.556,.245).rotateY(z?Math.PI:0),s*.282,1.695,z+end*.061)
      slot=0
    }
  }
  if(zone){
    box(black,0,1.48,3.329,2.99,3.05,.092)
  }else{
    // Recessed into the studio concrete. The outward-facing jamb overlaps
    // the cutout, and a weather skin closes the shaft on the balcony side.
    box(black,0,1.48,-.122,2.99,3.05,.092)
    box(steel,0,.004,3.31,2.46,.023,.18)
    for(const s of sides){
      box(bronze,s*1.312,1.311,3.337,.224,2.622,.189)
      box(black,s*1.312,1.311,3.431,.176,2.58,.009)
      box(light,s*1.266,1.311,3.438,.02,2.51,.006)
      box(black,s*1.222,1.276,3.163,.044,2.55,.181)
    }
    box(black,0,2.595,3.178,2.48,.083,.243)
    box(bronze,0,2.846,3.337,2.848,.606,.189)
    box(light,0,2.579,3.436,2.411,.022,.007)
    const sign=enamel(1536,272)
    sign.type('E L E V A T O R',768,132,107)
    sign.type('B4    DEVELOPMENT        /        01    CHAPEL',768,222,53,amber)
    plate(sign.map,0,2.864,3.434,2.78,.493)
    box(bronze,1.353,1.342,3.437,.109,.34,.006)
    for(const s of sides){
      add(black,new T.CylinderGeometry(.044,.044,.009,24).rotateX(Math.PI/2),1.353,1.342+s*.074,3.442)
      for(const j of sides)add(light,new T.BoxGeometry(.03,.007,.008).rotateZ(-j*s*.69),
        1.353+j*.011,1.342+s*.074,3.449)
    }
  }
  const gap=new T.Vector2()
  const uniforms={gap:{value:gap},floorHeight:{value:0},readout:{value:screen.map}}
  const body=new T.Mesh(mergeGeometries(pieces),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}))
  pieces.forEach(piece=>piece.dispose())
  car.add(body)
  car.userData.update=({entry,exit,height,level},aim)=>{
    gap.set(entry,exit)
    uniforms.floorHeight.value=height
    indicate(height,level??(tourOnly?zone:null))
    illuminate?.(level,aim)
  }
  car.userData.update({entry:0,exit:0,height:floors[zone].level,level:null})
  return car
}
