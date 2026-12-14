// Stage practicals and atmospheric effects. Distances in metres, times in seconds.
// Everything here is generated at runtime, including the tiling smoke field.
import * as T from 'three'
import { pit, pitStairs } from './stairs.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const JETS = [-5, -2.65, 2.65, 5]
const DECK = 1.25
const TAU = 2 * Math.PI
const saturate = (x) => Math.max(0, Math.min(1, x))
const wind = (x) => Math.sin(x) * 0.65 + Math.sin(2.64 * x + 0.75) * 0.35
function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function practicals(scene) {
  const parts = [],
    status = []
  const yAxis = new T.Vector3(0, 1, 0)
  // Merge the rigid equipment into one painted mesh and one luminous mesh.
  function part(g, color, x, y, z, q, illuminated = false) {
    const p = g.index ? g.toNonIndexed() : g
    if (q) p.applyQuaternion(q)
    p.translate(x, y, z)
    p.deleteAttribute('uv')
    const c = new T.Color(color),
      values = new Float32Array(p.attributes.position.count * 3)
    for (let i = 0; i < values.length; i += 3) c.toArray(values, i)
    p.setAttribute('color', new T.BufferAttribute(values, 3))
    ;(illuminated ? status : parts).push(p)
  }
  function body(x, z, foil) {
    const side = Math.sign(x)
    const box = (w, h, d, c, u, v, r, lit = false) =>
      part(new T.BoxGeometry(w, h, d), c, x + u, DECK + v, z + r, null, lit)
    box(0.32, 0.035, 0.35, 0x17191e, 0, 0.02, 0)
    box(0.27, 0.141, 0.3, 0x25272e, 0, 0.097, 0)
    box(0.274, 0.016, 0.305, 0x484851, 0, 0.163, 0)
    for (let s of [-1, 1]) {
      for (let k = 0; k < 7; k++) box(0.006, 0.067, 0.012, 0x05050a, s * 0.135, 0.099, k * 0.023 - 0.07)
      for (let r of [-1, 1]) {
        part(
          new T.CylinderGeometry(0.008, 0.008, 0.006, 6),
          0x898791,
          x + s * 0.11,
          DECK + 0.174,
          z + r * 0.122,
        )
      }
    }
    box(0.1, 0.05, 0.006, 0x080810, 0, 0.105, 0.15)
    box(0.04, 0.009, 0.007, 0x50ffb2, -0.015, 0.109, 0.153, true)
    box(0.018, 0.018, 0.007, 0xfb5219, 0.091, 0.109, 0.153, true)
    const dir = new T.Vector3(foil ? -side * 0.61 : side * 0.118, 1, foil ? 0.99 : 0.31).normalize()
    const q = new T.Quaternion().setFromUnitVectors(yAxis, dir)
    const tube = (a, b, r1, r2, c) => {
      const d = (a + b) * 0.5
      part(
        new T.CylinderGeometry(r2, r1, b - a, 20),
        c,
        x + dir.x * d,
        DECK + 0.173 + dir.y * d,
        z + dir.z * d,
        q,
      )
    }
    tube(-0.005, 0.042, 0.082, 0.078, 0x090c13)
    tube(0.042, 0.068, 0.078, 0.064, 0x858992)
    const tip = foil ? 0.4 : 0.128
    tube(0.068, tip, 0.062, 0.069, 0x232630)
    tube(tip - 0.014, tip + 0.002, 0.071, 0.071, 0x82868a)
    tube(tip + 0.002, tip + 0.003, 0.059, 0.059, 0x020204)
    // Braided service hose tracks away from the lip.
    const hose = new T.CatmullRomCurve3([
      new T.Vector3(x, DECK + 0.095, z - 0.13),
      new T.Vector3(x, DECK + 0.028, z - 0.32),
      new T.Vector3(x + side * 0.28, DECK + 0.018, z - 0.52),
      new T.Vector3(x + side * 0.59, DECK + 0.016, z - 0.85),
      new T.Vector3(x + side * 0.65, DECK + 0.012, z - 1.35),
    ])
    part(new T.TubeGeometry(hose, 18, 0.014, 6, false), 0x101116, 0, 0, 0)
  }
  JETS.forEach((x) => body(x, -10.2, false))
  body(-5.97, -10.64, true)
  body(5.97, -10.64, true)
  const metal = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.45,
      roughness: 0.62,
    }),
  )
  const leds = new T.Mesh(
    mergeGeometries(status),
    new T.MeshBasicMaterial({
      vertexColors: true,
      color: new T.Color(2, 2, 2),
    }),
  )
  metal.name = 'Cryo and foil launchers'
  leds.name = 'Launcher indicators'
  scene.add(metal, leds)
}

