import { defaultHaze } from './modes.js'
import * as T from 'three'
import { insidePit, pit, pitStairs } from './stairs.js'
import { workshop, metal } from './geometry.js'

const { sin, cos, PI, abs } = Math
const smooth = T.MathUtils.smoothstep
const tau = 2 * PI
const color = (c) => new T.Color(c)
export { cue } from './production.js'
const cool = color(0xcde7ff),
  hot = color(0xffe3b1)
// A tiling, filtered 3D field locked in venue space, shared by all cues.
function hazeVolume() {
  const n = 32
  const cells = new Uint8Array(n ** 3)
  let seed = 42176
  for (let i=0; i<cells.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    cells[i] = seed >>> 24
  }
  const field = new T.Data3DTexture(cells,n,n,n)
  field.format = T.RedFormat
  field.minFilter = field.magFilter = T.LinearFilter
  field.wrapS = field.wrapT = field.wrapR = T.RepeatWrapping
  field.needsUpdate = true
  return field
}
const medium = `
  uniform highp sampler3D vapour;
  uniform float clockT, hazeFactor;
  float density(vec3 p) {
    vec3 drift=clockT*vec3(-.0031,.0014,.001);
    vec3 u=p*vec3(.018,.026,.017)+drift;
    float cloud=texture(vapour,u).r;
    float eddy=texture(vapour,u.zxy*3.17+.061*cloud+drift).r;
    float wisps=texture(vapour,u.yzx*10.7+.04*eddy-drift*.7).r;
    return hazeFactor*(.08+1.64*smoothstep(.08,.89,.57*cloud+.27*eddy+.16*wisps));
  }
`

