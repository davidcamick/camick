import * as T from 'three'
import { concrete, reflectionFilter } from '../studio/materials.js'
import { asset } from '../data/asset.js'
import { sampleMap } from '../world/textureCanvas.js'

// The suite has its own local surface model. Each solid stores base colour
// in instanceColor, with its finish in a second instanced attribute. Use
// metre coordinates for the texture projection across panels and mitres.
const vertexShader=`
varying vec3 p,n,pigment;
varying float kind;
#ifdef USE_INSTANCING
  attribute float finish;
#endif
void main(){
  vec4 local=vec4(position,1.);
  n=normal;
  #ifdef USE_INSTANCING
    local=instanceMatrix*local;
    mat3 m=mat3(instanceMatrix);
    vec3 l=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    n=normalize(m*(normal/l));
    pigment=instanceColor;
    kind=finish;
  #else
    pigment=vec3(.31,.275,.26);
    kind=0.;
  #endif
  n=mat3(modelMatrix)*n;
  p=(modelMatrix*local).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

const fragmentShader=`
varying vec3 p,n,pigment;
varying float kind;
uniform sampler2D stone,finishMap,timber,woodGrain,woodRough;
uniform sampler2D projected;
uniform mat4 reflectedVP;
uniform float gain;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float ring(vec2 p){return dot(p,p);}
float lightBand(float x,float width){return 1./(1.+sq(x/width));}
const vec3 amber=vec3(1.,.566,.255);
const vec3 bulb=vec3(1.,.727,.461);
const vec3 stadium=vec3(.78,.875,1.);
${reflectionFilter}
vec3 reflection(vec3 v,float level){
  vec4 clip=reflectedVP*vec4(p,1.);
  vec2 st=.5+.5*clip.xy/max(.001,clip.w);
  st+=v.xy;
  float edge=1.-smoothstep(.44,.5,max(abs(st.x-.5),abs(st.y-.5)));
  return gain*edge*softMirror(projected,st,level);
}
// The narrow dark lines are the gaps between leaves of the folding glass.
// Integrate their penumbrae as projected shadows from the light banks.
float aperture(vec2 q,float r){
  float edge=min(min(q.y-.135,3.15-q.y),5.3-abs(q.x));
  float shade=smoothstep(-r,r,edge);
  return shade*(1.-.64*(1.-smoothstep(.0,r+.035,abs(abs(q.x)-2.68))));
}
void main(){
  vec3 V=normalize(cameraPosition-p);
  vec3 N=normalize(n);
  vec3 dye=pigment;
  vec3 al=abs(N);
  vec2 plane=al.y>.65?p.xz:(al.x>.62?p.zy:p.xy);
  float grainScale=kind>2.5?1.74:.51;
  vec2 st=plane*grainScale;
  vec4 relief=texture2D(finishMap,st);
  vec2 delta=vec2(.0009765625,0.);
  vec2 slope=relief.rr-vec2(texture2D(finishMap,st+delta).r,texture2D(finishMap,st+delta.yx).r);
  float rough=relief.g;
  float metal=.0;
  vec3 tex=texture2D(stone,st).rgb;
  #ifdef WINDOW
    vec3 mirror=reflection(vec3(slope*.004,.0),.56);
    float glassF=.029+.29*pow(1.-sat(V.z),4.);
    float dust=sat(tex.g*2.8+relief.g-.62);
    gl_FragColor=vec4(mix(mirror,stadium*.10, .025+dust*.065),glassF+dust*.021);
    return;
  #endif
  #ifdef SLAB
    vec2 cell=abs(fract(plane/vec2(1.8,1.28))-.5);
    vec2 edge=smoothstep(vec2(.496)-.5*fwidth(cell),vec2(.5),cell);
    dye*=tex*(.97-.41*max(edge.x,edge.y));
    rough=clamp(mix(rough,texture(finishMap,st,1.3).g,.8),.15,.86);
    slope*=.21;
  #else
    if(kind>5.5){gl_FragColor=vec4(dye,1.);return;}
    if(kind<.5){
      // Vertical walnut grain and pores. Break up the repeats at the
      // millwork joints while preserving the continuity of each board.
      float board=plane.x/.338;
      float row=floor(fract(floor(board)*.618034+.13)*8.);
      vec2 wood=vec2(.034+plane.y*.268,.032+row*.107+.062*fract(board));
      vec3 veneer=texture2D(timber,wood).rgb;
      slope=(texture2D(woodGrain,wood).yx-.5)*.49;
      dye*=clamp(veneer*vec3(4.7,5.7,7.2),vec3(.135),vec3(2.));
      rough=.19+texture2D(woodRough,wood).r*.47;
    }else if(kind<1.5){
      dye*=.66+tex*1.48;
      rough=.47;
      slope*=.22;
    }else if(kind<2.5){
      metal=.87;
      dye*=.85+tex*.67;
      rough=.168+relief.g*.33;
      slope*=.18;
    }else if(kind<3.5){
      // Veining repeats on a much coarser scale than honed calcite.
      float veins=texture2D(stone,plane*.254).r;
      dye*=(.965+.13*tex)*(1.-.36*lightBand(veins-.158,.010));
      rough=.21+relief.g*.24;
      slope*=.154;
    }else if(kind<4.5){
      // Aniline leather, with small open pores and a broader grain.
      dye*=.57+tex*1.9;
      slope*=.95;
      rough=.36+relief.g*.27;
    }else{
      vec2 thread=plane*177.;
      float weft=cos(thread.x*6.283)*cos(thread.y*6.283)*exp(-length(fwidth(thread))*1.45);
      dye*=(.44+tex*2.44)*(.87+.37*weft);
      rough=.91;
      slope*=1.48;
    }
  #endif
  vec3 B=al.y>.65?vec3(slope.x,0.,slope.y):(al.x>.62?vec3(0.,slope.y,slope.x):vec3(slope,0.));
  N=normalize(N+B);
  vec3 R=reflect(-V,N);
  float fresnel=pow(1.-sat(dot(V,N)),5.);
  float x=abs(p.x), y=p.y,z=p.z;
  float hall=smoothstep(9.,9.44,z);
  float side=mix(5.4,1.94,hall)-x;
  float roof=mix(3.44,3.,hall)-y;
  // Near-wall occlusion excludes the plane that carries this fragment.
  float ao=1.-.52*exp(-max(.0,side)*6.)*(1.-al.x);
  ao*=1.-.56*exp(-max(.0,y)*5.)*(1.-al.y);
  ao*=1.-.48*exp(-max(.0,roof)*6.)*(1.-al.y);
  float wallZ=mix(x>1.61?abs(z-9.2):10.,20.-z,hall);
  ao*=1.-.42*exp(-abs(wallZ)*4.)*(1.-al.z);
  // Warm ceiling cove and bright, compact recessed ceiling fixtures.
  vec3 energy=mix(vec3(.142,.108,.087),vec3(.386,.298,.235),.5+.5*N.y);
  energy+=amber*(.38*exp(-abs(side-.19)*1.97-abs(roof-.27)*2.1)
          +1.05*exp(-abs(roof-.23)*8.-abs(side)*2.6));
  float offset=mix(clamp(1.9+2.7*floor((z-.55)/2.7),1.9,7.3),
    clamp(10.65+2.35*floor((z-9.475)/2.35),10.65,17.7),hall);
  vec3 L=vec3(mix(3.92,.83,hall)*sign(p.x)-p.x,roof,offset-z);
  L.y=max(.07,L.y);
  float spot=smoothstep(.61,.95,normalize(L).y);
  float beam=sat(dot(normalize(L),N));
  energy+=bulb*(.52+spot*3.4)*beam/(.94+dot(L,L)*.48);
  // Concealed lights washing down each film bay. The brass extrusion
  // below each panel reflects up into the darker socket around it.
  float display=lightBand(abs(z-5.95)-1.35,.89);
  energy+=vec3(1.,.59,.4)*display*.88*lightBand(side-.11,.83)*lightBand(y-1.51,1.15);
  energy+=amber*.55*lightBand(side-.21,.65)*lightBand(y-.19,.39);
  float portal=lightBand(z-9.18,.82);
  energy+=amber*portal*1.24*lightBand(x-1.64,.68);
  float sconce=lightBand(z-offset,.38)*hall;
  energy+=amber*sconce*3.*lightBand(y-1.72,.49)*lightBand(side,.44);
  vec3 K=vec3((p.x<0.?-2.18:2.18)-p.x,2.58-p.y,6.59-z);
  energy+=bulb*2.26*(.28+.72*sat(dot(normalize(K),N)))/(.91+dot(K,K)*.63);
  // Cool light banks on the opposite upper deck and indirect turf light.
  float apertureFalloff=1./(1.+.134*z+.121*z*z);
  float bank=aperture(vec2(p.x-.44*z,p.y+.149*z),.04+z*.055);
  float bank2=aperture(vec2(p.x+.46*z,p.y+.143*z),.04+z*.055);
  float A=sat(dot(normalize(vec3(-.44,.149,-1.)),N));
  float D=sat(dot(normalize(vec3(.46,.143,-1.)),N));
  energy+=stadium*(.56+.27*N.y+3.35*(bank*A+bank2*D))*apertureFalloff;
  energy+=vec3(.26,.295,.16)*apertureFalloff*max(.0,-N.y);
  #ifdef SLAB
    // Rounded contact patches beneath the seating groups and millwork.
    vec2 cushion=max(abs(vec2(x-2.25,z-7.66))-vec2(.95,.52),vec2(.0));
    vec2 table=max(abs(vec2(x-2.23,z-4.09))-vec2(.82,.29),vec2(.0));
    vec2 row=max(abs(vec2(x-2.75,z-2.14))-vec2(1.54,.82),vec2(.0));
    ao*=1.-.82*exp(-min(ring(cushion),min(ring(table),ring(row)))*23.);
  #endif
  // Reflection of the brightest aperture, coves and lamps in polished metal.
  vec3 spec=vec3(.042,.038,.035);
  float f=-p.z/min(-.001,R.z);
  vec2 pane=p.xy+f*R.xy;
  float shine=aperture(pane,.02+rough*.6)*step(.01,-R.z);
  spec+=stadium*shine*(.38+1.8*lightBand(pane.y-2.51,.098+rough*.24));
  float gloss=clamp(1.-rough,.02,.95);
  spec+=bulb*(1.6*pow(sat(dot(R,normalize(L))),6.+gloss*41.)
           +1.42*pow(sat(dot(R,normalize(K))),8.+gloss*26.));
  spec+=amber*lightBand(R.y-.71,.067+rough*.09)*.46;
  spec+=bulb*.24*lightBand(R.y-.12,.15)*metal;
  vec3 albedo=dye*energy*(1.-.76*metal);
  vec3 reflectance=mix(vec3(.073),dye,metal);
  vec3 col=albedo+spec*(reflectance+fresnel*(1.-reflectance))*(.12+.88*gloss);
  #ifdef SLAB
    vec3 room=reflection(vec3(clamp(slope* .064,vec2(-.0012),vec2(.0012)),.0),.76+rough*4.);
    col+=room*(.089+.22*fresnel)*gloss;
  #endif
  gl_FragColor=vec4(col*ao,1.);
}`

// Build physical chamfers at the slab joints. Macro relief follows the
// recorded surface height. The fragment shader keeps sub-mm scratches.
function slabs(mobile,relief,center){
  const coordinates=(span,from,end,detail)=>{
    const values=[]
    for(let i=from;i<end;i++){
      values.push(i*span,i*span+.005)
      for(let j=1;j<detail;j++)values.push((i+j/detail)*span)
      values.push((i+1)*span-.005)
    }
    values.push(end*span)
    return values
  }
  const xs=coordinates(1.8,-3,3,mobile?4:9),zs=coordinates(1.28,0,16,mobile?3:6)
  const {data,width}=relief.image
  const grid=new T.PlaneGeometry(1,1,xs.length-1,zs.length-1)
  const {position}=grid.attributes
  const sample=x=>Math.floor(width*.51*x)&(width-1)
  let i=0
  for(const z of zs)for(const x of xs){
    const value=data[4*(sample(x)+width*sample(z))]
    const edge=Math.min(Math.abs(x-Math.round(x/1.8)*1.8),Math.abs(z-Math.round(z/1.28)*1.28))
    const y=edge<.003?-.0036:(value-143)*.000021
    position.setXYZ(i++,x,center-z,y)
  }
  grid.computeVertexNormals()
  return grid
}

export function suiteLight(root,mobile,invalidate) {
  const support=concrete(true)
  // Clones share the source, but the studio owns its sampler lifetime.
  const clone=t=>{const x=t.clone();x.needsUpdate=true;return x}
  const texture=name=>{
    const t=new T.TextureLoader().load(asset('/assets/dimes/wood_planks_'+name+'.webp'),map=>{
      map.image=sampleMap(map.image,512)
      invalidate?.()
    })
    t.wrapS=t.wrapT=T.RepeatWrapping
    if(name==='diff')t.colorSpace=T.SRGBColorSpace
    t.anisotropy=mobile?2:4
    return t
  }
  const materials={
    stone:{value:clone(support.map)},finishMap:{value:clone(support.bumpMap)},
    timber:{value:texture('diff')},woodGrain:{value:texture('nor_gl')},woodRough:{value:texture('rough')}
  }
  const solids=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:materials})
  const mirror=new T.PerspectiveCamera()
  mirror.matrixAutoUpdate=false
  const inverse=new T.Matrix4().makeScale(1,-1,1)
  const views=[]
  function sheet(glass,w,h,x,y,z){
    const flip=glass?new T.Matrix4().makeScale(1,1,-1):inverse
    const reflectedVP=new T.Matrix4(),gain={value:0},projected={value:null}
    const mat=new T.ShaderMaterial({
      vertexShader,fragmentShader,defines:glass?{WINDOW:1}:{SLAB:1},
      uniforms:{...materials,projected,reflectedVP:{value:reflectedVP},gain},
      transparent:glass,depthWrite:!glass
    })
    const geometry=glass?new T.PlaneGeometry(w,h):slabs(mobile,support.bumpMap,z)
    const mesh=new T.Mesh(geometry,mat)
    mesh.name=glass?'Folding glass · interior reflection':'Honed stone · reflected suite'
    mesh.position.set(x,y,z)
    if(!glass)mesh.rotation.x=-Math.PI/2
    root.add(mesh)
    const target=new T.WebGLRenderTarget(1,1,{
      minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,depthBuffer:true
    })
    projected.value=target.texture
    views.push({mesh,glass,flip,reflectedVP,target,gain})
    mesh.userData.dispose=()=>target.dispose()
  }
  sheet(false,10.8,20.28,0,0,10.08)
  sheet(true,10.66,3.17,0,1.615,0)
  const size=new T.Vector2(),origin=new T.Color()
  let refreshed=-Infinity,bufferWidth=0,bufferHeight=0
  const previousEye=new T.Vector3(),previousView=new T.Quaternion()
  let previousFov=0
  // Render only the interior finishes. No second render of the crowd, the
  // play or the external stadium. The matrices are rebuilt in metre space.
  root.userData.reflect=(renderer,camera)=>{
    // When the visitor stops at the window, the field keeps running at
    // full rate. The reflection contains only stationary furniture and
    // the four preview films. Refresh those at the cadence of the clips.
    const now=performance.now()
    renderer.getDrawingBufferSize(size)
    if(size.x===bufferWidth&&size.y===bufferHeight&&now-refreshed<62&&
      previousEye.distanceToSquared(camera.position)<.000016&&
      previousView.angleTo(camera.quaternion)<.0018&&Math.abs(camera.fov-previousFov)<.08)return
    previousEye.copy(camera.position)
    previousView.copy(camera.quaternion)
    previousFov=camera.fov
    refreshed=now
    bufferWidth=size.x
    bufferHeight=size.y
    const before=renderer.getRenderTarget()
    renderer.getClearColor(origin)
    const alpha=renderer.getClearAlpha()
    renderer.setClearColor(0x100e10,1)
    const k=Math.min(mobile?.43:.48,(mobile?600:936)/Math.max(size.x,size.y))
    const w=Math.max(1,Math.round(size.x*k)),h=Math.max(1,Math.round(size.y*k))
    for(const v of views)v.mesh.visible=false
    try{
      for(const v of views){
        if(v.glass&&v.target.width>1&&(camera.position.z>9.3||camera.matrixWorld.elements[10]<-.25)){
          v.gain.value=0
          continue
        }
        v.target.setSize(w,h)
        mirror.matrix.copy(v.flip).multiply(camera.matrixWorld).multiply(inverse)
        mirror.projectionMatrix.copy(camera.projectionMatrix)
        mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
        mirror.updateMatrixWorld(true)
        v.reflectedVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
        renderer.setRenderTarget(v.target)
        renderer.render(root,mirror)
        v.gain.value=1
      }
    }finally{
      for(const v of views)v.mesh.visible=true
      renderer.setClearColor(origin,alpha)
      renderer.setRenderTarget(before)
    }
  }
  return solids
}