// Pack two low-frequency velocity components plus two octaves of high-frequency
// density into one repeatable texture. The shader advects it at different rates.
function eddyTexture() {
  const rng = generator(812),
    n = 256
  const out = new Uint8Array(n * n * 4)
  const layers = []
  for (const frequency of [4, 4, 8, 16, 32, 64, 128]) {
    const values = Float32Array.from({ length: frequency ** 2 }, rng)
    layers.push((x, y) => {
      const u = (x * frequency) / n,
        v = (y * frequency) / n
      const i = Math.floor(u),
        j = Math.floor(v),
        k = (i + 1) % frequency,
        l = (j + 1) % frequency
      let a = u - i,
        b = v - j
      a *= a * (3 - 2 * a)
      b *= b * (3 - 2 * b)
      return (
        (1 - b) * ((1 - a) * values[j * frequency + i] + a * values[j * frequency + k]) +
        b * ((1 - a) * values[l * frequency + i] + a * values[l * frequency + k])
      )
    })
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      const [a, b, c, d, e, f, g] = layers
      out[i] = 255 * a(x, y)
      out[i + 1] = 255 * b(x, y)
      out[i + 2] = 255 * (c(x, y) * 0.6 + d(x, y) * 0.4)
      out[i + 3] = 255 * (e(x, y) * 0.51 + f(x, y) * 0.3 + g(x, y) * 0.19)
    }
  const field = new T.DataTexture(out, n, n)
  field.wrapS = field.wrapT = T.RepeatWrapping
  field.generateMipmaps = true
  field.minFilter = T.LinearMipmapLinearFilter
  field.magFilter = T.LinearFilter
  field.needsUpdate = true
  return field
}

const showUniforms = /* glsl */ `
  uniform float uTime, uBeat, uEnergy;
  uniform vec3 uColor, uSecondary;
`

