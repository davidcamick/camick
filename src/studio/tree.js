import * as T from 'three'

const { sin, cos, PI } = Math
const V = (x, y, z) => new T.Vector3(x, y, z)
const up = V(0, 1, 0)
const tau = PI * 2

function randomSequence(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Small seamless fields of mineral deposits, pores and bark fissures. The
// red channel doubles as relief, with a separate physical scale per material.
const surfaces = new Map()
function surface(wood) {
  if (surfaces.has(wood)) return surfaces.get(wood)
  const n = 256, random = randomSequence(241)
  const noise = Float32Array.from({ length: n * n }, () => random() - .5)
  const sample = (x, y, w, h) => {
    const v = y * h, u = x * w
    const i = Math.floor(u), j = Math.floor(v)
    const a = u - i, b = v - j
    const left = i & (w - 1), right = (i + 1) & (w - 1)
    const top = (j & (h - 1)) * n, bottom = ((j + 1) & (h - 1)) * n
    return (1 - b) * ((1 - a) * noise[top + left] + a * noise[top + right]) +
      b * ((1 - a) * noise[bottom + left] + a * noise[bottom + right])
  }
  const pixels = new Uint8Array(n * n * 4)
  for (let k = 0; k < n * n; k++) {
    const x = k % n / n, y = (k / n | 0) / n
    const streak = wood
      ? sample(x + .037 * sample(x, y, 8, 4), y, 64, 8)
      : sample(x, y + .03 * sample(x, y, 4, 4), 8, 64)
    const p = sample(x, y, 128, wood ? 32 : 128)
    const low = sample(x, y, 4, 4) * .5 + sample(x, y, 16, 16) * .5
    const pores = Math.max(0, p + streak * .27 - (wood ? .05 : .29))
    const tone = (wood ? 176 + 138 * streak : 211 + 23 * streak) +
      low * 47 + p * 33 + noise[k] * 30 - pores * (wood ? 157 : 475)
    const c = Math.min(255, Math.max(10, tone))
    pixels[k * 4] = pixels[k * 4 + 1] = pixels[k * 4 + 2] = c
    pixels[k * 4 + 3] = 255
  }
  const tex = new T.DataTexture(pixels, n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.anisotropy = 2
  tex.needsUpdate = true
  surfaces.set(wood, tex)
  return tex
}

// Emit directly into one indexed mesh per material, including every twig.
function batch() {
  const xyz = [], rgb = [], uv = [], faces = [], seams = []
  function vertex(point, color, shade, u = 0, v = 0) {
    xyz.push(point.x, point.y, point.z)
    rgb.push(color.r * shade, color.g * shade, color.b * shade)
    uv.push(u, v)
  }
  function ring(n, connect, add) {
    const first = xyz.length / 3
    for (let j = 0; j <= n; j++) {
      add(j / n)
      if (j === n || !connect) continue
      const c = first + j, a = c - n - 1
      faces.push(a, c, a + 1, a + 1, c, c + 1)
    }
    seams.push(first, first + n)
  }
  function mesh(name, material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    if (material.map) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(faces)
    g.computeVertexNormals()
    const normals = g.getAttribute('normal'), a = V(), b = V()
    for (let j = 0; j < seams.length; j += 2) {
      a.fromBufferAttribute(normals, seams[j]).add(b.fromBufferAttribute(normals, seams[j+1])).normalize()
      normals.setXYZ(seams[j], a.x, a.y, a.z)
      normals.setXYZ(seams[j+1], a.x, a.y, a.z)
    }
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, ...material }))
    m.name = name
    m.castShadow = m.receiveShadow = true
    return m
  }
  return { vertex, ring, mesh, faces, count: () => xyz.length / 3 }
}

function planter(random, stone, earth) {
  const travertine = new T.Color(0xc1b39d), dirt = new T.Color(0x615043)
  // Recessed foot, rounded shoulder and the shaded inner edge of a thick lip.
  const profile = [
    [.316,0,.16],[.325,.006,.22],[.325,.026,.28],[.351,.027,.42],
    [.365,.038,.65],[.37,.056,.83],[.407,.483,.99],[.41,.517,1],
    [.408,.531,1],[.401,.536,1],[.367,.536,.91],[.36,.529,.83],[.354,.442,.28]
  ]
  profile.forEach(([r,y,k],j) => stone.ring(80, j, u => {
    const a = tau * u
    stone.vertex(V(r*cos(a), y, r*sin(a)), travertine, k*(.97+.06*random()), u*4, y*1.6)
  }))
  for (let j=0;j<6;j++) earth.ring(48,j,u=>{
    const a=tau*u, r=.359-.063*j
    earth.vertex(V(cos(a)*r, .469+j*.004+sin(a*19)*.004, sin(a)*r), dirt, j===0?.32:.56+.44*random())
  })
  for (let i=0;i<134;i++) {
    const a=random()*tau, r=.095+.245*Math.sqrt(random())
    const center=V(cos(a)*r,.473+.023*(1-r/.36),sin(a)*r)
    const size=.005+.012*random(), shade=.48+1.65*random()
    for (let j=0;j<3;j++) earth.ring(4,j,u=>{
      const angle=tau*u+a, radius=size*[.8,1,.075][j]
      earth.vertex(V(center.x+cos(angle)*radius,center.y+size*(j-1)*.59,center.z+sin(angle)*radius*.8),
        dirt, shade*(.56+.2*j))
    })
  }
}

