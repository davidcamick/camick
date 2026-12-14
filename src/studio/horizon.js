import * as T from 'three'
import { cabinSites, village, streetlights, snowfall } from './weather.js'

// All positions are in the same metre scale as the room. The ridge crests are
// compressed in depth to keep the last one within the camera's precision range.
const tau = Math.PI * 2
const sun = new T.Vector3(-1, .32, .48).normalize()
const { sin, cos, min, max, abs, floor, pow } = Math
function sequence(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}

const varyings = `
  varying vec3 vWorld;
  varying vec3 vTint;
  uniform vec3 sunDir;
  uniform float daylight;
  uniform sampler2D lattice;
`
const vertexShader = varyings + `
  attribute vec3 tint;
  void main() {
    vWorld = (modelMatrix * vec4(position,1.)).xyz;
    vTint = tint;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
  }
`
const functions = varyings + `
  float field(vec2 point) {
    vec2 f = fract(point);
    vec2 p = floor(point)+f*f*(3.-2.*f);
    return texture2D(lattice,(p+.5)/256.).r;
  }
  float turbulence(vec2 p) {
    const mat2 rotate = mat2(1.65,1.31,-1.31,1.65);
    float n = .52*field(p);
    p = rotate*p;
    n += .27*field(p);
    p = rotate*p;
    n += .135*field(p);
    return n+.075*field(rotate*p);
  }
  // Cold sky light in the rain shadow. A warmer, stronger contribution
  // follows the sun across the mountains and the mist in the hollows.
  vec3 scatter(vec3 albedo) {
    vec3 delta = vWorld-cameraPosition;
    float metres = length(delta);
    float facing = max(dot(delta/metres,sunDir),0.);
    float warm = pow(facing,5.);
    // The cold, wooded shoulders stay distinct in front of the sunlit
    // peaks. The densest layer of scattering follows the river valley.
    vec3 air = mix(vec3(.31,.48,.74),vec3(1.26,.64,.34),warm*smoothstep(26.,330.,metres));
    float heightFog = exp(-max(vWorld.y+1.,0.)*.083);
    float extinction = metres*.00089+metres*metres*.0000074;
    float valley = (.09+.45*field(vWorld.xz*.033))*heightFog*smoothstep(25.,144.,metres);
    vec3 mist = mix(vec3(.38,.49,.67),vec3(1.24,.61,.26),warm);
    vec3 lit=mix(mix(albedo,mist,1.-exp(-valley)),air,1.-exp(-extinction));
    // Before the sun clears the ridge, only blue skylight reaches the snow.
    return lit*mix(vec3(.24,.39,.63),vec3(1.),daylight);
  }
`
const end = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
const sky = functions + `
  void main() {
    vec3 ray = normalize(vWorld-cameraPosition);
    float altitude = max(ray.y,0.);
    float facing = max(dot(ray,sunDir),0.);
    float d = length(ray-sunDir);
    float copper = pow(facing,4.);
    vec3 dusk = mix(vec3(1.42,1.47,1.48), vec3(3.75,1.51,.38), copper);
    vec3 base = mix(vec3(.123,.273,.57),dusk,exp(-altitude*4.95));
    base += vec3(.65,.205,.018)*pow(facing,16.);
    // Two wind-sheared layers of high cirrus in spherical coordinates.
    vec2 p = ray.xz/(altitude+.13);
    p = mat2(.79,-.61,.61,.79)*p;
    vec2 q = p*vec2(1.5,6.5);
    q.y += turbulence(p*2.)*2.;
    float w = turbulence(q);
    float strand = turbulence(q*vec2(3.,5.)+5.*w);
    float cirrus = smoothstep(.45,.84,.71*w+.29*strand);
    float edge = smoothstep(.42,.81,.73*w+.27*strand)-cirrus;
    vec3 cloud = mix(vec3(.79,.91,1.08),vec3(2.6,1.13,.63),copper);
    base = mix(base,cloud,cirrus*.71);
    base += vec3(1.8,1.05,.64)*edge;
    // Radiance is left linear until the renderer's tone mapper. The solar
    // core is kept separate from the wider aureole for the lens bloom pass.
    float fringe = max(fwidth(d)*.6,.0008);
    float disc = 1.-smoothstep(.0064-fringe,.0064+fringe,d);
    // The first orange light reaches the cirrus before the valley floor.
    base *= mix(vec3(.13,.24,.52),vec3(1.),sqrt(daylight));
    base += mix(vec3(.64,.14,.05),vec3(1.,.61,.205),daylight)*(.014/(d*d+.00082))*(.09+.91*daylight);
    base += vec3(88.,64.,33.)*disc*smoothstep(.025,.7,daylight);
    gl_FragColor=vec4(base,1.);
` + end

