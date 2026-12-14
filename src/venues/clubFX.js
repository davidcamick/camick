import * as T from 'three'

// All temporal effects in the club share a 128 BPM transport. Quads are
// expanded in camera space, so a walk through a fan of beams changes the
// apparent intersection of the individual shafts.
const shader=(uniforms,vertexShader,fragmentShader,opts={})=>new T.ShaderMaterial({
  uniforms,vertexShader,fragmentShader,toneMapped:false,...opts
})
const glow={blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}
function sprites(parent,material,attributes,order=1){
  const base=new T.PlaneGeometry(1,1)
  const g=new T.InstancedBufferGeometry()
  g.setIndex(base.index)
  g.setAttribute('position',base.getAttribute('position'))
  g.setAttribute('uv',base.getAttribute('uv'))
  for(const [name,list] of Object.entries(attributes)){
    const n=list[0].length
    g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(list.flat()),n))
  }
  g.instanceCount=Object.values(attributes)[0].length
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false;mesh.renderOrder=order
  mesh.raycast=()=>{}
  parent.add(mesh)
  return mesh
}

// LED scanlines and anti-aliased travelling radial bands are evaluated at the
// actual wall UVs. Suppress the pixel mask when the view becomes oblique.
export function ledWalls(group,uniforms){
  const mat=shader(uniforms,`
    varying vec2 st;
    void main(){
      st=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,`
    uniform float beat;
    varying vec2 st;
    void main(){
      vec2 p=(st-.5)*vec2(3.,1.);
      float t=beat*.36;
      float a=atan(p.y,p.x);
      float l=length(p);
      float wave=.025*sin(7.*a+t*4.)+.044*sin(a*3.-t)+.01*sin(18.*a-t*5.);
      float repeatX=fract((l+wave)*3.8-t*.89);
      float edge=abs(repeatX-.5);
      float cut=abs(sin(a*3.+l*4.-t*.55));
      float gain=.22+.78*smoothstep(.0,1.,cut);
      float beam=exp(-edge*23.)*gain;
      float ripple=(.5+.5*cos(l*29.+3.*sin(a+t*.4)-t*5.))*.035;
      float vignette=smoothstep(.018,.17,l)*(1.-smoothstep(.56,1.73,l));
      vec3 dye=mix(vec3(.96,.012,.047),vec3(.012,.39,1.),smoothstep(-.32,.32,p.x+.18*sin(a-t*.78)));
      vec2 dots=st*vec2(440.,150.);
      float pixel=mix(1.-.8*smoothstep(.12,.48,length(fract(dots)-.5)),.83,smoothstep(.12,.7,fwidth(dots.y)));
      float pulse=pow(1.-fract(beat),3.);
      vec3 ink=dye*(.018+ripple+beam*(2.1+pulse))+.21*vec3(1.,.77,.86)*pow(beam,4.);
      gl_FragColor=vec4(vec3(.002,.002,.004)+ink*vignette*pixel,1.);
    }`)
  function wall(x,y,z,w,h,yaw=0){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
    mesh.rotation.y=yaw;mesh.position.set(x,y,z);group.add(mesh)
  }
  wall(0,10.28,-46.91,28.2,8.04)
  wall(0,7,11.9,21.4,7.17,Math.PI)
  for(const s of [-1,1]){
    wall(6.64*s,1.8,11.9,8.13,3.55,Math.PI)
    wall(23.92*s,9.97,-22,32.1,6.27,-s*Math.PI/2)
  }
}
export function lightShow(group,uniforms,rig,mobile) {
  const from=[],to=[],color=[],motion=[],flares=[],glints=[]
  function beam(a,b,rgb,width,arc,speed,phase,rootWidth=.08){
    from.push(a);to.push(b);color.push(rgb)
    motion.push([width,arc,speed,phase])
    if(rootWidth>.03){flares.push(a);glints.push(rgb)}
  }
  for(const s of [-1,1]){
    const tint=s<0?[1,.012,.054]:[.014,.45,1]
    for(let i=0;i<8;i++){
      const z=-4.2-5.2*i
      const a=[s*16.9,10.5,z]
      rig(a,s)
      beam(a,[-s*(8+i*.76),.75,-21-(i-4)*3.95],i%3===1?[.7,.36,1]:tint,1.64,6.2,.27,i*.56)
    }
    for(let i=0;i<7;i++){
      const x=s*(1.6+i*2.54)
      const a=[x,11.1,-34.1]
      rig(a,s)
      beam(a,[x*.31,1.47,-1.1-1.4*i],i%3===1?[.82,.87,1]:tint,1.24,4.6,.35,i*.44)
      const b=[x*.57,8.2,.45]
      rig(b,s)
      beam(b,[-x*.81,1.4,-37+3*i],i%3===1?[.97,.85,1]:tint,1.73,4.2,.22,i*1.08)
    }
    for(let i=0;i<5;i++){
      const a=[s*(1.8+i*3.5),7.1,-40.54]
      rig(a,s)
      beam(a,[s*(6.2-i*1.8),5.,-6],i%2?tint:[.71,.85,1],.65,6.,.61,i*.9)
    }
    const lasers=mobile?9:17
    for(let i=0;i<lasers;i++){
      const f=i/(lasers-1)
      beam([s*13.1,6.2,-40.4],[s*(-19.9+37.5*f),3.6+f*3.,0],tint,.048,2.25,.49,-.67+.33*f,0)
      beam([s*9.3,4.21,-.3],[s*(-18+33*f),3.5+f*4.,-39],tint,.046,2.,.31,f,0)
    }
    for(let i=0;i<4;i++){
      const a=[s*(1.55+.39*i),7.97,3.68]
      rig(a,s)
      beam(a,[s*(i*.65-.39),-.05,.12+i*.6],i===1?[1,.95,.88]:tint,.4,.51,.34,i*.36)
    }
  }
  const shafts=shader(uniforms,`
    attribute vec3 source,dest,ink;
    attribute vec4 programData;
    uniform float beat;
    varying vec3 vColor;
    varying vec2 st;
    varying float seed, laser;
    void main(){
      float t=beat*programData.z+programData.w;
      vec3 b=dest+vec3(sin(t),.39*cos(t*1.2),.68*sin(t*.72))*programData.y;
      vec3 ray=normalize(b-source);
      vec3 centre=mix(source,b,uv.y);
      vec3 tangent=normalize(cross(ray,cameraPosition-source));
      laser=1.-step(.09,programData.x);
      float radius=mix(mix(.095,.021,laser),programData.x,uv.y);
      vec3 p=centre+tangent*(uv.x-.5)*2.*radius;
      st=uv;seed=programData.w;
      float pulse=1.-fract(beat);
      float chase=.57+.43*cos(beat*1.57+seed*2.);
      float bright=.43+.41*chase+.48*pulse*pulse;
      vColor=ink*bright*mix(.31,1.34,laser);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec2 st;
    varying vec3 vColor;
    varying float seed, laser;
    uniform float beat;
    void main(){
      float edge=abs(st.x*2.-1.);
      float haze=.96+.04*sin(st.y*58.+seed+beat*.6)+.023*sin(st.y*137.-beat*1.7);
      float decay=mix(1./(1.+3.*st.y),1.,laser);
      float profile=(1.-smoothstep(.04,.99,edge))*(1.-smoothstep(.74,1.,st.y));
      gl_FragColor=vec4(vColor*profile*decay*haze,1.);
    }`,glow)
  sprites(group,shafts,{source:from,dest:to,ink:color,programData:motion})
  const glimmer=shader(uniforms,`
    attribute vec3 source,ink;
    varying vec2 st;
    varying vec3 col;
    uniform float beat;
    void main(){
      vec4 pos=viewMatrix*vec4(source,1.);
      pos.xy+=position.xy*vec2(3.8,2.5);
      pos.z+=.29;
      st=uv-.5;
      col=ink*(1.+.43*pow(1.-fract(beat),3.));
      gl_Position=projectionMatrix*pos;
    }`,`
    varying vec2 st;
    varying vec3 col;
    void main(){
      float d=length(st*vec2(1.5,1));
      float bloom=.28*exp(-d*9.5)+5.*exp(-d*d*650.);
      float streak=.10*exp(-abs(st.y)*152.)*(1.-smoothstep(.04,.5,abs(st.x)));
      gl_FragColor=vec4(col*(bloom+streak),1.);
    }`,glow)
  sprites(group,glimmer,{source:flares,ink:glints},2)
}

// The plumes catch moving beams as they expand and curl into the haze.
// Each particle follows its own ballistic path and seeded turbulent density.
export function jets(group,uniforms,mobile){
  const origins=[],seeds=[]
  let seed=179
  const rand=()=>((seed=(seed*16807)%2147483647)/2147483647)
  for(const s of [-1,1])for(const x of [2.9,6.91,9.5]){
    for(let i=0;i<(mobile?22:38);i++){
      origins.push([s*x,.19,-1.06])
      seeds.push([rand(),rand(),rand(),rand()])
    }
  }
  const material=shader(uniforms,`
    uniform float beat;
    attribute vec3 outlet;
    attribute vec4 randomData;
    varying vec2 st;
    varying vec3 tint;
    varying float alpha;
    void main(){
      float r=randomData.z;
      float t=mod(beat,16.)*.46875;
      float life=t-r*1.45;
      float a=clamp(life,0.,2.8);
      float h=(3.1+randomData.w*3.8)*(1.-exp(-a*2.45));
      float sway=.014+h*(.094+a*.11);
      vec3 p=outlet+vec3((randomData.x-.5)*sway+.12*sin(r*13.+t),h,(randomData.y-.5)*sway-.37*a*a);
      float size=.11+h*.17+.26*a;
      vec4 center=viewMatrix*vec4(p,1.);
      center.xy+=position.xy*size;
      st=uv-.5;
      alpha=step(0.,life)*(1.-smoothstep(.39,2.66,a))*.41;
      tint=mix(vec3(1.6,.59,.6),vec3(.34,.77,1.65),step(0.,p.x));
      tint=mix(tint,vec3(2.55,2.26,2.),exp(-a*4.))*(.47+.42*randomData.x);
      gl_Position=alpha>0.?projectionMatrix*center:vec4(3.,3.,3.,1.);
    }`,`
    varying vec2 st;
    varying vec3 tint;
    varying float alpha;
    uniform float beat;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.,157.)))*43758.545);}
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),
                 mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
    }
    void main(){
      float d=length(st);
      if(d>.5)discard;
      vec2 uv=st*4.+vec2(.12,-.18)*beat;
      float n=.55*noise(uv)+.31*noise(uv*2.3)+.14*noise(uv*5.);
      float density=1.-smoothstep(.04,.48,d+.20*(n-.5));
      gl_FragColor=vec4(tint,density*alpha*(.5+.7*n));
    }`,{transparent:true,depthWrite:false})
  sprites(group,material,{outlet:origins,randomData:seeds},3)
}
