import * as T from 'three'
import { chapters } from '../data/catalog.mjs'
import { filmScreen } from '../world/filmScreen.js'
import { concrete } from '../studio/materials.js'
import { archive, piers } from './cathedralPath.mjs'

const {PI,sin,cos,hypot}=Math
const tau=2*PI,sides=[-1,1]
const vec=(...p)=>new T.Vector3(...p)

function painted(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const ctx=c.getContext('2d')
  draw(ctx,w,h)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// Cut each ring of the rose into leaded petals. The clerestory and side
// windows reuse the wheel as a finial above a pair of pointed lights.
function stainedGlass(rose,mobile){
  const size=mobile?768:1024
  return painted(rose?size:size/2,size,(c,w,h)=>{
    const lead='#13101a',blue='#315ab2',azure='#62b6dd',ruby='#b62447'
    const gold='#ffbe58',cream='#fff3b6',indigo='#393795'
    const set=[blue,ruby,azure,indigo,cream,ruby,gold,blue]
    let seed=42
    function random(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
    function pane(color,edge=.018){
      c.fillStyle=color;c.fill()
      c.strokeStyle=lead;c.lineWidth=edge;c.stroke()
    }
    function circle(x,y,r,color,edge){
      c.beginPath();c.arc(x,y,r,0,tau);pane(color,edge)
    }
    function wheel(x,y,r){
      c.save();c.translate(x,y);c.scale(r,r)
      circle(0,0,.999,lead,.002)
      circle(0,0,.975,gold)
      circle(0,0,.946,indigo)
      for(const [n,a,b,k] of [[24,.49,.93,0],[12,.2,.489,3],[8,.024,.188,1]]){
        c.save()
        for(let i=0;i<n;i++){
          const width=.475*tau/n,m=(b+a)*.5
          const left=cos(width),right=sin(width),s=(i%2)*2+k
          // Radial petals with paired jewel borders and a clover inset.
          c.beginPath();c.moveTo(a,0)
          c.bezierCurveTo(a,-a*right,m*left,-m*right,b*left,-b*right)
          c.quadraticCurveTo(b*1.03,0,b*left,b*right)
          c.bezierCurveTo(m*left,m*right,a,a*right,a,0)
          pane(set[s],.017)
          c.beginPath();c.moveTo(a+.02,0)
          c.lineTo(m,-m*right*.8);c.lineTo(b-.024,0);c.lineTo(m,m*right*.8);c.closePath()
          pane(set[s+1],.009)
          const d=m*right*.39
          for(let j=0;j<4;j++)circle(m+cos(j*PI/2)*d,sin(j*PI/2)*d,d*.95,set[s+2],.007)
          circle(m,0,d*.68,cream,.007)
          for(let j=0;j<3;j++)circle(b-.038-j*.022,0,.009,j===1?ruby:cream,.003)
          c.rotate(tau/n)
        }
        c.restore()
      }
      circle(0,0,.072,gold,.011)
      circle(0,0,.05,cream,.005)
      c.restore()
    }
    if(rose){c.fillStyle='#09080f';c.fillRect(0,0,w,h)}
    c.save();c.translate(w/2,w/2);c.scale(w/2,w/2)
    if(rose)wheel(0,0,.997)
    else{
      c.beginPath();c.moveTo(-.994,2.99);c.lineTo(-.994,.6)
      c.quadraticCurveTo(-.994,-.44,0,-.996);c.quadraticCurveTo(.994,-.44,.994,.6)
      c.lineTo(.994,2.99);c.closePath();c.clip()
      c.fillStyle=lead;c.fillRect(-1,-1,2,4)
      wheel(0,-.105,.48)
      for(const s of sides){
        c.save();c.translate(.49*s,0)
        c.beginPath();c.moveTo(-.441,3);c.lineTo(-.441,.889)
        c.quadraticCurveTo(-.441,.367,0,.032);c.quadraticCurveTo(.441,.367,.441,.889)
        c.lineTo(.441,3);c.closePath();c.clip()
        for(let j=0;j<13;j++)for(let i=-2;i<3;i++){
          const x=.191*i,y=j*.238
          c.beginPath();c.moveTo(x-.17,y);c.lineTo(x,y-.23);c.lineTo(x+.17,y)
          c.lineTo(x,y+.23);c.closePath();pane(set[Math.floor(random()*8)],.025)
        }
        for(const x of [-.361,.361]){
          c.fillStyle=gold;c.fillRect(x-.015,.52,.03,2.43)
          for(let j=0;j<19;j++)circle(x,.57+j*.13,.033,j%2?azure:ruby,.015)
        }
        for(let j=0;j<4;j++){
          const y=.74+j*.631
          circle(0,y,.315,j%2?azure:gold,.03)
          circle(0,y,.274,j%2?ruby:blue,.02)
          for(let i=0;i<4;i++)circle(.128*cos(i*PI/2),y+.128*sin(i*PI/2),.114,indigo,.016)
          circle(0,y,.125,cream,.023)
          c.fillStyle=ruby;c.fillRect(-.015,y-.1,.03,.196);c.fillRect(-.079,y-.039,.158,.03)
        }
        c.restore()
      }
    }
    c.restore()
    c.globalCompositeOperation='source-atop'
    for(let i=0;i<3000;i++){
      c.fillStyle='rgba(32,14,21,'+random()*.3+')'
      c.beginPath();c.arc(w*random(),h*random(),w*(.003+random()*.016),0,tau);c.fill()
    }
  })
}

// Work in church coordinates throughout. The same glazing atlas drives
// directly viewed glass, projected sunlight, and light suspended in dust.
function surfaces(rose,lights,mobile){
  const {map,bumpMap}=concrete()
  const stone=map.clone(),relief=bumpMap.clone()
  stone.needsUpdate=relief.needsUpdate=true
  const clock={value:0}
  const surface=new T.ShaderMaterial({
    uniforms:{rose:{value:rose},lightsMap:{value:lights},stone:{value:stone},relief:{value:relief},clock},
    defines:{SAMPLES:mobile?7:12},
    side:T.DoubleSide,
    vertexShader:`
      attribute float finish;
      varying vec3 P,N,pigment;
      varying float kind;
      void main(){
        mat4 m=modelMatrix*instanceMatrix;
        P=(m*vec4(position,1.)).xyz;
        mat3 basis=mat3(m);
        N=basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
        pigment=instanceColor;
        kind=finish;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 P,N,pigment;
      varying float kind;
      uniform sampler2D stone,relief,rose,lightsMap;
      uniform float clock;
      float sq(float x){return x*x;}
      float spot(float x,float width){return exp2(-sq(x/width));}
      float sat(float x){return clamp(x,0.,1.);}
      float bay(float z){return mod(z+4.9,5.5)-2.75;}
      vec3 throughGlass(vec3 p,float lod){
        float x=p.x+8.72;
        vec2 q=vec2(bay(p.z-.42*x),p.y+.488*x-4.4)/vec2(3.25,6.02);
        vec3 glass=textureLod(lightsMap,q+.5,lod).rgb;
        vec2 uv=abs(q);
        float mask=1.-smoothstep(.43,.51,max(uv.x,uv.y));
        float pier=abs(bay(p.z-.42*(p.x+4.6)));
        float shadow=1.-smoothstep(1.42,2.53,pier)*smoothstep(-4.8,-3.6,p.x);
        return shadow*mask*mix(glass,vec3(1.,.59,.23)*dot(glass,vec3(.41,.48,.24)),.43);
      }
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 eye=cameraPosition-P;
        float d=length(eye);
        vec3 v=normalize(eye);
        float x=abs(P.x),y=P.y,z=P.z;
        float mid=bay(z),pier=2.75-abs(mid);
        bool wood=kind>.5&&kind<1.5,brass=kind>1.5&&kind<2.5,ground=kind>2.5&&kind<3.5;
        vec2 uv=abs(n.y)>.65?P.xz:abs(n.z)>.62?P.xy:P.zy;
        uv*=wood?vec2(.23,1.27):vec2(.32);
        vec3 paint=pigment*mix(vec3(1.),texture2D(stone,uv).rgb*2.95,brass?.25:.86);
        float h=texture2D(relief,uv).r*(brass?.00065:wood?.004:ground?.003:.011);
        vec3 a=dFdx(P),b=dFdy(P),u=cross(b,n),w=cross(n,a);
        float det=dot(a,u);
        n=normalize(n-sign(det)*(dFdx(h)*u+dFdy(h)*w)/max(1.e-9,abs(det)));
        float shade=.35+.65*smoothstep(-.06,.46,y);
        if(kind<.5){
          vec2 ashlar=vec2((abs(n.z)>.62?P.x:z)*1.18,y*2.37);
          ashlar.x+=floor(ashlar.y)*.5;
          vec2 joint=abs(fract(ashlar)-.5);
          float seam=smoothstep(.486,.5,max(joint.x,joint.y));
          paint*=1.-seam*(1.-smoothstep(3.,15.,d))*.36;
        }
        float marble=smoothstep(1.262,1.271,x)*(smoothstep(8.4,8.45,z))+(1.-smoothstep(8.4,8.45,z));
        if(ground){
          vec2 tiles=vec2(P.x+z,P.x-z)*1.035;
          float tile=mod(floor(tiles.x)+floor(tiles.y),2.);
          vec2 edge=abs(fract(tiles)-.5);
          paint*=mix(.28,1.,tile)*(1.-.58*smoothstep(.486,.5,max(edge.x,edge.y)));
          float inlay=spot(x-1.188,.011)+spot(x-1.118,.007);
          float repeatZ=abs(mod(z,.137)-.0685);
          inlay+=spot(x-1.158,.018)*spot(repeatZ,.018);
          inlay+=spot(z-8.54,.018)+spot(z-8.59,.008);
          paint=mix(mix(vec3(.098,.005,.012),vec3(.62,.363,.122),sat(inlay))*
            (1.+(h-.0016)*190.),paint,marble);
          shade=.91-.63*spot(x-4.6,.86)*spot(pier,.78);
          shade*=1.-.66*smoothstep(1.31,1.91,x)*(1.-smoothstep(3.32,4.11,x))
            *smoothstep(9.72,10.8,z)*(1.-smoothstep(20.31,21.33,z));
          shade*=1.-.63*spot(P.x-3.25,.44)*smoothstep(2.9,3.9,z)*(1.-smoothstep(9.38,10.42,z));
          shade*=1.-.57*spot(P.x+3.21,.64)*spot(z-4.42,1.22);
          shade*=.45+.55*smoothstep(2.24,2.86,z);
        }
        vec3 L=normalize(vec3(-1.,.488,-.42));
        vec3 col=mix(vec3(.064,.046,.044),vec3(.168,.212,.319),.56+n.y*.41);
        col+=vec3(.15,.225,.39)*spot(mid,1.86)*spot(x-7.5,2.5)*spot(y-5.,4.);
        col+=vec3(.208,.232,.412)*spot(z+4.8,4.8)*spot(y-10.1,4.8);
        col+=vec3(.19,.094,.039)*spot(x-4.6,1.25)*spot(pier,.86)*spot(y,3.);
        col+=vec3(.29,.137,.045)*spot(x-4.03,.88)*spot(pier,.67)*spot(y-2.78,.82);
        col+=vec3(.51,.242,.083)*spot(P.x+3.21,1.)*spot(z-4.42,1.36)*spot(y-1.,1.12);
        col+=vec3(.92,.532,.22)*spot(z+.99,3.38)*spot(x,3.65)*spot(y-2.3,3.3);
        col+=vec3(.19,.168,.131)*sat(dot(L,n))*spot(mid,1.9)*spot(y-11.,4.1);
        col+=vec3(.29,.176,.068)*smoothstep(20.91,23.31,z);
        vec3 sun=throughGlass(P,3.45)*(2.9*sat(dot(L,n))+.26);
        vec3 r=reflect(-v,n);
        float spec=.26*spot(r.y-.42,.14)*spot(r.x+.87,.13);
        float fres=pow(1.-sat(dot(n,v)),5.);
        vec3 shine=vec3(.53,.65,.89)*spot(r.y-.48,.16)*spot(abs(r.x)-.84,.16);
        shine+=vec3(1.,.57,.18)*spot(r.y-.17,.079);
        shine+=vec3(.89,.48,.17)*spot(r.z+.97,.056);
        vec3 radiance=paint*(col+sun)*shade;
        if(brass)radiance+=pigment*(shine+spec)*.92;
        else if(wood)radiance+=(shine+spec)*(.019+fres*.11);
        if(ground&&marble>.5){
          // A rough limestone return from the west rose and its lancets.
          float depth=(z+4.78)/max(.001,-r.z);
          vec2 q=(P.xy+r.xy*depth-vec2(0.,10.55))/7.24;
          radiance+=textureLod(rose,q+.5,3.1).rgb*(1.-smoothstep(.48,.51,length(q)))*(.165+.46*fres);
          radiance+=(shine+spec)*(.024+.064*fres);
        }
        if(kind>3.5)radiance=pigment*(1.+.09*sin(clock*7.+z*31.+P.x*22.));
        // Midpoint quadrature along the eye ray. The fragment's actual
        // depth limits the shaft even when walking behind a pillar.
        vec3 beam=vec3(0.);
        for(int i=0;i<SAMPLES;i++){
          vec3 p=P+eye*((float(i)+.5)/float(SAMPLES));
          beam+=throughGlass(p,5.2);
        }
        beam*=min(22.,d)*(.023+.065*pow(sat(dot(-v,L)),4.))/float(SAMPLES);
        float trans=exp(-d*.012);
        gl_FragColor=vec4(radiance*trans+vec3(.092,.088,.116)*(1.-trans)+beam,1.);
      }`
  })
  return {surface,clock}
}

// Clustered shafts, capitals, benches, ribs and fittings are instanced by
// profile. One draw per profile even for a complete arcade of six bays.
const limestone=[0xc6b69f,0],ivory=[0xede0c6,0],shadow=[0x696365,0],oak=[0x754329,1]
const walnut=[0x482723,1],brass=[0xc6934c,2],bronze=[0x68462c,2],slate=[0xb9b0a5,3]
const flame=[[6.3,3.42,.89],4],lamp=[[2.52,1.16,.36],4],silk=[0xf7f1e6,1]
function masonry(scene,surface,mobile){
  const batches=new Map()
  const cube=new T.BoxGeometry()
  const shaft=new T.CylinderGeometry(1,1,1,mobile?8:12)
  const spire=new T.CylinderGeometry(.019,1,1,8)
  const orb=new T.SphereGeometry(1,mobile?10:14,8)
  const torus=new T.TorusGeometry(1,.043,8,72)
  // Circular pointed arches meet at an apex. Width, rise and plane vary by bay.
  const rib=new T.BufferGeometry(),spandrel=new T.BufferGeometry()
  const underside=[],face=[]
  const profile=t=>[2*cos(t*PI/3)-1,sin(t*PI/3)/sin(PI/3)]
  const count=mobile?10:16
  for(const s of sides)for(let i=0;i<count;i++){
    const [a,b]=profile(i/count),[c,d]=profile((i+1)/count)
    const A=[s*a,b],B=[s*c,d]
    const strip=(P,Q,R,S)=>underside.push(...P,...Q,...R,...P,...R,...S)
    strip([...A,-.5],[...B,-.5],[...B,.5],[...A,.5])
    for(const k of sides){
      strip([...A,k*.5],[...B,k*.5],[s*c,d+.066,k*.5],[s*a,b+.066,k*.5])
      face.push(...A,k*.5,...B,k*.5,s*c,1.018,k*.5,...A,k*.5,s*c,1.018,k*.5,s*a,1.018,k*.5)
    }
  }
  for(const [g,points] of [[rib,underside],[spandrel,face]]){
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.computeVertexNormals()
  }
  function stamp(geometry,mat,p,size,yaw=0,rx=0,rz=0){
    if(!batches.has(geometry))batches.set(geometry,[])
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,yaw,rz,'YXZ'))
    matrix.scale(vec(...size)).setPosition(...p)
    batches.get(geometry).push([matrix,mat])
  }
  const box=(m,p,d,yaw=0,rx=0,rz=0)=>stamp(cube,m,p,d,yaw,rx,rz)
  const post=(m,x,z,y0,y1,r,shape=shaft)=>stamp(shape,m,[x,(y0+y1)*.5,z],[r,y1-y0,r])
  const ball=(m,p,rx,ry=rx,rz=rx)=>stamp(orb,m,p,[rx,ry,rz])
  const ring=(m,p,r,yaw=0)=>stamp(torus,m,p,[r,r,r],yaw)
  const arch=(m,x,z,y,r,h,w,yaw=0,fill=false)=>stamp(fill?spandrel:rib,m,[x,y,z],[r,h,w],yaw)
  function flush(){
    for(const [g,list] of batches){
      const mesh=new T.InstancedMesh(g,surface,list.length)
      const finish=new Float32Array(list.length)
      list.forEach(([matrix,[color,type]],i)=>{
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,Array.isArray(color)?new T.Color(...color):new T.Color(color))
        finish[i]=type
      })
      g.setAttribute('finish',new T.InstancedBufferAttribute(finish,1))
      scene.add(mesh)
    }
  }
  return {box,post,ball,ring,arch,stamp,spire,flush}
}

