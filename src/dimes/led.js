import * as T from 'three'
import { face, workshop, metal } from './geometry.js'

// The show clock is shared with the moving heads. Use the angle around the
// *room* for travelling accents so the chase crosses gaps between panels.
const vs = `
varying vec2 st, room;
void main(){
  st=uv;
  room=(modelMatrix*vec4(position,1.)).xz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const fragment = `
varying vec2 st,room;
uniform sampler2D title,stamp;
uniform vec2 logoExtent;
uniform float aspect,stampAspect,time,beat,level,pulse,mode,mono,flood,closed;
uniform float build,impact,accent;
uniform int visual;
uniform vec3 tint,secondary;
const float tau=6.28318530718;
const vec3 white=vec3(1.);
float hash(vec2 p) {
  vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
mat2 rot(float a) {
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
float line(float x,float width) {
  // Integrate both sides. Smoothing only the outside of the edge makes
  // tiny text rules and neon filaments brighten when zoomed out.
  float aa=max(.0001,.69*fwidth(x));
  return smoothstep(-width-aa,-width+aa,x)-smoothstep(width-aa,width+aa,x);
}
float repeatDist(float v){return abs(fract(v+.5)-.5);}
float glint(float v){return pow(clamp(v,0.,1.),8.);}
vec3 ink(float a){return mix(tint,secondary,clamp(a,0.,1.));}

vec3 logo(vec3 base,vec2 uv,float gain){
  vec4 art=texture2D(title,uv+.5);
  float edge=max(abs(uv.x),abs(uv.y));
  return mix(base,art.rgb*gain,art.a*(1.-step(.5,edge)));
}

// Flowing mirrored fans of satin around a clear area for the official lockup.
vec3 twoDimes(vec2 p,float t){
  vec2 q=vec2(abs(p.x),p.y);
  float radius=length(q*vec2(.76,1.));
  float a=atan(q.y,q.x+.001);
  float flow=sin(radius*10.-2.5*t+a*4.)+.65*sin(a*8.-t+radius*3.);
  float u=q.x*1.1+q.y*.45+.085*flow+.08*sin(8.*q.y+2.*t);
  float silk=.5+.5*sin(21.*u-3.*t);
  float wire=glint(.5+.5*cos(49.*u-5.*t+flow*1.3));
  float edge=smoothstep(.13,.86,radius);
  vec3 c=ink(.4+.36*sin(4.*u-t))*((.35+silk*silk*2.)*edge+.046);
  c+=mix(secondary,white,.47)*wire*edge*(.38+1.2*silk);
  vec2 uv=(st-.5)/logoExtent;
  c*=.17+.83*smoothstep(.39,.73,max(abs(uv.x),abs(uv.y)*.71));
  return logo(c,uv,3.38+.32*pulse);
}

// A twisting corridor of square portal frames with receding runners.
vec3 hyperdrive(vec2 p,float t){
  vec2 q=(p-vec2(.17*sin(.81*t),.12*cos(t)))*rot(t*.31);
  float r=length(q)+.01;
  vec2 tile=abs(q*rot(.6*log(r)+.24*sin(2.*t+4.*r)));
  float side=max(tile.x,tile.y)+.001;
  float x=min(tile.x,tile.y)/side;
  float depth=log(side)*2.35-1.52*t;
  float frame=repeatDist(depth);
  float tracks=repeatDist(x*4.);
  float speed=glint(.5+.5*sin(3.1*depth+t*2.));
  vec3 c=ink(.5+.5*cos(2.3*depth+t))*(
    .032+1.6*exp(-12.*frame)+(.24+1.24*speed)*exp(-15.*tracks));
  c+=white*(line(frame,.027)*(.45+1.75*speed)+line(tracks,.041)*speed);
  return c*smoothstep(.018,.126,r);
}

// A layered phosphor trace, standing waves and their decaying echoes.
vec3 waveform(vec2 p,float t){
  float x=p.x;
  float envelope=.45+.42*cos(4.5*x-1.95*t)+.12*cos(8.*x+t);
  vec3 c=ink(.5+.5*sin(4.*x+t))*.018;
  for(int i=0;i<7;i++){
    float k=float(i)*.148;
    float y=(.14+.18*envelope)*sin(8.*x-3.2*t+k*4.)+.076*sin(18.*x+t*2.3+k*2.);
    float d=abs(p.y-y);
    c+=ink(k)*(.22*exp(-22.*d)+line(d,.004+.003*(1.-k))*(1.86-k));
    if(i==0) c+=white*(line(d,.0035)*1.6+.09*exp(-45.*d));
  }
  float b=abs(p.y);
  float trace=.053+.085*envelope*(1.+sin(16.*x+3.*t));
  c+=ink(.5+.5*sin(2.*t+x*3.))*line(repeatDist(38.*x),.095)*smoothstep(.48-trace,.48,b);
  return c;
}

// Opposing runs of distressed venue lettering. Sample with the unwrapped
// gradients to keep mipmaps stable as the wordmark passes a panel seam.
vec3 typeRoll(vec2 p,float t){
  float row=floor(p.y*5.+.5);
  float dir=mod(row,2.)*2.-1.;
  float width=.82*.2*stampAspect;
  float across=p.x*(.94/width)+t*.44*dir+.16*row;
  vec2 uv=vec2(fract(across+.5)-.5,(p.y*5.-row)) / vec2(.94,.82);
  vec2 g=vec2(p.x/width,p.y*5./.82);
  vec4 art=textureGrad(stamp,uv+.5,dFdx(g),dFdy(g));
  float edge=max(abs(uv.x),abs(uv.y));
  float stripe=glint(.5+.5*cos(p.x*3.-t*1.8+p.y*2.));
  vec3 printColor=mix(ink(dir*.5+.5),white,.1+.88*stripe);
  return printColor*(.035+art.a*(1.-step(.5,edge))*(1.62+.76*stripe));
}

// A rippling chrome surface reflecting banks of strip lights.
vec3 liquid(vec2 p,float t){
  vec2 q=vec2(abs(p.x),p.y)*3.;
  for(int i=0;i<4;i++){
    q=rot(.91)*q+.54*sin(q.yx*1.86+vec2(t,-t*.86)+float(i));
  }
  vec3 n=normalize(vec3(sin(1.45*q+t*.5),.52));
  vec3 r=reflect(vec3(0,0,-1),n);
  float y=r.y+.165*sin(r.x*4.+t);
  float edge=pow(1.-n.z,2.);
  float band=exp(-19.*abs(y-.38))+exp(-28.*abs(y+.55));
  float strip=glint(.5+.5*sin(r.z*7.+t));
  vec3 c=ink(.5+.5*r.x)*(.04+.65*smoothstep(-.22,.84,y)+2.6*edge);
  c+=mix(secondary,white,.18+.72*strip)*(band*2.4+exp(-9.*abs(y+.25))*.44);
  return c;
}

// Infinite perspective grid and a rising, slatted disc.
vec3 gridFlight(vec2 p,float t){
  vec2 q=p*rot(.14*sin(t*.57));
  q.y+=.07;
  float radius=length(q-vec2(.18*sin(t*.65),.106));
  float sun=(1.-smoothstep(.279,.284,radius))*(1.-line(repeatDist(q.y*22.-t*.38),.11));
  vec3 sky=ink(.5+q.y)*(.026+.56*exp(-5.*radius));
  sky+=mix(tint,white,.28+q.y)*sun*2.1;
  float depth=.26/max(.012,-q.y);
  vec2 v=vec2(q.x*1.06*depth+.3*sin(t),depth-.92*t);
  vec2 d=abs(fract(v+.5)-.5);
  float grid=min(d.x,d.y);
  vec3 road=ink(.5+.5*sin(3.*v.x+t))*(.025+.62*exp(-12.*grid)+1.56*line(grid,.019));
  road*=1.-smoothstep(2.2,5.,depth);
  vec3 c=mix(road,sky,smoothstep(-.04,.001,q.y));
  return c+mix(secondary,white,.51)*(.98*exp(-47.*abs(q.y)));
}

// Long-exposure particle trails from a moving vanishing point. Integer
// sector counts close the polar seam even when a trail crosses the origin.
vec3 stardust(vec2 p,float t){
  vec2 q=p-vec2(.24*sin(t*.79),.14*cos(t*1.32));
  float r=length(q)+.002;
  float a=atan(q.y,q.x+.0001)/tau+.02*t;
  vec3 c=tint*.034;
  for(int i=0;i<4;i++){
    float k=float(i);
    float x=a*(56.+28.*k)+17.13*k;
    float y=log(r)*2.35-t*(1.58+.36*k)+hash(vec2(floor(x),k))*3.;
    float seed=hash(floor(vec2(x,y)));
    float u=fract(x)-.18-.64*seed;
    float v=fract(y)-.5;
    float streak=exp(-18.*abs(u)-abs(v)*mix(18.,3.5,seed));
    c+=mix(ink(seed),white,.23*seed)*streak*(1.6+seed*3.5);
  }
  c+=mix(white,secondary,.38)*(.086/(.046+r)+1.23*exp(-33.*r));
  return c;
}

// Six mirrored facets containing nested, drifting triangular prisms.
vec3 kaleidoscope(vec2 p,float t){
  float r=length(p);
  float a=abs(mod(atan(p.y,p.x+.0001)+.38*t,tau/6.)-tau/12.);
  vec2 q=(.52-abs(r-.52))*vec2(cos(a),sin(a));
  vec3 c=ink(r)*.028;
  for(int i=0;i<4;i++){
    q=abs(q)*rot(.63+.32*sin(t*.53)) * 1.56-vec2(.46,.22);
    float d=abs(max(abs(q.x)*.866+q.y*.5,-q.y)-(.19+.08*cos(t*2.-r*6.)));
    float w=.45+.55*glint(.5+.5*sin(8.*r-t*3.+float(i)));
    c+=ink(.5+.5*sin(float(i)*1.9+t))*(.39*exp(-22.*d)+line(d,.016)*1.64)*w;
    c+=white*line(d,.006)*w*.37;
  }
  return c;
}

vec3 equalizer(vec2 p,float t) {
  float x=abs(p.x)*19.;
  float id=floor(x);
  float env=.64+.36*sin(.47*id-1.83*t);
  float height=.12+env*(.42+.27*sin(.92*id+t*2.9)+.16*sin(3.7*id-t*3.5));
  float y=abs(p.y)*2.;
  float bar=line(fract(x)-.5,.406)*line(fract(y*19.)-.5,.38);
  float peak=exp(-63.*abs(y-height-.06));
  float fill=1.-smoothstep(height-.06,height+.01,y);
  vec3 c=ink(y)*(.037+bar*fill*(.42+1.63*y)+.24*exp(-18.*abs(y-height)));
  return c+white*(.36*fill*bar*y+2.7*peak*bar);
}

// Mechanical iris. The inner medallion stays level as the rings spin.
vec3 iris(vec2 p,float t){
  float r=length(p)+.0001;
  float a=atan(p.y,p.x+.0001)/tau;
  float depth=r+.018*sin(6.*t-7.*r);
  float teeth=repeatDist(a*32.+depth*3.-1.26*t);
  float arc=repeatDist(a*9.-depth*2.+.61*t);
  float rings=repeatDist(depth*8.);
  vec3 c=ink(.5+.5*sin(depth*13.+t))*(.036+line(rings,.077)*1.5+
    line(teeth,.18)*smoothstep(.15,.4,rings)*(.4+1.7*smoothstep(.15,.4,arc)));
  c+=white*line(arc,.17)*line(rings,.044)*1.58;
  float size=.39+.036*sin(1.63*t);
  vec2 uv=p/(size*vec2(stampAspect,1.));
  vec4 coin=texture2D(stamp,uv+.5);
  c*=smoothstep(size*.49,size*.62,r);
  return mix(c,coin.rgb*2.75,coin.a*(1.-step(.5,max(abs(uv.x),abs(uv.y)))));
}

// Each octagonal gate has a solid lamp bank, split protective rails,
// louvres and a row of moving chevrons. Log depth sets their spacing.
vec3 afterburner(vec2 p,float t){
  vec2 q=p*vec2(.76,1.)*rot(.16*sin(t*1.22));
  float a=atan(q.y,q.x+.0001)/tau;
  float facet=fract(8.*a+.5)-.5;
  float u=tan(facet*tau/8.)*2.4142;
  float radius=length(q)*cos(facet*tau/8.)+.002;
  float z=log(radius)*3.35-1.78*t+.071*sin(tau*t);
  float gate=floor(z+.5);
  float bay=z-gate;
  float alt=mod(gate,2.);
  float span=abs(u);
  float slot=1.-smoothstep(.74,.81,span);
  float neon=line(bay,.076)*slot;
  float rail=line(abs(bay)-.138,.014);
  float wall=smoothstep(.14,.24,abs(bay));
  float fin=line(repeatDist(u*6.),.16);
  float arrows=line(repeatDist(u*5.+abs(bay-.34)*3.-.77*t),.21);
  float dashes=line(bay-.34,.076)*slot*arrows;
  float chase=.5+.5*cos((4.*a-.21*t)*tau+gate*1.32);
  vec3 lamp=ink(.2+.6*alt);
  vec3 tube=mix(lamp,white,.22+.68*chase);
  vec3 c=lamp*(.021+.7*exp(-12.*abs(bay))+.105*wall*fin);
  c+=tube*(neon*(1.06+1.28*chase)+rail*.95);
  c+=ink(1.-alt)*(dashes*1.32+wall*line(span-.91,.023)*1.72);
  return c*smoothstep(.03,.155,radius);
}

// Two crossing ribbons of light. Perspective widens the forward weave.
// A pulse travels along each strand, passing under the other at crossings.
vec4 strand(vec2 p,float t,float phase,float dir){
  float x=p.x;
  float angle=phase+dir*.25*sin(4.2*x+t);
  float depth=dir*cos(angle);
  float scale=1./(1.-.22*depth);
  float y=dir*sin(angle)*.23*scale+.065*sin(3.*x+t*2.);
  float width=scale*(.038+.095*abs(sin(angle+.4)));
  float v=(p.y-y)/width;
  float d=abs(v);
  float mask=1.-smoothstep(.9,1.,d);
  float u=dir*x-.77*t+.085*v;
  float stream=glint(.5+.5*sin(u*6.6));
  float beam=exp(-7.*d);
  float filament=line(repeatDist(v*4.),.13);
  float ticks=line(repeatDist(u*18.),.16);
  float edge=exp(-15.*abs(d-.94));
  float glow=exp(-12.*abs(p.y-y));
  vec3 tinting=ink(.5+.46*dir+.21*v);
  vec3 c=tinting*(mask*(.16+filament*(.68+ticks))+edge+glow*.75);
  c+=mix(tinting,white,.82)*(beam+stream*(edge+mask*(1.25*filament+.66)));
  return vec4(c*(.74+.45*depth),mask);
}

vec3 sidechain(vec2 p,float t){
  float phase=5.3*p.x-2.96*t+.84*cos(2.61*p.x+2.*t);
  vec4 a=strand(p,t,phase,1.), b=strand(p,t,phase,-1.);
  float order=smoothstep(-.14,.14,cos(phase));
  vec3 c=mix(a.rgb*(1.-b.a)+b.rgb,b.rgb*(1.-a.a)+a.rgb,order);
  // Short glints race head-to-tail along the outer timing rails.
  float dist=abs(p.y)-.423;
  float pos=p.x*sign(p.y)*.92-.78*t;
  float sparks=glint(.5+.5*sin(pos*8.));
  float tick=line(repeatDist(32.*p.x),.14);
  float marker=line(dist,.012+.025*sparks)*tick;
  c+=ink(.5+.41*sign(p.y))*(.014+(.15+1.88*sparks)*marker);
  return c;
}

void main(){
  if(closed>.5){
    gl_FragColor=vec4(mode==3.?vec3(.128,.113,.097):vec3(.0011,.001,.0014),1.);
    return;
  }
  vec2 p=(st-.5)*vec2(aspect,1.);
  float around=atan(room.x,-room.y)/tau;
  // Integer extra turns bring the room chase home on the drop without
  // changing its phase when build resets to zero.
  float advance=(accent<1.?1.:3.)*build*build*build;
  float chase=around*4.-time*.47-advance;
  float sweep=glint(.5+.5*cos(chase*tau));
  float t=beat*(60./128.)+(mode==3.?around*1.88:0.);
  vec3 c;
  if(mode==2.){
    float lane=around*56.-time*1.46-advance*3.+abs(p.y)*.4;
    float stripe=line(repeatDist(lane),.23);
    c=ink(.5+.5*sin(chase*tau))*(.32+stripe*.87+sweep*2.);
    c+=white*(sweep*stripe*.93);
    float wave=impact*exp(-26.*abs(abs(around)-.54*(1.-impact)));
    c=mix(c,mix(white,secondary,.45)*1.95,wave*accent);
  }else{
    vec2 norm=(st-.5)*vec2(2.,1.4);
    float radius=length(norm);
    // A brief refraction travels out from centre. Keep artwork upright.
    float wave=radius-(1.-impact)*1.45;
    float ripple=impact*accent*exp(-9.*abs(wave));
    if(visual!=3 && visual!=9) p*=1.+.133*sin(29.*wave)*ripple;
    if(visual==0)c=twoDimes(p,t);
    else if(visual==1)c=hyperdrive(p,t);
    else if(visual==2)c=waveform(p,t);
    else if(visual==3)c=typeRoll(p,t);
    else if(visual==4)c=liquid(p,t);
    else if(visual==5)c=gridFlight(p,t);
    else if(visual==6)c=stardust(p,t);
    else if(visual==7)c=kaleidoscope(p,t);
    else if(visual==8)c=equalizer(p,t);
    else if(visual==9)c=iris(p,t);
    else if(visual==10)c=afterburner(p,t);
    else c=sidechain(p,t);
    if(mode==1. && (visual==1 || visual==2 || visual==5 || visual==6 || visual==8))
      c=logo(c*.38,(st-.5)/logoExtent,2.98);
    float edge=smoothstep(.31,.5,max(abs(st.x-.5),abs(st.y-.5)));
    c+=secondary*(mode==0.?.19:.53)*sweep*edge;
    // The outlines contract during the rise, then one rebound passes
    // through the frame. Mix into the picture instead of adding exposure.
    if(build>0. || impact>0.){
      float contour=max(abs(norm.x),abs(norm.y)*1.36);
      float frame=repeatDist((contour-.98)*(3.+4.*build)+advance);
      float angle=atan(norm.y,norm.x+.0001);
      float arc=glint(.5+.5*sin(angle*4.+5.*contour-advance*tau));
      float corners=smoothstep(.24,.91,min(abs(norm.x),abs(norm.y)*1.36));
      float march=line(frame,.04)*build*smoothstep(.39,.84,contour);
      march*=.14+.54*corners+.37*arc;
      float crest=line(wave,.009)+.3*line(wave+.078,.005);
      float rebound=(crest+.34*exp(-29.*abs(wave)))*impact*(.36+.58*arc);
      vec3 detail=mix(ink(.5+.5*sin(angle*2.+advance)),white,.24+.67*arc);
      float spare=visual==0 ? .24+.76*edge : 1.;
      c=mix(c,detail*1.97,accent*spare*min(1.,march+rebound));
    }
  }

  // LED pixel pitch and shallow, anti-aliased cabinet joints in close-ups.
  vec2 cell=st*vec2(aspect,1.)*(mode==1.?92.:mode==3.?176.:mode==2.?10.:528.);
  vec2 grid=abs(fract(cell)-.5);
  vec2 pitch=fwidth(cell);
  float resolved=1.-smoothstep(.23,.76,max(pitch.x,pitch.y));
  float pixels=1.-.42*smoothstep(.32,.52,max(grid.x,grid.y))*resolved;
  vec2 seam=abs(fract(cell/44.+.5)-.5);
  float joint=1.-.18*(1.-smoothstep(.0,.023,min(seam.x,seam.y)))*
    (1.-smoothstep(.6,1.9,max(pitch.x,pitch.y)));
  c=mix(c,white*dot(c,vec3(.3,.55,.15)),mono);
  c=mix(c,white*2.98,flood);
  gl_FragColor=vec4(c*level*joint*pixels*(mode==0.?1.:.79),1.);
}`

export function createLED(scene, marks) {
  const shared = {
    visual: { value: 0 },
    time: { value: 0 },
    beat: { value: 0 },
    level: { value: 1 },
    pulse: { value: 0 },
    mono: { value: 0 },
    flood: { value: 0 },
    build: { value: 0 },
    impact: { value: 0 },
    accent: { value: 1 },
    closed: { value: 0 },
    tint: { value: new T.Color() },
    secondary: { value: new T.Color() },
    stamp: { value: marks.word },
    stampAspect: { value: 1 },
  }
  function screen(mode, title, aspect, usableWidth=1, usableHeight=1) {
    const ratio = title.image.width / title.image.height
    const width = Math.min(usableWidth, usableHeight * ratio / aspect)
    const logoExtent = new T.Vector2(width, width * aspect / ratio)
    return new T.ShaderMaterial({
      uniforms: {
        ...shared,
        mode: {value:mode},
        aspect: {value:aspect},
        title: {value:title},
        logoExtent: {value:logoExtent},
      },
      vertexShader: vs,
      fragmentShader: fragment,
    })
  }
  const front = screen(0, marks.title, 2, .835, .62)
  const booth = screen(1, marks.word, 3.65 / .91, .83, .74)
  const side = screen(3, marks.stacked, 3.4 / 1.78, .8, .74)
  const ribbon = screen(2, marks.word, 125)
  const rear=[]
  face(scene, front, 0, 4.6, -15.6, 12.2, 6.1)
  face(scene, booth, 0, 1.78, -12.21, 3.65, 0.91)
  const { box, finish } = workshop(scene),
    rim = metal(0x111015)
  for (const i of [-1, 1]) {
    face(scene, ribbon, 7.525 * i, 3.45, i>0?-13:-12.75, i>0?13.8:18.24, 0.115, (-i * Math.PI) / 2)
    // Clip onto the two beam faces, leaving the production booth open.
    rear.push(face(scene, ribbon, 6.06*i, 3.53, 16.88, 7.75, .079, Math.PI))
    for (const z of i===-1?[7.87]:[3.4,7.87]) {
      box(rim, i * 11.71, 5.88, z, 0.14, 1.94, 3.58)
      face(scene, side, i * 11.56, 5.88, z, 3.4, 1.78, (-i * Math.PI) / 2)
    }
  }
  finish()
  return {
    update(t, dt, state) {
      const cue = state.production
      const playing = state.lights && !state.closed
      const speed = state.gentle ? .25 : 1
      const energy = playing ? state.energy : 0
      shared.visual.value = cue?.visual ?? 0
      shared.time.value = t*speed
      shared.beat.value = cue?.visualBeat ?? t*128/60*speed
      shared.build.value = state.gentle ? 0 : cue?.build ?? 0
      shared.impact.value = state.gentle ? 0 : cue?.impact ?? 0
      shared.accent.value = state.flashes===false ? .36 : 1
      shared.stamp.value = shared.visual.value===9 ? marks.cowgirls : marks.word
      const {width,height} = shared.stamp.value.image
      shared.stampAspect.value = width/height
      shared.closed.value = playing ? 0 : 1
      for (const beam of rear) beam.visible = playing
      shared.level.value = (cue?.blackout ?? 0)>=1 ? 0 : Math.min(.61+.39*energy,energy*1.68)
      shared.flood.value = cue?.whiteout ?? 0
      shared.mono.value = cue?.mono ?? 0
      shared.pulse.value = state.gentle ? 0 : state.beat
      shared.tint.value.copy(state.color)
      shared.secondary.value.copy(state.secondary)
    },
  }
}
