import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace
} from 'three'
import { mobileGraphics } from '../world/textureCanvas.js'

// A single coarse mip produces square steps as a bright reflection moves
// between texels. Reconstruct the specular footprint from four overlapping
// trilinear samples one half-level closer to the original image.
export const reflectionFilter=`
vec3 softMirror(sampler2D source,vec2 uv,float level){
  float lod=max(0.,level-.5);
  vec2 d=.44*exp2(lod)/vec2(textureSize(source,0));
  vec2 e=vec2(-d.x,d.y);
  return .25*(textureLod(source,uv-d,lod).rgb+textureLod(source,uv+d,lod).rgb+
              textureLod(source,uv-e,lod).rgb+textureLod(source,uv+e,lod).rgb);
}`

// Three metres of substrate per repeat. Every feature, including the ends of
// the trowel strokes, is deposited on a torus so adjoining slabs can share UVs.
// Scale the procedural source as well as its upload. Each intermediate
// noise layer is a full tile of floating-point data during startup.
const N = mobileGraphics ? 512 : 1024, mask = N - 1, density=N/1024
const idx = (x, y) => (x & mask) + (y & mask) * N
const ease = t => t*t*(3 - 2*t)
const cache = new Map()

function randomSource(seed) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}

// Periodic, anisotropic value noise. Interpolate the two lattice rows once per
// scanline rather than fetching four random values per pixel per octave.
function field(rand, layers) {
  const result = new Float32Array(N*N)
  const ix = new Uint16Array(N), weights = new Float32Array(N)
  for (const [w,h,gain] of layers) {
    const grid = new Float32Array(w*h), row = new Float32Array(w+1)
    for (let p=0; p<grid.length; p++) grid[p] = (rand()*2-1)*gain
    for (let x=0; x<N; x++) {
      const u = x*w/N
      ix[x] = u
      weights[x] = ease(u - ix[x])
    }
    for (let y=0; y<N; y++) {
      const v = y*h/N, a = Math.floor(v), t = ease(v-a)
      const r0 = a*w, r1 = ((a+1)%h)*w
      for (let i=0; i<w; i++) row[i] = grid[r0+i]*(1-t) + grid[r1+i]*t
      row[w] = row[0]
      for (let x=0,p=y*N; x<N; x++,p++) {
        const i = ix[x]
        result[p] += row[i] + (row[i+1]-row[i])*weights[x]
      }
    }
  }
  return result
}

// Curved abrasion marks travel in packs. The changing contact pressure and
// feathered ends affect specular width more than diffuse pigment.
function burnish(out, rand) {
  function line(x,y,pressure) {
    const u=Math.floor(x), v=Math.floor(y), a=x-u, b=y-v
    out[idx(u,v)] += pressure*(1-a)*(1-b)
    out[idx(u+1,v)] += pressure*a*(1-b)
    out[idx(u,v+1)] += pressure*(1-a)*b
    out[idx(u+1,v+1)] += pressure*a*b
  }
  for (let pass=0; pass<29; pass++) {
    const cx=rand()*N, cy=rand()*N, start=rand()*Math.PI*2
    const size=85+rand()*147, direction=rand()-.55
    for (let blade=0; blade<42*density; blade++) {
      const r=(size+rand()*69)*density, angle=start+rand()*1.3, count=r*(.34+rand()*1.52)
      const intensity=(direction+rand()-.5)*.37
      for(let i=0; i<count; i++) {
        const t=i/count, a=angle+i/r, radius=r+1.7*t
        line(cx+radius*Math.cos(a),cy+radius*Math.sin(a),intensity*t*(1-t)*4)
      }
    }
  }
  for(let mark=0; mark<290*density; mark++) {
    const x=rand()*N, y=rand()*N, a=rand()*Math.PI, dx=Math.cos(a), dy=Math.sin(a)
    const length=(7+rand()**3*103)*density, pressure=(rand()-.22)*.7
    for(let j=0; j<length; j++) {
      const t=j/length
      line(x+j*dx,y+j*dy,pressure*t*(1-t)*(1+rand()*3))
    }
  }
}