function plumeSystem(scene, uniforms) {
  // At the nozzle, stretched packets bridge successive samples of a very fast
  // cold jet. Slower, wider eddies take over as momentum is lost to the room.
  const hz = 37,
    count = 4 * hz * 3
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2))
  const boxes = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const flow = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  geo.setAttribute('aBox', boxes)
  geo.setAttribute('aFlow', flow)
  const mat = new T.ShaderMaterial({
    uniforms: { ...uniforms, uEddy: { value: eddyTexture() } },
    transparent: true,
    depthWrite: false,
    vertexShader:
      showUniforms +
      /* glsl */ `
      attribute vec4 aBox, aFlow; // centre + half width, age + variation + direction + opacity
      varying vec2 vP, vOffset;
      varying vec4 vTint;
      varying vec3 vShape;
      void main(){
        float age=aFlow.x, seed=aFlow.y;
        vec4 mv=modelViewMatrix*vec4(aBox.xyz,1.);
        vec2 up=(mat3(modelViewMatrix)*vec3(aFlow.z*.118,1.,.31)).xy;
        up=normalize(up+vec2(.0001));
        vec2 across=vec2(up.y,-up.x);
        float core=exp(-age*4.8);
        float height=aBox.w*(1.+.22*core)+.52*core;
        mv.xy+=across*position.x*aBox.w+up*position.y*height;
        gl_Position=projectionMatrix*mv;
        vP=position.xy;
        // Continuous changes in orientation and shape, even as particles slow.
        float spin=seed*15.+age*(seed-.5)*1.9;
        float sn=sin(spin), cs=cos(spin);
        vOffset=mat2(cs,sn,-sn,cs)*position.xy*.425+vec2(5.*seed,.145*age);
        float beam=.5+.5*sin(aBox.y*1.7+uTime*3.+aFlow.z*2.);
        vec3 tint=mix(uColor,uSecondary,clamp(.48+.24*aFlow.z+.25*beam,0.,1.));
        vec3 source=mix(vec3(.49,.57,.69),tint,.61);
        vec3 light=vec3(.032,.038,.055)+source*uEnergy*(.50+.95*beam+.57*uBeat);
        light+=vec3(.32,.45,.64)*core*(.18+1.6*uEnergy);
        float dist=max(0.,-mv.z);
        vTint=vec4(light*exp(-.00075*dist*dist),aFlow.w*smoothstep(.03,.50,dist));
        vShape=vec3(age,core,seed);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uEddy;
      varying vec2 vP, vOffset;
      varying vec4 vTint;
      varying vec3 vShape;
      void main() {
        float r2=dot(vP,vP);
        if (r2>1.) discard;
        vec4 w=texture2D(uEddy,vOffset);
        vec2 uv=vOffset+(w.rg-.5)*.31+vec2(.09,-.033)*vShape.x;
        vec4 cloud=texture2D(uEddy,uv);
        vec4 wisps=texture2D(uEddy,uv*1.71+.24*(cloud.rg-.5));
        float field=.34*cloud.r+.24*cloud.b+.17*cloud.a+.13*wisps.b+.12*wisps.a;
        float density=clamp(.81-r2*1.38+(field-.51)*2.3,0.,1.);
        density*=1.-smoothstep(.58,.97,r2);
        density*=1.-vShape.y*smoothstep(.12,.8,abs(vP.x));
        float scatter=.56+.68*cloud.g+.43*(wisps.b-.45)+.34*vP.y;
        gl_FragColor=vec4(vTint.rgb*scatter, density*vTint.a);
      }
    `,
  })
  geo.instanceCount = 0
  const obj = new T.Mesh(geo, mat)
  obj.name = 'Condensing vapour'
  obj.visible = false
  obj.renderOrder = 6
  obj.frustumCulled = false
  scene.add(obj)
  const rng = generator(223),
    live = [],
    free = []
  for (let i = 0; i < count; i++) free.push({})
  let time = 0,
    next = 0,
    end = -1
  function trigger() {
    if (end <= time) next = time
    end = time + 1.31
  }
  function step(dt, camera) {
    time += dt
    while (next < end && next < time) {
      for (const x of JETS) {
        const p = free.pop() || live.shift()
        const s = rng()
        p.birth = next
        p.x0 = x
        p.s = s
        p.roll = TAU * rng()
        p.v = 0.93 + 0.14 * rng()
        p.dx = Math.sign(x) * ((Math.abs(x) > 4 ? 0.155 : 0.065) + 0.045 * rng())
        p.dz = 0.245 + 0.16 * rng()
        live.push(p)
      }
      next += 1 / hz
    }
    if (!live.length) {
      obj.visible = false
      geo.instanceCount = 0
      return
    }
    const m = camera.matrixWorldInverse.elements
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i],
        a = time - p.birth
      if (a > 2.96) {
        free.push(p)
        live[i] = live[live.length - 1]
        live.pop()
        continue
      }
      const h = 6.42 * (1 - Math.exp(-3.41 * a * p.v))
      const d = a / (a + 1.05)
      const curl = p.roll + a * 1.73
      p.x = p.x0 + p.dx * h + Math.cos(curl) * d * 0.82 + d * wind(p.birth * 2.6 + p.x0) * 0.77
      p.y = 1.54 + h - 0.31 * a * a + d * 0.52 * Math.sin(curl * 1.77)
      p.z = -10.16 + h * p.dz + a * 0.23 + d * 0.84 * Math.sin(curl)
      p.radius = (0.142 + h * 0.105 + a * 0.52) * (0.86 + 0.4 * p.s)
      p.opacity = (0.11 + 0.76 * Math.exp(-3.2 * a)) * Math.pow(saturate(1 - a / 2.96), 1.36)
      p.depth = m[2] * p.x + m[6] * p.y + m[10] * p.z
    }
    // Alpha compositing must also be correct from behind the stage.
    live.sort((p, q) => p.depth - q.depth)
    for (let i = 0; i < live.length; i++) {
      const p = live[i]
      boxes.setXYZW(i, p.x, p.y, p.z, p.radius)
      flow.setXYZW(i, time - p.birth, p.s, Math.sign(p.x0), p.opacity)
    }
    boxes.needsUpdate = flow.needsUpdate = true
    geo.instanceCount = live.length
    obj.visible = live.length > 0
  }
  function clear() {
    end = -1
    while (live.length) free.push(live.pop())
    geo.instanceCount = 0
    obj.visible = false
  }
  return { trigger, step, clear }
}