const hillside = functions + `
  void main() {
    vec2 xy = vWorld.xz + vWorld.y*vec2(.6,.29);
    float canopy = turbulence(xy*.83);
    float broad = field(xy*.21);
    // The ridge vertices carry direct light and baked ambient occlusion.
    vec3 tint=vec3(.018,.028,.034)+vec3(.088,.064,.014)*vTint.r;
    vec3 color = tint*(.32+.62*broad+.77*canopy);
    color += max(0.,canopy-.57)*vec3(.078,.052,.017);
    float bank = (1.-smoothstep(13.,38.,length(vWorld.xz))) * .64;
    float snowPatch = smoothstep(.53,.81,canopy*.72+broad*.44);
    vec3 snow = vec3(.38,.46,.59)+tint.r*vec3(2.7,1.6,.61);
    // Wind-scoured high snow line. Broken veins follow the steep faces;
    // forest above the hollows stays in deep blue shadow.
    float high = smoothstep(24.,59.,vWorld.y+13.*(broad-.5));
    float caught = high*smoothstep(.24,.7,.42*canopy+.27*broad+.31*vTint.b);
    snow+=high*vTint.r*vec3(1.6,.56,.14);
    color = mix(color,snow,clamp(bank+.19*snowPatch+.64*caught,0.,1.));
    gl_FragColor=vec4(scatter(color*vTint.g),1.);
` + end

const needles = functions + `
  void main() {
    // Break up close branch contours into sprays of needles.
    vec2 xy=vWorld.xz+vWorld.y*vec2(.62,1.25);
    float clumps=field(8.*xy);
    float detail=field(29.*xy);
    if(vTint.r>0.0 && clumps*.57+detail*.43<.28) discard;
    vec3 color = abs(vTint)*(.43+clumps*.68+detail*.41);
    // Spindrift clings to the exposed, brighter ends of the boughs.
    float cover=smoothstep(.48,.72,.32*field(xy*1.4)+.38*clumps+.30*detail);
    cover*=smoothstep(.007,.022,vTint.r);
    color=mix(color,vec3(.41,.49,.63)*(.51+detail),cover*.82);
    gl_FragColor=vec4(scatter(color),1.);
` + end

const timber = functions + `
  void main(){
    vec3 color=vTint;
    float rough=field(vWorld.xz*7.+vWorld.y*11.);
    // Grain follows the siding. Nearest gables show a warm gradient
    // through the glass and cool pin reflections near the eaves.
    if(vTint.r<0.){
      vec3 view=normalize(vWorld-cameraPosition);
      vec3 normal=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
      vec3 bounce=reflect(view,normal);
      float horizon=field(bounce.xz*17.)*.24;
      float sky=smoothstep(horizon-.02,horizon+.046,bounce.y);
      float sheen=pow(1.-clamp(abs(dot(view,normal)),0.,1.),4.);
      color=abs(color)*(.94+.09*rough);
      color+=vec3(.15,.28,.48)*sky*(.47+1.3*sheen);
    }else if(vTint.r>vTint.b*1.3){
      float grain=field(vec2(vWorld.x+vWorld.z,vWorld.y*63.));
      color*=.65+.38*grain+.26*rough;
    }else color*=.91+.19*rough;
    // Keep the buildings a little clearer than the tree line behind them.
    gl_FragColor=vec4(mix(color,scatter(color),.75),1.);
` + end

// [radius, elevation, amplitude, phase] of the successive valleys and crests.
const ranges = [
  [0,-.145,0,0], [18,-3.45,.7,2], [31,-9,3,4], [43,-6,4,22],
  [63,-16,4,8], [83,-5,6,1], [109,-21,4,15], [130,2,7,11],
  [153,-19,6,61], [180,9.4,10,34], [215,-7,5,91], [242,24,14,68],
  [271,11,6,12], [296,43,15,6], [312,32,3,16], [344,60,12,85],
  [381,-7,2,7]
]
// Bury the inner edge just under the L-shaped terrace and studio slab.
// The southwest notch between the lounge and terrace used to be open sky.
function apron(a) {
  const x=sin(a),z=cos(a)
  return min((x<0?11.68:7.7)/max(.01,abs(x)),(z<0?13.95:10.76)/max(.01,abs(z)))
}
function spine(a,ridge) {
  const [r,h,spread,phase] = ranges[ridge]
  if(!ridge)return [apron(a),h]
  const valley = cos(a*3+phase)*.63 + sin(a*8-phase)*.48 + sin(a*15+phase*4)*.24
  const folds = sin(a*27-phase*2)*.13+sin(a*54+phase)*.064+cos(a*113+phase)*.03
  const crags=ridge>10?.09*sin(a*37+phase)+.054*cos(a*71-phase*3)+.032*sin(a*155+phase):0
  const radius=r+min(6,r*.06)*sin(a*4+phase)
  // The northwest corner projects farther than the old first ring.
  return [ridge===1?max(radius,apron(a)+3.8):radius,h+spread*(valley+folds+crags)]
}

