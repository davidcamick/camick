import * as T from 'three'

const vertexShader=`
varying vec2 st;
void main(){
  st=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`
// Downsample bright values before the lens transform. Float targets retain the
// sun's energy across the mip chain. A bounded knee keeps its centre defined.
const highlights=`
varying vec2 st;
uniform sampler2D picture;
uniform vec2 px;
void main(){
  vec3 s = texture2D(picture, st+px).rgb+texture2D(picture,st-px).rgb+
           texture2D(picture, st+px*vec2(1.,-1.)).rgb+texture2D(picture,st+px*vec2(-1.,1.)).rgb;
  s=min(s*.25,vec3(14.));
  gl_FragColor=vec4(s*smoothstep(.36,2.,max(s.r,max(s.g,s.b))),1.);
}`
const lens=`
varying vec2 st;
uniform sampler2D picture, glow;
uniform highp sampler2D depthMap;
uniform highp sampler2DShadow sunDepth;
uniform mat4 invProj, world, toShadow;
uniform float time, exposure, venue, daylight;
uniform vec2 px;
uniform vec3 sunward, eye;
float hash(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
vec3 positionAt(vec2 uv){
  // Unproject at the sampled texel centre, including under barrel distortion.
  vec2 snapped=(floor(uv/px)+.5)*px;
  vec4 view=invProj*vec4(snapped*2.-1.,texture(depthMap,snapped).r*2.-1.,1.);
  return view.xyz/view.w;
}
vec3 scatter(vec3 delta,float noise){
  float dist=min(length(delta),26.);
  vec3 rd=normalize(delta);
  // Intersect the ray with the indoor volume, including its entry face.
  // Looking out over the railing has zero indoor air along the ray. Looking
  // back through the doorway still reveals the sun shafts inside.
  vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),rd))/max(abs(rd),vec3(.00001));
  vec3 lo=(vec3(-8.,0.,-11.)-eye)*inv;
  vec3 hi=(vec3(8.,5.4,11.)-eye)*inv;
  vec3 nearT=min(lo,hi),farT=max(lo,hi);
  float enter=max(0.,max(nearT.x,max(nearT.y,nearT.z)));
  dist=max(0.,min(dist,min(farT.x,min(farT.y,farT.z)))-enter);
  vec3 denLo=(vec3(.65,0.,11.)-eye)*inv;
  vec3 denHi=(vec3(8.,3.6,18.35)-eye)*inv;
  nearT=min(denLo,denHi);farT=max(denLo,denHi);
  float start=max(0.,max(nearT.x,max(nearT.y,nearT.z)));
  float den=max(0.,min(length(delta),min(farT.x,min(farT.y,farT.z)))-start);
  if(den>0.)enter=min(enter,start);
  dist+=den;
  if(dist<=0.)return vec3(0.);
  vec3 a=(toShadow*vec4(eye+rd*enter,1.)).xyz;
  vec3 b=(toShadow*vec4(rd*dist,0.)).xyz/float(STEPS);
  float energy=0.;
  for(int i=0;i<STEPS;i++){
    vec3 uvz=a+b*(float(i)+noise);
    energy+=texture(sunDepth,uvz);
  }
  float theta=max(0.,dot(rd,sunward));
  float phase=.74+.55*theta+2.5*pow(theta,8.)+11.*pow(theta,125.);
  return vec3(.019,.0094,.0031)*(energy*dist/float(STEPS))*phase;
}
// The suite sits in the stadium's local coordinate system. Accumulate
// single scattering through the folding panes up to the first opaque hit.
// Outside, integrate the broad overlapping banks of the east light bridge
// through a cooler, denser layer just above the grass.
float clearPane(vec2 q) {
  float x=abs(q.x);
  return (1.-smoothstep(5.27,5.34,x))*smoothstep(.11,.18,q.y)*
    (1.-smoothstep(3.05,3.12,q.y))*smoothstep(.023,.057,abs(x-2.68))*
    (1.-(1.-smoothstep(1.04,1.10,x))*(1.-smoothstep(.123,.166,abs(q.y-2.58))));
}
vec3 suiteAir(vec3 delta,float jitter){
  vec3 rd=normalize(delta);
  float d=length(delta);
  float exitAt=rd.z<-.0001?-eye.z/rd.z:1.e4;
  float inside=min(18.,min(exitAt,d));
  float scatterWeight=0.;
  float amber=0.;
  // Sample neighbouring rows of floodlights, so the mullion shadow
  // softens with distance from the glass.
  for(int i=0;i<STEPS;i++){
    float u=(float(i)+jitter)/float(STEPS);
    vec3 p=eye+rd*inside*u;
    float x=abs(p.x);
    vec2 hit=p.xy+vec2(.128*sin(float(i)*2.4),.154)*p.z;
    float shaft=clearPane(hit)*exp(-.235*p.z);
    scatterWeight+=shaft*(1.-smoothstep(8.8,9.35,p.z));
    float strip=mix(4.86,1.76,smoothstep(8.89,9.44,p.z));
    vec2 h=vec2(x-strip,p.y-2.92);
    amber+=1./(1.+dot(h,h)*2.1);
  }
  float fwd=max(0.,-rd.z);
  vec3 mist=(vec3(.007,.010,.014)*scatterWeight*(.37+pow(fwd,10.))+
    vec3(.012,.006,.0022)*amber)*inside/float(STEPS);
  float air=clamp(d-exitAt,0.,176.);
  if(air>.01){
    float L=clamp(air/160.,0.,1.);
    vec3 mid=eye+rd*(exitAt+.54*air);
    float density=1.+.21*cos(mid.x*.139+mid.z*.061+time*.17)*sin(mid.z*.12+time*.08);
    float pitchFog=exp(-abs(mid.y+15.)*.049);
    vec3 cold=vec3(.071,.089,.128);
    mist+=cold*(1.-exp(-L*1.27))*density*(.44+.56*pitchFog);
    // The closest section of the canopy projects to two adjacent lamps.
    // Metric offsets give a stable penumbra across the entire zoom range.
    if(rd.z<-.42){
      float plane=(-160.16-eye.z)/rd.z;
      vec2 bridge=eye.xy+rd.xy*plane;
      float bay=clamp(floor(bridge.x/7.4375)+.5,-7.5,7.5);
      vec2 r=vec2(bridge.x-7.4375*bay,bridge.y-26.8+.68*pow(abs(bay/16.),2.));
      float allowance=1.-smoothstep(56.,76.,abs(bridge.x));
      float column=1./(1.+pow(abs(r.x/2.15),2.));
      float zone=smoothstep(105.,151.,air)*allowance;
      float core=exp(-.20*dot(r*vec2(.57,1.),r*vec2(.57,1.)));
      float halo=.33/(1.+.102*r.y*r.y)*(.51+.49*column);
      float streak=.14*exp(-abs(r.y)*3.5);
      float spill=.067*exp(-abs(r.y)*.079);
      mist+=vec3(.76,.87,1.04)*(core*.6+halo+streak+spill)*zone;
    }
  }
  return mist;
}
float cavity(vec3 p,vec2 uv,float noise) {
  if(p.z< -18.)return 1.;
  // Derivatives of a distorted nearest-depth fetch produce false annular
  // shadows. Use one-texel differences from the nearer side of silhouettes.
  vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
  vec3 l=p-positionAt(uv-dx),r=positionAt(uv+dx)-p;
  vec3 b=p-positionAt(uv-dy),aTop=positionAt(uv+dy)-p;
  vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(aTop.z)?b:aTop));
  float sum=0.;
  float a=noise*6.283185;
  vec2 axis=vec2(cos(a),sin(a));
  float radius=clamp(115./(-p.z),6.,65.);
  for(int i=0;i<TAPS;i++){
    vec2 sampleUV=uv+px*axis*(2.+radius*float(i)/float(TAPS));
    vec3 d=positionAt(sampleUV)-p;
    float r=length(d);
    sum+=max(0.,dot(n,d)/max(.001,r)-.09)*(1.-smoothstep(.025,.67,r));
    axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
  }
  return max(.36,1.-sum*2.6/float(TAPS));
}
vec3 halation(vec2 uv,float level){
  vec2 d=px*exp2(level)*1.42;
  return .25*(textureLod(glow,uv+d,level).rgb+textureLod(glow,uv-d,level).rgb+
      textureLod(glow,uv+d*vec2(1.,-1.),level).rgb+textureLod(glow,uv+d*vec2(-1.,1.),level).rgb);
}
float luma(vec3 color){
  return sqrt(dot(min(color,vec3(6.)),vec3(.23,.67,.1)));
}
vec3 antiAlias(vec2 uv,vec3 c){
  vec2 offset=px*.73;
  float nw=luma(texture(picture,uv-offset).rgb);
  float ne=luma(texture(picture,uv+vec2(offset.x,-offset.y)).rgb);
  float sw=luma(texture(picture,uv+vec2(-offset.x,offset.y)).rgb);
  float se=luma(texture(picture,uv+offset).rgb);
  float low=min(min(nw,ne),min(sw,se)), high=max(max(nw,ne),max(sw,se));
  if(high-low<max(.07,high*.13))return c;
  vec2 edge=vec2((sw+se)-(nw+ne),(nw+sw)-(ne+se));
  edge=clamp(edge/(min(abs(edge.x),abs(edge.y))+.04*(nw+ne+sw+se)+.01),-3.,3.)*px;
  vec3 pair=.5*(texture(picture,uv-edge*.31).rgb+texture(picture,uv+edge*.31).rgb);
  return mix(c,pair,.67);
}
void main(){
  vec2 p=st-.5;
  float r=dot(p,p);
  vec2 uv=.5+p*(.944+.132*r);
  float n=hash(gl_FragCoord.xy);
  vec3 v=positionAt(uv);
  vec3 delta=(world*vec4(v,0.)).xyz;
  vec2 fringe=p*r*.002;
  vec3 scene=vec3(texture(picture,uv+fringe).r,texture(picture,uv).g,texture(picture,uv-fringe).b);
  scene=antiAlias(uv,scene);
  vec3 mist=vec3(0.);
  if (venue<.5)mist=scatter(delta,n)*1.16*daylight;
  else if(venue<1.5){
    mist=suiteAir(delta,n);
  }else mist=vec3(.041,.028,.019)*(1.-exp(-length(v)*.015));
  // Retain a small, continuous optical core on narrow lights. Do not apply
  // stochastic ambient occlusion to self-lit surfaces or their hot glints.
  vec3 bloom=halation(uv,.25)*.055+halation(uv,2.6)*.105+halation(uv,4.85)*.14;
  float luminous=smoothstep(.19,1.15,max(scene.r,max(scene.g,scene.b)));
  float occlusion=mix(cavity(v,uv,n),1.,.12+.88*luminous);
  vec3 col=scene*occlusion*exp(-min(length(v),16.)*.016)+mist+bloom*(venue>1.5?1.13:(venue>.5?.88:1.18));
  // Warm highlights with a cooler toe. Fitted ACES curve on linear radiance.
  col*=mix(vec3(.31,.49,.72),vec3(1.),daylight);
  col*=exposure*(1.-.98*r);
  col+=vec3(.001,.003,.006)*exp(-col*5.);
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
  col=mix(vec3(dot(col,vec3(.24,.68,.08))),col,.91);
  col=clamp(col,0.,1.);
  col=mix(12.92*col,1.055*pow(col,vec3(1./2.4))-.055,step(vec3(.0031308),col));
  #ifndef RECORDING
  float grain=hash(gl_FragCoord.xy+floor(time*23.97)*vec2(13.,31.))-.5;
  col+=grain*.009*(1.-.85*luminous);
  #endif
  gl_FragColor=vec4(col,1.);
}`

