import { defaultHaze } from './modes.js'
import * as T from 'three'

// Single scattering, integrated from the camera to the first opaque surface.
// Alpha carries transmittance so the lens can composite this in linear light.
export function airPass(pass, target, atmosphere, common) {
  const volume = target(), buffer = target()
  const u = {
    noise3: atmosphere.vapour, time: atmosphere.clockT, depth: common.sceneDepth,
    clipPlanes: common.clipping, tangent: common.viewScale,
    viewToWorld: { value: new T.Matrix4() }, colorA: { value: new T.Color() }, colorB: { value: new T.Color() },
    energy: { value: 0 }, density: { value: 0 }, age: { value: 100 }, samples: { value: 16 },
    shafts: { value: [] },
  }
  const cameraDepth = `
    varying vec2 st;
    uniform sampler2D depth;
    uniform vec2 clipPlanes;
    float distanceZ(vec2 uv){
      float z=texture2D(depth,uv).r;
      return clipPlanes.x*clipPlanes.y / mix(clipPlanes.y,clipPlanes.x,z);
    }
  `
  const material = pass(cameraDepth + `
    uniform highp sampler3D noise3;
    uniform vec2 tangent;
    uniform mat4 viewToWorld;
    uniform float energy,time,density,age;
    uniform vec3 colorA,colorB;
    uniform vec4 shafts[10];
    uniform int samples;
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
    // A slow upper return current shears the faster stage smoke. Bend a
    // finer band around the changing coarse one to keep wisps coherent.
    vec2 clouds(vec3 p) {
      vec3 wind=time*vec3(-.0031,.0014,.001);
      vec3 v=p*vec3(.018,.026,.017)+wind;
      float a=texture(noise3,v).r;
      float b=texture(noise3,v.zxy*3.17+.061*a+wind).r;
      vec3 folded=vec3(b-.5,a-.5,a-b);
      float c=texture(noise3,v.yzx*8.3+folded*.081-wind*.63).r;
      float d=.5;
      if(samples>=20) d=texture(noise3,v.zxy*18.5+folded*.122+wind*.86).r;
      float f=.54*a+.258*b+.15*c+.052*d;
      float body=.14+1.41*smoothstep(.255,.737,f)+.61*smoothstep(.51,.76,f);
      // Hot smoke collects above head height, with a broken lower band
      // trapped at the stage lip. Neither band follows the camera.
      float roll=texture(noise3,p*vec3(.007,.011,.008)+vec3(.003,0.,-.002)*time).r-.5;
      float y=p.y+roll*1.67+(b-.5)*.46;
      float high=1.-smoothstep(.06,1.5,abs(y-4.67));
      float low=1.-smoothstep(.04,.95,abs(y-1.21));
      return vec2(body, .019*high+.011*low);
    }
    // Broad forward scattering lobe for sub-micron aerosol. The narrow
    // optical core is integrated separately inside the actual fixture cone.
    float phase(float mu){
      float f=1./max(.17,1.20-.90*mu);
      return .32+.235*f*sqrt(f);
    }
    void main(){
      if(density<=0. && age>=10.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
      vec3 dir=vec3((2.*st-1.)*tangent,-1.);
      vec3 origin=viewToWorld[3].xyz;
      vec3 ray=normalize(mat3(viewToWorld)*dir);
      float reach=min(41.,length(dir)*distanceZ(st));
      // The gallery air stays clear until the stage portal. Restrict the
      // march to the actual veil, including the small return of smoke
      // under the soffit. No samples are spent behind a screen or wall.
      float nearAir=0.;
      if(origin.x>17.){
        if(origin.x+min(0.,ray.x)*reach>=17.){
          gl_FragColor=vec4(0.,0.,0.,1.);
          return;
        }
        nearAir=(17.-origin.x)/ray.x;
      }
      float stride=(reach-nearAir)/float(samples);
      // Stratified interleaved-gradient offsets. Keep a lower jitter amplitude at
      // low march counts to avoid large, sparkling patches in moving fog.
      float start=.5+(samples<13?.39:.68)*(hash(gl_FragCoord.xy)-.5);
      float tr=1.;
      vec3 sum=vec3(0.);
      vec3 stage=vec3(0.,5.8,-12.)-origin;
      float backlit=phase(dot(ray,stage)*inversesqrt(max(.0001,dot(stage,stage))));
      float gust=sin(.29*time);
      for(int i=0;i<40;i++){
        if(i>=samples || tr<.014)break;
        vec3 p=origin+ray*(nearAir+stride*(float(i)+start));
        if(p.x< -12. || p.x>=17. || p.z< -16.3 || p.z>21.5 || p.y>8.7)continue;
        float bleed=1.-smoothstep(11.95,17.,p.x);
        float aperture=1.-smoothstep(1.12,1.47,abs(p.z+14.85));
        float wing=smoothstep(10.,12.,p.x);
        float gate=mix(smoothstep(-15.9,-15.5,p.z),aperture*bleed,wing);
        // Preserve haze in the rest of the room beside the main floor.
        gate=mix(gate,1.-smoothstep(11.4,12.,p.x),smoothstep(-13.55,-13.4,p.z));
        if(gate<.0001)continue;
        vec2 fog=clouds(p);
        float lifted=smoothstep(.07,4.,p.y)*(1.-smoothstep(6.9,9.,p.y));
        float zone=gate*(1.-smoothstep(12.,20.,p.z))*(1.-.71*smoothstep(7.,12.,abs(p.x)));
        // The four CO2 jets mushroom independently, then merge and drift
        // past the subwoofers. Residual vapour outlasts the particle burst.
        float plumes=0.;
        if(age<11.){
          float x=abs(p.x-.15*gust*age);
          float dx=min(abs(x-2.65),abs(x-5.));
          vec3 q=vec3(dx,p.y-min(6.5,1.53+age*3.53),p.z+10.28-age*.54);
          q.y*=.76+.52*smoothstep(.4,4.,age);
          plumes=exp(-dot(q,q)/(.19+age*.97))*(1.-smoothstep(.93,10.9,age));
        }
        vec2 delta=p.xz+vec2(0.,12.);
        float wall=exp(-.008*dot(delta,delta));
        float ext=zone*fog.x*((.006+.018*lifted+fog.y+.003*wall)*density+.158*plumes);
        float path=1.-exp(-ext*stride);
        vec3 lighting=vec3(.014,.015,.021)+energy*backlit*
          (colorA*(.027+.205*wall)+colorB*(.019+.054*lifted));
        // Dense, low spill off the stage edge and the scanner apertures.
        vec2 spill=vec2(abs(p.x)-4.45,p.z+10.25);
        lighting+=energy*(colorB*.107+colorA*.135)*
          exp(-.13*dot(spill,spill)-.47*(p.y-1.9)*(p.y-1.9));
        if(energy>.001 && p.z<12. && p.y<7.04){
          float t=clamp((7.04-p.y)/7.04,.0,1.14);
          float ceilingFade=smoothstep(0.,.051,t);
          vec3 lit=vec3(0.);
          for(int j=0;j<10;j++){
            vec4 aim=shafts[j];
            if(aim.x>30.)continue;
            vec2 lens=vec2((float(j)-4.5)*1.52,-10.48);
            vec2 d=p.xz-mix(lens,aim.xy,t);
            float spread=.37+t*(1.22+.77*inversesqrt(max(.09,aim.z)));
            float k=max(0.,1.-dot(d,d)/(spread*spread));
            if(k<=0.)continue;
            vec3 incident=vec3(lens.x-aim.x,7.04,lens.y-aim.y);
            float forward=phase(dot(ray,normalize(incident)));
            vec3 tint=mix(colorA,vec3(.72,.84,1.),aim.w);
            lit+=tint*k*k*(.34+.8*k*k)*(.42+.78*forward);
          }
          lighting+=lit*energy*ceilingFade*(.92/(1.+2.58*t));
        }
        vec3 cold=vec3(.26,.30,.36)*(.48+.52*energy);
        sum+=tr*path*(lighting+plumes*cold);
        tr*=1.-path;
      }
      gl_FragColor=vec4(sum,tr);
    }
  `, u)

  // Reconstruct against *full resolution* depth. A railing, hand or face
  // should interrupt haze from a distant light without a bright outline.
  // For a foreground detail smaller than a single march pixel, truncate
  // the nearest optical depth instead of copying all the fog behind it.
  const reconstruction = pass(cameraDepth + `
    uniform sampler2D scattered;
    void main(){
      ivec2 n=textureSize(scattered,0);
      vec2 coord=st*vec2(n)-.5;
      ivec2 base=ivec2(floor(coord));
      vec2 f=fract(coord);
      f=mix(f,f*f*(3.-2.*f),.38);
      float here=distanceZ(st);
      float scale=max(.17,.051*here);
      float weight=0.;
      vec4 total=vec4(0.);
      for(int j=0;j<2;j++) for(int i=0;i<2;i++) {
        ivec2 cell=clamp(base+ivec2(i,j),ivec2(0),n-1);
        float z=distanceZ((vec2(cell)+.5)/vec2(n));
        vec4 sampleAir=texelFetch(scattered,cell,0);
        float dz=(here-z)/scale;
        vec2 spatial=1.-abs(vec2(i,j)-f);
        float k=spatial.x*spatial.y/(1.+min(dz*dz,1.e5));
        if(z>here+scale){
          float a=pow(max(sampleAir.a,.0001),here/z);
          sampleAir.rgb*=min(1.,(1.-a)/max(.0001,1.-sampleAir.a));
          sampleAir.a=a;
        }
        total+=sampleAir*k;
        weight+=k;
      }
      gl_FragColor=total/max(weight,1.e-9);
    }
  `, { depth:common.sceneDepth, clipPlanes:common.clipping, scattered:{value:volume.texture} })
  return {
    texture:buffer.texture,
    dispose(){volume.dispose();buffer.dispose();material.dispose();reconstruction.dispose()},
    render(camera,state,renderer,screen,ortho,quad,w,h){
      const cinematic=state.quality===4, ultra=state.quality===3
      const economy=state.quality===1 || state.crowdQuality<.68
      // Reserve a half-size volume for the live room on desktop. Cap the
      // number of march pixels on high-DPI canvases, but never fall back
      // to one-fifth sampling or skip reconstruction on small screens.
      const budget=cinematic?960000:ultra?720000:economy?122000:state.quality===2?385000:185000
      const div=Math.min(3,Math.max(economy?2.7:state.quality===0?2.25:2,Math.sqrt(w*h/budget)))
      u.samples.value=cinematic?40:ultra?28:economy?9:state.quality===2?20:16
      u.viewToWorld.value.copy(camera.matrixWorld)
      u.shafts.value=atmosphere.pools
      u.energy.value=state.lights ? state.energy*(.8+.2*state.beat) : 0
      u.density.value=state.lights && !state.outdoor ? (state.haze??defaultHaze) : 0
      u.age.value=state.closed || state.outdoor ? 100 : state.co2Age??100
      u.colorA.value.copy(state.color)
      u.colorB.value.copy(state.secondary)
      const clear=u.density.value<=0 && u.age.value>=10
      const resolve=!clear
      const lowW=Math.max(2,Math.ceil(w/div)), lowH=Math.max(2,Math.ceil(h/div))
      buffer.setSize(clear ? 2 : resolve ? w : lowW, clear ? 2 : resolve ? h : lowH)
      if(resolve) volume.setSize(lowW,lowH)
      quad.material=material
      renderer.setRenderTarget(resolve ? volume : buffer)
      renderer.render(screen,ortho)
      if(resolve){
        quad.material=reconstruction
        renderer.setRenderTarget(buffer)
        renderer.render(screen,ortho)
      }
    }
  }
}