function envelope(scene,kit,rose,lights){
  const {box,post,ball,ring,arch,spire}=kit
  const glass=(map,power)=>new T.MeshBasicMaterial({map,color:new T.Color(power,power,power),alphaTest:.36})
  const lancets=[]
  function windowPanel(x,y,z,a,w,h){
    lancets.push(new T.Matrix4().makeRotationY(a).scale(vec(w,h,1)).setPosition(x,y,z))
    const dx=sin(a)*.049,dz=cos(a)*.049
    const base=y-h*.5,spring=base+h*.6
    box(ivory,[x+dx,base-.09,z+dz],[w+.46,.18,.38],a)
    box(shadow,[x+dx,base-.202,z+dz],[w+.32,.058,.27],a)
    for(const s of sides){
      const across=s*(w/2+.053)
      post(limestone,x+dx+cos(a)*across,z+dz-sin(a)*across,base,spring,.107)
    }
    arch(blackStone,x+dx,z+dz,spring,w*.52,h*.408,.21,a)
    arch(ivory,x+2*dx,z+2*dz,spring,w*.53,h*.418,.124,a)
    box(shadow,[x+dx,base+h*.179,z+dz],[.089,h*.358,.115],a)
    ring(shadow,[x+dx,y+.274*h,z+dz],w*.24,a)
    for(let k=1;k<=4;k++)box(blackStone,[x+dx,base+h*k*.139,z+dz],[w,.026,.053],a)
  }
  const blackStone=[0x3d3436,0]
  box(slate,[0,-.12,8.8],[18.3,.24,32])
  for(const z of [-5.13,22.83]){
    if(z<0)box(limestone,[0,9,z],[18,18,.4])
    else{
      for(const s of sides)box(limestone,[s*5.17,1.53,z],[7.57,3.06,.4])
      box(limestone,[0,10.53,z],[18,14.94,.4])
    }
    const facing=z<0?0:PI
    const front=z<0?-4.86:22.56
    const wheel=new T.Mesh(new T.CircleGeometry(3.63,96),glass(rose,z<0?3.94:2.52))
    wheel.position.set(0,10.55,front)
    wheel.rotation.y=facing
    scene.add(wheel)
    const sign=z<0?1:-1
    ring(shadow,[0,10.55,front+sign*.07],3.686)
    ring(ivory,[0,10.55,front+sign*.14],3.89)
    for(let i=0;i<24;i++){
      const a=tau*i/24
      ball(brass,[3.854*cos(a),10.55+3.854*sin(a),front+.3*sign],.084)
    }
    for(const s of sides){
      windowPanel(6.72*s,4.4,front,facing,3.22,6.02)
      for(let i=0;i<2;i++){
        const x=s*(2.04+1.23*i)
        windowPanel(x,3.56,front,facing,1.11,4.55)
      }
    }
    for(const y of [6.07,6.36])box(ivory,[0,y,front],[9.2,.131,.5])
  }
  for(const s of sides){
    box(limestone,[8.98*s,4.47,8.85],[.42,9.1,27.55])
    box(limestone,[4.6*s,13.36,8.85],[.6,9.2,27.55])
    box(shadow,[6.67*s,9.09,8.85],[4.51,.18,27.56])
    for(const [y,h,w] of [[.19,.38,.46],[.48,.12,.51],[8.91,.22,.46],[9.74,.16,.52]]){
      box(y<1?shadow:ivory,[(y<1?8.71:4.48)*s,y,8.85],[w,h,27.55])
    }
    for(const z of piers){
      const x=4.6*s
      post(limestone,x,z,0,11.54,.41)
      for(let j=0;j<8;j++){
        const angle=tau*j/8
        post(j%2?limestone:ivory,x+.428*cos(angle),z+.428*sin(angle),.45,11.32,j%2?.072:.137)
      }
      for(const [y,r,h] of [[0,.671,.21],[.21,.596,.19],[.4,.621,.098],[.5,.568,.06],
        [4.16,.6,.093],[4.25,.637,.102],[4.36,.682,.13],[8.76,.604,.31],[9.14,.617,.074],[11.13,.613,.225]]){
        post(y===4.25?brass:ivory,x,z,y,y+h,r)
      }
      post(limestone,8.62*s,z,.1,4.54,.296)
      arch(shadow,6.69*s,z,4.36,2.16,4.08,.44)
      arch(ivory,6.69*s,z,4.36,2.08,3.96,.287)
      // Cast metal sconces face inward at the clustered shaft.
      const q=3.89*s
      box(bronze,[4*s,2.48,z],[.41,.065,.099])
      post(bronze,q,z,2.47,2.58,.125)
      post(lamp,q,z,2.58,3.02,.076)
      post(brass,q,z,3.02,3.12,.124,spire)
    }
    for(let i=0;i<piers.length-1;i++){
      const z=piers[i]+2.75
      windowPanel(8.72*s,4.4,z,-s*PI/2,3.25,6.02)
      windowPanel(4.26*s,12.2,z,-s*PI/2,3.44,4.74)
      arch(limestone,4.6*s,z,4.37,2.75,4.54,.49,PI/2,true)
      arch(shadow,4.6*s,z,4.37,2.74,4.46,.62,PI/2)
      arch(ivory,4.6*s,z,4.37,2.56,4.27,.87,PI/2)
      arch(limestone,4.6*s,z,4.37,2.42,4.14,.49,PI/2)
      for(let k=-2;k<=2;k++){
        const zz=z+k*.88
        arch(ivory,4.116*s,zz,9.19,.404,.454,.086,PI/2)
        post(limestone,4.116*s,zz-.419,9.0,9.25,.052)
      }
      arch(ivory,0,z,11.17,hypot(4.6,2.75),5.95,.19,s*Math.atan2(2.75,4.6))
    }
  }
  arch(limestone,0,8.85,11.17,4.62,6.47,27.6)
  for(const z of piers){
    arch(ivory,0,z,11.17,4.59,6.04,.351)
    arch(shadow,0,z,11.17,4.45,5.88,.17)
  }
  for(let i=0;i<piers.length-1;i++){
    const z=piers[i]+2.75
    ball(brass,[0,17.15,z],.356,.269,.356)
    // Suspended sanctuary lamps to either side of the central sightline.
    for(const s of sides){
      const x=s*2.98
      post(bronze,x,z,5.15,16,.016)
      post(brass,x,z,4.89,5.21,.286,spire)
      post(blackStone,x,z,4.37,4.91,.219)
      post(lamp,x,z,4.43,4.824,.239)
      for(let j=0;j<8;j++)post(bronze,x+.242*cos(tau*j/8),z+.242*sin(tau*j/8),4.38,4.89,.021)
      post(brass,x,z,4.37,4.42,.268)
      ball(brass,[x,4.29,z],.114,.16,.114)
    }
  }
  const glassPanes=new T.InstancedMesh(new T.PlaneGeometry(),glass(lights,2.38),lancets.length)
  lancets.forEach((matrix,i)=>glassPanes.setMatrixAt(i,matrix))
  scene.add(glassPanes)
}

