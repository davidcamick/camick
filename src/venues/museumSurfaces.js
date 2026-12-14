import * as T from 'three'
import { concrete, reflectionFilter } from '../studio/materials.js'
import { exhibits } from './museumPath.mjs'

// Keep the studio's cached concrete maps alive when this room is disposed.
// The two copies share the CPU-side texels and their linear height data.
function stone(floor){
  const {map,bumpMap}=concrete(floor)
  const albedo=map.clone(), relief=bumpMap.clone()
  albedo.needsUpdate=relief.needsUpdate=true
  return {albedo:{value:albedo},relief:{value:relief}}
}
const locations=exhibits.map(([x,z,a])=>new T.Vector4(x,z,Math.sin(a),Math.cos(a)))
const vertexShader=`
varying vec3 P, N;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  P=world.xyz; N=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
const grain=`
uniform sampler2D albedo,relief;
uniform vec4 cases[4];
varying vec3 P,N;
float sat(float t){return clamp(t,0.,1.);}
float sq(float x){return x*x;}
float glow(float d,float width){return exp2(-sq(d/width));}
float length2(vec2 v){return dot(v,v);}
float pier(float z){return min(abs(mod(z+.4,6.)-0.),abs(mod(z+.4,6.)-6.));}
// Screen partial derivative bump mapping. The same texel supplies abrasive
// damage and the local lobe width, including the polished grind marks.
vec3 bumped(vec3 n,float h){
  vec3 a=dFdx(P),b=dFdy(P);
  vec3 u=cross(b,n),v=cross(n,a);
  float determinant=dot(a,u);
  vec3 dh=dFdx(h)*u+dFdy(h)*v;
  return normalize(n-sign(determinant)*dh/max(1.e-9,abs(determinant)));
}
`

export function surface(){
  return new T.ShaderMaterial({
    uniforms:{...stone(false),cases:{value:locations}},
    vertexShader: `
    attribute vec3 tint;
    attribute vec3 finish;
    varying vec3 base,medium;
    `+vertexShader.replace('P=world.xyz;', 'P=world.xyz; base=tint; medium=finish;'),
    fragmentShader: grain+`
    varying vec3 base,medium;
    // The ceiling, illuminated screens and recessed sconces projected onto
    // a curved surface. A broad softbox lobe lifts matte metals too.
    vec3 reflected(vec3 R,float r) {
      float lobe=.025+r*.27;
      float angle=atan(R.x,R.z);
      float reflection=glow(sin(angle*3.+.35),lobe);
      float stripe=glow(R.y-.34,lobe);
      float air=glow(R.y-.93,.3);
      return vec3(.012,.019,.027)+
        vec3(1.,.76,.52)*(.22*air+reflection*(.42+stripe)*(.98-r*.66)+stripe*.21)+
        vec3(.36,.57,.78)*glow(R.x+.53,lobe)*glow(R.y-.23,.39);
    }
    void main(){
      vec3 n=normalize(N);
      vec3 view=normalize(cameraPosition-P);
      float rough=medium.x,metal=medium.y;
      float type=medium.z;
      vec2 st=vec2(dot(P.xz,vec2(n.z,-n.x)),P.y);
      if(abs(n.y)>.7)st=P.xz;
      vec2 tc=st*.38;
      vec3 mineral=texture2D(albedo,tc).rgb;
      vec2 bed=texture2D(relief,tc).rg;
      float amplitude=type>1.5?.006:type>.5?.022:.00024;
      n=bumped(n,bed.r*amplitude);
      vec3 paint=base;
      if(type>.5&&type<2.5){
        rough=clamp(rough+(bed.g-.8)*.4,.09,.94);
        paint*=mix(vec3(1.),mineral*3.1,type>1.5?.55:.94);
      }
      float x=abs(P.x),y=P.y,z=P.z;
      float seam=pier(z);
      // Penumbrae of the plinths and ceiling profiles are evaluated against
      // their footprints. Preserve contact up to the actual wall junction.
      float shadow=(.43+.57*smoothstep(-.02,.56,4.2-y))*(.26+.74*smoothstep(0.,.51,y));
      shadow*=1.-.3*glow(seam,.27)*smoothstep(2.3,3.2,x);
      shadow*=1.-.44*glow(min(z,19.5-z),.29)*smoothstep(2.8,3.4,x);
      vec3 light=mix(vec3(.105,.112,.159),vec3(.19,.17,.155),sat(n.y*.62+.5));
      // Three asymmetric light sources in each longitudinal bay.
      float strip=glow(y-3.7,.48);
      float cove=glow(seam,.81)*glow(y-1.92,1.04);
      float uplight=glow(x-3.1,.67);
      float screen=glow(z-14.6,2.34)*glow(P.x+3.2,2.5)
                 +glow(z-8.6,2.34)*glow(P.x-3.2,2.5)+glow(z-.2,2.6)*glow(x,2.5);
      light+=vec3(.14,.21,.24)*screen;
      light+=vec3(1.,.51,.21)*uplight*(.55*strip+cove*.76+.18*glow(y-.18,.31));
      light+=vec3(.7,.37,.19)*glow(x-1.89,.51)*glow(y-4.,.32);
      float wallwash=glow(seam-2.49,1.07)*glow(y-2.42,1.55);
      light+=vec3(.44,.28,.15)*wallwash*uplight;
      float kicker=0.;
      float displayShadow=1.;
      for(int i=0;i<4;i++){
        vec2 delta=cases[i].xy-P.xz;
        if(abs(y-1.007)<.0004 && length2(delta)<.6 && n.y>.90){
          // Foot shadows on the stone insert. Signed-distance footprints
          // preserve crisp contact under each mount and softer penumbrae
          // under the reels and the edges of the housings.
          vec2 q=-vec2(dot(delta,cases[i].wz*vec2(1.,-1.)),dot(delta,cases[i].zw));
          if(i==0) q=mat2(.946,-.324,.324,.946)*q;
          vec2 foot=(i==0)?vec2(.319,.155):i==1?vec2(.335,.14):vec2(.516,.147);
          float dist=length(max(abs(q)-foot,vec2(0.)));
          float shade=1.-smoothstep(.0,.052,dist);
          float soft=glow(q.x,.48)*glow(q.y,.21);
          if(i==3){
            shade=1.-smoothstep(.28,.315,length(q-vec2(-.16,.068)));
            soft=glow(q.x-.19,.33)*glow(q.y+.026,.075);
          }
          displayShadow*=1.-max(shade*.75,soft*.44);
        }
        float cone=exp2(-length2(delta)/sq(max(.18,.25*(4.25-y)+.12)));
        vec3 L=normalize(vec3(delta.x-cases[i].z*.34,3.88-y,delta.y-cases[i].w*.34));
        light+=vec3(1.,.76,.51)*cone*(.63+1.74*sat(dot(n,L)));
        kicker+=cone*pow(sat(dot(n,normalize(L+view))),mix(96.,15.,rough));
      }
      float mask=.47+.53*smoothstep(.0,.12,abs(y-1.003));
      // Only details positioned on top of the plinth receive this occlusion.
      light*=mix(1.,mask,1.-smoothstep(2.68,3.08,x));
      vec3 R=reflect(-view,n);
      float F=pow(1.-sat(dot(n,view)),5.);
      vec3 env=reflected(R,rough);
      vec3 F0=mix(vec3(.036),paint,metal);
      vec3 spec=(mix(F0,vec3(.89-rough*.6),F))*(env+vec3(2.,1.47,.92)*kicker);
      if(type>2.5){
        // Cut-pile velvet, grey in grazing light and wine-red in the folds.
        float nap=texture2D(relief,st*vec2(2.,.24)).r;
        paint*=.51+nap*.62;
        spec*=.38;
        light+=vec3(.29,.14,.09)*(1.+pow(1.-sat(abs(dot(n,view))),3.));
      }
      vec3 col=(paint*light*(1.-metal*.74)+spec)*shadow*displayShadow;
      gl_FragColor=vec4(col,1.);
    }`
  })
}

export function vitrine(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,
    vertexShader,
    fragmentShader:`
      varying vec3 P,N;
      void main(){
        vec3 V=normalize(cameraPosition-P), n=normalize(N);
        vec3 R=reflect(-V,n);
        float fresnel=.025+.34*pow(1.-abs(dot(V,n)),4.);
        // Amber edge strips on the opposing gallery wall and a broad
        // reflection from the screen, projected along the mirrored ray.
        float t=(3.4-sign(R.x)*P.x)/max(.12,abs(R.x));
        vec3 q=P+R*t;
        float v=1.-smoothstep(.0,.115,abs(mod(q.z+3.4,6.)-3.));
        float h=1.-smoothstep(.58,.69,abs(q.y-1.83));
        float screen=1.-smoothstep(1.,1.32,abs(q.y-1.63));
        vec3 f=vec3(.17,.22,.26)+screen*vec3(.21,.25,.26)+vec3(1.6,1.02,.59)*v*h;
        gl_FragColor=vec4(f*fresnel,1.);
      }`
  })
}

export function polishedFloor(root,mobile) {
  const mirror=new T.PerspectiveCamera()
  mirror.matrixAutoUpdate=false
  const flip=new T.Matrix4().makeScale(1,-1,1), vp=new T.Matrix4()
  const uniforms={...stone(true),cases:{value:locations},reflected:{value:null},vp:{value:vp}}
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:grain+`
    uniform mat4 vp;
    uniform sampler2D reflected;
    ${reflectionFilter}
    void main(){
      vec2 st=P.xz;
      vec2 uv=st/3.8;
      vec2 grain=texture2D(relief,uv).rg;
      vec2 slab=vec2(st.x/1.13,(st.y+.4)/1.50);
      vec2 margin=.5-abs(fract(slab)-.5);
      float gap=min(margin.x,margin.y);
      float stepWidth=max(.0002,fwidth(gap));
      float joint=smoothstep(.001-stepWidth,.003+stepWidth,gap);
      vec2 polish=texture(relief,uv,1.25).rg;
      float h=mix(grain.r,polish.r,.79)*.007+joint*.0016;
      vec3 n=bumped(vec3(0.,1.,0.),h);
      vec3 V=normalize(cameraPosition-P);
      float angle=sat(dot(V,n));
      float x=abs(P.x);
      vec4 projected=vp*vec4(P,1.);
      vec2 mirrorUV=.5+projected.xy/projected.w*.5;
      mirrorUV+=clamp(n.xz,vec2(-.07),vec2(.07))*(.046-.034*angle);
      float rough=clamp(mix(grain.g,polish.g,.8),.07,.67);
      vec3 reflectedLight=softMirror(reflected,mirrorUV,1.32+4.*rough);
      reflectedLight+=.17*textureLod(reflected,mirrorUV,.64+2.*rough).rgb;
      float ink=abs(x-.934);
      float brass=1.-smoothstep(.003,.007+fwidth(ink),ink);
      float stamp=dot(sin(floor(slab)*vec2(2.21,6.1)),vec2(.037,.023));
      vec3 base=texture2D(albedo,uv).rgb*vec3(.39,.36,.36)*(.94+stamp);
      float ao=.37+.63*smoothstep(.08,.74,min(3.4-x,min(P.z,19.5-P.z)));
      for(int i=0;i<4;i++){
        vec2 d=st-cases[i].xy;
        vec2 q=max(vec2(0.),abs(vec2(dot(d,cases[i].wz*vec2(1.,-1.)),dot(d,cases[i].zw)))-vec2(.54,.385));
        ao*=.22+.78*smoothstep(0.,.65,length(q));
      }
      float pool=glow(pier(st.y),1.)*glow(x-3.2,1.61);
      vec3 illumination=vec3(.22,.19,.17)+vec3(.37,.19,.08)*pool;
      vec3 reflection=reflectedLight*(.093+.33*pow(1.-angle,3.))*(1.33-rough);
      vec3 stone=base*illumination+reflection;
      vec3 gold=vec3(.19,.093,.033)+reflectedLight*vec3(.43,.3,.19);
      gl_FragColor=vec4(mix(stone,gold,brass)*ao*(.39+.61*joint),1.);
    }`
  })
  const floor=new T.Mesh(new T.PlaneGeometry(6.8,19.50).rotateX(-Math.PI/2).translate(0,0,9.75),material)
  root.add(floor)
  let target
  // Match the physical lens, including head roll. Restrict the fill rate
  // for the rough reflection. Trilinear mip levels provide its specular cone.
  root.userData.reflect=(renderer,scene,camera)=>{
    if(!target){
      const hdr=renderer.extensions.has('EXT_color_buffer_float')
      target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
        generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
      uniforms.reflected.value=target.texture
    }
    const {width,height}=renderer.domElement
    const scale=mobile?.43:.50
    target.setSize(Math.max(2,Math.floor(width*scale)),Math.max(2,Math.floor(height*scale)))
    mirror.matrix.copy(flip).multiply(camera.matrixWorld).multiply(flip)
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    mirror.updateMatrixWorld(true)
    vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const previous=renderer.getRenderTarget()
    floor.visible=false
    renderer.setRenderTarget(target)
    renderer.render(scene,mirror)
    renderer.setRenderTarget(previous)
    floor.visible=true
  }
  root.userData.dispose=()=>target?.dispose()
}
