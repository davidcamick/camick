import * as T from 'three'

// A hybrid single-bounce reflection pass. The opaque PBR shader stores effective
// roughness in the scene alpha channel. Unlit signs, guests and FX can illuminate
// their surroundings but don't receive a reflection themselves.
const trace = `
  varying vec2 st;
  uniform sampler2D colorTex, zTex;
  uniform vec2 tanHalfFov, planes, px;
  uniform mat4 toWorld;
  uniform vec3 primaryLight, secondaryLight;
  uniform float level, workLight;
  uniform int steps, refinements, taps;

  float depthAt(vec2 uv){
    return planes.x*planes.y/mix(planes.y,planes.x,textureLod(zTex,uv,0.).r);
  }
  vec3 pointAt(vec2 uv){
    return vec3((2.*uv-1.)*tanHalfFov,-1.)*depthAt(uv);
  }
  vec2 projectPoint(vec3 p){
    return .5-.5*p.xy/(p.z*tanHalfFov);
  }
  float border(vec2 uv){
    vec2 d=min(uv,1.-uv);
    return smoothstep(.002,.083,min(d.x,d.y));
  }
  float noise(vec2 p){
    return fract(52.982*fract(dot(p,vec2(.06711,.00584))));
  }

  // Trace against finite emissive panels in venue space when the camera can't
  // see a source. A roughness cone enlarges the footprint with path length.
  float rectangle(vec2 p, vec2 halfExtent, float blur){
    vec2 q=abs(p)-halfExtent;
    return 1.-smoothstep(-blur,blur,max(q.x,q.y));
  }
  vec3 emitters(vec3 p, vec3 r, float rough){
    vec3 power=vec3(0.);
    if(p.x>19.2 || p.z>25.8 || p.z< -15.62) return power;
    float cone=.012+.12*rough*rough;
    if(r.z<-.025 && level>.001 && p.x<12. && p.z<19.){
      float t=(-15.6-p.z)/r.z;
      vec2 hit=p.xy+t*r.xy;
      float width=.08+t*cone;
      float panel=rectangle(hit-vec2(0.,4.6),vec2(6.1,3.05),width);
      // The stage apron and mezzanine block rays below the LED wall.
      float clear=mix(smoothstep(.92,1.51,p.y+(-10.-p.z)*r.y/r.z),1.,step(p.z,-10.));
      float central=rectangle(hit-vec2(0.,4.72),vec2(4.63,.84),width+.46);
      power+=level*panel*clear*(.40*primaryLight+.09*secondaryLight+
        vec3(.38,.35,.32)*central)/(1.+.042*t);
    }
    if(r.y>.025 && abs(p.x)<12. && p.z<17. && p.z> -14. && p.y<7.6){
      float t=(7.696-p.y)/r.y;
      vec2 h=p.xz+t*r.xz;
      float blur=.045+cone*t;
      // High-bay lights at their actual irregular row positions.
      float lx=clamp(round(h.x*.25),-2.,2.)*4.;
      float lz=h.y< -3.5?-6.:h.y<2.?-1.:h.y<8.?5.:h.y<13.?11.:15.;
      float d=distance(h,vec2(lx,lz));
      float match=1.-smoothstep(.23-blur,.23+blur,d);
      power+=vec3(1.,.78,.57)*match*(.02+workLight*2.5)/((1.+blur*2.)*(1.+.04*t));
      if(level>.001){
        // Downward-facing spot lenses along the proscenium truss.
        float s=(7.04-p.y)/r.y;
        vec2 head=p.xz+r.xz*s;
        float index=clamp(round(head.x/1.52+4.5),0.,9.);
        float sep=distance(head,vec2((index-4.5)*1.52,-10.48));
        float pen=.08+abs(s)*cone;
        float mask=(1.-smoothstep(.1-pen,.1+pen,sep))*step(.0,s);
        power+=mix(primaryLight,vec3(.74,.84,1.),1.-step(.5,mod(index,3.)))*
          (level*mask*2.6/(1.+3.5*pen));
      }
    }
    if(p.z>12. && r.z>.04){
      bool upper=p.y>3.31;
      float t=((upper?25.33:23.43)-p.z)/r.z;
      vec2 h=p.xy+t*r.xy-vec2(0.,upper?3.6:0.);
      float x=upper?abs(h.x-7.):min(abs(abs(h.x)-6.),abs(h.x-15.5)+.5);
      float spread=.025+max(0.,t)*cone;
      float edge=1.-smoothstep(3.89,4.04,x);
      float height=abs(abs(h.y-1.615)-.202);
      float shelf=(1.-smoothstep(.04-spread,.04+spread,height))/(1.+7.*spread);
      float monitor=rectangle(vec2(x,h.y-2.44),vec2(3.9,.34),spread+.07);
      power+=edge*step(.005,t)*(vec3(2.7,1.33,.69)*shelf+vec3(.25,.31,.46)*monitor);
    }
    return power;
  }

  // Perspective-correct traversal along the projected ray. Test crossings in
  // metric camera depth and refine the first plausible surface by bisection.
  vec4 screenRay(vec3 a, vec3 r, float seed, float rough){
    float reach=r.z>.001?min(24.,(-planes.x*1.1-a.z)/r.z):24.;
    if(reach<.045) return vec4(0.);
    vec3 b=a+r*reach;
    vec2 u=projectPoint(a), line=projectPoint(b)-u;
    vec2 edge=(step(vec2(0.),line)-u);
    vec2 clip=abs(edge)/max(abs(line),vec2(.00001));
    float end=min(1.,min(clip.x,clip.y));
    float lengthPx=length(line*end/px);
    if(lengthPx<2.)return vec4(0.);
    float last=0., lastD=-a.z;
    float invA=-1./a.z, invB=-1./b.z;
    float inset=1.45/lengthPx;
    for(int i=0;i<40;i++){
      if(i>=steps)break;
      float f=(float(i)+.5+.69*(seed-.5))/float(steps);
      float s=end*mix(inset,1.,f*(.28+.72*f));
      vec2 uv=u+s*line;
      float d=1./mix(invA,invB,s);
      float diff=d-depthAt(uv);
      if(diff>=0. && diff<.18+.016*d+abs(d-lastD)){
        float lo=last, hi=s;
        for(int j=0;j<6;j++){
          if(j>=refinements)break;
          float mid=(lo+hi)*.5;
          float z=1./mix(invA,invB,mid);
          if(z>depthAt(u+mid*line))hi=mid;
          else lo=mid;
        }
        float z=1./mix(invA,invB,hi);
        vec2 hit=u+line*hi;
        float residual=z-depthAt(hit);
        float travel=hi*z*invB*reach;
        float confidence=border(hit)*(1.-smoothstep(.035+.002*z,.16+.012*z,residual));
        confidence*=smoothstep(.012,.10,travel)*(1.-smoothstep(12.,24.,travel));
        if(confidence>.001){
          vec2 cone=vec2(1.,.7)*clamp(.012*rough*rough*travel/z,.0,.018)/tanHalfFov;
          vec3 lit=.44*textureLod(colorTex,hit,0.).rgb;
          lit+=.14*(textureLod(colorTex,hit+cone,0.).rgb+textureLod(colorTex,hit-cone,0.).rgb+
            textureLod(colorTex,hit+vec2(cone.x,-cone.y),0.).rgb+
            textureLod(colorTex,hit+vec2(-cone.x,cone.y),0.).rgb);
          return vec4(min(lit,vec3(4.))/(1.+travel*.038),confidence);
        }
      }
      last=s;
      lastD=d;
    }
    return vec4(0.);
  }

  // Local one-bounce diffuse gather. Weight by the receiving cosine and the
  // distance between the two real depth samples, never by pixel distance alone.
  vec3 bounce(vec3 p, vec3 n, vec3 albedo, float a){
    vec2 v=vec2(cos(a),sin(a));
    vec3 sum=vec3(0.);
    vec2 radius=.54/(max(-p.z,1.)*tanHalfFov);
    for(int i=0;i<10;i++){
      if(i>=taps)break;
      v=mat2(-.73737,.67549,-.67549,-.73737)*v;
      vec2 uv=st+v*radius*((float(i)+.58)/float(taps));
      vec3 delta=pointAt(uv)-p;
      float d2=dot(delta,delta)+.003;
      float form=max(0.,dot(n,delta)-.012)*inversesqrt(d2)/(1.+3.4*d2);
      sum+=min(textureLod(colorTex,uv,0.).rgb,vec3(1.6))*form*border(uv);
    }
    return sum*(vec3(.05)+.22*sqrt(clamp(albedo,vec3(0.),vec3(.48))))/float(taps);
  }

  void main(){
    // Reconstruct on a real scene texel rather than a bilinear mixture of the
    // foreground and background. Choose one-sided derivatives at silhouettes.
    vec2 uv=(floor(st/px)+.5)*px;
    vec4 base=textureLod(colorTex,uv,0.);
    vec3 p=pointAt(uv);
    float tag=clamp(-p.z/40.,0.,1.);
    gl_FragColor=vec4(0.,0.,0.,tag);
    if(base.a>.94 || p.z< -35. || p.z>-.09)return;
    vec2 x=vec2(px.x,0.),y=vec2(0.,px.y);
    vec3 l=p-pointAt(uv-x), r=pointAt(uv+x)-p;
    vec3 d=p-pointAt(uv-y), u=pointAt(uv+y)-p;
    vec3 dx=abs(l.z)<abs(r.z)?l:r,dy=abs(d.z)<abs(u.z)?d:u;
    vec3 normal=cross(dx,dy);
    if(dot(normal,normal)<1e-17 || max(abs(dx.z),abs(dy.z))>.06-.02*p.z)return;
    vec3 n=normalize(normal);
    vec3 eye=normalize(p);
    float facing=clamp(-dot(n,eye),0.,1.);
    if(facing<.025)return;
    float rough=clamp(base.a,.08,.93);
    float seed=noise(gl_FragCoord.xy);
    vec3 radiance=bounce(p,n,base.rgb,6.283185*seed);
    float gloss=1.-smoothstep(.21,.74,rough);
    if(gloss>.01){
      vec3 ray=reflect(eye,n);
      vec3 start=p+n*(.008-.001*p.z);
      vec4 ss=screenRay(start,ray,seed,rough);
      vec3 wp=(toWorld*vec4(start,1.)).xyz;
      vec3 wr=mat3(toWorld)*ray;
      vec3 reflected=mix(emitters(wp,wr,rough),ss.rgb,ss.a);
      float fresnel=.047+.38*pow(1.-facing,4.);
      float metal=1.-smoothstep(.14,.30,rough);
      // The stage, wing and dance decks have their own planar capture. Emphasize short
      // reflections on steel and glass without doubling the mirror image.
      bool floorDeck=abs((mat3(toWorld)*n).y)>.97 && min(abs(wp.y-1.25),min(abs(wp.y),abs(wp.y+1.15)))<.09;
      float coat=floorDeck?.32:.90;
      radiance+=reflected*gloss*coat*(fresnel+.095*metal);
    }
    gl_FragColor.rgb=radiance*smoothstep(.025,.13,facing);
  }
`

