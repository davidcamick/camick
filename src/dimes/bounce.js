import * as T from 'three'
import { doorZ, rearZ, greenRooms, filmFaces } from './backPath.mjs'
import { pit, insidePit } from './stairs.js'

// Fixed emitters and a second, independent unit response to the animated LED
// wall share one half-float volume. Each architectural cell has its own set
// of receivers. Opaque partitions (especially the long public-restroom wall)
// prevent light from crossing between sets, including on the second bounce.
export function bakeVolume(withSuites=true) {
  const hall = []
  const timber = [0.38, 0.25, 0.15, 0.26],
    masonry = [0.33, 0.21, 0.15, 0.23],
    ceiling = [0.09, 0.095, 0.11, 0.1],
    plaster = [0.52, 0.49, 0.43, 0.47]
  function patch(cell, x, y, z, nx, ny, nz, area, albedo, flux = [0, 0, 0, 0]) {
    cell.push({ x, y, z, nx, ny, nz, area, albedo, flux, total: flux.slice() })
  }
  function slab(x, z) {
    return z >= 17 || (Math.abs(x) < 2.15 && z >= 15.25) ||
      (x < -7.6 && z <= -3.5) || (x > 7.6 && z <= -6 && z >= -20)
  }
  for (let x = -10.5; x < 12; x += 3)
    for (let z = -20.5; z < 23; z += 3) {
      patch(hall, x, z < -10 ? 1.25 : insidePit(x,z) ? pit.y : 0, z, 0, 1, 0, 9, timber)
      patch(hall, x, z >= 17 ? 7.21 : 8.82, z, 0, -1, 0, 9, ceiling)
      if (slab(x, z)) {
        patch(hall, x, 3.61, z, 0, 1, 0, 9, timber)
        patch(hall, x, 3.28, z, 0, -1, 0, 9, ceiling)
      }
    }
  for (const sign of [-1, 1]) {
    for (let y = 1.5; y < 9; y += 3) {
      for (let z = -20.5; z < 23; z += 3)
        patch(hall, 11.94 * sign, y, z, -sign, 0, 0, 9, masonry)
      for (let x = -10.5; x < 12; x += 3)
        patch(hall, x, y, sign * 22, 0, 0, -sign, 9, timber)
    }
    // Vintage wall lamps and additional light under the two VIP balconies.
    for (let z = -4; z <= 14; z += 6)
      patch(hall, 11.7 * sign, 4.83, z, -sign, 0, 0, 1.25, null, [3.4, 1.49, 0.55, 0])
    for (let z = -15.8; z < -6; z += 3) {
      patch(hall, 10 * sign, 3.17, z, 0, -1, 0, 0.45, null, [6.1, 2.27, 1, 0])
      patch(hall, 11.7 * sign, 5, z, -sign, 0, 0, 1, null, [3.7, 1.04, 0.5, 0])
    }
  }
  for (let x = -5; x <= 5; x += 2)
    for (let y = 2.6; y < 7.65; y += 2)
      patch(hall, x, y, -15.55, 0, 0, 1, 4, null, [0, 0, 0, 4.9])
  for (let x = -8; x <= 8; x += 4)
    for (let z = -8; z < 16; z += 3)
      patch(hall, x, 7.1, z, 0, -1, 0, 0.29, null, [6.5, 3.44, 1.66, 0])
  for (let x = -8; x <= 8; x += 4)
    patch(hall, x, 4.2, -21.85, 0, 0, 1, 0.66, null, [5.4, 2.8, 1.4, 0])
  // Warm counter lights, cool TV spill and the entrance between the bars.
  for (let x = -10; x <= 10; x += 2.5) {
    const screen = x !== 0 && x % 5 === 0
    patch(hall, x, 2.2, 21.92, 0, 0, -1, 2.6, null,
      screen ? [1.63, 1.74, 3.2, 0] : [4.37, 1.97, 0.96, 0])
    patch(hall, x, 3.13, 18.4, 0, -1, 0, 0.39, null, [6.15, 3.23, 1.62, 0])
    patch(hall, x, 7.07, 19.5, 0, -1, 0, 0.61, null, [5.75, 3.3, 1.65, 0])
    if (x >= 2.5) patch(hall, x, 5.65, 23, 0, 0, -1, 3, null, [4.4, 1.8, 0.65, 0])
  }
  patch(hall, 0, 4.6, 15.7, 0, 0, -1, 1.8, null, [0.88, 1.26, 2.8, 0])
  patch(hall, 11.62, 1.93, -8.41, -1, 0, 0, 3.4, null, [4.1, 1.72, 0.37, 0])

  // Room-scale diffuse transport for the wings. Emitters occupy a small
  // fraction of each ceiling patch so pools remain distinct on the floor.
  const tungsten = [8.3, 4.79, 2.41, 0],
    warmWhite = [7.9, 6.4, 4.6, 0],
    fluorescent = [5.85, 5.74, 5.99, 0]
  function room(left, right, front, back, bottom, top, light, wall = masonry) {
    const cell = []
    const dx = (right - left) / Math.ceil((right - left) / 3.8)
    const dz = (back - front) / Math.ceil((back - front) / 3.8)
    const y = (bottom + top) / 2
    for (let x = left + dx / 2; x < right; x += dx) {
      for (let z = front + dz / 2; z < back; z += dz) {
        patch(cell, x, bottom, z, 0, 1, 0, dx * dz, wall === plaster ? plaster : timber)
        patch(cell, x, top, z, 0, -1, 0, dx * dz, ceiling)
        patch(cell, x, top - 0.19, z, 0, -1, 0, 0.108 * dx * dz, null, light)
      }
      patch(cell, x, y, front, 0, 0, 1, dx * (top - bottom), wall)
      patch(cell, x, y, back, 0, 0, -1, dx * (top - bottom), wall)
    }
    for (let z = front + dz / 2; z < back; z += dz) {
      patch(cell, left, y, z, 1, 0, 0, dz * (top - bottom), wall)
      patch(cell, right, y, z, -1, 0, 0, dz * (top - bottom), wall)
    }
    return cell
  }
  // One continuous treatment, with a small return to the studio.
  // The six program monitors and the film frames contribute separate
  // cool and amber lobes. Their last bounce appears in the deck lacquer.
  const service=room(12,32,-17.55,-12.09,1.25,4.65,[4.7,2.46,1.52,0]),
    arrival=room(27.7,32,-12.09,-6.8,1.25,4.65,[3.32,3.47,4.33,0]),
    corridor = room(12, 15, -6.8, 14, 0, 3.3, warmWhite),
    publicBath = room(15, 31, 4.6, 14, 0, 3.3, fluorescent, plaster),
    foyer = room(12, 31, 14, 24, 0, 3.3, tungsten),
    entrance = room(20, 30, 32, 37, 0, 3.3, warmWhite),
    shop = room(-12, 31, 24, 32, 0, 3.3, warmWhite, timber),
    office = room(15, 31, 7, 25, 3.6, 7.3, warmWhite, plaster),
    terrace = room(-12, 31, 24, 32, 3.6, 7.3, tungsten)
  // Each dressing room solves its own two-bounce transport inside the
  // shared volume. The openings borrow a little colour from the transoms.
  const suites=[]
  for(const {x,color} of greenRooms){
    const rgb=new T.Color(color).toArray()
    const spill=rgb.map(v=>.22+.98*v).concat(0)
    patch(service,x,4.03,doorZ+.19,0,0,1,1.39,null,spill)
    if(!withSuites)continue
    const cell=room(x-2,x+2,rearZ,doorZ,1.25,4.65,[4.8,3.15,2.04,0])
    patch(cell,x-1.738,2.89,-19.19,1,0,0,1.85,null,[2.18,1.35,.67,0])
    patch(cell,x,2.98,rearZ+.3,0,0,1,3.55,null,spill)
    patch(cell,x,4.03,doorZ-.19,0,0,-1,1.39,null,spill)
    for(const d of [-1,1])patch(cell,x+d*1.45,4.45,-21.1,0,-1,0,.98,null,spill)
    suites.push(cell)
  }
  for(const [,x,y,z,angle,w] of filmFaces){
    const targets=x>27.7&&Math.abs(z+12.09)<w*.5?[service,arrival]:[z> -12.09?arrival:service]
    for(const target of targets)
      patch(target,x,y,z,Math.sin(angle),0,Math.cos(angle),w*w*.5625,null,[.53,.46,.81,0])
  }
  patch(service,21.9,2.9,-12.51,0,0,-1,5.9,null,[.41,.69,1.21,0])
  patch(service,12.32,2.49,-14.85,1,0,0,4.7,null,[.14,.08,.13,2.9])
  patch(foyer, 14, 2.2, 21.92, 0, 0, -1, 5, null, [3.4, 1.77, 1.14, 0])
  function cellAt(x, y, z) {
    if (z >= 32) return entrance
    if (x >= 15 && y > 3.45 && z >= 7 && z < 25) return office
    if (z >= 24) return y > 3.45 ? terrace : shop
    if (x < 12) return hall
    if (z < doorZ) return suites[Math.floor((32-x)/4)]??null
    if (z < -6.8) return x>27.7 && z> -12.09 ? arrival : service
    if (z < 14) return x < 15 ? corridor : publicBath
    return y > 3.45 ? terrace : foyer
  }
  function transfer(x, y, z, nx, ny, nz, incoming, source, main) {
    const out = [0, 0, 0, 0]
    for (let j = 0; j < source.length; j++) {
      const q = source[j]
      const dx = x - q.x, dy = y - q.y, dz = z - q.z
      const cosA = dx * q.nx + dy * q.ny + dz * q.nz
      if (cosA <= 0) continue
      const cosB = incoming ? -dx * nx - dy * ny - dz * nz : 1
      if (cosB <= 0) continue
      if (main) {
        if ((q.y - 3.45) * (y - 3.45) < 0) {
          const t = (3.45 - q.y) / dy
          if (slab(q.x + dx * t, q.z + dz * t)) continue
        }
        if ((z + 15.68) * (q.z + 15.68) < 0) {
          const t = (-15.68 - q.z) / dz
          if (Math.abs(q.x + dx * t) < 6.15 && q.y + dy * t < 7.7) continue
        }
        if ((z + 10) * (q.z + 10) < 0 && q.y + dy * ((-10 - q.z) / dz) < 1.25) continue
      }
      const d2 = dx * dx + dy * dy + dz * dz + 0.14
      const w = (q.area * cosA * cosB) / ((Math.PI * d2 + q.area) * (incoming ? d2 : Math.sqrt(d2)))
      for (let i = 0; i < 4; i++) out[i] += w * q.flux[i]
    }
    return out
  }
  for (const cell of [hall, service, arrival, ...suites, corridor, publicBath, foyer, entrance, shop, office, terrace]) {
    const receivers = cell.filter((p) => p.albedo)
    let source = cell.filter((p) => !p.albedo)
    for (let bounce = 0; bounce < 2; bounce++) {
      const incoming = receivers.map((p) => transfer(p.x, p.y, p.z, p.nx, p.ny, p.nz, true, source, cell === hall))
      receivers.forEach((p, j) => {
        p.flux = incoming[j].map((c, i) => c * p.albedo[i])
        p.total = p.total.map((c, i) => c + p.flux[i])
      })
      source = receivers
    }
    cell.forEach((p) => (p.flux = p.total))
  }
  // World bounds [-12,32] x [-1.35,9] x [-26,37], one metre per X/Z sample.
  const W = 44, H = 12, D = 63
  const values = new Uint16Array(W * H * D * 4)
  let index = 0
  for (let k = 0; k < D; k++)
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const x = i - 11.5, y = (j + 0.5) * (10.35 / H) - 1.35, z = k - 25.5
        const cell = cellAt(x, y, z)
        if(!cell){index+=4;continue}
        const a = transfer(x, y, z, 0, 0, 0, false, cell, cell === hall)
        for (const v of a) values[index++] = T.DataUtils.toHalfFloat(Math.min(v, 12))
      }
  const lut = new T.Data3DTexture(values, W, H, D)
  lut.type = T.HalfFloatType
  lut.format = T.RGBAFormat
  lut.minFilter = lut.magFilter = T.LinearFilter
  lut.needsUpdate = true
  return lut
}