function sanctuary(kit){
  const {box,post,ball,ring,spire}=kit
  function candle(x,y,z,h){
    post(brass,x,z,y,y+.025,.084)
    post(silk,x,z,y+.025,y+h,.044)
    ball(flame,[x,y+h+.062,z],.024,.061,.024)
  }
  for(let i=0;i<3;i++){
    box(ivory,[0,i*.146+.073,-1.34-i*.167],[17.9,.146,7.32-i*.334])
    box(brass,[0,i*.146+.126,2.323-.334*i],[17.4,.012,.012])
  }
  // On the high altar, a gilt tabernacle below a limewood crucifix.
  box(walnut,[0,1.13,-2.76],[6.52,1.4,1.16])
  box(brass,[0,1.84,-2.76],[6.77,.12,1.26])
  for(let i=-6;i<=6;i++){
    box(oak,[i*.49,1.156,-2.138],[.446,1.13,.075])
    archPanel(i*.49,-2.064,.73,.84)
  }
  function archPanel(x,z,y,h){
    for(const s of sides)post(brass,x+s*.177,z,y,y+h*.71,.023)
    kit.arch(brass,x,z,y+h*.71,.18,h*.32,.068)
  }
  box(brass,[0,2.304,-2.31],[.82,.816,.61])
  box(walnut,[0,2.294,-1.99],[.719,.74,.045])
  ring(brass,[0,2.3,-1.939],.259)
  box(brass,[0,2.3,-1.917],[.044,.365,.039])
  box(brass,[0,2.349,-1.917],[.217,.044,.039])
  for(const s of sides){
    for(let i=0;i<3;i++){
      const x=s*(2.06+i*.48)
      post(brass,x,-2.54,1.89,2.19+i*.2,.048)
      candle(x,2.19+i*.2,-2.54,.49)
    }
    for(const [i,h] of [[1,4.04],[2,3.48],[3,3.13]]){
      const x=s*(3.27+i*.39)
      post(blackOak,x,-3.1,.44,h,.19)
      post(brass,x,-3.1,h,h+1.49,.218,spire)
      ball(brass,[x,h+1.45,-3.1],.063)
    }
  }
  // A midnight blue, star-studded reredos behind the cross.
  box([0x213051,1],[0,3.9,-4.832],[2.56,4.16,.138])
  for(const s of sides){
    post(brass,1.29*s,-4.662,1.79,5.98,.056)
    post(blackOak,1.356*s,-4.69,1.79,5.98,.036)
    kit.arch(brass,.61*s,-4.691,4.364,.547,1.32,.039)
    post(brass,1.154*s,-4.691,1.79,4.364,.021)
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      const x=s*(.285+.32*j),y=2.795+i*.442+j%2*.198
      box(brass,[x,y,-4.748],[.019,.105,.018],0,0,PI/4)
      box(brass,[x,y,-4.747],[.019,.105,.018],0,0,-PI/4)
    }
  }
  box(walnut,[0,4.196,-3.22],[.275,4.57,.245])
  box(walnut,[0,5.23,-3.22],[3.06,.255,.248])
  box(brass,[0,4.196,-3.087],[.164,4.57,.027])
  box(brass,[0,5.23,-3.086],[3.06,.159,.027])
  ring(brass,[0,5.166,-3.04],.451)
  // Carved corpus in low relief, with separate limbs and drapery.
  const gilded=[0xe6bc77,2]
  ball(bronze,[0,5.068,-2.895],.219,.259,.175)
  ball(gilded,[.068,5.011,-2.844],.152,.201,.146)
  ball(gilded,[0,4.658,-2.932],.271,.3,.158)
  ball(gilded,[0,4.361,-2.929],.189,.358,.134)
  for(const s of sides){
    box(gilded,[.513*s,4.902,-2.928],[.7,.141,.136],0,0,s*.481)
    box(gilded,[1.033*s,5.128,-2.925],[.53,.112,.105],0,0,s*.271)
    ball(gilded,[1.33*s,5.218,-2.933],.088,.079,.074)
    box(gilded,[.113*s,3.726,-2.902],[.14,.57,.159],0,.103,s*.037)
    box(gilded,[.067*s,3.196,-2.904],[.098,.577,.105],0,-.136,-s*.143)
  }
  ball(gilded,[.015,2.939,-2.856],.093,.148,.129)
  ball(silk,[0,4.046,-2.884],.263,.211,.159)
  box(silk,[-.253,3.923,-2.905],[.121,.354,.088],0,0,-.328)
  // Freestanding altar table and ivory linen.
  box(limestone,[0,.939,.237],[2.98,1.002,1.11])
  box(ivory,[0,1.428,.237],[3.56,.138,1.32])
  box(silk,[0,1.509,.237],[3.579,.031,1.35])
  box(silk,[0,1.308,.909],[3.577,.429,.024])
  box(brass,[0,1.147,.925],[3.56,.033,.013])
  for(let i=-3;i<=3;i++){
    box(shadow,[i*.404,.767,.807],[.344,.51,.031])
    box(ivory,[i*.404,.767,.83],[.307,.47,.026])
    archPanel(i*.404,.853,.552,.465)
  }
  box([0x5c1018,1],[0,.994,.952],[.566,.994,.027])
  for(const s of sides)box(brass,[.257*s,.994,.968],[.017,.994,.016])
  box(brass,[0,.966,.971],[.033,.416,.015])
  box(brass,[0,1.044,.971],[.244,.032,.015])
  for(const s of sides){
    candle(s*1.425,1.525,.307,.34)
    post(brass,3.483*s,.483,.44,1.73,.054)
    post(brass,3.483*s,.483,.44,.92,.261,spire)
    candle(3.483*s,1.73,.483,.544)
  }
  // Oak pews with book rests, kneelers, end caps and cross inlays.
  for(const s of sides)for(let i=0;i<10;i++){
    const z=10.652+1.084*i,x=s*2.624
    box(oak,[x,.461,z],[2.262,.095,.433])
    box(walnut,[x,.731,z+.216],[2.285,.562,.073],0,.125)
    box(oak,[x,1.026,z+.251],[2.33,.084,.103])
    box(walnut,[x,.618,z+.322],[2.19,.052,.134])
    box([0x661a23,1],[x,.153,z+.44],[2.09,.101,.193])
    for(const d of sides){
      const u=x+d*1.093
      box(oak,[u,.391,z],[.132,.78,.483])
      box(walnut,[u,.84,z],[.159,.111,.574])
      box(oak,[u,.504,z+.206],[.153,1.008,.17])
      box(brass,[u+.067*d,.57,z],[.014,.22,.029])
      box(brass,[u+.067*d,.611,z],[.014,.026,.147])
    }
  }
  for(const z of [3.742,5.166]){
    post(bronze,-3.194,z,.071,1,.063)
    post(brass,-3.194,z,0,.11,.21)
  }
  box(bronze,[-3.194,.979,4.454],[.848,.106,1.807])
  for(let j=0;j<4;j++)for(let i=0;i<9;i++){
    const x=-2.899-j*.192,z=3.686+i*.192,y=1.042+j*.091
    box(bronze,[x,y-.037,z],[.19,.071,.19])
    post([0x93111d,1],x,z,y,y+.102,.067)
    if((i+j*2)%5!==0){
      post(lamp,x,z,y+.102,y+.105,.052)
      ball(flame,[x,y+.138,z],.017,.035,.017)
    }
  }
}
const blackOak=[0x39231e,1]