export function optics(renderer,camera,light,type,mobile,recording=false){
  const {sun,dir}=light
  const image=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)})
  const glow=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2))
  quad.material.dispose()
  quad.frustumCulled=false
  const val=value=>({value})
  const u={
    picture:val(image.texture),px:val(new T.Vector2()),depthMap:val(image.depthTexture),glow:val(glow.texture),
    sunDepth:val(null),toShadow:val(sun.shadow.matrix),exposure:val(1.045),venue:val(0),invProj:val(camera.projectionMatrixInverse),
    eye:val(camera.position),world:val(camera.matrixWorld),sunward:val(dir),time:val(0),daylight:val(1)
  }
  const pass=(fragmentShader,uniforms)=>new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,
    defines:recording?{STEPS:28,TAPS:14,RECORDING:1}:{STEPS:mobile?13:23,TAPS:mobile?6:10}
  })
  const bright=pass(highlights,{picture:u.picture,px:u.px}), finish=pass(lens,u)
  return {
    resize(w,h){
      image.setSize(w,h)
      glow.setSize(Math.max(2,w>>2),Math.max(2,h>>2))
      u.px.value.set(1/w,1/h)
    },
    render(scene,t,zone=0){
      u.venue.value=zone
      u.daylight.value=zone?1:(sun.userData.daylight??1)
      const outdoor=T.MathUtils.smoothstep(Math.max(-8-camera.position.x,-11-camera.position.z),-.4,1.25)
      u.exposure.value=zone===2?1.12:zone===1?.97:zone===0?1.045-.32*outdoor:1.045
      renderer.setRenderTarget(image)
      renderer.render(scene,camera)
      u.sunDepth.value=sun.shadow.map.depthTexture
      u.time.value=t
      quad.material=bright
      renderer.setRenderTarget(glow)
      renderer.render(quad,camera)
      quad.material=finish
      renderer.setRenderTarget(null)
      renderer.render(quad,camera)
    },
    dispose(){
      image.dispose();glow.dispose();bright.dispose();finish.dispose();quad.geometry.dispose()
    }
  }
}