function foilSystem(scene, uniforms) {
  // The launch and settling curves are analytical, so pieces don't change
  // trajectory with frame rate. Only new launches require CPU → GPU transfers.
  const burst = 2350,
    capacity = burst * 3,
    drift = 1160,
    litter = 390
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, 1, 2))
  const foil = new T.InstancedBufferAttribute(new Float32Array((capacity + drift + litter) * 4), 4)
  foil.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('aFoil', foil)
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader:
      showUniforms +
      /* glsl */ `
      attribute vec4 aFoil; // birth time, seed 1, seed 2, origin mode
      varying vec3 vFoil;
      void main(){
        float age=(aFoil.w==2.) ? 0. : uTime-aFoil.x;
        if(age<0. || age>33.) {gl_Position=vec4(2.,2.,2.,1.);return;}
        float a=aFoil.y, b=aFoil.z;
        vec4 random=fract((a*.724+b)*vec4(138.1,81.837,294.21,71.913));
        float c=random.x, d=random.y, e=random.z, f=random.w;
        float speed=.59+.82*f;
        float spin=age*(2.5+3.*c)+29.*b;
        float air=1.-exp(-2.5*age);
        float h=1.705+(5.05+2.43*e)*(1.-exp(-2.85*age))-speed*age;
        float x=aFoil.w*(5.8-(.27+11.43*a)*air);
        float z=-10.36+(3.3+16.6*b)*(1.-exp(-1.95*age));
        if(aFoil.w==0.) { // A last few pieces shed from the overhead rig.
          x=a*13.-6.5; z=b*18.-9.; h=7.8-speed*age;
        }
        if(aFoil.w==2.) { // Traces of the previous cue.
          x=a*14.-7.; z=b*18.-9.5; h=0.;
        }
        float deck=0.;
        if(x>${pit.left.toFixed(2)} && x<${pit.right.toFixed(2)}
            && z>${pit.front.toFixed(2)} && z<${pit.rear.toFixed(2)}) {
          deck=${pit.y.toFixed(3)};
          if(z>${pit.landing.toFixed(2)} && (${pitStairs.map(({lo,hi})=>
            `(x>${lo.toFixed(3)} && x<${hi.toFixed(3)})`).join(' || ')})){
            deck*=floor((${pit.rear.toFixed(2)}-z)*${(pit.steps/(pit.rear-pit.landing)).toFixed(6)})/${pit.steps.toFixed(1)};
          }
        }
        if(aFoil.w==2.)h=deck;
        float fly=smoothstep(.0,.36,h-deck);
        float move=fly*air;
        float y=max(deck+.004+.004*c,h+move*.066*sin(2.*spin));
        x+=move*(.42*sin(spin*.56)+.31*sin(.93*uTime+9.*a));
        z+=move*(.57*cos(spin*.38)+.35*sin(.7*uTime+6.*b));
        vec3 centre=vec3(x,y,z);
        vec3 viewer=cameraPosition-centre;
        float dist=length(viewer);
        float yaw=36.*a+fly*(1.7*sin(spin*.37)+1.6*age);
        float tumble=fly*(spin+1.12*sin(1.97*spin));
        float roll=fly*(.92*cos(spin*.81)+.3*sin(spin*.58));
        vec3 tang=vec3(cos(yaw),0.,sin(yaw));
        vec3 lng=vec3(sin(yaw)*cos(tumble),sin(tumble),-cos(yaw)*cos(tumble));
        vec3 n=cross(tang,lng);
        vec3 width=tang*cos(roll)+n*sin(roll);
        n=cross(width,lng);
        float lengthM=.049+.048*c;
        float widthM=.019+.019*d;
        float curve=fly*(.28*sin(spin*.8)+.16);
        vec3 local=position.x*widthM*width+position.y*lengthM*lng;
        local+=n*curve*lengthM*position.y*position.y;
        float life=(aFoil.w==2.)?1.:(1.-smoothstep(22.,32.,age));
        local*=life*mix(.72,1.,fly)*smoothstep(.10,.42,dist);
        // Subpixel foils remain readable even when across the room.
        local*=1.+.51*smoothstep(8.,23.,dist)*fly;
        gl_Position=projectionMatrix*viewMatrix*vec4(centre+local,1.);

        vec3 coated=vec3(.87,.89,.95);
        if(e<.27) coated=vec3(1.,.61,.17);
        else if(e<.39) coated=vec3(.89,.065,.073);
        else if(e<.44) coated=vec3(.095,.58,.84);
        vec3 key=normalize(vec3(2.,7.,-12.)-centre);
        vec3 side=normalize(vec3(-6.,6.,-1.)-centre);
        n=normalize(n-lng*curve*position.y*1.6);
        vec3 ref=reflect(-normalize(viewer),n);
        float sparkle=pow(max(0.,dot(key,ref)),22.)+pow(max(0.,dot(side,ref)),18.);
        float bright=.23+.60*abs(dot(key,n));
        float wash=.5+.5*cos(x*.62+z*.4-uTime*1.14);
        vec3 ink=mix(uColor,uSecondary,wash);
        vec3 lamp=vec3(.47,.47,.57)+ink*.86;
        vec3 lit=lamp*bright*(.62+.37*uBeat+.64*wash);
        lit+=sparkle*(vec3(3.2)+2.*ink)*(1.+uBeat);
        float fog=exp(-.00112*dist*dist);
        vFoil=coated*(vec3(.048)+lit*uEnergy)*(.135+.865*fly)*fog;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vFoil;
      void main(){gl_FragColor=vec4(vFoil,1.);}
    `,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Airborne foil and paper'
  mesh.frustumCulled = false
  scene.add(mesh)
  const rng = generator(8100)
  for (let i = 0; i < litter; i++) foil.setXYZW(i, 0, rng(), rng(), 2)
  for (let i = 0; i < drift; i++) foil.setXYZW(litter + i, -99, rng(), rng(), 0)
  geo.instanceCount = litter + drift
  let index = 0,
    ambient = 0,
    debt = 0,
    start = true
  function trigger() {
    for (let j = 0; j < burst; j++) {
      const i = litter + drift + index
      foil.setXYZW(i, uniforms.uTime.value + rng() * 0.48, rng(), rng(), j % 2 ? 1 : -1)
      index = (index + 1) % capacity
      geo.instanceCount = Math.max(geo.instanceCount, i + 1)
    }
    foil.needsUpdate = true
  }
  function step(dt, state) {
    // Leave spent pieces down when the lighting operator disables auto play.
    if (!state.auto || state.energy < 0.03) return
    if (start) {
      start = false
      for (let j = 0; j < drift; j++) {
        foil.setXYZW(litter + j, uniforms.uTime.value - 14 * rng(), rng(), rng(), 0)
      }
      foil.needsUpdate = true
    }
    debt += dt * 58
    while (debt >= 1) {
      debt--
      foil.setXYZW(litter + ambient, uniforms.uTime.value, rng(), rng(), 0)
      foil.needsUpdate = true
      ambient = (ambient + 1) % drift
    }
  }
  // A closed, swept floor has neither litter nor remnants of the last cue.
  function clear() {
    mesh.visible = false
    index = ambient = debt = geo.instanceCount = 0
    start = true
  }
  function reopen() {
    mesh.visible = true
    geo.instanceCount = litter + drift
    for (let j = 0; j < drift; j++) foil.setX(litter + j, -99)
    foil.needsUpdate = true
  }
  return { step, trigger, clear, reopen }
}

