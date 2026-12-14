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
uniform sampler2D picture, glow, depthMap;
uniform highp sampler2DShadow sunDepth;
uniform mat4 invProj, world, toShadow;
uniform float time, exposure;
uniform vec2 px;
uniform vec3 sunward, eye;
float hash(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
vec3 positionAt(vec2 uv){
  vec4 view=invProj*vec4(uv*2.-1.,texture(depthMap,uv).r*2.-1.,1.);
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
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  if(p.z< -18.)return 1.;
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
void main(){
  vec2 p=st-.5;
  float r=dot(p,p);
  vec2 uv=.5+p*(.944+.132*r);
  float n=hash(gl_FragCoord.xy);
  vec3 v=positionAt(uv);
  vec3 delta=(world*vec4(v,0.)).xyz;
  vec2 fringe=p*r*.0035;
  vec3 scene=vec3(texture(picture,uv+fringe).r,texture(picture,uv).g,texture(picture,uv-fringe).b);
  vec3 mist=scatter(delta,n);
  vec3 bloom=halation(uv,1.)*.07+halation(uv,3.)*.104+halation(uv,5.)*.14;
  vec3 col=scene*cavity(v,uv,n)*exp(-min(length(v),16.)*.016)+mist+bloom;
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
    sunDepth:val(null),toShadow:val(sun.shadow.matrix),exposure:val(1.045),invProj:val(camera.projectionMatrixInverse),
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
    render(scene,t){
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