function volumes(scene, atmosphere) {
  // The proxy frustum bounds shading cost. For each visible pixel, clip the
  // camera ray to both end caps and the sloped sides of the moving beam.
  const geo = new T.InstancedBufferGeometry().copy(new T.CylinderGeometry(1,1,1,14))
  const attr = () => new T.InstancedBufferAttribute(new Float32Array(96*4),4).setUsage(T.DynamicDrawUsage)
  const starts=attr(), ends=attr(), radiance=attr()
  geo.setAttribute('startRay',starts)
  geo.setAttribute('endRay',ends)
  geo.setAttribute('radiance',radiance)
  const mat = new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, transparent:true, blending:T.AdditiveBlending,
    uniforms:atmosphere,
    vertexShader:`
      attribute vec4 startRay,endRay,radiance;
      varying vec3 world;
      flat varying vec4 base, axis, flux;
      void main() {
        float f=position.y+.5;
        vec3 diff=endRay.xyz-startRay.xyz;
        axis=vec4(normalize(diff), length(diff));
        base=startRay;
        flux=vec4(radiance.rgb, (endRay.w-startRay.w)/axis.w);
        vec3 i=normalize(cross(axis.xyz,vec3(1.,0.,0.)));
        vec3 k=cross(i,axis.xyz);
        float width=mix(startRay.w,endRay.w,f);
        world=mix(startRay.xyz,endRay.xyz,f)+1.028*width*(i*position.x+k*position.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: medium+`
      varying vec3 world;
      flat varying vec4 base, axis, flux;
      void main(){
        vec3 O=cameraPosition-base.xyz;
        vec3 D=normalize(world-cameraPosition);
        float along=dot(O,axis.xyz);
        float ray=dot(D,axis.xyz);
        float inv=1./(abs(ray)<.00001 ? .00001:ray);
        float s=-along*inv, e=(axis.w-along)*inv;
        float lo=max(0.,min(s,e)), hi=max(s,e);
        float radius=base.w+along*flux.w;
        float slope=ray*flux.w;
        vec3 o=O-along*axis.xyz;
        vec3 d=D-ray*axis.xyz;
        float a=dot(d,d)-slope*slope;
        float b=dot(o,d)-radius*slope;
        float c=dot(o,o)-radius*radius;
        float disc=b*b-a*c;
        if(disc>0.){
          float root=sqrt(disc);
          float safeA=abs(a)<1.e-7 ? (a<0.?-1.e-7:1.e-7):a;
          float left=-b/safeA-root/abs(safeA),right=-b/safeA+root/abs(safeA);
          if(a>=0.) { lo=max(lo,left); hi=min(hi,right); }
          else if(ray>0.) lo=max(lo,right);
          else hi=min(hi,left);
        } else if(a>=0.) discard;
        if(hi<=lo)discard;
        float t=.5*(lo+hi);
        float f=clamp((along+t*ray)/axis.w,0.,1.);
        float width=base.w+axis.w*f*flux.w;
        vec3 radial=(o+d*t)/width;
        float rr=dot(radial,radial);
        // Forward scattering peaks when looking back into the lens.
        float facing=max(0.,-ray);
        float phase=.66+.37*pow(facing,5.)+.97*pow(facing,38.);
        float path=min(1.6,(hi-lo)/max(.02,2.*width));
        float profile=.74*exp(-4.8*rr)+.31*exp(-25.*rr)+.125*exp(-1.5*rr);
        float falloff=(.068+.96/(1.+5.*f+10.*f*f))*(1.-.37*smoothstep(.74,1.,f));
        float scatter=phase*profile*path*falloff*exp(-t*.037);
        vec3 centre=cameraPosition+D*t;
        float r=.32*(hi-lo);
        float fog=.5*density(centre)+.25*(density(centre-r*D)+density(centre+r*D));
        gl_FragColor=vec4(flux.rgb*scatter*fog,1.);
      }`
  })
  const obj=new T.Mesh(geo,mat)
  obj.frustumCulled=false
  obj.renderOrder=4
  scene.add(obj)
  let n=0
  return {
    add(x,y,z,xx,yy,zz,col,power,spread,aperture=.119) {
      if(power<.001 || n>=starts.count) return
      starts.setXYZW(n,x,y,z,aperture)
      ends.setXYZW(n,xx,yy,zz,spread)
      radiance.setXYZW(n,col.r*power,col.g*power,col.b*power,0)
      n++
    },
    flush() {
      geo.instanceCount=n
      starts.needsUpdate=ends.needsUpdate=radiance.needsUpdate=true
      n=0
    }
  }
}

function ribbons(scene, atmosphere) {
  // Laser lines are thinner than a pixel at the opposite end of the room.
  // Filter their cores in screen space, but keep haze density in world space.
  const N = 168,
    base = new T.PlaneGeometry(1, 1, 1, 12),
    geo = new T.InstancedBufferGeometry()
  geo.setIndex(base.index)
  geo.setAttribute('position', base.attributes.position)
  geo.setAttribute('uv', base.attributes.uv)
  const attr = () =>
    new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage)
  const a = attr(),
    b = attr(),
    c = attr()
  geo.setAttribute('startRay', a)
  geo.setAttribute('endRay', b)
  geo.setAttribute('lightColor', c)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {...atmosphere, viewport:{value:new T.Vector4()}},
    vertexShader: `
    attribute vec4 startRay,endRay,lightColor;
    uniform vec4 viewport;
    varying vec4 tint;
    varying vec3 pos;
    varying vec3 optical;
    void main(){
      float f=uv.y;
      vec4 a=projectionMatrix*modelViewMatrix*vec4(startRay.xyz,1.);
      vec4 b=projectionMatrix*modelViewMatrix*vec4(endRay.xyz,1.);
      vec4 v=mix(a,b,f);
      // Clip-space derivative of the centre line, including perspective.
      // Expand along the screen normal so the rasterizer always intersects
      // the complete Gaussian, even for narrow beams on portrait phones.
      vec2 tangent=(b.xy*a.w-a.xy*b.w)*viewport.zw;
      vec2 axis=vec2(-tangent.y,tangent.x)*inversesqrt(max(.00001,dot(tangent,tangent)));
      float width=mix(startRay.w,endRay.w,f)*.5*projectionMatrix[1][1]*viewport.w;
      float offset=position.x*2.*(1.23*width+2.68*max(.0,v.w));
      v.xy+=2.*offset*axis/viewport.zw;
      pos=mix(startRay.xyz,endRay.xyz,f);
      optical=vec3(offset,width,f);
      tint=lightColor;
      gl_Position=v;
    }`,
    fragmentShader: medium+`
    varying vec4 tint;
    varying vec3 pos,optical;
    void main(){
      float viewDist=1./gl_FragCoord.w;
      // Premultiplied widths interpolate projectively. The inverse W brings
      // the signed distance back to true pixels for core and aureole.
      vec2 px=optical.xy*gl_FragCoord.w;
      vec2 size=px.y*vec2(.134,.394);
      vec2 invSigma=inversesqrt(size*size+vec2(.307,.678));
      vec2 lobes=size*invSigma*exp(-.5*px.x*px.x*invSigma*invSigma);
      float radiance=dot(lobes,vec2(1.02,.15));
      float fade=exp(-viewDist*.034)*smoothstep(.13,1.3,viewDist);
      float light=1.04-.71*optical.z;
      gl_FragColor=vec4(tint.rgb*radiance*light*density(pos)*fade,1.);
    }`,
  })
  mat.forceSinglePass = true
  const obj = new T.Mesh(geo, mat)
  // The reflected camera and main camera have independent render sizes.
  obj.onBeforeRender=renderer=>renderer.getCurrentViewport(mat.uniforms.viewport.value)
  obj.frustumCulled = false
  obj.renderOrder = 4
  scene.add(obj)
  let n = 0
  return {
    ray(x, y, z, ex, ey, ez, start, end, col, power, laser = 0) {
      if (power < 0.001) return
      a.setXYZW(n, x, y, z, start)
      b.setXYZW(n, ex, ey, ez, end)
      c.setXYZW(n, col.r * power, col.g * power, col.b * power, laser)
      n++
    },
    flush(t) {
      mat.uniforms.clockT.value = t
      geo.instanceCount = n
      n = 0
      a.needsUpdate = b.needsUpdate = c.needsUpdate = true
    },
  }
}
// Project a rotating three-facet breakup onto the actual surface hit by
// a moving head. The basis and divergence match the three shafts above it.
// A shallow beam leaves an ellipse, whose long axis follows the moving tilt.
function floorPatterns(scene) {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  const attr = () => new T.InstancedBufferAttribute(new Float32Array(16*4),4).setUsage(T.DynamicDrawUsage)
  const target=attr(), direction=attr(), tint=attr()
  geo.setAttribute('hit',target)
  geo.setAttribute('axis',direction)
  geo.setAttribute('tint',tint)
  const material=new T.ShaderMaterial({
    // The pattern basis looks down the projector, so the lit side is its back.
    side:T.BackSide, depthWrite:false, transparent:true, blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 hit,axis,tint;
      varying vec2 xy;
      varying vec3 point;
      flat varying vec3 color;
      void main(){
        vec3 side=normalize(cross(axis.xyz,vec3(0.,1.,0.)));
        vec3 up=cross(axis.xyz,side);
        // Intersect the pattern basis with the horizontal receiver.
        vec3 v=(side*position.x+up*position.y)*hit.w;
        point=hit.xyz+v-axis.xyz*(v.y/axis.y);
        point.y+=.008;
        vec2 cs=vec2(cos(axis.w),sin(axis.w));
        xy=mat2(cs.x,-cs.y,cs.y,cs.x)*position.xy;
        color=tint.rgb;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec2 xy;
      varying vec3 point;
      flat varying vec3 color;
      void main(){
        if(point.z>16.99 || point.z<${pit.front.toFixed(2)} || abs(point.x)>11.98) discard;
        bool lower=point.x>${pit.left.toFixed(2)} && point.x<${pit.right.toFixed(2)}
                   && point.z<${pit.rear.toFixed(2)};
        if(lower!=(point.y<-.6))discard;
        vec2 p=xy;
        float falloff=1.-smoothstep(.6,1.,length(p));
        float iris=0.;
        for (int i=0;i<3;i++){
          vec2 q=p-vec2(.56,0.);
          float r2=dot(q,q);
          // Fresnel lens rings, a soft core and the defocused aperture edge.
          iris+=.66*exp(-21.*r2)+.65*exp(-99.*r2)+.31*exp(-1450.*(r2-.046)*(r2-.046));
          p=mat2(-.5,-.866025,.866025,-.5)*p;
        }
        gl_FragColor=vec4(color*iris*falloff,1.);
      }`
  })
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  scene.add(mesh)
  let n=0
  return {
    add(x,y,z,axis,radius,rotation,col,power) {
      if(power<.001 || axis.y>-.24 || Math.abs(y)>1.e-3 && Math.abs(y-pit.y)>1.e-3)return
      target.setXYZW(n,x,y,z,radius)
      direction.setXYZW(n,axis.x,axis.y,axis.z,rotation)
      tint.setXYZW(n,col.r*power,col.g*power,col.b*power,1)
      n++
    },
    flush(){
      geo.instanceCount=n
      target.needsUpdate=direction.needsUpdate=tint.needsUpdate=true
      n=0
    },
  }
}

