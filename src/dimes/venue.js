import { asset } from '../data/asset.js'
import { sampleMap } from '../world/textureCanvas.js'
import * as T from 'three'
const planks=asset('/assets/dimes/wood_planks_diff.webp')
const planksN=asset('/assets/dimes/wood_planks_nor_gl.webp')
const planksR=asset('/assets/dimes/wood_planks_rough.webp')
const brick=asset('/assets/dimes/red_brick_03_diff.webp')
const brickN=asset('/assets/dimes/red_brick_03_nor_gl.webp')
const brickR=asset('/assets/dimes/red_brick_03_rough.webp')
const boards=asset('/assets/dimes/wood_floor_deck_diff.webp')
const boardsN=asset('/assets/dimes/wood_floor_deck_nor_gl.webp')
const boardsR=asset('/assets/dimes/wood_floor_deck_rough.webp')
import { stairs, pit, pitRails, danceFloor } from './stairs.js'

import { metal, lit, face, workshop, graphic } from './geometry.js'
export async function surfaces() {
  const loader = new T.TextureLoader()
  const assets = await Promise.all(
    [planks, planksN, planksR, brick, brickN, brickR, boards, boardsN, boardsR].map(async a=>{
      const texture=await loader.loadAsync(a)
      texture.image=sampleMap(texture.image,512)
      return texture
    }),
  )
  return (n, w, h, tint, rough, strength) => {
    const [map, normalMap, roughnessMap] = assets.slice(n * 3, n * 3 + 3).map((v, i) => {
      const tex = v.clone()
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.anisotropy = 4
      tex.repeat.set(w, h)
      if (!i) tex.colorSpace = T.SRGBColorSpace
      return tex
    })
    return new T.MeshStandardMaterial({
      color: tint,
      roughness: rough,
      map,
      normalMap,
      roughnessMap,
      normalScale: new T.Vector2(strength, strength),
    })
  }
}