function reflections() {
  // Small synthetic latlong light stage for rough metal. Three prefilters it
  // once into a PMREM pyramid at the first PBR draw.
  const w = 256,
    h = 128,
    buf = new Uint16Array(w * h * 4)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = i / w,
        y = j / h,
        d = Math.abs(x - 0.25),
        slot = Math.sin(x * 144)
      const strip = Math.abs(y - 0.54) < 0.014 && slot > 0.45
      const red = d < 0.073 && y > 0.48 && y < 0.64
      const white = j % 13 === 0 && i % 9 < 2 && y > 0.6 && y < 0.83
      const r = white ? 24 : strip ? 5 : red ? 1.22 : 0.065
      const g = white ? 20 : strip ? 2 : red ? 0.056 : 0.068
      const b = white ? 19 : strip ? 0.5 : red ? 0.026 : 0.096
      const start = (j * w + i) * 4
      buf[start] = T.DataUtils.toHalfFloat(r)
      buf[start + 1] = T.DataUtils.toHalfFloat(g)
      buf[start + 2] = T.DataUtils.toHalfFloat(b)
      buf[start + 3] = T.DataUtils.toHalfFloat(1)
    }
  const tex = new T.DataTexture(buf, w, h, T.RGBAFormat, T.HalfFloatType)
  tex.mapping = T.EquirectangularReflectionMapping
  tex.needsUpdate = true
  return tex
}
export function wireRadiance(scene, sources, withSuites=true) {
  const uniforms = {
    bounceVolume: { value: bakeVolume(withSuites) },
    displayLight: { value: new T.Color() },
    floorTint: { value: new T.Color() },
    shafts: { value: sources },
    showLevel: { value: 0 },
    houseLevel: { value: 0 },
  }
  scene.environment = reflections()
  scene.environmentIntensity = 0.29
  const seen = new Set()
  function wire(m) {
    // Keep the roughness of the opaque receiver under additive light shafts,
    // scanner ribbons and lens sprites while adding their RGB radiance.
    if (m?.blending === T.AdditiveBlending) Object.assign(m, {
      blending:T.CustomBlending,
      blendSrc:m.premultipliedAlpha ? T.OneFactor : T.SrcAlphaFactor,
      blendDst:T.OneFactor, blendSrcAlpha:T.ZeroFactor, blendDstAlpha:T.OneFactor
    })
    if (!m?.isMeshStandardMaterial || seen.has(m)) return
    seen.add(m)
    const original = m.onBeforeCompile,
      polished = !!m.userData.polished,
      base = m.customProgramCacheKey()
    m.customProgramCacheKey = () => base + ':vol' + polished
    m.onBeforeCompile = function (s, r) {
      original.call(this, s, r)
      Object.assign(s.uniforms, uniforms)
      s.fragmentShader =
        `
        uniform highp sampler3D bounceVolume;
        uniform vec3 displayLight,floorTint;
        uniform float showLevel,houseLevel;
        uniform vec4 shafts[10];
      ` +
        s.fragmentShader.replace(
          '#include <lights_fragment_maps>',
          `
        #include <lights_fragment_maps>
        vec3 wp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 wn=normalize((vec4(geometryNormal,0.)*viewMatrix).xyz);
        vec4 volume=texture(bounceVolume,(wp+.24*wn+vec3(12.,1.35,26.))/vec3(44.,10.35,63.));
        float hall=(wp.x<12. && wp.z<24.) ? 1. : 0.;
        float overhead=houseLevel*hall*(1.-.71*smoothstep(16.,21.,wp.z))*(.45+.55*smoothstep(-16.,-7.,wp.z));
        vec2 lamp=fract((wp.xz+vec2(2.,3.))/vec2(4.,6.))-.5;
        float pool=exp(-4.4*dot(lamp,lamp));
        float wall=abs(wn.y)<.74 ? 1.:0.;
        irradiance+=volume.rgb*mix(2.55,1.04+.54*houseLevel,hall)+displayLight*volume.a*.68;
        irradiance+=overhead*vec3(6.55,6.32,6.2)*(.42+.16*wn.y+.55*pool+.14*wall);
        // Swept gobo pools on the stage, galleries and dance floor.
        if(hall>0. && wn.y>.36) {
          for(int j=0;j<10;j++){
            vec4 pt=shafts[j];
            vec2 d=(wp.xz-pt.xy)*vec2(1.,.75);
            float weight=clamp(1.-dot(d,d)*pt.z,0.,1.);
            irradiance+=mix(floorTint,vec3(.78,.84,1.),pt.w)*weight*weight*showLevel*3.6;
          }
        }
      `,
        )
      if (polished)
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 reflected=reflect(normalize(wp-cameraPosition),wn);
        float reach=(-15.6-wp.z)/min(-.001,reflected.z);
        vec3 hit=wp+reflected*reach;
        vec2 delta=abs(hit.xy-vec2(0,4.6))-vec2(6.1,3.05);
        float fall=1.-smoothstep(-1.,2.6,max(delta.x,delta.y));
        float fres=pow(1.-abs(dot(normalize(wp-cameraPosition),wn)),3.);
        if(hall>0. && reflected.z<-.01 && reach>0.)
          outgoingLight+=displayLight*fall*(.046+.34*fres)*(.35+.68*roughnessFactor);
        #include <opaque_fragment>
      `,
        )
      // The opaque offscreen buffer has a spare channel. Trace glossy
      // surfaces using their PBR roughness, reserving alpha=1 for unlit objects.
      if (!m.transparent) s.fragmentShader = s.fragmentShader.replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n gl_FragColor.a=clamp(roughnessFactor*(1.-.34*metalnessFactor),.06,.91);'
      )
    }
  }
  scene.traverse((o) => (Array.isArray(o.material) ? o.material.forEach(wire) : wire(o.material)))
  return {
    dispose(){uniforms.bounceVolume.value.dispose();scene.environment?.dispose()},
    update(t, dt, state) {
      uniforms.houseLevel.value = state.lights ? 0 : 1
      scene.environmentIntensity=state.lights?.32:.7
      uniforms.showLevel.value = state.energy * (0.48 + 0.52 * state.beat)
      uniforms.floorTint.value.copy(state.color)
      uniforms.displayLight.value
        .copy(state.color)
        .multiplyScalar(0.79)
        .addScalar(0.18)
        .multiplyScalar(state.energy * (0.76 + 0.26 * state.beat))
    },
  }
}