// A compact depth-aware kernel removes the stochastic sampling pattern without
// accumulating previous frames, so strobes and flash cuts leave no history.
const resolve = `
  varying vec2 st;
  uniform sampler2D raw;
  uniform vec2 stride;
  void main(){
    vec4 center=texture2D(raw,st);
    vec3 light=center.rgb*4.;
    float weight=4.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      if(i==0 && j==0)continue;
      vec4 tap=texture2D(raw,st+vec2(float(i),float(j))*stride);
      float w=(i==0 || j==0?2.:1.)*(1.-smoothstep(.0005+.008*center.a,.002+.038*center.a,abs(tap.a-center.a)));
      light+=tap.rgb*w;
      weight+=w;
    }
    gl_FragColor=vec4(light/weight,1.);
  }
`

export function tracePass(pass, target, common) {
  const raw=target(), filtered=target()
  const uniforms={
    colorTex:common.original, zTex:common.sceneDepth, tanHalfFov:common.viewScale,
    planes:common.clipping, px:common.invSize, toWorld:{value:new T.Matrix4()},
    primaryLight:{value:new T.Color()}, secondaryLight:{value:new T.Color()},
    level:{value:0}, workLight:{value:0}, steps:{value:16}, refinements:{value:3}, taps:{value:5}
  }
  const stride={value:new T.Vector2()}
  const cast=pass(trace,uniforms), smooth=pass(resolve,{raw:{value:raw.texture},stride})
  return {
    texture:filtered.texture,
    dispose(){raw.dispose();filtered.dispose();cast.dispose();smooth.dispose()},
    render(camera,state,renderer,screen,ortho,quad,w,h) {
      const tier=state.quality??2
      const divisor=tier>=3 ? 2 : tier===2 ? 3 : 4
      const width=Math.max(2,Math.ceil(w/divisor)), height=Math.max(2,Math.ceil(h/divisor))
      raw.setSize(width,height)
      filtered.setSize(width,height)
      stride.value.set(1/width,1/height)
      uniforms.steps.value=tier>=4?40:tier===3?28:tier===2?20:13
      uniforms.refinements.value=tier>=4?6:tier===3?5:3
      uniforms.taps.value=tier>=4?10:tier===3?8:tier===2?6:4
      uniforms.toWorld.value.copy(camera.matrixWorld)
      uniforms.primaryLight.value.copy(state.color)
      uniforms.secondaryLight.value.copy(state.secondary)
      uniforms.level.value=state.energy*(.8+.2*state.beat)
      uniforms.workLight.value=state.lights?0:1
      quad.material=cast
      renderer.setRenderTarget(raw)
      renderer.render(screen,ortho)
      quad.material=smooth
      renderer.setRenderTarget(filtered)
      renderer.render(screen,ortho)
    },
  }
}