function motes(scene, uniforms) {
  const rng = generator(702)
  const n = 3900
  const g = new T.BufferGeometry()
  const p = new T.BufferAttribute(new Float32Array(n * 3), 3)
  const s = new T.BufferAttribute(new Float32Array(n * 2), 2)
  for (let i = 0; i < n; i++) {
    p.setXYZ(i, 18 * rng() - 9, 0.18 + 7.9 * rng(), 29 * rng() - 14)
    s.setXY(i, rng(), rng())
  }
  g.setAttribute('position', p)
  g.setAttribute('aDust', s)
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader:
      showUniforms +
      /* glsl */ `
      attribute vec2 aDust;
      varying vec3 vGlow;
      void main(){
        float a=aDust.x, b=aDust.y;
        float phase=uTime*(.26+.42*b)+a*214.;
        vec3 p=position+vec3(.58*sin(phase),.38*cos(.661*phase),.43*cos(phase*.72));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float d=max(.25,-mv.z);
        float ray=.5+.5*cos(p.z*.72+p.x+uTime*.78);
        float spec=pow(max(0.,cos(phase*4.1)),22.);
        vec3 c=mix(uColor,uSecondary,a)*.72+.28;
        float illum=.03+ray*ray*(.16+spec*1.37);
        float attenuation=exp(-.004*d*d)*smoothstep(.1,1.,d);
        gl_PointSize=clamp((5.+15.*b)/d,1.,7.);
        vGlow=(.02+uEnergy*c*illum)*attenuation*(.23+b*b);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vGlow;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        float body=exp(-22.*r)+.14*max(0.,1.-r*4.);
        gl_FragColor=vec4(vGlow,body);
      }
    `,
  })
  const points = new T.Points(g, mat)
  points.name = 'Airborne dust'
  points.renderOrder = 9
  scene.add(points)
}

export function createEffects(scene) {
  const uniforms = {
    uTime: { value: 0 },
    uBeat: { value: 0 },
    uEnergy: { value: 1 },
    uColor: { value: new T.Color() },
    uSecondary: { value: new T.Color() },
  }
  practicals(scene)
  motes(scene, uniforms)
  let age=100, closed=false
  const plume = plumeSystem(scene, uniforms)
  const foil = foilSystem(scene, uniforms)
  return {
    co2(){ if (!closed) { age=0; plume.trigger() } },
    confetti(){ if (!closed) foil.trigger() },
    update(t, dt, state) {
      if (state.closed) {
        if (!closed) {
          closed = true
          plume.clear()
          foil.clear()
          state.co2Age = age = 100
          uniforms.uEnergy.value = 0
        }
        uniforms.uTime.value = t
        return
      }
      if (closed) {
        closed = false
        foil.reopen()
      }
      uniforms.uTime.value = t
      uniforms.uBeat.value = state.beat
      uniforms.uEnergy.value = state.energy
      uniforms.uColor.value.copy(state.color)
      uniforms.uSecondary.value.copy(state.secondary)
      age+=dt
      state.co2Age=age
      plume.step(dt, state.camera)
      foil.step(dt, state)
    },
  }
}