function dust(scene,mobile,clock){
  const g=new T.BufferGeometry(),positions=[]
  let seed=619
  function jitter(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  for(let i=0;i<(mobile?540:1300);i++){
    const x=jitter()*9-4.5
    const z=piers[i%5]+2.75+(x+8.72)*.42+(jitter()-.5)*3.1
    const y=4.4-(x+8.72)*.488+jitter()*3
    if(y>0)positions.push(x,y,z)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  scene.add(new T.Points(g,new T.ShaderMaterial({
    uniforms:{clock},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      varying float light;
      void main(){
        vec3 p=position;
        float phase=dot(p,vec3(11.,43.,71.));
        p.y+=.131*sin(phase+clock*.26);
        p.x+=.054*cos(phase+clock*.49);
        vec4 pv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*pv;
        gl_PointSize=clamp(6./max(.1,-pv.z),1.,3.);
        light=(.29+.26*sin(phase+clock*.698))*(1.-smoothstep(2.,9.,-pv.z));
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        gl_FragColor=vec4(vec3(1.,.826,.625),light*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));
      }`
  })))
}

function plaque(scene,at,yaw,w,h,title,caption){
  const map=painted(1024,Math.round(1024*h/w),(c,width,height)=>{
    c.fillStyle='#251b17';c.fillRect(0,0,width,height)
    c.strokeStyle='#b78c57';c.lineWidth=3;c.strokeRect(9,9,width-18,height-18)
    c.fillStyle='#ffecd0';c.textAlign='center';c.textBaseline='middle'
    c.font='58px Georgia, serif';c.fillText(title,width/2,height*.375,width-50)
    c.fillStyle='#f1bf73';c.font='bold 26px Arial, sans-serif';c.letterSpacing='6px'
    c.fillText(caption,width/2,height*.728,width-60)
  })
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  face.position.set(...at);face.rotation.y=yaw
  scene.add(face)
  return face
}
function screenings(scene,kit,invalidate){
  const {box,post}=kit
  archive.forEach(({x,y,z,w,yaw},i)=>{
    const film=chapters[6].films[i],h=w*9/16
    const at=(u,v,d)=>[x+cos(yaw)*u+sin(yaw)*d,y+v,z-sin(yaw)*u+cos(yaw)*d]
    box(walnut,at(0,-.152,-.082),[w+.119,h+.426,.142],yaw)
    for(const s of sides){
      box(brass,at(s*(w/2+.021),0,-.006),[.033,h+.058,.035],yaw)
      box(brass,at(0,s*(h/2+.019),-.006),[w+.068,.035,.036],yaw)
      const [u,,v]=at(s*.74,0,-.097)
      post(brass,u,v,0,.82,.041)
      box(bronze,[u,.048,v],[.223,.095,.5],yaw)
    }
    const filmPlane=filmScreen(film,w,h,invalidate)
    filmPlane.position.set(x,y,z);filmPlane.rotation.y=yaw
    scene.add(filmPlane)
    plaque(scene,at(0,-h/2-.193,.003),yaw,w-.05,.285,film.title,'LIFE TEEN  /  SUMMER 2026').userData.film=film.id
  })
}
function lift(scene,kit){
  const {box}=kit
  box(blackOak,[0,1.513,25.07],[3.34,3.032,.197])
  box(blackOak,[0,3.081,23.79],[3.34,.158,2.549])
  box(lamp,[0,2.987,23.79],[1.353,.027,1.296])
  box(oak,[0,-.013,23.86],[3.02,.042,2.55])
  plaque(scene,[0,1.79,24.91],PI,1.93,.38,'Return to the studio','GROUND FLOOR')
  plaque(scene,[0,3.331,22.494],PI,2.89,.517,'Studio','LIFT  /  GROUND FLOOR')
  const veneer=painted(384,832,(c,w,h)=>{
    const light=c.createLinearGradient(0,0,0,h)
    light.addColorStop(0,'#39180a');light.addColorStop(.32,'#925c31')
    light.addColorStop(.62,'#61351c');light.addColorStop(1,'#1f0d09')
    c.fillStyle=light;c.fillRect(0,0,w,h)
    c.strokeStyle='#1306031c';c.lineWidth=1.2
    for(let i=0;i<488;i++){
      const x=(i*13.27)%w
      c.beginPath();c.moveTo(x,0)
      c.bezierCurveTo(x+12*sin(x*.13),h*.25,x-8*cos(x*.134),h*.7,x,h);c.stroke()
    }
    c.strokeStyle='#deb57d'
    for(const d of [36,44]){
      c.beginPath();c.moveTo(d,h-43);c.lineTo(d,306)
      c.quadraticCurveTo(d,173,w*.5,2*d);c.quadraticCurveTo(w-d,173,w-d,306)
      c.lineTo(w-d,h-43);c.closePath();c.stroke()
    }
    c.translate(w*.5,h*.51)
    for(let i=0;i<12;i++){
      c.rotate(PI/6);c.beginPath();c.ellipse(48,0,44,9,0,0,tau);c.stroke()
    }
    for(const r of [97,102]){c.beginPath();c.arc(0,0,r,0,tau);c.stroke()}
  })
  const panelMat=new T.MeshBasicMaterial({map:veneer})
  const trimMat=new T.MeshBasicMaterial({color:0xc4934b})
  const leaves=[]
  for(const s of sides){
    box(walnut,[1.541*s,1.503,23.79],[.124,3.02,2.56])
    box(brass,[1.411*s,1.04,23.79],[.089,.078,2.51])
    box(bronze,[1.484*s,1.541,22.613],[.216,3.081,.257])
    box(lamp,[1.379*s,1.568,22.732],[.031,2.984,.026])
    const leaf=new T.Group()
    for(const [mat,x,w,z] of [[panelMat,0,1.399,0],[trimMat,-.655,.034,.056],[trimMat,.629,.022,.056]]){
      const panel=new T.Mesh(new T.BoxGeometry(w,3.028,z===0?.099:.018),mat)
      panel.position.set(s*x,1.516,z)
      leaf.add(panel)
    }
    leaves.push(leaf)
    scene.add(leaf)
  }
  let entered=null
  return (z,t,reduced)=>{
    if(z>23.7&&entered===null)entered=t
    if(z<22)entered=null
    const arrival=reduced?1:entered===null?0:T.MathUtils.smoothstep(t-entered,.12,.93)
    const gap=T.MathUtils.smoothstep(z,20.73,21.99)*Math.max(arrival,1-T.MathUtils.smoothstep(z,23.14,24.1))
    leaves.forEach((leaf,i)=>leaf.position.set(sides[i]*(.699+gap*1.42),0,22.67))
  }
}

export function createCathedral(mobile,invalidate){
  const scene=new T.Scene()
  scene.name='Faith & service · Upper church'
  scene.background=new T.Color(0x181724)
  const rose=stainedGlass(true,mobile),lights=stainedGlass(false,mobile)
  const {surface,clock}=surfaces(rose,lights,mobile)
  const kit=masonry(scene,surface,mobile)
  envelope(scene,kit,rose,lights)
  sanctuary(kit)
  screenings(scene,kit,invalidate)
  const doors=lift(scene,kit)
  kit.flush()
  dust(scene,mobile,clock)
  return {scene,update(t,reduced,camera){
    clock.value=reduced?0:t
    doors(camera.position.z,t,reduced)
  }}
}
