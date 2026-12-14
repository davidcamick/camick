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
uniform float time, exposure, venue, veil;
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
  // Terminate at the studio envelope. Never accumulate haze in the landscape.
  vec3 wall=(vec3(8.,2.7,11.)-sign(rd)*(eye-vec3(0.,2.7,0.)))/max(abs(rd),vec3(.00001));
  dist=min(dist,min(wall.x,min(wall.y,wall.z)));
  vec3 a=(toShadow*vec4(eye,1.)).xyz;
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
  vec2 fringe=p*r*.0035;
  vec3 scene=vec3(texture(picture,uv+fringe).r,texture(picture,uv).g,texture(picture,uv-fringe).b);
  scene=antiAlias(uv,scene);
  vec3 mist=vec3(0.);
  if (venue<.5)mist=scatter(delta,n)*1.16;
  else if(venue<1.5){
    // Dust in the tunnel gives way to the wider atmospheric veil in the bowl.
    float sunAngle=max(0.,dot(normalize(delta),sunward));
    mist=(vec3(.065,.038,.052)+vec3(.152,.078,.028)*pow(sunAngle,6.))*
      (1.-exp(-length(v)*.008))*veil;
  }else mist=vec3(.044,.018,.072)*(1.-exp(-length(v)*.028));
  vec3 bloom=halation(uv,1.)*.07+halation(uv,3.)*.104+halation(uv,5.)*.14;
  vec3 col=scene*cavity(v,uv,n)*exp(-min(length(v),16.)*.016)+mist+bloom*(venue>1.5?1.47:1.18);
  // Warm highlights with a cooler toe. Fitted ACES curve on linear radiance.
  col*=exposure*(1.-.98*r);
  col+=vec3(.001,.003,.006)*exp(-col*5.);
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
  col=mix(vec3(dot(col,vec3(.24,.68,.08))),col,.91);
  col=clamp(col,0.,1.);
  col=mix(12.92*col,1.055*pow(col,vec3(1./2.4))-.055,step(vec3(.0031308),col));
  float grain=hash(gl_FragCoord.xy+floor(time*23.97)*vec2(13.,31.))-.5;
  col+=grain*.037;
  gl_FragColor=vec4(col,1.);
}`

export function optics(renderer,camera,light,type,mobile){
  const {sun,dir}=light
  const image=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)})
  const glow=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2))
  quad.material.dispose()
  quad.frustumCulled=false
  const val=value=>({value})
  const u={
    picture:val(image.texture),px:val(new T.Vector2()),depthMap:val(image.depthTexture),glow:val(glow.texture),
    sunDepth:val(null),toShadow:val(sun.shadow.matrix),exposure:val(1.045),venue:val(0),veil:val(0),invProj:val(camera.projectionMatrixInverse),
    eye:val(camera.position),world:val(camera.matrixWorld),sunward:val(dir),time:val(0)
  }
  const pass=(fragmentShader,uniforms)=>new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,
    defines:{STEPS:mobile?13:23,TAPS:mobile?6:10}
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
      u.veil.value=zone===1?T.MathUtils.clamp((85-camera.position.z)/16,0,1):0
      u.exposure.value=zone===2?1.12:zone===1?.97:1.045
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