// Open pinholes are concentrated where air got trapped. The polished surface
// instead has quartz and darker aggregate exposed by grinding.
function aggregate(pigment, relief, zones, rand, floor) {
  const count = (floor ? 32000 : 14000)*density*density
  for(let i=0; i<count; i++) {
    const x=rand()*N, y=rand()*N
    const cavity = rand() < (floor ? .04 : .76)
    if (cavity && zones[idx(x,y)] < rand()*.6-.53) continue
    const radius=.48+rand()**5*(floor ? 2.9 : 3.65)
    const squash=.62+rand()*.54
    const shade=cavity ? -45-55*rand() : (rand()-.55)*(floor?67:34)
    for(let b=Math.floor(y-radius*1.2); b<=y+radius*1.2; b++) {
      for(let a=Math.floor(x-radius); a<=x+radius; a++) {
        const dx=(a-x)/radius, dy=(b-y)/(squash*radius)
        const d=dx*dx+dy*dy
        if(d>=1)continue
        const p=idx(a,b), coverage=Math.min(1,(1-d)*1.8)*(.8+rand()*.2)
        pigment[p]+=shade*coverage
        relief[p]+=coverage*(cavity ? -120*(1-d) : rand()*12-6)
      }
    }
  }
}

function texture(data, name, srgb) {
  const map = new DataTexture(new Uint8Array(data.buffer),N,N)
  map.name=name
  map.wrapS=map.wrapT=RepeatWrapping
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  if(srgb)map.colorSpace=SRGBColorSpace
  map.needsUpdate=true
  return map
}

export function concrete(floor=false) {
  if (cache.has(floor))return cache.get(floor)
  const rand=randomSource(floor?394818:919725)
  const slab=field(rand,[[4,4,.54],[9,8,.33],[18,21,.26],[37,43,.22],[81,83,.16],[192,189,.13],[384,373,.09]])
  const clouds=field(rand,[[6,5,.42],[16,17,.35],[36,41,.25],[93,84,.21],[208,253,.19]])
  const finish=field(rand,floor
    ? [[9,13,.4],[27,24,.24],[54,56,.18],[176,182,.11]]
    : [[20,4,.42],[56,7,.31],[119,10,.22],[282,22,.15],[451,43,.11]])
  if(floor)burnish(finish,rand)
  const pigment=new Float32Array(N*N), relief=new Float32Array(N*N)
  aggregate(pigment,relief,slab,rand,floor)
  const diffuse=new Uint8ClampedArray(4*N*N), response=new Uint8ClampedArray(4*N*N)
  for(let y=0,p=0; y<N; y++) {
    for(let x=0; x<N; x++,p++) {
      const mineral=clouds[p], abrasion=finish[p]
      const bed=slab[idx(x+N+mineral*19*density,y+N+mineral*14*density)]
      const grain=(rand()+rand()-1)
      const deposit=Math.max(0,Math.min(1,(mineral+bed*.48-.25)*4))
      const drip=Math.max(0,abrasion+.39*bed-.21)
      const exposure=bed*(floor?20:25) + mineral*12 + grain*(floor?12:16)
      const tone=(floor?131:160)+exposure+pigment[p]+deposit*8
        + (floor ? abrasion*14 : -drip*35+abrasion*6)
      const warm=2+deposit*2+bed*4
      const k=p*4
      diffuse[k]=tone+warm+1
      diffuse[k+1]=tone
      diffuse[k+2]=tone-warm-(floor?4:7)
      diffuse[k+3]=255
      // The two linear maps share a texture. Three samples R for height, G
      // for roughness. Keep all channels over the full range until quantized.
      response[k]=143+relief[p]+slab[p]*28+mineral*13+abrasion*12+grain*(floor?9:20)
      response[k+1]=(floor?84:210)+slab[p]*17+mineral*13+grain*14
        + abrasion*(floor?62:20) + deposit*13 - relief[p]*.46
      response[k+3]=255
    }
  }
  const name=floor?'Polished slab':'Cast concrete'
  const packed=texture(response,name+' · height and roughness',false)
  const result={map:texture(diffuse,name+' · color',true),bumpMap:packed,roughnessMap:packed,bumpScale:floor?.26:.78}
  cache.set(floor,result)
  return result
}