// One world-space map shared by the different floor materials. R and G hold
// contact on the main floor + stage and gallery respectively. B is the worn
// clear-coat, A is an independent scuff mask. Coordinates are in metres.
function buildWearMap() {
  const density = 32, width = 24 * density, height = 37 * density
  const data = new Uint8Array(width * height * 4).fill(255)
  let seed = 2153
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296

  // Several scales of correlated wear prevent the scanned boards repeating
  // their sheen on a regular grid. A few short drag marks interrupt the grain.
  const noise = new Float32Array(width * height)
  for (const [step, strength] of [[54, .36], [27, .28], [12, .22], [5, .16], [2, .11]]) {
    const n = Math.ceil(width / step) + 1
    const lattice = Float32Array.from({length: n * (Math.ceil(height / step) + 1)}, () => random() - .5)
    for (let y = 0; y < height; y++) {
      const j = Math.floor(y / step), b = y / step - j
      for (let x = 0; x < width; x++) {
        const i = Math.floor(x / step), a = x / step - i
        const k = j * n + i
        const first = lattice[k] * (1 - a) + lattice[k + 1] * a
        const second = lattice[k+n] * (1 - a) + lattice[k + n + 1] * a
        noise[y * width + x] += (first + b * (second - first)) * strength
      }
    }
  }
  for (let i = 0; i < noise.length; i++) {
    data[4*i + 2] = Math.min(255, Math.max(0, 106 + 370 * noise[i]))
    data[4*i + 3] = 225 + random() * 30
  }
  for (let i = 0; i < 1700; i++) {
    const x = random() * width, y = random() * height, angle = random() * 6.283
    const n = 2 + random() ** 3 * 23, a = Math.sin(angle), b = Math.cos(angle)
    for (let j = 0; j < n; j++) {
      const col = Math.round(x + j * a), row = Math.round(y + j * b)
      if (col < 0 || col >= width || row < 0 || row >= height) continue
      data[4*(row*width+col)+3] = 238 - 167 * Math.sin(j * Math.PI / n) * random()
    }
  }
  function shade(channel, cx, cz, widthM, depthM, falloff, strength, stage = false) {
    const halfW = widthM * .5, halfD = depthM * .5
    const left = Math.max(0, Math.floor((cx + 12 - halfW - falloff) * density))
    const right = Math.min(width, Math.ceil((cx + 12 + halfW + falloff) * density))
    const top = Math.max(0, Math.floor((cz + 19 - halfD - falloff) * density))
    const bottom = Math.min(height, Math.ceil((cz + 19 + halfD + falloff) * density))
    for (let j = top; j < bottom; j++) {
      const z = (j + .5) / density - 19
      if (!channel && (z < -10) !== stage) continue
      const dz = Math.max(0, Math.abs(z - cz) - halfD)
      for (let i = left; i < right; i++) {
        const dx = Math.max(0, Math.abs((i + .5) / density - 12 - cx) - halfW)
        const fade = Math.max(0, 1 - Math.sqrt(dx * dx + dz * dz) / falloff)
        data[4 * (j * width + i) + channel] *= 1 - strength * fade * fade
      }
    }
  }
  for (let level = 0; level < 2; level++) {
    for(const [x0,x1] of pitRails)shade(level,(x0+x1)*.5,pit.rear,x1-x0,.09,.46,.63)
    for (const side of [-1,1]) shade(level, side*12, -.5, .04, 37, .74, .7)
  }
  for(const x of [pit.left,pit.right])
    shade(0,x,(pit.front+pit.rear)*.5,.08,pit.rear-pit.front,.74,.77)
  shade(0, 0, -10, 14, .06, 1.38, .82)
  shade(0, 0, -12.62, 3.76, .79, 1.04, .93, true)
  shade(0, 0, -15.8, 12.3, .44, 1.2, .62, true)
  shade(0, 0, -19, 14, .04, 1.5, .8, true)
  for (const s of [-1,1]) {
    for (const [x,z] of [[2.15,15.55],[9.48,16.7]]) shade(0,s*x,z,.61,.61,.94,.92)
    for (const {lo, hi, foot, top} of stairs)
      if (Math.sign(lo)===s) shade(0,(hi+lo)*.5,(top+foot)*.5,hi-lo,Math.abs(foot-top),.72,.72)
    shade(0, s*5.13,-17.17,1.42,.92,.72,.85,true)
    shade(0, s*2.92,-18.54,3.73,.8,.72,.91,true)
    shade(0, s*1.67,-10.55,.68,.51,.36,.88,true)
    for (const x of [3.57,5.52]) shade(0, s*x,-10.98,.42,.46,.44,.88,true)
    shade(1, s*7.4, .8, .047, 20, .42, .41)
    for (let z = -7.8; z < 9; z += 3.35) {
      shade(1, s*11.47, z, .91, 2.99, .88, .86)
      shade(1, s*10.68, z, .33, .33, .48, .8)
    }
  }
  const map = new T.DataTexture(data, width, height)
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

// Run before the room's shared radiosity hook. The finish breaks up direct
// reflections in the grain. Trace one virtual overhead plane for the strings
// and a second one for lamps beneath the galleries, with no mirror scene pass.
function floorFinish(material, wear) {
  material.customProgramCacheKey = () => 'two-dimes-floor-v2'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.venueWear = { value: wear }
    shader.fragmentShader = 'uniform sampler2D venueWear;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec3 floorPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec2 wearUV=(floorPos.xz+vec2(12.,19.))/vec2(24.,37.);
        vec4 patina=texture2D(venueWear,fract(wearUV));
        if(floorPos.x>=12.)patina.r=1.;
        float film=smoothstep(.39,.81,patina.b);
        float scuffs=1.-patina.a;
        roughnessFactor=clamp(roughnessFactor*(1.31-.66*film)+scuffs*.35,.095,.94);
        diffuseColor.rgb*=1.045-.19*film-.49*scuffs;
      `)
      .replace('#include <opaque_fragment>', `
        #include <opaque_fragment>
        vec3 aim=normalize(floorPos-cameraPosition);
        vec3 grainNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
        vec3 ray=reflect(aim,grainNormal);
        float glaze=clamp(1.18-roughnessFactor*1.54,.12,1.);
        float fresnelCoat=pow(clamp(1.-abs(aim.y),0.,1.),3.);
        float shine=glaze*(.42+.76*film+1.55*fresnelCoat);
        bool lower=floorPos.y<.5;
        bool under=lower && (floorPos.z>17. || (abs(floorPos.x)>7.6 && floorPos.z< -5.));
        vec2 mirror=floorPos.xz+ray.xz*((under?3.17:7.24)-floorPos.y)/max(.07,ray.y);
        float visibility=smoothstep(.07,.22,ray.y);
        float lineGlow=0.;
        if(under){
          vec2 gap=abs(mirror)-vec2(8.64,18.);
          float across=abs(fract((mirror.y+8.)/2.2+.5)-.5)*2.2;
          float along=abs(fract((mirror.x+10.)/2.2+.5)-.5)*2.2;
          float err=min(length(vec2(gap.x,across)),length(vec2(along,gap.y)));
          lineGlow=exp(-err*err*18.);
        } else if (mirror.y> -9. && mirror.y<16.) {
          float span=1.66+(mirror.y+9.)*.036;
          float tx=(fract(mirror.x/span+.5)-.5)*span;
          float tz=(fract((mirror.y+9.)*1.28+.5)-.5)/1.28;
          float band=1.-smoothstep(3.12,3.43,abs(mirror.x/span));
          lineGlow=(.66*exp(-130.*(tx*tx+tz*tz))+.075*exp(-18.*tx*tx))*band;
        }
        float wet=clamp(.46+.74*film+.58*glaze-.52*scuffs,.30,1.45);
        gl_FragColor.rgb*=mix(1.,wet,.67);
        gl_FragColor.rgb+=vec3(.235,.121,.044)*lineGlow*shine*visibility;
        gl_FragColor.rgb*=floorPos.y>2.?patina.g:patina.r;
      `)
  }
  return material
}

// Orient boards along each ledge or step, maintaining metre scale even when
// different lengths share one instanced box geometry.
function woodTrim(material) {
  material.customProgramCacheKey = () => 'two-dimes-millwork-v2'
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec3 localPoint=position*extent;
        bool runZ=extent.z>extent.x;
        vec2 cut=runZ?localPoint.zx:localPoint.xz;
        if(abs(normal.y)<.5) cut=vec2(abs(normal.x)>.5?localPoint.z:localPoint.x,localPoint.y);
        cut=cut/vec2(2.48,2.33)+fract(instanceMatrix[3].xy*.38+instanceMatrix[3].zz*.21);
        vMapUv=cut;
        vNormalMapUv=cut;
        vRoughnessMapUv=cut;
      #endif
    `)
  }
  return material
}

