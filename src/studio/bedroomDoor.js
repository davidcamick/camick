import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The z=0 section cuts the shared threshold in two. Each room only needs
// the hardware on its own side of that section, facing back towards -Z.
const walnut=0, steel=1, brass=2, glow=3
function fittings(){
  return new T.ShaderMaterial({
    vertexShader:`
      attribute float finish;
      varying float k;
      varying vec3 p,n,v;
      void main(){
        p=position;
        k=finish;
        n=normal;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        v=(vec4(-eye.xyz,0.)*modelViewMatrix).xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float k;
      varying vec3 p,n,v;
      float band(float d){return 1./(1.+d*d);}
      float speck(vec2 q){
        vec3 d=fract(q.xyx*vec3(.103,.193,.167));
        d+=dot(d,d.yzx+33.33);
        return fract((d.x+d.y)*d.z)-.5;
      }
      void main(){
        vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);
        float edge=1.-max(0.,dot(V,N));
        float y=p.y;
        // The grain follows each moving leaf. Fade the finer fibres as
        // their projected width drops below one screen pixel.
        float x=abs(p.x)+N.x*p.z+N.y*p.z;
        float g=x+.005*sin(11.*x+4.*y)+.012*sin(6.*x-y*2.5);
        float detail=1.-smoothstep(.001,.005,fwidth(g));
        float grain=.91+.21*sin(69.*g+sin(91.*g))+.11*sin(212.*g+y)
          +detail*(.08*sin(707.*g)+.16*speck(floor(vec2(550.*g,y*15.))));
        float foot=smoothstep(-.06,.23,y);
        float wash=.48+.33*foot+.32*smoothstep(0.,2.6,y)+1.1*band((2.55-y)*5.);
        float rim=band(24.*(x-.94));
        vec3 amber=vec3(1.,.57,.23);
        vec3 reflection=vec3(.58,.73,1.)*band((R.x-.7)*4.)*.13
          +amber*(.16*edge+.48*band((R.x+R.y*.5+.34)*9.)+.24*rim);
        vec3 color;
        if(k<.5){
          color=vec3(.186,.066,.025)*grain*wash+reflection*.073;
          color*=.64+.36*abs(N.z);
        }else if(k<1.5)color=vec3(.012,.011,.009)*wash+.055*reflection;
        else if(k<2.5)color=vec3(.345,.181,.055)*wash+reflection*vec3(1.,.73,.45);
        else color=amber*3.6;
        gl_FragColor=vec4(color,1.);
      }`
  })
}

function nameplate(studio){
  const canvas=document.createElement('canvas')
  canvas.width=1280
  canvas.height=232
  const c=canvas.getContext('2d')
  c.fillStyle='#1c1714';c.fillRect(0,0,1280,232)
  c.textAlign='center'
  c.font='500 39px Menlo, Consolas, monospace'
  c.fillStyle='#f4bc7e'
  c.fillText(studio?'0 5   /   A B O U T   M E':'0 0   /   P O R T F O L I O',640,65)
  c.fillStyle='#fff0dd'
  c.font='500 116px "Helvetica Neue", Helvetica, Arial, sans-serif'
  c.fillText(studio?'David’s Room':'Studio',640,188)
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  map.colorSpace=T.SRGBColorSpace
  const plate=new T.Mesh(new T.PlaneGeometry(1.946,.353),new T.MeshBasicMaterial({map}))
  plate.rotation.y=Math.PI
  return plate
}

export function bedroomDoor(zone){
  const studio=zone===0
  const root=new T.Group(),material=fittings()
  root.name=studio?'David’s Room • About me':'Return to the studio'
  root.position.set(studio?1.65:0,0,studio?11.19:8)
  const parts=[]
  const add=(kind,g,x,y,z)=>{
    const data=new Float32Array(g.attributes.position.count).fill(kind)
    g.setAttribute('finish',new T.BufferAttribute(data,1))
    parts.push(g.translate(x,y,z))
  }
  const box=(kind,x,y,z,w,h,d)=>add(kind,new T.BoxGeometry(w,h,d),x,y,z)
  function batch(){
    const mesh=new T.Mesh(mergeGeometries(parts),material)
    for(const part of parts)part.dispose()
    parts.length=0
    root.add(mesh)
    return mesh
  }

  // A shadow gap, an inlaid brass reveal and a narrow indirect downlight.
  for(const s of [-1,1]){
    box(steel,s*.983,1.305,-.095,.056,2.61,.19)
    box(walnut,s*1.025,1.305,-.196,.131,2.61,.046)
    box(brass,s*1.077,1.305,-.221,.012,2.61,.006)
    box(glow,s*.958,1.319,-.173,.009,2.51,.018)
  }
  box(steel,0,2.591,-.095,1.964,.042,.19)
  box(glow,0,2.567,-.168,1.906,.01,.018)
  box(brass,0,2.798,-.196,2.181,.401,.049)
  box(steel,0,2.798,-.222,2.146,.377,.011)
  const sign=nameplate(studio)
  sign.position.set(0,2.798,-.229)
  root.add(sign)
  box(steel,0,.002,-.095,1.97,.014,.19)
  for(const z of [-.059,-.139])box(brass,0,.01,z,1.91,.003,.009)
  batch()

  // Paired half-rings line up as a lens barrel when the doors meet.
  const leaves=[]
  for(const s of [-1,1]){
    box(walnut,s*.491,1.29,-.093,.982,2.57,.054)
    box(steel,s*.008,1.29,-.121,.016,2.568,.005)
    box(brass,s*.031,1.29,-.123,.012,2.565,.009)
    for(let i=0;i<11;i++){
      const x=s*(.55+i*.038)
      box(walnut,x,1.285,-.128,.032,2.553,.022)
      box(steel,x+s*.019,1.285,-.121,.005,2.553,.006)
    }
    box(brass,s*.504,1.285,-.124,.007,2.56,.007)
    box(steel,s*.129,1.054,-.122,.097,.434,.012)
    for(const y of [.898,1.21])box(brass,s*.129,y,-.144,.025,.024,.043)
    add(brass,new T.CylinderGeometry(.015,.015,.383,14),s*.129,1.054,-.166)
    for(const [radius,wire] of [[.237,.006],[.212,.003]]){
      const g=new T.TorusGeometry(radius,wire,6,48,Math.PI-.072)
      add(brass,g.rotateZ(-s*Math.PI/2+.036),0,1.714,-.128)
    }
    // Split all six iris blades along the centre seal.
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,b=a+Math.PI/3
      let x0=Math.cos(a)*.087,y0=Math.sin(a)*.087
      let x1=x0+2.77*(Math.cos(b)*.087-x0),y1=y0+2.77*(Math.sin(b)*.087-y0)
      if(s*x0<.008&&s*x1<.008)continue
      const t=(s*.008-x0)/(x1-x0)
      if(s*x0<.008){y0+=(y1-y0)*t;x0=s*.008}
      if(s*x1<.008){y1=y0+(y1-y0)*t;x1=s*.008}
      const g=new T.BoxGeometry(Math.hypot(x1-x0,y1-y0),.009,.007)
      add(brass,g.rotateZ(Math.atan2(y1-y0,x1-x0)),(x0+x1)*.5,1.714+(y0+y1)*.5,-.129)
    }
    leaves.push(batch())
  }
  root.userData.update=open=>{
    leaves[0].position.x=-.995*open
    leaves[1].position.x= .995*open
  }
  return root
}