// Interpolate between ridges. Reuse the same height function for every
// sapling root, so foreground parallax holds even at the corners of the deck.
function slope(a,band,t) {
  const [r0,h0]=spine(a,band)
  const [r1,h1]=spine(a,band+1)
  const r=r0+(r1-r0)*t
  const x=sin(a)*r,z=cos(a)*r
  const b=t*t*(3-2*t)
  const y=h0+(h1-h0)*(.68*b+.32*t)+t*(1-t)*(sin(x*.53+z*.1)+cos(z*.41-x*.09))*min(4,band+.2)
  // Wind-eroded snow and rock along the steep drop at the balustrade.
  const ledge=band===0?t*(1-t)*(.34*sin(x*2.1+z*1.9)+.16*cos(z*4.4-x*.63)):0
  return [x,y+ledge,z]
}

function mountains(shadows) {
  const verts=[], indices=[], colors=[]
  const steps=512
  const near=20,rings=(ranges.length-2)*4+near
  for(let i=0;i<=rings;i++){
    const u=i<near?i/near:1+(i-near)/4,band=min(floor(u),ranges.length-2)
    for(let k=0;k<steps;k++) {
      verts.push(...slope(tau*k/steps,band,u-band))
      if(i===rings)continue
      const a=i*steps+k,b=i*steps+(k+1)%steps
      indices.push(a,a+steps,b,b,a+steps,b+steps)
    }
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  const n=mesh.attributes.normal
  for(let i=0;i<n.count;i++){
    const f=max(.0,n.getX(i)*sun.x+n.getY(i)*sun.y+n.getZ(i)*sun.z)
    // Bake snow occlusion under the ledge and nearby saplings at vertex
    // density. No extra texture fetches, shadows or draw calls in motion.
    let ao=1
    if(i<steps*(near+2)){
      ao=.38+.62*min(1,floor(i/steps)*.28)
      const x=verts[i*3],z=verts[i*3+2]
      for(const [cx,cz,radiusSquared] of shadows){
        const dx=x-cx,dz=z-cz,d2=dx*dx+dz*dz
        if(d2<radiusSquared)ao*=.32+.68*d2/radiusSquared
      }
    }
    colors.push(f,ao,max(.0,n.getY(i)))
  }
  mesh.setAttribute('tint',new T.Float32BufferAttribute(colors,3))
  return mesh
}

function forest(sites,shadows){
  const rand=sequence(35742)
  const coords=[],colors=[],idx=[]
  function point(x,y,z,v){
    coords.push(x,y,z)
    colors.push(.018*v,.029*v,.021*v)
    return coords.length/3-1
  }
  function pine(a,band,t,h,detail) {
    const [x,y,z]=slope(a,band,t)
    if(band<4&&sites.some(site=>(site.x-x)**2+(site.z-z)**2<32))return
    const sideways=abs(.433*x+.902*z)
    // A clearing down the west slope keeps the view to the village open.
    // Maintain tall stands along its sides and a broken treeline below.
    const radius=Math.hypot(x,z)
    const clearing=band<=3&&x<0?max(0,1-sideways/(.32*radius)):0
    const ceiling=.8+.21*max(0,radius-14)+min(3.6,max(0,sideways-16))
      -clearing*(1.06+.23*max(0,radius-14))
    h=min(h,ceiling-y)
    if(h<.45)return
    const width=h*(.108+.145*rand()), sx=(rand()-.5)*h*.09, sz=(rand()-.5)*h*.09
    const clearance=width*1.27+.5
    if(band<=1){
      const overlaps=(l,r,b,f)=>x>l-clearance&&x<r+clearance&&z>b-clearance&&z<f+clearance
      if(overlaps(-11.78,8,-14.05,11.38)||overlaps(.65,8,11.38,18.35))return
      if(!band)shadows.push([x,z,(width+.63)**2])
    }
    const top=point(x+sx,y+h,z+sz,1.13)
    if(detail) {
      // Close trees have individually angled boughs and tapered trunks.
      for(let j=0;j<5;j++){
        const u=tau*j/5
        const v=tau*(j+1)/5
        const base=point(x+sin(u)*.093,y-.9,z+cos(u)*.093,-.31)
        idx.push(base,top,point(x+sin(v)*.093,y-.9,z+cos(v)*.093,-.31))
      }
      for(let j=0;j<72;j++){
        const fraction=.11+.89*j/72
        const angle=j*2.39996+rand()*.27
        const dx=sin(angle),dz=cos(angle)
        const radius=width*pow(1.-fraction,.68)*(.66+.64*rand())
        const half=radius*(.29+.27*rand())
        const bx=x+sx*fraction,bz=z+sz*fraction,by=y+h*fraction
        const tip=by-radius*(.15+rand()*.35)
        const value=(.36+fraction*.45+rand()*.31)*(1.15+.42*(dx*sun.x+dz*sun.z))
        const k=point(bx,by,bz,value*.3)
        point(bx+dx*radius*.61-dz*half,tip-.14*radius,bz+dz*radius*.61+dx*half,value*.81)
        point(bx+dx*radius,tip+.07*radius,bz+dz*radius,value*1.36)
        point(bx+dx*radius*.61+dz*half,tip-.09*radius,bz+dz*radius*.61-dx*half,value)
        idx.push(k,k+1,k+2,k,k+2,k+3)
      }
    }else{
      // Ridgeline silhouettes taper to a tufted crown. Vary their apical
      // dominance with altitude, canopy density and species.
      const n=band<6?9:6
      const value=.55+rand()*.43
      const spin=rand()*tau
      for(let k=0;k<n;k++){
        const b=tau*k/n+spin, r=width*(.75+rand()*.55)
        const bottom=point(x+r*sin(b),y-.7,z+r*cos(b),value*.69)
        const next=bottom+(k===n-1?1-n:1)
        idx.push(top,bottom,next)
      }
    }
  }
  for(let i=0;i<152;i++) pine(rand()*tau,rand()<.45?1:2,rand(),4.5+rand()*8,true)
  for(const [crest,count] of [[3,280],[5,680],[7,980],[9,1070],[11,1190],[13,1070],[15,1240]]) {
    for(let k=0;k<count;k++){
      const angular=(k+rand())*tau/count
      const h=(crest<7?5.1:3.45)*(.34+rand()*.95)
      pine(angular,crest-1,.72+rand()*.28,h,false)
    }
  }
  // Short firs just below the rail give the view scale and near parallax
  // without covering the sun or the lit chalets farther down the slope.
  for(let i=0;i<46;i++)pine(-.08-rand()*3.42,0,.3+.68*rand(),1.3+2.3*rand(),true)
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  mesh.setAttribute('tint',new T.Float32BufferAttribute(colors,3))
  mesh.setIndex(idx)
  return mesh
}

export function horizon(mobile=false){
  const outside=new T.Group()
  outside.name='Appalachian valley'
  const rand=sequence(4521)
  const values=Uint8Array.from({length:256*256},()=>floor(rand()*256))
  const lattice=new T.DataTexture(values,256,256,T.RedFormat)
  lattice.wrapS=lattice.wrapT=T.RepeatWrapping
  lattice.magFilter=T.LinearFilter
  lattice.minFilter=T.LinearMipmapLinearFilter
  lattice.generateMipmaps=lattice.needsUpdate=true
  const uniforms={sunDir:{value:sun.clone()},daylight:{value:1},lattice:{value:lattice}}
  const layer=(name,geometry,fragmentShader,isSky=false)=>{
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      depthWrite:!isSky,side:isSky?T.BackSide:T.DoubleSide})
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.renderOrder=isSky?200:150
    outside.add(mesh)
  }
  const dome=new T.SphereGeometry(406,32,20)
  dome.setAttribute('tint',new T.BufferAttribute(new Float32Array(dome.attributes.position.count*3),3))
  layer('Morning sky',dome,sky,true)
  const sites=cabinSites(slope),shadows=[]
  const trees=forest(sites,shadows)
  layer('Ridges',mountains(shadows),hillside)
  const buildings=village(slope,sites,sequence(7781))
  const lights=streetlights(buildings.lights)
  const snow=snowfall(sequence(7105),mobile)
  layer('Forest',trees,needles)
  layer('Timber chalets and valley city',buildings.mesh,timber)
  outside.add(lights,snow)
  let previousRise
  outside.userData.update=(time,reduced,camera,sunrise=1,key)=>{
    const rise=reduced?1:T.MathUtils.clamp(sunrise,0,1)
    if(previousRise!==rise){
      previousRise=rise
      // The west ridge occludes the solar disk for the first third of the
      // reveal. Reuse the studio's baked shadow direction and brighten the
      // direct beam as the disk clears the crest, avoiding a per-frame bake.
      const altitude=.08+.24*T.MathUtils.smootherstep(rise,0,1)
      const daylight=T.MathUtils.smootherstep(rise,0,1)
      uniforms.sunDir.value.set(-1,altitude,.48).normalize()
      uniforms.daylight.value=daylight
      if(key){
        key.intensity=daylight
        key.userData.daylight=daylight
      }
    }
    for(const o of [lights,snow]){
      if(!reduced)o.material.uniforms.time.value=time
    }
  }
  outside.userData.dispose=()=>{
    lattice.dispose()
    for(const o of [lights,snow]){
      o.geometry.dispose()
      o.material.dispose()
    }
  }
  return outside
}
