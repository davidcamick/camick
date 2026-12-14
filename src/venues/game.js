import * as T from 'three'
import { runout } from './runout.js'
import { chapters } from '../data/catalog.mjs'
import { asset } from '../data/asset.js'
import { monitors } from './routes.mjs'

function sunset(){
  // The sky is fixed to the direction of the sun rather than the position
  // at which the visitor emerges from the tunnel.
  return new T.Mesh(new T.SphereGeometry(356,36,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 viewRay;
      void main(){
        viewRay=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,
    fragmentShader:`
      varying vec3 viewRay;
      float hash(vec2 x){return fract(sin(dot(x,vec2(34.32,642.51)))*953.35);}
      float noise(vec2 x){
        vec2 i=floor(x),f=fract(x);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 n=normalize(viewRay);
        float y=max(0.,n.y);
        vec3 s=normalize(vec3(-1.,.32,.48));
        float f=max(dot(n,s),0.);
        vec2 p=n.xz/(y+.06)*vec2(1.,3.4)+10.;
        float h=noise(p)*.48+noise(p*2.3)*.29+noise(p*5.35)*.17+noise(p*13.)*.06;
        float bank=smoothstep(.47,.76,h)*smoothstep(.02,.3,y);
        vec3 col=mix(vec3(.78,.245,.12),vec3(.026,.035,.116),smoothstep(.04,.61,y));
        col=mix(col,mix(vec3(.45,.165,.16),vec3(.096,.08,.145),y),bank*.82);
        col+=vec3(1.,.4,.145)*(.94*pow(f,12.)+2.*pow(f,90.)+16.*smoothstep(.99990,.99998,f));
        gl_FragColor=vec4(col,1.);
      }`
  }))
}

// GPU-traced embers with a short persistent tail. Launches, breakup, gravity
// and dimming all share one clock, so the volley crests at the field reveal.
function volley(mobile,timer){
  const points=[],parameters=[],colors=[]
  const positions=[[-49,70,-98],[45,74,-105],[0,82,-121],[73,70,-39],[-76,75,-37],
    [-34,66,-112],[31,67,-112],[72,78,56],[-72,73,54],[6,66,-108]]
  let seed=55
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const geom=new T.BufferGeometry()
  positions.forEach(([x,y,z],id)=>{
    const dt=[0,.14,.47,1.4,1.6,2.8,3.1,4.7,4.9,5.8][id]
    const count=mobile?92:165
    for(let i=0;i<count;i++){
      const r=rand()*Math.PI*2,c=rand()*2-1,k=Math.sqrt(1-c*c),v=7+rand()*16
      const rgb=i%6===0?[6.7,4.8,2.6]:id%3===2?[4.8,2.38,.52]:[7,.035,.075]
      const tails=mobile?5:9
      for(let j=0;j<tails;j++){
        points.push(x,y,z)
        parameters.push(Math.sin(r)*k*v,c*v,Math.cos(r)*k*v,dt)
        colors.push(...rgb,j/tails)
      }
    }
  })
  geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geom.setAttribute('flight',new T.Float32BufferAttribute(parameters,4))
  geom.setAttribute('spark',new T.Float32BufferAttribute(colors,4))
  const particles=new T.Points(geom,new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,uniforms:{t:timer},
    vertexShader:`
      attribute vec4 flight,spark;
      varying vec3 tint;
      uniform float t;
      void main(){
        float age=mod(t-24.04-flight.w,8.);
        float a=max(0.,age-spark.w*.27);
        vec3 p=position+flight.xyz*(1.-exp(-.72*a))/.72;
        p.y-=3.95*a*a;
        float w=(1.-smoothstep(.42,2.14,age))*(1.-spark.w);
        tint=spark.rgb*w*(.83+.17*sin(age*31.+flight.x));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        if(w<.01)gl_Position=vec4(2.,2.,2.,1.);
        gl_PointSize=clamp(435./gl_Position.w,1.,6.)*(1.-.52*spark.w);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint,1.-smoothstep(.12,.5,d));}`
  }))
  particles.frustumCulled=false
  return particles
}

function replayBoards(invalidate){
  const root=new T.Group()
  const frame=new T.MeshStandardMaterial({color:0x231f23,metalness:.4})
  const mark=new T.MeshBasicMaterial({color:0xc21837})
  for(const [i,[x,z]] of monitors.entries()){
    const g=new T.Group()
    g.position.set(x,0,z)
    g.rotation.y=-Math.sign(x)*Math.PI/2
    const box=(mat,y,d,w,h,thickness)=>{
      const o=new T.Mesh(new T.BoxGeometry(w,h,thickness),mat)
      o.position.set(0,y,d)
      g.add(o)
    }
    box(frame,.45,0,2.18,.91,.75)
    box(mark,.71,.376,2.15,.037,.007)
    box(frame,1.44,0,2.19,1.23,.65)
    const map=new T.TextureLoader().load(asset(chapters[1].films[i].poster),invalidate)
    map.colorSpace=T.SRGBColorSpace
    const display=new T.Mesh(new T.PlaneGeometry(2.04,1.1475),new T.MeshBasicMaterial({map}))
    display.userData.film=chapters[1].films[i].id
    display.position.set(0,1.44,.329)
    g.add(display)
    root.add(g)
  }
  return root
}

export function gameDay(mobile,invalidate){
  const g=new T.Group(),time={value:0}
  const sky=sunset(), fireworks=volley(mobile,time),boards=replayBoards(invalidate)
  sky.frustumCulled=false
  const jets=runout(mobile)
  g.add(sky,fireworks,boards,jets)
  g.userData.update=(t,reduced,camera)=>{
    time.value=reduced?25.22:t
    jets.userData.update(t,reduced,camera.position.z)
    fireworks.visible=camera.position.z<66
    boards.visible=camera.position.z<81
  }
  return g
}