export function createVenue(scene, tex) {
  const { box, orb, rod, finish } = workshop(scene)
  const black = metal(0x17171a, 0.29, 0.59),
    rail = metal(0x414246, 0.79, 0.31),
    iron = metal(0x27282a, 0.47, 0.68)
  const timber = woodTrim(tex(0, 1, 1, 0xe4b197, .54, .46))
  const pear = lit(0xffc87b, 7),
    amber = lit(0xff7123, 1.3)
  const clad = tex(0, 10, 1.8, 0xc6ab9a, 0.91, 1.5)
  const wear = buildWearMap()
  const platform = floorFinish(tex(2, 5, 3.3, 0x675f72, 0.81, 0.46), wear)
  const floor = floorFinish(tex(0, 8.6, 17, 0xffebd9, .42, .38), wear)
  floor.userData.polished = true
  platform.userData.polished = true
  floor.metalness = 0.07
  // The public floor runs up to the recessed pit. Leave a real void between
  // the lip and the stage so the same stair geometry works from both sides.
  const flat=(m,x0,x1,z0,z1,y)=>face(scene,m,(x0+x1)/2,y,(z0+z1)/2,x1-x0,z1-z0,0,-Math.PI/2)
  function slab(m,x0,x1,z0,z1,y,d){
    box(m,(x0+x1)/2,y-d/2,(z0+z1)/2,x1-x0,d,z1-z0)
  }
  // Grain follows the long axis of the hall on both levels. Scale UVs by
  // world distance so plank width and finish match across the elevation change.
  function danceSurface({left,right,front,rear,y=0}){
    const width=right-left,depth=rear-front
    const mesh=flat(floor,left,right,front,rear,y)
    mesh.rotation.z=Math.PI/2
    mesh.scale.set(depth/width,width/depth,1)
    const uv=mesh.geometry.attributes.uv
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,uv.getX(i)*depth/23.8,(uv.getY(i)*width+12-right)/24)
    }
    return mesh
  }
  const oak=danceSurface(danceFloor), lowerOak=danceSurface(pit)
  // Level aisles provide continuous access to the stage and the low bar.
  const sideOak=tex(0,1.25,2.02,0xe2c69f,.5,.53)
  flat(sideOak,-12,pit.left,-6.8,pit.rear,0)
  flat(sideOak,pit.right,12,-6.8,pit.rear,0)
  slab(black,-12,12,-22,-10,1.245,2.43)
  const stage=flat(platform,-12,12,-22,-10,1.25)
  box(iron,0,1.212,-10.01,24,.075,.095)
  slab(black,pit.left,pit.right,pit.front,pit.rear,pit.y-.003,.1)
  for(const x of [-4.94,4.94])box(iron,x,pit.y/2,-9.66,2.56,-pit.y,.68)
  const lining=woodTrim(tex(0,1,1,0x906745,.62,.76))
  const midZ=(pit.front+pit.rear)/2
  box(lining,(pit.left+pit.right)/2,pit.y/2,pit.rear+.04,pit.right-pit.left,-pit.y,.08)
  for(const x of [pit.left,pit.right]){
    const sign=Math.sign(x)
    box(lining,x+.04*sign,pit.y/2,midZ,.08,-pit.y,pit.rear-pit.front)
    box(iron,x,-.035,midZ,.09,.08,pit.rear-pit.front)
    box(amber,x-sign*.008,-.115,midZ,.015,.012,pit.rear-pit.front-.15)
  }
  // Black road-case skirting, cable bundles and recessed pit work lights.
  const warmGuide=lit(0xffbb72,1.44)
  const skirt=woodTrim(tex(2,1,1,0x555963,.75,.85))
  for(let j=0;j<12;j++){
    const x=-8.3+1.3*j
    box(skirt,x,.006,-9.975,1.291,2.295,.048)
    box(iron,x-.645,.006,-9.94,.022,2.295,.028)
    for(let k=0;k<6;k++) box(rail,x-.645,-.91+k*.39,-9.921,.012,.016,.012)
    if(j%2===0) {
      box(black,x,-.67,-9.908,.356,.115,.091)
      box(warmGuide,x,-.683,-9.86,.235,.029,.016)
    }
  }
  for(let j=0;j<4;j++)rod(black,-8.92,-1.1+.046*j,-9.876,7.48,-1.1+.046*j,-9.876,.023)
  // Align the recessed lamps and uprights below the drop with the heavy
  // newel posts above. Both stair mouths remain completely open.
  const railBays=(a,b)=>Math.ceil((b-a)/1.35)
  for(const [a,b] of pitRails) {
    const mid=(a+b)/2
    box(iron,mid,-.065,pit.rear,b-a,.13,.09)
    box(amber,mid,-.146,pit.rear-.019,b-a,.017,.02)
    const bays=railBays(a,b)
    for(let j=1;j<bays;j++){
      const x=a+(b-a)*j/bays
      box(rail,x,pit.y/2,pit.rear-.026,.054,-pit.y,.051)
      box(black,x,-.27,pit.rear-.062,.24,.11,.08)
      box(warmGuide,x,-.29,pit.rear-.105,.157,.028,.016)
    }
  }
  slab(iron,7.5,12,-10,-6.8,-.008,1.15)
  flat(tex(0,1.5,1.2,0xc0aa9a,.5,.65),7.5,12,-10,-6.8,0)
  const service=floorFinish(tex(0,7.3,6.81,0xba8863,.54,.35),wear)
  service.userData.polished=true
  const wing=flat(service,12,32,-26,-6.8,1.25)
  slab(iron,12,32,-26,-6.8,4.8,.15)
  flat(tex(0,14.8,6.7,0xc7ae96,.6,.44),-12,31,17,37,0)
  flat(tex(0,6.2,5.1,0xc7ae96,.6,.44),12,31,4.6,17,0)
  flat(tex(2,1.1,3.3,0x96827b,.75,.5),12,15,-6.8,4.6,0)
  slab(iron,12,15,-6.8,4.6,3.52,.22)
  slab(iron,12,31,4.6,7,3.58,.28)
  slab(iron,12,15,7,17,3.58,.28)
  slab(iron,20,30,32,37,3.58,.28)
  slab(iron,-12,31,17,32,3.59,.29)
  slab(iron,15,31,7,17,3.59,.29)
  slab(iron,-2.15,2.15,15.25,17,3.59,.29)
  flat(tex(0,14,5,0xb59b87,.56,.53),-12,31,17,32,3.6)
  flat(tex(2,5,3,0x9c9b96,.84,.49),15,31,7,17,3.6)
  flat(tex(2,1.5,.7,0x908c7c,.72,.52),-2.15,2.15,15.25,17,3.6)
  slab(black,-12,31,17,32,7.48,.18)
  slab(black,15,31,7,17,7.48,.18)
  box(black,0,9.11,-2.5,24,.22,39)
  const reclaimed=woodTrim(tex(0,1,1,0xdfbd92,.79,1.15))
  const stone=woodTrim(tex(1,1,1,0xccbeb0,.89,1.24))
  const panel=woodTrim(tex(0,1,1,0xa68a75,.62,.73))
  // Solid side wall between the main floor and the public restrooms.
  box(stone,-12.1,1.72,-.25,.2,3.44,43.5)
  box(stone,12.01,1.72,1.8,.15,3.44,30.4)
  box(stone,12,1.72,-19.15,.15,3.44,5.7)
  box(stone,15,1.65,-1.1,.15,3.3,11.4)
  box(stone,0,4.5,-22.09,24,9,.18)
  box(iron,0,8.15,17.08,24,1.7,.16)
  box(panel,-12.1,5.45,24.5,.2,3.7,15)
  box(reclaimed,9.5,5.45,32.08,43,3.7,.16)
  box(stone,23,5.45,6.92,16,3.7,.16)
  box(panel,31.09,5.45,19.5,.18,3.7,25)
  for(const i of [-1,1]){
    box(iron,12.12*i,6.22,-2.5,.23,5.56,39)
    face(scene,clad,11.986*i,6.22,-2.5,39,5.56,-i*Math.PI/2)
    for(const z of [-19.6,-13.2,-6.5,-1.6,1.18,5.68,10.21,16.94]){
      box(iron,i*11.88,6.22,z,.11,5.57,.135)
      if(z> -13.4 || i<0)box(iron,i*11.91,1.72,z,.11,3.44,.135)
    }
    // Timber skirts on the rear runs conceal the ends of the tread boxes.
    for(let row=0;row<16;row++){
      const n=10+7*(row+1)/16
      if(n<17)box(row%3?panel:reclaimed,i*9.982,.1125+row*.225,(n+17)/2,.036,.222,17-n)
    }
    // Reclaimed planks in contrasted, staggered courses and timber lintels.
    const boards=[panel,timber,reclaimed,woodTrim(tex(0,1,1,0xb19373,.79,.92))]
    for(let row=0;row<16;row++){
      let z=-4.8
      for(let col=0;z<16.99;col++){
        const length=Math.min(17-z,2.08+1.94*(.5+.5*Math.sin(8.14*row+col*32)))
        box(boards[(row*3+col+Math.round(Math.sin(row*4)+1))%4],i*11.95,3.56+row*.235,z+length/2,.065,.23,length-.006)
        z+=length
      }
    }
    box(black,i*11.86,3.43,-2.5,.1,.1,39)
    box(reclaimed,6.06*i,3.435,17,7.86,.345,.21)
    for(const z of [17.04,19.38,21.7])box(timber,i*5.33,3.238,z,9.45,.144,.16)
    for(const x of [4.8,7.9])box(reclaimed,x*i,1.635,21.53,.17,3.27,.17)
    for(let j=0;j<4;j++)box(iron,i*(2.58+j*2.27),3.434,16.88,.031,.032,.028)
    for(const x of [2.15,9.48]){
      const z=x<3?15.55:16.7
      box(reclaimed,x*i,1.66,z,.24,3.32,.24)
      box(iron,x*i,3.245,z,.26,.144,.26)
      if(x>3)box(reclaimed,i*(x-.365),2.935,z,.14,1.18,.145,0,0,-i*.785)
    }
  }
  // Cable-fed housings for the centre line and the front-of-house truss.
  for(const x of [-.17,.17])rod(rail,x,7.22,-7,x,7.22,15.5,.038)
  for(let z=-6;z<15;z+=1.45){
    box(black,0,7.12,z,.44,.15,.39)
    for(const side of [-1,1]){
      rod(iron,side*.17,7.22,z,side*.17,7.93,z+.8,.018)
      box(black,side*.185,6.932,z,.043,.36,.12)
    }
    rod(iron,0,6.995,z,0,6.72,z+.06,.155)
    rod(rail,0,6.72,z+.06,0,6.7,z+.064,.13)
    rod(black,0,6.7,z+.064,0,6.692,z+.067,.108)
  }
  const sign=lit(0xff311b,2.7)
  sign.map=graphic(256,100,c=>{
    c.fillStyle='#080300';c.fillRect(0,0,256,100)
    c.font='bold 88px sans-serif';c.fillStyle='#fff';c.textAlign='center';c.fillText('EXIT',128,82)
  })
  for(const side of [-1,1]){
    face(scene,sign,side*11.78,5.82,14.4,.64,.25,-side*Math.PI/2)
    for(const z of [-14,-7.5,1.2,10.15,14.4]){
      box(iron,side*11.65,6.48,z,.47,.12,.18)
      box(black,side*11.45,6.34,z,.22,.23,.34,-.4,side*.3)
    }
  }
  face(scene,sign,0,2.93,23.93,.64,.25,Math.PI)
  box(iron,0,3.13,24,4,.35,.16)
  const sconce=lit(0xffe6bb,3.8)
  for(const x of [-9,-5,-2.5,0,2.5,5,9,13.5,17.5]){
    for(const z of [18,20.5,24.7]){
      rod(iron,x,3.30,z,x,3.215,z,.13)
      orb(sconce,x,3.21,z,.097,.034)
    }
  }
  // Tie cables and angled diagonal braces under the open booth.
  for(const i of [-1,1]){
    rod(iron,i*2.15,2.51,15.55,i*1.49,3.24,15.55,.053)
    rod(iron,i*2.15,2.51,15.55,i*2.15,3.24,16.48,.053)
  }
  for(const z of [-3.5,1,8,12.2])box(sconce,13.5,3.274,z,1.22,.035,.11)
  // Parallel black balusters, square newels and tubular handrails.
  function balustrade(x0,x1,z,y=0){
    const n=10*railBays(x0,x1)
    for(let j=0;j<=n;j++){
      const x=x0+(x1-x0)*j/n,w=j%10===0||j===n?.061:.022
      box(black,x,y+.54,z,w,1.08,w)
    }
    for(const h of [.095,1.066])box(iron,(x0+x1)/2,y+h,z,x1-x0,.055,.064)
    rod(rail,x0,y+1.115,z,x1,y+1.115,z,.032)
  }
  for(const [a,b] of pitRails)balustrade(a,b,pit.rear)
  for(const x of [pit.left,pit.right]){
    const n=Math.ceil((pit.rear-pit.front)/.132)
    for(let i=0;i<=n;i++){
      const z=pit.front+i*(pit.rear-pit.front)/n
      const w=i%9===0||i===n?.061:.022
      box(black,x,.54,z,w,1.08,w)
    }
    for(const h of [.095,1.066])box(iron,x,h,midZ,.064,.055,pit.rear-pit.front)
    rod(rail,x,1.115,pit.front,x,1.115,pit.rear,.032)
  }
  balustrade(-10,-2.15,17,3.6)
  balustrade(2.15,10,17,3.6)
  for(const {lo,hi,foot,top,height,steps,to} of stairs){
    const x=(lo+hi)*.5,w=hi-lo,run=(top-foot)/steps,rise=height/steps
    for(let j=0;j<steps;j++){
      const y=(j+(height>0?1:0))*rise,z=foot+(j+.5)*run
      const bottom=Math.min(0,height)
      box(black,x,(y+bottom)/2-.02,z,w,y-bottom+.028,Math.abs(run)+.001)
      box(to==='pit'?timber:iron,x,y-.026,z,w,.052,Math.abs(run)+.015)
      box(rail,x,y-.012,z-run*.48,w,.024,.035)
      if(to==='pit')box(amber,x,y-.049,z+run*.506,w-.12,.012,.011)
      if(j%2===0)for(const u of [lo+.112,hi-.112])box(amber,u,y-.063,z-run*.548,.11,.011,.014)
    }
    for(const a of [lo,hi]){
      for(let j=0;j<=steps*2;j++){
        const y=j*rise*.5,z=foot+run*.5*j,thick=j%10===0||j===steps*2?.052:.02
        box(black,a,y+.465,z,thick,1.21,thick)
      }
      for(const y of [.12,1.055]) rod(black,a,y,foot,a,y+height,top,.037)
      const grip=a+.063*Math.sign(x-a)
      rod(rail,grip,.865,foot,grip,height+.865,top,.026)
      const slope=-Math.atan2(height,top-foot)
      box(to==='upper'?panel:iron,a,.5*height-.072,(top+foot)/2,.116,.222,Math.hypot(top-foot,height),slope)
    }
  }
  // Exposed girders, roof purlins, silver ventilation and a cable tray.
  for (let z = -18; z <= 18; z += 3) {
    for (let y of [8.22, 8.88]) box(iron, 0, y, z, 24, 0.11, 0.14)
    for (let j = -12; j < 12; j++)
      rod(rail, j, j % 2 ? 8.22 : 8.88, z, j + 1, j % 2 ? 8.88 : 8.22, z, 0.036)
  }
  for (let i = -11; i <= 11; i += 1.1) box(iron, i, 8.93, -0.5, 0.052, 0.13, 37)
  for (const i of [-1, 1]) {
    rod(iron, i * 9.45, 7.85, -18, i * 9.45, 7.85, 18, 0.48)
    for (let z = -16; z < 18; z += 1.24) rod(rail, i * 9.45, 7.85, z, i * 9.45, 7.85, z + 0.064, 0.506)
    for (let z = -14; z < 18; z += 4.96) box(black, i * 9.45, 7.39, z, 0.56, 0.12, 1.06)
    for (let k = 0; k < 4; k++)
      rod(rail, i * 6.78 + k * 0.085, 7.66, -15, i * 6.78 + k * 0.085, 7.66, 16, 0.033)
  }
  // Rows of catenary festoon strings. Lamps are actual low-poly bulbs.
  for (let i = -3; i <= 3; i++) {
    let prev
    for (let j = 0; j <= 32; j++) {
      const u = j / 32,
        x = i * (1.66 + u * 0.9),
        y = 7.43 - 0.48 * Math.sin(Math.PI * ((u * 3) % 1)) + 0.12 * Math.abs(i),
        z = -9 + u * 25
      if (prev) rod(black, ...prev, x, y, z, 0.012)
      prev = [x, y, z]
      rod(black, x, y, z, x, y - 0.125, z, 0.03)
      orb(pear, x, y - 0.166, z, 0.048, 0.065)
    }
  }
  // Recessed high bays, including the central run of practical work lights.
  const work=lit(0xffe6c6,3.5)
  for(const x of [-8,-4,0,4,8])for(const z of [-6,-1,5,11,15]){
    rod(black,x,8.9,z,x,7.86,z,.025)
    rod(iron,x,7.86,z,x,7.71,z,.261)
    rod(work,x,7.71,z,x,7.696,z,.231)
  }
  finish()
  return { oak, lowerOak, stage, wing, update(enabled){work.color.setHex(0xffe6c6).multiplyScalar(enabled?.045:7.4)} }
}