// The integral of the fast scanner sweep between consecutive rays forms
// a wedge of suspended light. Clip every segment to the same room envelope
// as the bright edge rays, including where the fan cuts the upper gallery.
function scanSheets(scene, atmosphere) {
  const capacity=80*3
  const geo=new T.BufferGeometry()
  function attr(size){
    return new T.BufferAttribute(new Float32Array(capacity*size),size).setUsage(T.DynamicDrawUsage)
  }
  const pts=attr(3), rgb=attr(3), uv=attr(2)
  geo.setAttribute('position',pts)
  geo.setAttribute('tint',rgb)
  geo.setAttribute('uv',uv)
  const material=new T.ShaderMaterial({
    depthWrite:false,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,uniforms:atmosphere,
    vertexShader:`
      attribute vec3 tint;
      varying vec3 color,wp;
      varying vec2 st;
      void main(){
        wp=position;
        st=uv;
        color=tint;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:medium+`
      varying vec3 color,wp;
      varying vec2 st;
      void main(){
        vec3 ray=wp-cameraPosition;
        vec3 normal=normalize(cross(dFdx(wp),dFdy(wp)));
        float depth=length(ray);
        float path=min(3.1,1./(.13+abs(dot(ray/depth,normal))));
        float arc=st.x/max(st.y,.001);
        float edge=smoothstep(.0,.085,arc)*(1.-smoothstep(.915,1.,arc));
        float sweep=.47+.53*pow(.5+.5*cos(arc*21.-clockT*3.2),3.);
        float beam=path*edge*sweep*(1.-.72*st.y)/(1.+4.7*st.y);
        gl_FragColor=vec4(color*beam*exp(-depth*.049)*density(wp),1.);
      }`
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false
  mesh.renderOrder=3
  scene.add(mesh)
  let n=0
  return {
    add(x,y,z,from,to,u,v,col,power){
      if(power<.001) return
      pts.setXYZ(n,x,y,z)
      pts.setXYZ(n+1,from.x,from.y,from.z)
      pts.setXYZ(n+2,to.x,to.y,to.z)
      uv.setXY(n,0,0)
      uv.setXY(n+1,u,1)
      uv.setXY(n+2,v,1)
      for(let j=0;j<3;j++) rgb.setXYZ(n+j,col.r*power,col.g*power,col.b*power)
      n+=3
    },
    flush(){
      geo.setDrawRange(0,n)
      pts.needsUpdate=rgb.needsUpdate=uv.needsUpdate=true
      n=0
    }
  }
}

function flares(scene) {
  const geo = new T.BufferGeometry(),
    N = 224,
    v = new T.BufferAttribute(new Float32Array(N * 3), 3),
    colors = new T.BufferAttribute(new Float32Array(N * 4), 4)
  geo.setAttribute('position', v)
  geo.setAttribute('glare', colors)
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    uniforms: { height: { value: 800 } },
    vertexShader: `
    attribute vec4 glare;
    uniform float height;
    varying vec3 bright;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      bright=glare.rgb*exp(p.z*.032);
      gl_PointSize=clamp(height*glare.a/max(.5,-p.z),1.,820.);
    }`,
    fragmentShader: `
    varying vec3 bright;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float d=length(p);
      float footprint=max(fwidth(p.x),fwidth(p.y));
      // Broaden the diffraction spikes and hot spot by the pixel footprint
      // while keeping total radiant flux stable as the stage recedes.
      float area=1./(1.+620.*footprint*footprint);
      float halo=.032*exp(-7.*d)+.145*exp(-21.*d)+.98*area*exp(-1390.*area*d*d);
      float spread=inversesqrt(1.+9100.*footprint*footprint);
      float streak=exp(-270.*spread*abs(p.y)-6.5*abs(p.x))*.115*spread;
      streak+=exp(-288.*spread*abs(p.y*.78+p.x*.626)-14.*d)*.054*spread;
      halo+=.007*exp(-800.*(d-.133)*(d-.133));
      vec3 c=bright*(halo+streak)*(1.-smoothstep(.35,.5,d));
      gl_FragColor=vec4(c,1.);
    }`,
  })
  const points = new T.Points(geo, mat)
  points.frustumCulled = false
  points.renderOrder = 7
  scene.add(points)
  let n = 0
  return {
    put(x, y, z, col, power, size) {
      if(power<.001)return
      v.setXYZ(n, x, y, z)
      colors.setXYZW(n, col.r * power, col.g * power, col.b * power, size)
      n++
    },
    flush(h) {
      geo.setDrawRange(0, n)
      n = 0
      v.needsUpdate = colors.needsUpdate = true
      mat.uniforms.height.value = h
    },
  }
}
// The envelope is shared by the moving heads and the four scanner fans.
// The direction need not have unit length. The return value scales it to a hit.
function distanceToSurface(x,y,z,dx,dy,dz) {
  let l = Math.min(
    (12 - Math.sign(dx)*x) / Math.max(.00001,abs(dx)),
    (22 - Math.sign(dz)*z) / Math.max(.00001,abs(dz)),
    dy===0 ? Infinity : ((dy>0?9:0)-y) / dy,
  )
  // Continue beams through the opening in the upper dance floor. Stop at
  // the first pit riser, tread or solid side wall reached by the light.
  if(dy<0 && l===-y/dy && insidePit(x+l*dx,z+l*dz)){
    const exitX = dx===0 ? Infinity : ((dx>0?pit.right:pit.left)-x)/dx
    const exitZ = dz===0 ? Infinity : ((dz>0?pit.rear:pit.front)-z)/dz
    const depth = (pit.y-y)/dy
    const start=l
    l=Math.min(exitX,exitZ,depth)
    for (const s of pitStairs) {
      // Slab test against each step, including impacts on vertical risers.
      for(let j=0;j<s.steps;j++){
        const a=s.foot+(s.top-s.foot)*j/s.steps
        const b=s.foot+(s.top-s.foot)*(j+1)/s.steps
        let near=Math.max(start,(s.height*j/s.steps-y)/dy), far=l
        if(dx===0){if(x<s.lo||x>s.hi)continue}
        else {
          near=Math.max(near,((dx>0?s.lo:s.hi)-x)/dx)
          far=Math.min(far,((dx>0?s.hi:s.lo)-x)/dx)
        }
        if(dz===0){if(z<b||z>a)continue}
        else {
          near=Math.max(near,((dz>0?b:a)-z)/dz)
          far=Math.min(far,((dz>0?a:b)-z)/dz)
        }
        if(near<=far) l=near
      }
    }
  }
  const deck = ((dy>0?3.3:3.6)-y)/dy
  if (deck>0 && deck<l) {
    const px=x+dx*deck,pz=z+dz*deck
    if (pz>17 || (abs(px)>7.6 && pz<(px<0?-3.5:-6)) || (abs(px)<2.15 && pz>15.25)) l=deck
  }
  // Rear followspots meet the stage deck and the LED wall before the
  // backstage floor. Keep the suspended light on the audience side.
  if(dy<0 && y>1.25){
    const stage=(1.25-y)/dy
    if(stage<l && z+dz*stage<-10) l=stage
  }
  if(dz<0 && z>-15.60){
    const wall=(-15.60-z)/dz
    if(wall<l && abs(x+dx*wall)<6.1 && abs(y+dy*wall-4.6)<3.09)l=wall
  }
  return l
}

// Lines and sheet brightness per scanner. The tunnel repeats its start
// point, for a maximum of 4 × 20 wedges and 4 × 20 distinct rays.
const scannerProfiles = [[11,.046], [15,.31], [21,.12], [12,.069], [19,.16], [13,.19]]
const white = color(0xffffff)

export function createShow(scene) {
  const { box, rod, finish } = workshop(scene),
    shell = metal(0x232325, 0.45, 0.38),
    steel = metal(0x51515a, 0.78, 0.39)
  const atmosphere = { vapour: {value:hazeVolume()}, clockT: {value:0}, hazeFactor:{value:1} }
  const beams = ribbons(scene, atmosphere),
    shafts = volumes(scene, atmosphere),
    patterns = floorPatterns(scene),
    sheets = scanSheets(scene, atmosphere),
    glare = flares(scene)
  const add = (l, x, y, z) => {
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  add(new T.HemisphereLight(0x9dabe7, 0x746376, 0.38), 0, 8, 1)
  const house = add(new T.DirectionalLight(0xffe2c3, 1), 4, 7, 1)
  const key = add(new T.PointLight(0xff174a, 46, 19, 2), 0, 4.6, -12.7)
  const fill = add(new T.PointLight(0x736bff, 28, 16, 2), 0, 5, -3)
  const audience = add(new T.PointLight(0xe31626, 18, 17, 2), 0, 5, 7)
  add(new T.PointLight(0xff934e, 5, 6, 2), -2, 3.77, -17.41)
  const followSpots = [-1,1].map(s=>{
    const light = add(new T.SpotLight(0xffffff,0,39,.07,.53,2),s*3.5,7.21,15.55)
    scene.add(light.target)
    return light
  })
  // Four more cones shade individual guests under the pit and floor
  // trusses. Keep them out of the material pass for the rest of the room.
  const crowdSpots = followSpots.slice()
  const spots = [],
    pools = Array.from({ length: 10 }, () => new T.Vector4())
  const dot = new T.Object3D(),
    down = new T.Vector3(0, 1, 0),
    delta = new T.Vector3(),
    lateral = new T.Vector3(), sagittal = new T.Vector3(),
    offset = new T.Vector3(), previousRay = new T.Vector3(), tip = new T.Vector3(),
    mixed = new T.Color(), accent = new T.Color(), blinder = new T.Color(),
    target = new T.Vector3()
  let lastTime = -Infinity
  const lens = new T.InstancedMesh(
    new T.CylinderGeometry(0.112, 0.103, 0.045, 16),
    new T.MeshBasicMaterial(),
    56,
  )
  // Recessed optical barrel, two cooling ribs, rolled front lip.
  const barrel = new T.LatheGeometry([
    [0,-.175],[.132,-.175],[.171,-.134],[.171,-.109],[.155,-.107],
    [.155,-.091],[.171,-.089],[.171,-.072],[.155,-.07],[.155,-.054],
    [.178,-.052],[.178,.03],[.151,.084],[.151,.138],[.163,.143],
    [.163,.174],[.128,.174],[.118,.162],[.11,.145],[0,.145],
  ].map(([r,y])=>new T.Vector2(r,y)),16)
  const heads = new T.InstancedMesh(barrel, shell, 56)
  scene.add(lens, heads)
  lens.frustumCulled = heads.frustumCulled = false
  function fixture(x, y, z, type, index) {
    box(shell, x, y + 0.36, z, 0.45, 0.151, 0.32)
    for (const s of [-1,1]) {
      box(shell, x+s*.198, y+.142,z,.046,.35,.098)
      rod(steel,x+s*.152,y,z,x+s*.229,y,z,.053)
      rod(shell,x+s*.222,y,z,x+s*.239,y,z,.035)
      box(steel,x+s*.145,y+.429,z,.041,.06,.28)
    }
    let light=type===4 ? followSpots[index] : null
    if(type===2 && z<10 && (index===2 || index===5)) {
      light={ position:new T.Vector3(x,y,z), target:{position:new T.Vector3()},
        color:new T.Color(), penumbra:.68 }
      crowdSpots.push(light)
    }
    spots.push({ x, y, z, type, index, light, aim:new T.Vector3() })
  }
  for (let i = 0; i < 10; i++) fixture((i - 4.5) * 1.52, 7.04, -10.48, 0, i)
  for (let i = 0; i < 12; i++) fixture((i - 5.5) * 1.19, 7.66, -14.29, 1, i)
  for (let z of [-4.25, 3.72, 10.4]) {
    for (let a of [-1, 1]) rod(steel, -7.2, 7.72, z + a * 0.17, 7.2, 7.72, z + a * 0.17, 0.043)
    rod(steel, -7.2, 8.04, z, 7.2, 8.04, z, 0.041)
    for (let i = -7; i <= 7; i += 0.5) rod(steel, i, 7.72, z - 0.17, i + 0.25, 8.04, z, 0.018)
    for (let i = 0; i < 8; i++) fixture((i - 3.5) * 1.86, 7.27, z, 2, i)
  }
  const sideRuns = [-7.5,0,6,13]
  for(const s of [-1,1])
    sideRuns.forEach((z,j)=>fixture(s*6.78,7.2,z,3,j))
  for(const d of [-.17,.17]) rod(steel,-6.78,7.67,15.55+d,6.78,7.67,15.55+d,.043)
  rod(steel,-6.78,8,15.55,6.78,8,15.55,.041)
  for(let x=-6.75;x<6.75;x+=.5) {
    rod(steel,x,7.67,15.38,x+.25,8,15.55,.018)
    rod(steel,x+.25,8,15.55,x+.5,7.67,15.72,.018)
  }
  followSpots.forEach(({position:{x,y,z}},j)=>fixture(x,y,z,4,j))
  for (const s of [-1, 1])
    for (const x of [3.57, 5.52]) {
      box(shell, x * s, 1.53, -10.98, 0.43, 0.5, 0.48)
      box(steel, x * s, 1.87, -10.98, 0.33, 0.17, 0.37)
    }
  // Blinder cans and the glass aperture on each scanner head.
  for (const s of [-1,1]) {
    for (let i=0;i<9;i++) {
      const x=s*(1.62+i*.58)
      box(shell,x,7.67,-10.33,.43,.27,.2)
      rod(steel,x,7.67,-10.25,x,7.67,-10.212,.12)
      rod(shell,x,7.67,-10.21,x,7.67,-10.2,.094)
    }
    for(const x of [3.57*s,5.52*s]){
      box(shell,x,1.914,-10.783,.168,.087,.026)
      rod(steel,x,1.91,-10.775,x,1.91,-10.761,.032)
      for(let j=-3;j<4;j++) box(shell,x+j*.033,1.866,-11.167,.015,.071,.007)
    }
  }
  finish()

  return {
    pools, atmosphere:{...atmosphere,pools},
    update(t, dt, state) {
      const haze=Math.max(0,state.haze??defaultHaze)
      atmosphere.hazeFactor.value=1.14*Math.sqrt(haze)
      const active = state.lights && !state.closed
      const { laser, rig, rigBeat, mono, strobe, whiteout, drive, blackout } = state.production
      const rise = state.rigStyle>=0 ? 0 : state.production.build
      const drop = state.rigStyle>=0 ? 0 : state.production.impact
      const e = active ? state.energy : 0, p = state.beat,
        tt = !active ? 0 : state.gentle ? t * .25 : t,
        base = state.color, alt = state.secondary
      const economy=state.quality===1||state.crowdQuality<.68
      const prism=economy ? 0 : state.gentle ? .25 : [.76,0,.9,.19,.42,0][rig]
      const flash = Math.max(strobe, whiteout)
      const intensity = e * (.83 + drive*.17)
      const movement = state.gentle ? .42 : 1
      const phase = rigBeat * (PI/2) * (state.gentle ? .55 : 1)
      // Only the transport fires the house floods and the audience blinders.
      // Blackout, full white and flicker suppression share that clock.
      house.color.setHex(active ? 0xe5edff : 0xffe2c3)
      house.intensity = active ? (.25 + 2.7*whiteout + 1.65*strobe)*(1-blackout) : 3.25
      key.color.copy(base)
      key.intensity = intensity * (43 + p * 22 + 62*flash)
      fill.color.copy(alt)
      fill.intensity = intensity * (26 + p * 17 + 72*flash)
      fill.position.x = sin(tt * .89) * 4
      audience.color.copy(base)
      audience.intensity = intensity * (23 + p * 12 + 59*flash)
      accent.copy(cool).lerp(white,mono)
      blinder.copy(hot).lerp(white,mono)
      // Limit acceleration at a cut without leaving stale positions on a seek.
      const slew = dt > 0 && Math.abs(t-lastTime)<.25 ? 1-Math.exp(-dt*(state.gentle?4:12)) : 1
      lastTime = t
      state.followSpots=crowdSpots
      for (let i = 0; i < spots.length; i++) {
        const spot=spots[i]
        const { x, y, z, type, index: j } = spot
        const fan = sin(tt * .83 + z * .23),
          side = Math.sign(x),
          out = cos(tt * 1.37 + abs(x) * .58)
        let xx, yy, zz, clr, power, spread
        if (type <= 1) {
          // Downstage and upstage banks work as counter-rotating pairs.
          const rear = type===1
          const a = phase + (rear ? PI : 0)
          const u = x/6.85
          clr = rear ? j%3===1 ? alt : base : j%3===0 ? accent : base
          power = rear ? .84+.41*p : 1.38+.73*p+.31*out
          switch (rig) {
            case 0: // Wide prism opening, overlaid with a high crossing wash.
              xx = rear ? -.78*x+sin(tt*.91)*6 : x*1.19+sin(tt*.97+abs(x)*.3)*2.68*side
              yy = rear ? 3.15+out*1.35 : .12
              zz = rear ? 9+out*3 : 1+out*4.3+fan*3.3
              spread = rear ? 1+.26*fan : 1.06+.49*fan
              break
            case 1: // Parallel canopy, one bank tipping as the other lifts.
              xx = x*1.55+sin(a)*2
              yy = 3.38+2.88*cos(a)+.35*sin(a+u*4)
              zz = 16
              spread = .61+.17*cos(a)
              if(!rear) clr=alt
              break
            case 2: // Alternating pairs braid through the pit.
              xx = -x*(1.36+.42*cos(a)) + side*2.5*sin(a+abs(x))
              yy = rear ? 1.13 : -.65
              zz = (rear ? 4 : -4.3)+4.8*sin(a+abs(x)*.54)
              spread = .58+.16*fan
              break
            case 3: { // A circular crown of light rotates above the crowd.
              const theta=a+j*tau/(rear?12:10)
              xx = 7.7*cos(theta)
              yy = 3.17+3.04*sin(theta)
              zz = 4.1+4.3*cos(theta*2)
              spread = rear ? .54 : .87
              if (j%2) clr=alt
              break
            }
            case 4: // Pan in unison from the side galleries to the back bars.
              xx = 10.4*sin(a)+.81*x
              yy = 2.02+2.25*sin(a)**2+u
              zz = 6+12*cos(a)+u*3.6
              spread = .98+.4*cos(a)
              if(!rear) clr=alt
              break
            default: // Tight pinspots chase the line at the lip of the stage.
              xx = x*1.06+1.15*cos(a+u*4)
              yy = -.92
              zz = -6.28+2.8*sin(a+u*3)
              spread = .43+.14*out
              power*=.46+.54*(.5+.5*cos(a*2+u*7))**2
          }
        } else if (type===2) {
          // Three overhead trusses. Drop into the pit, ripple along the
          // room or close in on individual dancers on each downbeat.
          const a=phase+z*.23
          xx = x * 1.19 + fan * 5
          yy = -.22
          zz = z - 1.85 + 3.52 * out
          clr = j%2===0 ? alt : base
          spread = 1.63+.47*out
          power = .42+.28*p+.15*fan
          if(rig===1){
            xx=x*.92+4*sin(a); zz=z+5.2*cos(a); spread=.85
          }else if(rig===2){
            xx=-x+2.3*sin(a); zz=z+side*4.1*cos(a); spread=.77
          }else if(rig===3){
            xx=x+4.4*cos(a+j*PI/4); zz=z+4.4*sin(a+j*PI/4); spread=1.17
          }else if(rig===4){
            xx=x*1.54; zz=z+6.5*sin(a+x*.15); spread=1.4
          }else if(rig===5){
            xx=x+1.2*sin(a+x*.59); zz=z+1.8*cos(a+x*.59); spread=.49
            power=.34+1.27*(.5+.5*cos(a+x*.68))**3
          }
        } else if (type===3) {
          // Paired outrigger heads cut back across the room. The first pair
          // picks up the side VIP landings, the last one the FOH balcony.
          const a=phase+j*.77
          xx=-side*(rig===5 ? 1.3+1.9*sin(a) : 8.8+2.2*cos(a))
          yy=(j===0 || j===3) && rig!==5 ? 3.86 : .28+1.65*sin(a)
          zz=z+(rig===4 ? 9.2 : 4.4)*cos(a)+j*1.7
          spread=rig===5 ? .63 : .94+.39*out
          clr=j%2 ? base : alt
          power=.6+.27*cos(a)+.25*p
        } else {
          // Physical rear followspots illuminate the DJ and sweep outward
          // through the audience. Their cones also drive the crowd shader.
          const a=phase+side*.31
          xx=side*(rig===0 ? .55+.55*sin(tt) : 4.45+3.71*sin(a))
          yy=rig===0 ? 2.48 : rig===4 ? 3.75 : .48
          zz=rig===0 ? -13 : rig===5 ? 6+4.2*cos(a) : -3+8*cos(a)
          spread=rig===0 ? 1.67 : 1.74+.42*out
          clr=rig===0 || side===1 ? accent : alt
          power=.85+.31*p
        }
        // Pull the banks together as the music thins, tilt them up through
        // the haze, then release the entire fan on the bass return.
        if (rise>0 && type<4) {
          const contraction=smooth(rise,0,.94)
          const roll=rise*rise*tau*1.25+j*.49
          xx+=(side*(1.1+.56*sin(roll))-.28*x-xx)*contraction
          yy+=(.45+4.78*rise+.45*cos(roll)-yy)*contraction
          zz+=((type<2 ? 7.5 : -3.7)+1.5*sin(roll)-zz)*contraction
          spread*=1-.46*contraction
          power*=1+.12*contraction
        }
        if (drop>0 && type<4) {
          xx+=(x*1.42+side*1.33-xx)*drop
          yy+=((type<2?1.6:-.35)-yy)*drop
          zz+=((type<2?9:z+2)-zz)*drop
          spread*=1+.18*drop
          power*=1+.26*drop
        }
        // A soft iris chase with a steady setting in reduced-motion mode.
        const iris=smooth(sin(tt*2.6+abs(x)*.72+z),-.94,-.52)
        power*=1-movement*.87*(1-iris)*(type===4 ? .32 : 1)
        power*=.83+.17*drive+.62*flash
        const aim=spot.aim.lerp(target.set(xx,yy,zz),slew)
        xx=aim.x; yy=aim.y; zz=aim.z
        // Run each shaft all the way to its real impact. The balcony shadows
        // the surface below a fixture and intercepts upward scanner beams.
        const reach=distanceToSurface(x,y,z,xx-x,yy-y,zz-z)
        xx=x+(xx-x)*reach
        yy=y+(yy-y)*reach
        zz=z+(zz-z)*reach
        spread=.12+(spread-.12)*reach
        if (spot.light) {
          const light=spot.light
          const range=Math.hypot(xx-x,yy-y,zz-z)
          light.target.position.set(xx,yy,zz)
          light.color.copy(clr)
          light.angle=Math.atan2(spread,range)
          light.intensity=economy ? 0 : e*power*(type===4 ? 1.86 : 3.2)*range*range
        }
        if (type===0) {
          pools[j].set(power*e<.16 ? 99 : xx,zz,.60/(spread*spread),clr===base?0:1)
        }
        delta.set(xx - x, yy - y, zz - z).normalize()
        dot.quaternion.setFromUnitVectors(down, delta)
        dot.position.set(x, y, z)
        dot.updateMatrix()
        heads.setMatrixAt(i, dot.matrix)
        dot.position.addScaledVector(delta, 0.177)
        dot.updateMatrix()
        lens.setMatrixAt(i, dot.matrix)
        mixed.copy(clr).multiplyScalar(power * e * 6.4 + (active ? 0 : .012))
        lens.setColorAt(i, mixed)
        dot.position.addScaledVector(delta,.033)
        const { x: a, y: b, z: c } = dot.position
        const camera=state.camera.position
        const cx=camera.x-a,cy=camera.y-b,cz=camera.z-c
        const angle=Math.max(0,(cx*delta.x+cy*delta.y+cz*delta.z)/Math.max(.001,Math.hypot(cx,cy,cz)))
        const flare=.18+2.4*angle+4.6*angle**15
        glare.put(a,b,c,clr,e*power*flare,3.72)
        // Low, defocused spill where the motorized beam meets a surface.
        const spill = type===2 ? .08 : .14
        glare.put(xx-.035*delta.x,yy-.035*delta.y,zz-.035*delta.z,clr,e*power*spill,2.26*spread)
        // Split alternate heads into three independently clipped shafts.
        // Use the same rotating optical basis for their pattern on the wood.
        const split=type===0 && j%3!==1 ? prism : 0
        shafts.add(a,b,c,xx,yy,zz,clr,e*power*(1-.66*split),spread)
        if(split>.005 && e>.001){
          const phase=side*(tt*.903+abs(x)*.36)
          const radius=.27+spread*1.13
          lateral.crossVectors(delta,down).normalize()
          sagittal.crossVectors(delta,lateral)
          for(let k=0;k<3;k++){
            const phi=phase+k*tau/3
            offset.set(xx-a,yy-b,zz-c)
              .addScaledVector(lateral,radius*.56*cos(phi))
              .addScaledVector(sagittal,radius*.56*sin(phi))
            const l=distanceToSurface(a,b,c,offset.x,offset.y,offset.z)
            shafts.add(a,b,c,a+offset.x*l,b+offset.y*l,c+offset.z*l,clr,
              e*power*split*.83,.046+radius*.238*l,.055)
          }
          patterns.add(xx,yy,zz,delta,radius,phase,clr,e*power*split*.23)
        }
      }
      heads.count = lens.count = spots.length
      heads.instanceMatrix.needsUpdate =
        lens.instanceMatrix.needsUpdate =
        lens.instanceColor.needsUpdate =
          true
      // Four scanners, with a moving leading edge and a fainter trace left
      // by the scanner mirror. All paths use the same room intersections.
      const [density, veil] = scannerProfiles[laser]
      const lines=economy ? Math.ceil(density*.6) : density
      for (const s of [-1,1]) {
        for (let i=0;i<9;i++) {
          const power=state.gentle ? .19 : (.5+.5*cos(tt*3.35+i*.56))**5*(.87+.85*p)
          glare.put(s*(1.62+i*.58),7.67,-10.175,blinder,(8*power+35*flash)*e,3+2*flash)
        }
        for (let k=0;k<2;k++) {
          const x=s*(k?5.52:3.57), y=1.91, z=-10.76
          const col=k || (laser===0 && state.cueIndex===0) ? base : alt
          const gate=intensity*state.production.lasers*(state.gentle ? .55 : 1)*(.92+.23*p+.36*flash)
          if(gate<.001)continue
          glare.put(x,y,z,col,gate*11,4.6)
          const open=.78+.15*cos(tt*1.14+k)+.07*cos(tt*.52-s)
          const chase=.5+.48*sin(tt*1.68+s*.31+k*1.7)
          const roll=tt*1.8+k*PI
          for (let i=0; i<lines; i++) {
            const f=i/(lines-1), u=f-.5
            let theta, ey
            switch (laser) {
              case 0: { // Fans with a staggered outer comb.
                const gap=k ? .043*(i%2-.5) : .017*sin(i*1.7)
                theta=(u+gap)*1.48*open+.35+.33*sin(tt*.61+k+s*.07)
                ey=k ? .15+.137*f+.033*sin(tt*1.49+f*4.2)
                  : .31-.22*f+.072*cos(tt*1.42)+.026*sin(tt*.7+f*5.6)
                break
              }
              case 1: // Two razor-thin sheets tilt through each other.
                theta=.34+1.57*u+.11*sin(roll)
                ey=(.19+.106*sin(roll)) * cos(theta) + .022*sin(theta+tt)
                break
              case 2: { // Elliptical tunnels turn in opposite directions.
                const a=tau*f+roll*s
                theta=.28+.19*k+.122*sin(tt)+(.19+.048*k)*cos(a)
                ey=.235+.168*sin(a)+.035*sin(tt*1.67)
                break
              }
              case 3: // Interlocking X banks climb and fall in opposition.
                theta=.34+u*.94+.24*sin(roll)
                ey=.28+(k?1:-1)*u*.44+.052*cos(tt)
                break
              case 4: // Offset waves undulate across the room.
                theta=.34+u*1.26+.095*cos(roll)
                ey=.237+.158*sin(f*tau*1.37+roll)+.032*sin(3*roll+u)
                break
              default: // Four upright combs traverse the floor.
                theta=.35+.32*sin(roll)+.054*sin(tt*1.4)*u
                ey=.058+.59*f
            }
            if (state.laserStyle<0) {
              theta=.34+(theta-.34)*(1-.54*rise+.23*drop)
              ey+=.085*rise
            }
            const dx=-s*sin(theta), dz=cos(theta)
            ey=Math.max(.033,ey)
            const l=distanceToSurface(x,y,z,dx,ey,dz)
            tip.set(x+dx*l,y+ey*l,z+dz*l)
            if(!economy && veil && haze>0) {
              if(i>0)sheets.add(x,y,z,previousRay,tip,(i-1)/(lines-1),f,col,gate*veil)
              previousRay.copy(tip)
            }
            // The last vertex of the tunnel only closes the swept surface.
            if(laser===2 && i===lines-1) continue
            const power=gate*(k ? 1.26 : 1.81)*(.64+.21*cos(7.2*f+tt*1.9+k)+.93*Math.exp(-114*(f-chase)**2))
            glare.put(tip.x-dx*.04,tip.y-ey*.04,tip.z-dz*.04,col,power*1.58,.70)
            beams.ray(x,y,z,tip.x,tip.y,tip.z,.012,.033,col,power,1)
          }
        }
      }
      patterns.flush()
      sheets.flush()
      shafts.flush()
      beams.flush(tt)
      glare.flush(state.height)
      scene.fog.color
        .copy(base)
        .multiplyScalar(0.023 * e)
        .add(mixed.copy(alt).multiplyScalar(0.027 * e))
        .addScalar(0.003)
    },
  }
}
