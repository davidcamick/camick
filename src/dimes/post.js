import { defaultBloom } from './modes.js'
import { tracePass } from './trace.js'
import { airPass } from './atmosphere.js'
import * as T from 'three'

const vertexShader = `varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const prefilter = `
varying vec2 st;
uniform sampler2D inputColor;
uniform float threshold;
uniform sampler2D scattering;
uniform float composite;
uniform vec2 px;
vec3 tap(vec2 offset){return texture2D(inputColor,st+offset*px).rgb;}
void main(){
 vec3 a=tap(vec2(-1,-1)),b=tap(vec2(1,-1)),c=tap(vec2(-1,1)),d=tap(vec2(1,1));
 // Overlapping rings keep narrow LEDs stable as they cross a pixel boundary.
 vec3 col=(a+b+c+d)*.09375+.25*tap(vec2(0));
 col+=.09375*(tap(vec2(-1,0))+tap(vec2(1,0))+tap(vec2(0,-1))+tap(vec2(0,1)));
 if(composite>.5){
   vec4 volume=texture2D(scattering,st);
   col=col*volume.a+volume.rgb;
 }
 float peak=max(max(col.r,col.g),col.b);
 gl_FragColor=vec4(min(col,vec3(21.))*smoothstep(threshold*.31-.001,threshold+.001,peak),1.);
}`

// A 1-pixel ping-pong meter. Average log luminance with lighter weighting
// near the frame edges so side strobes never drive the whole image black.
const metering = `
varying vec2 st;
uniform sampler2D picture, previous;
uniform float elapsed, initial;
void main(){
  float sum=0., weight=0.;
  for(int y=0;y<7;y++) for(int x=0;x<9;x++){
    vec2 uv=(vec2(float(x),float(y))+.5)/vec2(9.,7.);
    vec2 delta=uv-vec2(.5,.48);
    float w=1.-1.8*dot(delta,delta);
    vec3 col=texture2D(picture,uv).rgb;
    sum+=w*log2(.003+min(1.8,dot(col,vec3(.25,.60,.15))));
    weight+=w;
  }
  float goal=clamp(pow(.033/exp2(sum/weight),.29),.76,1.67);
  float old=texture2D(previous,vec2(.5)).r*2.;
  float exposure=mix(old,goal,max(initial,1.-exp(-elapsed*(goal<old ? 4.4 : 1.65))));
  gl_FragColor=vec4(.5*exposure,0.,0.,1.);
}`

const combine = `
varying vec2 st;
uniform sampler2D original,b1,b2,b3,b4,b5;
uniform float frameT,ev,warp,edr,grain,sharpness;
uniform vec2 invSize,shutter;
uniform sampler2D sceneDepth, meter, air, traced;
uniform float useTrace, bloom, detail, peakWhite, precisionTransfer;
uniform vec4 showCue; // mono, strobe, whiteout, blackout
uniform vec2 viewScale, clipping;
uniform float useMeter, occlusion, lamp;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
// Estimate short-range occlusion at seams, below rails and around figures.
// Measure all distances in camera space so the contact radius stays physical.
vec3 positionAt(vec2 uv){
 float z=texture2D(sceneDepth,uv).x;
 float d=clipping.x*clipping.y/mix(clipping.y,clipping.x,z);
 return vec3((uv*2.-1.)*viewScale,-1.)*d;
}
float contact(vec2 uv){
 // Use actual neighbouring camera rays. A distorted UV can otherwise hit
 // the same texel twice and leave a checkerboard of undefined normals.
 vec2 u=(floor(uv/invSize)+.5)*invSize;
 vec3 p=positionAt(u);
 vec2 x=vec2(invSize.x,0.), y=vec2(0.,invSize.y);
 vec3 l=p-positionAt(u-x), r=positionAt(u+x)-p;
 vec3 b=p-positionAt(u-y), t=positionAt(u+y)-p;
 vec3 n=cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t);
 n*=inversesqrt(max(dot(n,n),1.e-18));
 if(p.z< -27.)return 1.;
 float radius=clamp(.11-.024*p.z,.15,.6);
 vec2 footprint=min(vec2(.09),radius/(-2.*viewScale*p.z));
 float angle=6.283*hash(floor(gl_FragCoord.xy));
 vec2 dir=vec2(cos(angle),sin(angle));
 float sum=0.;
 for (int i=0;i<9;i++){
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   vec2 coord=uv+dir*(float(i)+1.)*.11*footprint;
   vec3 ray=positionAt(coord)-p;
   float len=length(ray);
   float depthBias=.0018-.0007*p.z;
   sum+=max(0.,(dot(ray,n)-depthBias)/max(len,.0001)-.07)*(1.-smoothstep(.1*radius,1.45*radius,len));
 }
 return clamp(1.-sum*.215,.46,1.);
}
// A small light mounted just off the optical axis. Reconstruct the first
// visible surface and its facing from depth. Shutter drag lets the hotspot
// trail a fast pan. Attenuate the return through the existing volume.
vec3 cameraLight(vec2 uv,vec3 reflected,float transmission){
 vec3 p=positionAt(uv);
 vec3 normal=cross(dFdx(p),dFdy(p));
 normal*=inversesqrt(max(1.e-16,dot(normal,normal)));
 vec3 offset=vec3(.081,-.073,.04)-p;
 float d2=dot(offset,offset);
 vec3 l=offset*inversesqrt(max(.0001,d2));
 vec2 axis=l.xy+vec2(.027,-.076)+shutter*2.5;
 float radius=length(axis);
 float hotspot=1.-smoothstep(.046,.238,radius);
 float spill=1.-smoothstep(.225,.50,radius);
 float beam=(.77*hotspot+.23*spill)*(1.-smoothstep(7.,14.,-p.z));
 float angle=clamp(dot(normal,l),0.,1.);
 vec3 tint=sqrt(clamp(reflected*1.46,vec3(0.),vec3(.84)));
 vec3 diffuse=(.033+tint)*(.19+.81*angle);
 vec3 returnLight=beam*(diffuse+.079*pow(angle,38.))*5.6/(1.35+d2);
 float haze=.085*(1.-transmission)*(.56*hotspot+.44*spill);
 return vec3(1.,.943,.835)*(returnLight*transmission+haze);
}
vec3 film(vec3 x) {
 // A soft toe keeps the black rig black. Blend a luminance shoulder into
 // the per-channel response so lit smoke holds its hue up to the white point.
 x=max(x-vec3(.0024),vec3(0.));
 float peak=max(max(x.r,x.g),x.b);
 vec3 tc=(x*(1.88*x+.039))/(x*(1.82*x+.59)+.137);
 vec3 tint=x/max(peak,.0001);
 float shoulder=max(tc.r,max(tc.g,tc.b));
 tc=mix(tc,tint*shoulder,.19*smoothstep(.28,1.77,peak));
 return mix(tc,vec3(min(1.,peak)),.31*smoothstep(1.48,8.5,peak));
}
// Lens scatter is driven by high radiance, never by a screen overlay.
vec3 diffraction(vec2 uv) {
 vec3 rays=vec3(0.);
 for(int i=1;i<=5;i++){
   float f=float(i);
   vec2 axis=vec2(invSize.x/invSize.y,.034)*(.0045*f*f);
   vec3 a=texture2D(b2,uv+axis).rgb+texture2D(b2,uv-axis).rgb;
   vec2 oblique=vec2(axis.x*.43,axis.x*1.25);
   vec3 b=texture2D(b2,uv+oblique).rgb+texture2D(b2,uv-oblique).rgb;
   oblique.x*=-1.;
   b+=texture2D(b2,uv+oblique).rgb+texture2D(b2,uv-oblique).rgb;
   rays+=(max(a-vec3(.92),vec3(0.))*vec3(.026,.031,.046)
         +max(b-vec3(1.95),vec3(0.))*.011)/(f+.65);
 }
 return rays;
}
// Resolve high-contrast filaments before the exposure curve. Infer an
// edge direction from compressed luminance, then sample along its tangent.
// A bounded detail boost keeps regular surface detail sharp without a
// negative ring around the rig, scanner beams or overexposed screens.
float flux(vec3 rgb) {
  return sqrt(dot(min(vec3(8.),rgb),vec3(.25,.61,.14)));
}
vec3 resolveLights(vec2 uv,vec3 c) {
  vec2 o=.76*invSize;
  vec3 nw=texture2D(original,uv-o).rgb;
  vec3 ne=texture2D(original,uv+vec2(o.x,-o.y)).rgb;
  vec3 sw=texture2D(original,uv+vec2(-o.x,o.y)).rgb;
  vec3 se=texture2D(original,uv+o).rgb;
  vec4 v=vec4(flux(nw),flux(ne),flux(sw),flux(se));
  float f=flux(c);
  float lo=min(f,min(min(v.x,v.y),min(v.z,v.w)));
  float hi=max(f,max(max(v.x,v.y),max(v.z,v.w)));
  vec3 around=.25*(nw+ne+sw+se);
  float contrast=hi-lo;
  if(contrast<max(.075,.145*hi)) {
    return max(vec3(0.),mix(c,around,-.48*sharpness));
  }
  vec2 axis=vec2(v.z+v.w-v.x-v.y,v.x+v.z-v.y-v.w);
  float len2=dot(axis,axis);
  vec2 d=axis*inversesqrt(max(.0001,len2))*invSize;
  vec3 convolved=.5*(texture2D(original,uv+.89*d).rgb+texture2D(original,uv-.89*d).rgb);
  float coh=smoothstep(.01,.18,len2);
  float amount=coh*mix(.39,.73,smoothstep(.15,.61,contrast));
  vec3 filtered=mix(c,convolved,amount);
  return mix(filtered,around,(1.-coh)*.22);
}
void main(){
 vec2 c=2.*st-1.;
 float r2=dot(c,c);
 vec2 uv=.5+.5*c*(1.+(.064*r2-.128)*warp);
 // A brief shutter integration and line-readout skew during fast turns.
 uv.x+=shutter.x*c.y*.48;
 vec2 shift=(.00031+.00037*r2)*c*warp;
 vec3 center=texture2D(original,uv).rgb;
 vec3 raw=vec3(texture2D(original,uv+shift).r,center.g,texture2D(original,uv-shift).b);
 raw=resolveLights(uv,raw);
 if(useTrace>.5) raw+=texture2D(traced,uv).rgb;
 if(occlusion>.5) raw*=contact(uv);
 if(dot(shutter,shutter)>.00000001){
   vec3 trail=texture2D(original,uv+shutter*.33).rgb+texture2D(original,uv-shutter*.33).rgb;
   trail+=texture2D(original,uv+shutter*.72).rgb+texture2D(original,uv-shutter*.72).rgb;
   raw=mix(raw,trail*.25,.54);
 }
 vec4 veil=texture2D(air,uv);
 raw=raw*veil.a+veil.rgb;
 vec3 halo=texture2D(b1,uv).rgb*.057+texture2D(b2,uv).rgb*.078+
          texture2D(b3,uv).rgb*.091+texture2D(b4,uv).rgb*.096+texture2D(b5,uv).rgb*.106;
 // Fine veiling flare, sensor edge bloom and asymmetric streaks off bright practicals.
 vec3 spill=texture2D(b3,uv+vec2(.037,.003)).rgb+texture2D(b3,uv-vec2(.037,.003)).rgb;
 spill+=.55*(texture2D(b3,uv+vec2(.081,.006)).rgb+texture2D(b3,uv-vec2(.081,.006)).rgb);
 vec3 streak=spill*vec3(.009,.010,.014);
 vec3 ghosts=texture2D(b3,.5-.32*c).rgb*vec3(.003,.006,.004)*smoothstep(.7,2.,r2);
 float meterValue=mix(1.,texture2D(meter,vec2(.5)).r*2.,useMeter);
 // A few tight diffraction spikes on intense moving lamps in Ultra and Cinematic.
 if(detail>.5 && warp>.01 && bloom>.001) streak+=diffraction(uv);
 vec3 x=(raw+bloom*(halo+(streak+ghosts)*warp))*ev*meterValue;
 // Slight dust on the front element, especially around highlights
 float speck=hash(floor(st*vec2(402.,265.)));
 x+=halo*speck*speck*.015*warp*bloom;
 // Slightly cooler blacks and warm bright sources, like mixed white balance on location.
 x*=mix(vec3(.975,1.016,1.05),vec3(1.026,1.,.961),smoothstep(.05,1.7,max(max(x.r,x.g),x.b)));
 x=mix(x,vec3(dot(x,vec3(.26,.64,.10))),.038);
 x*=1.-warp*.36*smoothstep(.22,1.9,r2);
 // The flare is in scene-linear light so real hot spots retain headroom.
 float flood=showCue.z, strobe=showCue.y;
 float core=1.-smoothstep(0.,1.9,r2);
 x=mix(x,vec3(dot(x,vec3(.22,.70,.08))),showCue.x);
 x*=1.+1.7*strobe+3.8*flood;
 x+=vec3(flood*flood*(.74+.86*core)+strobe*(.009+.038*core));
 x*=1.-.999*showCue.w;
 if(lamp>.5)x+=cameraLight(uv,center,veil.a)*ev;
 vec3 compressed=film(x);
 compressed+=vec3(.0011,.0014,.0022);
 // A logarithmic transfer protects shadows when a normalized canvas must
 // carry eight times reference white to the extended-range presenter.
 vec3 rgb;
 if(edr>.5){
   vec3 high=max(x-vec3(.56),vec3(0.));
   vec3 hdr=min(vec3(peakWhite),compressed+high/(vec3(1.)+high/(peakWhite-1.)));
   rgb=log2(vec3(1.)+32.*hdr)/log2(257.);
 } else {
   rgb=pow(max(compressed,vec3(.00001)),vec3(1./2.2));
 }
 float n=hash(gl_FragCoord.xy+fract(frameT*19.7)*503.8)-.5;
 float n2=hash(floor(gl_FragCoord.xy*.55)+floor(frameT*53.))-.5;
 float fixedPixel=hash(gl_FragCoord.xy)-.5;
 // Preserve dark-scene grain but keep light cores and their reflected
 // edges clean on a phone, where one scene pixel spans several subpixels.
 float strength=grain*mix(1.,.61,edr)*(1.-.78*smoothstep(.2,.84,max(max(rgb.r,rgb.g),rgb.b)));
 rgb+=strength*((n*.045+n2*.022)*clamp(1.12-rgb.g,.41,1.)+fixedPixel*.012);
 rgb+=strength*(n2*.009)*vec3(.87,-.55,1.);
 rgb+=n*mix(1./255.,1./4095.,precisionTransfer);
 rgb=mix(rgb,vec3(dot(rgb,vec3(.22,.7,.08))),showCue.x);
 gl_FragColor=vec4(rgb*(1.-.64*showCue.w*(1.-lamp)),1.);
}`
// The normal canvas is an 8-bit surface. Where the size limit permits,
// split each channel of a log-encoded half-float frame across adjacent
// texels, preserving its precision across the WebGL → WebGPU boundary.
const packHDR = `
uniform sampler2D encoded;
void main(){
 ivec2 texel=ivec2(gl_FragCoord.xy);
 vec3 pixel=texelFetch(encoded,ivec2(texel.x/2,texel.y),0).rgb;
 vec3 word=floor(clamp(pixel,0.,1.)*65535.+.5);
 vec3 high=floor(word/256.);
 gl_FragColor=vec4(((texel.x & 1)==0 ? high : word-high*256.)/255.,1.);
}`

export function optics(renderer,atmosphere) {
  const half =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
  const type = half ? T.HalfFloatType : T.UnsignedByteType
  function target(depth = false) {
    return new T.WebGLRenderTarget(2, 2, { depthBuffer: depth, type, format: T.RGBAFormat })
  }
  const sceneColor = target(true),
    mips = Array.from({ length: 5 }, () => target())
  sceneColor.depthTexture = new T.DepthTexture(2, 2, T.UnsignedIntType)
  const meters = [target(), target()]
  meters.forEach((rt) => rt.setSize(1,1))
  const measure = {
    elapsed: { value: 0 }, initial: { value: 1 },
    picture: { value: sceneColor.texture }, previous: { value: meters[0].texture },
  }
  let lastTick = null
  const camera = new T.Camera(),
    screen = new T.Scene()
  const uniforms = {
    shutter: { value: new T.Vector2() },
    original: { value: sceneColor.texture },
    meter: { value: meters[0].texture },
    sceneDepth: { value: sceneColor.depthTexture },
    viewScale: { value: new T.Vector2() },
    clipping: { value: new T.Vector2() },
    traced: { value: sceneColor.texture }, useTrace: { value: 0 },
    bloom: { value: defaultBloom }, detail: { value: 0 },
    lamp: { value: 0 }, occlusion: { value: 1 }, useMeter: { value: 1 },
    frameT: { value: 0 },
    warp: { value: 1 },
    ev: { value: 1 },
    sharpness: { value: .3 }, edr: { value: 0 }, peakWhite: { value: 8 }, precisionTransfer: { value: 0 },
    grain: { value: 1 },
    showCue: { value: new T.Vector4() },
    invSize: { value: new T.Vector2() },
  }
  mips.forEach((v, i) => (uniforms['b' + (i + 1)] = { value: v.texture }))
  const vu = { inputColor: { value: null }, threshold: { value: 0 }, px: { value: new T.Vector2() } }
  const pass = (fragmentShader, u) =>
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: u,
      vertexShader,
      fragmentShader,
    })
  const encoded = target()
  const pack = pass(packHDR, { encoded:{value:encoded.texture} })
  const smoke=airPass(pass,target,atmosphere,uniforms)
  uniforms.air={value:smoke.texture}
  const trace=tracePass(pass,target,uniforms)
  vu.scattering=uniforms.air
  vu.composite={value:0}
  const iris = pass(metering, measure)
  const filter = pass(prefilter, vu),
    final = pass(combine, uniforms)
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), filter)
  q.frustumCulled = false
  screen.add(q)
  function resize(w, h) {
    // Recreate the depth attachment with a fresh source after the target
    // releases its old buffers. The driver cannot resize immutable storage.
    if (sceneColor.width !== w || sceneColor.height !== h) {
      sceneColor.setSize(w, h)
      sceneColor.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType)
      uniforms.sceneDepth.value = sceneColor.depthTexture
    }
    uniforms.invSize.value.set(1 / w, 1 / h)
    mips.forEach((m) => {
      w = Math.max(2, w >> 1)
      h = Math.max(2, h >> 1)
      m.setSize(w, h)
    })
  }
  function render(scene, camera3D, state, t) {
    renderer.setRenderTarget(sceneColor)
    renderer.render(scene, camera3D)
    uniforms.occlusion.value = state.quality === 1 || state.crowdQuality < .65 ? 0 : 1
    uniforms.useMeter.value = state.metering === false ? 0 : 1
    const scale = Math.tan(camera3D.fov * Math.PI / 360)
    uniforms.viewScale.value.set(scale * camera3D.aspect, scale)
    uniforms.clipping.value.set(camera3D.near, camera3D.far)
    const tracing = state.rayTracing && state.quality !== 1 && state.crowdQuality >= .72
    uniforms.useTrace.value = tracing ? 1 : 0
    // The transparent wings have small, direct practicals. Let full lens
    // bloom rise continuously from the production desk to the stage.
    const roomMix=1-T.MathUtils.smoothstep(camera3D.position.x,8.15,15.7)
    uniforms.bloom.value = (state.bloom ?? defaultBloom)*(.38+.62*roomMix)*(1-.53*(state.outdoor??0))
    uniforms.detail.value = state.quality >= 3 ? 1 : 0
    if (tracing) {
      trace.render(camera3D,state,renderer,screen,camera,q,sceneColor.width,sceneColor.height)
      uniforms.traced.value=trace.texture
    }
    smoke.render(camera3D,state,renderer,screen,camera,q,sceneColor.width,sceneColor.height)
    // Let the theatrical cues fade away as the camera leaves the live room.
    const { x,z } = camera3D.position
    const hall = (1-T.MathUtils.smoothstep(Math.abs(x),12,14)) *
      T.MathUtils.smoothstep(z,-17.4,-15.6) * (1-T.MathUtils.smoothstep(z,21,23))
    const p = state.production
    const cue = uniforms.showCue.value
    if (p) cue.set(p.mono,p.strobe,p.whiteout,p.blackout).multiplyScalar(hall)
    else cue.set(0,0,0,0)
    // Keep the camera from over-correcting right after a burst or cut.
    if (uniforms.useMeter.value && (lastTick === null || Math.max(cue.y,cue.z,cue.w)<.03)) {
      measure.initial.value = lastTick === null ? 1 : 0
      measure.elapsed.value = Math.min(.12, Math.abs(t - (lastTick ?? t)))
      // Compile and allocate the exposure pass behind the loader. The
      // first visible frame must still meter its own view of the stage.
      lastTick = state.prewarming ? null : t
      q.material = iris
      measure.previous.value = meters[0].texture
      renderer.setRenderTarget(meters[1])
      renderer.render(screen, camera)
      meters.reverse()
      uniforms.meter.value = meters[0].texture
    }
    q.material = filter
    let source = sceneColor
    for (let i = 0; i < mips.length; i++) {
      const m = mips[i]
      vu.inputColor.value = source.texture
      vu.composite.value = i === 0 ? 1 : 0
      vu.threshold.value = i ? 0 : 1.12-.57*roomMix
      vu.px.value.set(1 / source.width, 1 / source.height)
      renderer.setRenderTarget(m)
      renderer.render(screen, camera)
      source = m
    }
    q.material = final
    uniforms.shutter.value.set(state.pan || 0, state.tilt || 0)
    uniforms.lamp.value = state.lamp ? 1 : 0
    uniforms.sharpness.value = state.sharpness ?? .3
    uniforms.warp.value = state.lens ? 1 : 0
    uniforms.grain.value = state.lens ? (state.lights ? .43 : .26)*(state.quality===0?.65:1) : 0
    uniforms.ev.value = state.exposure * T.MathUtils.lerp(state.lights && !state.closed ? .83 : 1.24, .86, state.outdoor??0)
    uniforms.frameT.value = t
    uniforms.edr.value = state.edr ? 1 : 0
    uniforms.peakWhite.value = state.peakWhite ?? 8
    uniforms.precisionTransfer.value = state.precisionTransfer ? 1 : 0
    // Resolve a single SDR still directly from scene-linear buffers. This
    // avoids grabbing the HUD or packed logarithmic HDR transport pixels.
    if (state.captureStill) {
      const finish=state.captureStill
      state.captureStill=null
      const {width,height}=sceneColor
      const shot=new T.WebGLRenderTarget(width,height,{depthBuffer:false})
      try {
        uniforms.edr.value=uniforms.precisionTransfer.value=0
        renderer.setRenderTarget(shot)
        renderer.render(screen,camera)
        const bytes=new Uint8Array(width*height*4)
        renderer.readRenderTargetPixels(shot,0,0,width,height,bytes)
        finish({bytes,width,height})
      } catch {
        finish(null)
      } finally {
        renderer.setRenderTarget(null)
        shot.dispose()
        uniforms.edr.value=state.edr?1:0
        uniforms.precisionTransfer.value=state.precisionTransfer?1:0
      }
    }
    if (state.precisionTransfer) {
      encoded.setSize(sceneColor.width,sceneColor.height)
      renderer.setRenderTarget(encoded)
      renderer.render(screen,camera)
      q.material = pack
    } else if (encoded.width>2) encoded.setSize(2,2)
    renderer.setRenderTarget(null)
    renderer.render(screen, camera)
  }
  return { render, resize, half, dispose(){
    for(const item of [sceneColor, ...mips, ...meters, encoded, iris, filter, final, pack,
      smoke, trace, q.geometry])item.dispose()
    screen.clear()
  }}
}

// Encode the final 0..8 linear range into the WebGL canvas. On an HDR monitor,
// decode it on the same GPU in an extended-range WebGPU presentation canvas.
export async function hdrOutput(canvas, el, onLost) {
  if (!navigator.gpu || !matchMedia('(dynamic-range: high)').matches) return null
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter) return null
  const device = await adapter.requestDevice()
  const ctx = el.getContext('webgpu')
  if (!ctx?.getConfiguration) {
    device.destroy()
    return null
  }
  ctx.configure({
    device,
    format: 'rgba16float',
    alphaMode: 'opaque',
    toneMapping: { mode: 'extended' },
  })
  if (ctx.getConfiguration()?.toneMapping?.mode !== 'extended') {
    device.destroy()
    return null
  }
  const shader = device.createShaderModule({
    code: `
    @vertex fn vert(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
      var v=array<vec2f,3>(vec2f(-1,-1),vec2f(-1,3),vec2f(3,-1));
      return vec4f(v[i],0,1);
    }
    @group(0) @binding(0) var img:texture_2d<f32>;
    fn decode(c:vec3f)->vec4f{
      return vec4f((exp2(c*log2(257.0))-vec3f(1.0))/32.0,1.0);
    }
    @fragment fn frag(@builtin(position) p:vec4f)->@location(0) vec4f{
      return decode(textureLoad(img,vec2i(p.xy),0).rgb);
    }
    @fragment fn unpackFrame(@builtin(position) p:vec4f)->@location(0) vec4f{
      let pos=vec2i(p.xy)*vec2i(2,1);
      let high=textureLoad(img,pos,0).rgb;
      let low=textureLoad(img,pos+vec2i(1,0),0).rgb;
      return decode((high*256.0+low)/257.0);
    }`,
  })
  const makePipeline = entryPoint => device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module: shader, entryPoint: 'vert' },
    fragment: { module: shader, entryPoint, targets: [{ format: 'rgba16float' }] },
  })
  const [single, dual] = await Promise.all([makePipeline('frag'), makePipeline('unpackFrame')])
  let tex, group, lastPipeline
  device.lost.then(onLost)
  device.addEventListener('uncapturederror', onLost)
  const present = packed => {
    const pipeline = packed ? dual : single
    const w = canvas.width, h = canvas.height
    const imageWidth = packed ? w/2 : w
    if (!tex || pipeline !== lastPipeline || el.width !== imageWidth || el.height !== h) {
      lastPipeline = pipeline
      el.width = imageWidth
      el.height = h
      tex?.destroy()
      tex = device.createTexture({
        size: [w, h],
        format: 'rgba8unorm',
        usage:
          GPUTextureUsage.RENDER_ATTACHMENT |
          GPUTextureUsage.COPY_DST |
          GPUTextureUsage.TEXTURE_BINDING,
      })
      group = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: tex.createView() }],
      })
    }
    device.queue.copyExternalImageToTexture({ source: canvas }, { texture: tex }, [w, h])
    const enc = device.createCommandEncoder()
    const pass = enc.beginRenderPass({
      colorAttachments: [
        {
          view: ctx.getCurrentTexture().createView(),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: [0, 0, 0, 1],
        },
      ],
    })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.draw(3)
    pass.end()
    device.queue.submit([enc.finish()])
  }
  present.maxWidth = device.limits.maxTextureDimension2D
  return present
}