export function tree(seed=1) {
  const random=randomSequence(seed)
  const variation=n=>(2*random()-1)*n
  const group=new T.Group()
  group.name='Olive / travertine'
  const wood=batch(), stone=batch(), earth=batch(), leaves=batch()
  planter(random,stone,earth)

  const bark=new T.Color(0x806248), twigs=new T.Color(0x8c794c)
  function branch(points, radii, sides) {
    const secondary=sides<7
    const base=secondary?twigs:bark
    const phase=random()*tau
    const axis=V(), cross=V(), along=V(1,0,0), point=V()
    let len=0
    for(let i=0;i<points.length;i++){
      if (i) len+=points[i].distanceTo(points[i-1])
      axis.subVectors(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]).normalize()
      along.addScaledVector(axis,-along.dot(axis)).normalize()
      cross.crossVectors(along,axis)
      wood.ring(sides,i,u=>{
        const angle=u*tau, a=angle+phase+len*1.34
        const flute=secondary?0:sin(a*3)*.1+sin(a*5+len*4)*.086+sin(a*9)*.067
        const r=radii[i]*(1+flute)
        point.copy(points[i]).addScaledVector(along,cos(angle)*r).addScaledVector(cross,sin(angle)*r)
        const shade=(.9+flute*1.4)*(.94+random()*.1)
        wood.vertex(point,base,shade,u*(sides>15?2:1),len*2.73+phase)
      })
    }
  }

  // Splayed buttress roots run into the crown of a twisted, bifurcated trunk.
  for(let i=0;i<7;i++){
    const a=i*tau/7, r=.16+random()*.14
    branch([V(.015,.611,0),V(.072*cos(a),.513,.072*sin(a)),
      V(r*.59*cos(a+.16),.495,r*.59*sin(a+.16)),V(r*cos(a),.46,r*sin(a))],
      [.025,.035,.019,.006],7)
  }
  const trunk=[
    V(0,.436,0),V(0,.492,0),V(.012,.563,.005),V(.027,.686,.007),
    V(.018,.774,.017),V(-.035,.923,.026),V(-.062,1.013,.051),
    V(-.059,1.116,.056),V(-.018,1.264,.018),V(.039,1.393,-.018),
    V(.068,1.54,-.031),V(.057,1.697,-.054),V(-.022,1.885,-.104),
    V(-.057,2.036,-.093),V(-.044,2.186,-.039),V(.024,2.29,.019),
    V(.066,2.43,.064)
  ]
  branch(trunk,[.115,.106,.081,.069,.063,.06,.064,.071,.057,.043,.037,.042,.034,.026,.027,.022,.016],24)

  const greens=[0x545c2d,0x697540,0x50592c,0x626c39,0x777e49,0x89945d,0x98a06d].map(c=>new T.Color(c))
  // Each opposite pair is turned roughly 90 degrees from the previous pair.
  // Real folded blades make the silhouette work even in grazing sunlight.
  const tangent=V(), lateral=V(), normal=V(), q=V()
  function blade(base, direction, vigor, tint) {
    const length=(.058+random()*.05)*vigor
    const width=length*(.094+random()*.048), sag=length*(.08+random()*.38)
    tangent.copy(direction).normalize()
    lateral.crossVectors(up,tangent).normalize().applyAxisAngle(tangent,variation(.79))
    normal.crossVectors(tangent,lateral)
    const offset=leaves.count()
    leaves.vertex(base,tint,.55)
    for(let j=0;j<2;j++){
      const t=j?.69:.32
      for(let k=-1;k<=1;k++){
        q.copy(base).addScaledVector(tangent,t*length).addScaledVector(lateral,k*width*(j?.91:1))
        q.addScaledVector(normal,(Math.abs(k)*.19+k*(j?.18:0))*width)
        q.y-=sag*t*t
        leaves.vertex(q,tint,k===0?1.19:j?.96:.82)
      }
    }
    q.copy(base).addScaledVector(tangent,length)
    q.y-=sag
    leaves.vertex(q,tint,1.08)
    const i=offset
    leaves.faces.push(i,i+1,i+2,i,i+2,i+3, i+1,i+4,i+5,i+1,i+5,i+2,
      i+2,i+5,i+6,i+2,i+6,i+3, i+4,i+7,i+5,i+5,i+7,i+6)
  }
  function shoot(start,heading) {
    const reach=.215+random()*.157
    const droop=.047+random()*.108
    const nodes=6+Math.floor(random()*4)
    const growth=heading.clone().normalize()
    const side=V().crossVectors(up,growth).normalize()
    const curve=variation(.04)
    function at(t) {
      const p=start.clone().addScaledVector(growth,reach*t).addScaledVector(side,sin(t*PI)*curve)
      p.y+=.083*t-droop*t*t
      return p
    }
    branch([start,at(.33),at(.66),at(1)],[.0028,.002,.0013,.0004],3)
    let angle=tau*random()
    const vigor=.78+random()*.39
    for(let i=1;i<=nodes;i++){
      const t=(i+variation(.15))/(nodes+.2)
      const base=at(t)
      angle+=PI*.5+variation(.31)
      for(const s of [-1,1]){
        const dir=side.clone().applyAxisAngle(growth,angle).multiplyScalar(s*.72)
        dir.addScaledVector(growth,.56+.29*t)
        dir.y+=.24+variation(.36)
        const tint=greens[Math.floor(random()*4)+(t>.78?3:0)]
        blade(base,dir,vigor*(1.14-.36*t),tint)
      }
    }
  }

  // Scaffold limbs have deliberately uneven spacing. Shorter, older side
  // growth bends down. Saplings at the leader keep reaching for the light.
  const limbs=[
    [7,[-.216,1.354,.166],[-.464,1.49,.092],[-.633,1.868,.034],-.11],
    [8,[.072,1.459,.254],[.117,1.74,.411],[.23,1.873,.65],-.2],
    [10,[.265,1.668,-.096],[.482,1.76,-.051],[.68,2.062,-.112],.05],
    [11,[-.084,1.889,-.283],[-.028,2.07,-.424],[.108,2.179,-.661],.04],
    [12,[-.224,2.061,.097],[-.298,2.301,.242],[-.443,2.355,.456],.16],
    [13,[-.26,2.155,-.176],[-.435,2.36,-.267],[-.575,2.511,-.339],.28],
    [14,[.157,2.283,-.165],[.32,2.418,-.213],[.473,2.52,-.376],.39],
    [15,[.117,2.418,.151],[.291,2.517,.23],[.398,2.631,.324],.24],
    [16,[.035,2.549,.036],[-.072,2.695,-.018],[-.142,2.772,.011],.72]
  ]
  for (const [joint,m1,m2,end,lift] of limbs) {
    const path=[trunk[joint],V(...m1),V(...m2),V(...end)]
    const r=.035-(joint-7)*.0026
    const base = path[0].clone().lerp(path[1],.19)
    base.y+=.037
    branch([path[0],base,...path.slice(1)],[r*1.26,r,r*.84,r*.58,.003],10)
    const theta=Math.atan2(end[2],end[0])
    const outward=(angle,elev)=>V(cos(angle),elev,sin(angle)).normalize()
    for(let i=0;i<4;i++){
      const a=theta+(i-1.5)*.91+variation(.46)
      const origin=path[2].clone().lerp(path[3],.25*i+random()*.23)
      const heading=outward(a,lift+.24+variation(.73))
      const mid=origin.clone().addScaledVector(heading,.129)
      mid.y+=.045
      const endpoint=origin.clone().addScaledVector(heading,.205+random()*.135)
      branch([origin,mid,endpoint],[.009,.006,.0036],6)
      for(let j=0;j<3;j++){
        const b=a+(j-1)*1.19+variation(.44)
        const k=lift+variation(.68)
        const from=mid.clone().lerp(endpoint,.38*j+random()*.2)
        const tip=from.clone().addScaledVector(outward(b,k),.124+random()*.095)
        branch([from,tip],[.0046,.0024],5)
        for(let n=0;n<3;n++) {
          const shootStart=from.clone().lerp(tip,.4*n+random()*.19)
          shoot(shootStart,outward(b+(n-1)*1.32+variation(.46),k+variation(.89)))
        }
      }
    }
  }
  const rockMap=surface(false), barkMap=surface(true)
  group.add(stone.mesh('Cast stone',{map:rockMap,bumpMap:rockMap,bumpScale:.0038,roughness:.78}),
    earth.mesh('Soil',{roughness:1}),
    wood.mesh('Olea / wood',{map:barkMap,bumpMap:barkMap,bumpScale:.0024,roughness:.93}),
    leaves.mesh('Olea / blades',{roughness:.61,side:T.DoubleSide}))
  group.rotation.y=(seed-1)*2.39996
  return group
}
