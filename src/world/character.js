import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const { sin, cos, PI, sqrt, acos, atan2 } = Math
const TAU = 2 * PI
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b)
const mix = THREE.MathUtils.lerp
const vector = (x, y, z) => new THREE.Vector3(x, y, z)

// Geometry is authored in cm, in a shared neutral pose. All details, including the
// camera and its strap, use the same palette and skeleton for one draw per frame.
function model() {
  const bones = [], anchors = [], positions = [], colors = [], indices = [], joints = [], weights = []
  function joint(parent, x, y, z) {
    const bone = new THREE.Bone()
    const anchor = vector(x, y, z).multiplyScalar(.01)
    bone.position.copy(anchor)
    if (parent != null) {
      bones[parent].add(bone)
      bone.position.sub(anchors[parent])
    }
    bones.push(bone)
    anchors.push(anchor)
    return bones.length - 1
  }
  function vertex(x, y, z, color, value, skin) {
    positions.push(x, y, z)
    colors.push(color.r * value, color.g * value, color.b * value)
    const [a, b = 0, weight = 0] = typeof skin === 'number' ? [skin] : skin(y)
    joints.push(a, b, 0, 0)
    weights.push(1 - weight, weight, 0, 0)
  }

  // Each cross-section specifies height, two radii, center offsets and occlusion.
  // Slightly skew the rings of cloth to keep creases from running straight across.
  function loft(skin, hex, rows, n = 14, cloth = 0, shape) {
    const color = new THREE.Color(hex)
    const base = positions.length / 3
    rows.forEach(([y, w, d, x = 0, z = 0, value = 1], i) => {
      for (let j = 0; j < n; j++) {
        const a = TAU * j / n
        const fold = cloth * (.51 * sin(5 * a + y * .11) + .22 * cos(8 * a - y * .21) + .27 * sin(2 * a + y * .47))
        const tilt = cloth * (sin(a + y * .09) + .44 * cos(3 * a + y * .15))
        const p = [x + (w + fold) * sin(a), y + tilt, z + (d + fold) * cos(a)]
        if (shape) shape(p, a, i)
        vertex(...p, color, value * (1 + fold * .15), skin)
        if (i) {
          const l = base + (i - 1) * n + j
          const r = base + (i - 1) * n + (j + 1) % n
          indices.push(l, r, l + n, r, r + n, l + n)
        }
      }
    })
    const end = base + (rows.length - 1) * n
    for (let i = 1; i < n - 1; i++) {
      indices.push(base, base + i + 1, base + i, end, end + i, end + i + 1)
    }
  }
  function part(skin, hex, g) {
    const base = positions.length / 3
    const color = new THREE.Color(hex)
    const { position } = g.attributes
    for (let i = 0; i < position.count; i++) {
      vertex(position.getX(i), position.getY(i), position.getZ(i), color, 1, skin)
    }
    for (let i = 0; i < (g.index?.count ?? position.count); i++) indices.push(base + (g.index?.getX(i) ?? i))
    g.dispose()
  }
  const oval = (skin, hex, x, y, z, w, h, d) =>
    part(skin, hex, new THREE.SphereGeometry(1, 9, 6).scale(w, h, d).translate(x, y, z))
  function block(skin, hex, x, y, z, w, h, d, round = .4, rx = 0, ry = 0) {
    const g = round ? new RoundedBoxGeometry(w, h, d, 1, round) : new THREE.BoxGeometry(w, h, d)
    part(skin, hex, g.rotateX(rx).rotateY(ry).translate(x, y, z))
  }
  function line(skin, hex, points, radius, sides = 5) {
    const path = new THREE.CatmullRomCurve3(points.map(p => vector(...p)))
    part(skin, hex, new THREE.TubeGeometry(path, points.length * 2, radius, sides))
  }

  function finish() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4))
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
    geo.setIndex(indices)
    geo.scale(.01, .01, .01)
    geo.computeVertexNormals()
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .06 })
    mat.onBeforeCompile = shader => {
      // A narrow warm backscatter on grazing fabric, strongest on the sunward side.
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float edge = pow(1.0 - saturate(dot(normal, geometryViewDir)), 3.5);
        outgoingLight += vec3(0.45,0.19,0.065) * edge * saturate(0.55 + 0.32 * normal.x + 0.35 * normal.y);
        #include <opaque_fragment>
      `)
    }
    const mesh = new THREE.SkinnedMesh(geo, mat)
    mesh.add(bones[0])
    mesh.bind(new THREE.Skeleton(bones))
    mesh.frustumCulled = false
    mesh.castShadow = true
    return mesh
  }
  return { joint, bones, loft, oval, block, line, finish }
}

const charcoal = 0x26272b, knit = 0x1b1d21, canvas = 0x373738, hem = 0x202024, skin = 0xb77552
const blend = (a, b, bottom, top) => y => [a, b, smooth(bottom, top, y)]

function hoodie({ loft, line, oval }, hips, chest, head) {
  loft(blend(chest, head, 151, 156), 0x925638, [[147, 7, 6], [152, 5.8, 6], [160, 5.6, 5.8, 0, -1]])
  loft(blend(hips, chest, 95, 122), charcoal, [
    [89, 18.8, 13, 0, .5, .42], [90, 19.5, 13.4, 0, .5, .64], [94, 19.3, 13, 0, .5, .58],
    [95, 21.3, 14, 0, .6, .75], [97, 21.7, 14.9, 0, .6], [99, 21.6, 14.6], [101, 21, 13.9, 0, 0, .76],
    [103, 21.1, 14.4, 0, 0], [108, 20.1, 13.5], [112, 19.8, 13.2, 0, .6, .8],
    [119, 20.8, 14, 0, 1], [130, 22.7, 15.5, 0, 1.1], [139, 23.1, 15, 0, 1],
    [145, 22.6, 12.7, 0, .7], [149, 21.4, 11, 0, .6], [153, 12.3, 9.3, 0, .6, .5], [155, 8.6, 8.3, 0, .5, .4]
  ], 26, 1.05)
  // Hood pooling against the shoulder blades and turned collar.
  loft(chest, knit, [
    [128, 3.4, 1.7, 0, 16.4, .4], [130, 8, 3, 0, 16.3, .67], [133, 12, 4.1, 0, 15.3],
    [140, 15, 5.1, 0, 13.9], [143, 15.7, 6.7, 0, 11.8, .72], [147, 16.3, 8.9, 0, 10],
    [151, 14, 10, 0, 6.4], [154, 11, 9, 0, 3.4, .73], [156, 9.5, 8, 0, 3, .64]
  ], 20, .66)
  line(chest, 0x303136, [[0,129,18], [.3,134,19.7], [-.2,140,19.1], [0,147,19], [0,154,12]], .24)
  for (const s of [-1, 1]) {
    line(chest, charcoal, [[s*7,155,6],[s*10,153,1],[s*9,151,-7],[s*3,146,-12],[0,145,-12]], 2.8, 8)
    line(chest, 0x464644, [[s*4,147,-13.3], [s*5,140,-13.55], [s*5.2,133+s,-14]], .29)
    oval(chest, 0x777572, s*5.2, 133+s, -14, .34, .91, .34)
  }
}

function portrait({ loft, line, oval }, head) {
  loft(head, skin, [
    [157.7, 2.9, 3.1, 0,-7.6,.8], [159, 5.2, 6.7, 0,-4.95], [161, 7.1, 8.4, 0,-3.6],
    [164, 7.7, 9.3, 0,-2.2], [166, 7.8, 9.6, 0,-1.7], [168, 7.6, 9.4, 0,-1.5,.76],
    [169, 7.9, 9.9, 0,-1.6], [175, 7.5, 9, 0,-1.2], [179, 4.9, 5]
  ], 20)
  loft(head, 0xb87552, [[162.8, 1.7, 1, 0,-11.5], [164, 1.2, 2.1, 0,-11.6], [169, .65, 1, 0,-10.6]], 9)
  line(head, 0x673a32, [[-2,161,-11.65], [0,160.8,-12.1], [2,161,-11.65]], .17)
  for (const s of [-1, 1]) {
    oval(head, skin, s*7.8, 165.8, -.2, 1.13, 2.93, 1.8)
    oval(head, 0x7c422e, s*8.52, 166, -.54, .42, 1.67, 1.15)
    oval(head, 0x392722, s*3.25, 167.2, -10.35, 1.14, .4, .53)
    line(head, 0x402922, [[s*1.7,168.6,-11.2], [s*3.5,168.9,-10.72], [s*5.4,168.45,-8.9]], .44)
  }
  loft(head, 0x302320, [
    [161.2, 6, 4.8, 0, 2.9], [164, 7.5, 6, 0, 2.5], [167, 8.3, 8.2, 0, 1],
    [171, 8.7, 10.3, 0,-.6], [174, 9, 11.3, 0,-1.2], [178, 8, 10, 0,-1.3], [181.8, 4.7, 6, 0,-1.5]
  ], 20, .32, (p, a, i) => {
    if (i < 4) p[1] += (4 - i) * (1 - cos(a)) * 1.46 - Math.max(cos(a), 0) * (4-i) * .15
    if (i < 2) p[2] -= Math.max(cos(a), 0) * (2-i)*.73
  })
  // Irregular clumps break up the silhouette of the hair against the sky.
  for (let i = 0; i < 31; i++) {
    const t = (i + .6) / 31
    const a = i * 2.4
    const r = sqrt(1 - t * t)
    oval(head, i % 3 ? 0x261c19 : 0x352421, sin(a)*7.6*r, 173+7.1*t+sin(11*i)*.58,
      cos(a)*9.5*r-1.5, 2.1+.6*sin(i), 2.7, 2.6+.6*cos(i))
  }
}

function arm({ loft, oval, line }, s, shoulder, elbow, wrist) {
  const grip = s === 1
  loft(y => y < 104 ? blend(wrist, elbow, 90, 96)(y) : blend(elbow, shoulder, 108, 123)(y), charcoal, [
    [89,4,4.4,33*s,-2,.46], [90,4.4,4.7,33*s,-2,.66], [94,4.6,5.2,33*s,-1.2,.6],
    [95,6.3,6.6,32.5*s,-1.2,.73], [97,7,7.3,32.3*s,-1], [99,6.5,7.2,32*s,-.4],
    [101,6.3,6.6,31.6*s,0,.64], [103,6.5,7.4,31.6*s,.4], [109,7.3,8,30.4*s,1.3],
    [114,7.5,8.5,29*s,2], [116,7,8.1,28.8*s,1.7,.74], [120,7.6,9,28*s,1.2],
    [130,8.3,9.2,26.2*s,.3], [139,8.8,10.5,23.8*s], [144,8.4,10.1,22*s],
    [148,7.4,8.4,20*s], [150,5,5.8,18*s], [151,1.4,2.2,16*s]
  ], 15, .68)
  oval(wrist, skin, s*33, 87.1,-2, 2.96,5.56,4.15)
  for (let j = 0; j < 4; j++) {
    const z = .85 - 1.84*j
    const y = (grip ? 81.9 : 76.2) + (j - 2)**2 * .52
    line(wrist, skin, [[s*34,86,z],[s*34,y+2,z-.1],[s*(grip ? 30 : 32),y,z+.26]], .92)
  }
  line(wrist, skin, [[s*32,89,-4],[s*30.2,86.8,-6.6],[s*30,83,-6.9]], 1.22)
}

function trousers({ loft, block }, s, thigh, shin) {
  const x = s * 10.1
  loft(blend(shin, thigh, 45, 58), canvas, [
    [10.4,5.7,6.3,x,0,.46], [12,6.2,7,x,0,.67], [14,6.2,7.2,x], [15,7.4,8.8,x,.4],
    [18,7.1,8.7,x,0,.77], [20,6.5,7.8,x,-.2,.84], [23,7.2,8.6,x,.5], [28,7,8.2,x,.9],
    [36,7.9,9.2,x,1.7], [44,7.8,8.4,x,.8], [47,8.2,9.6,x,.2], [49,8.4,9,x,0,.61],
    [52,8.7,9.4,x,-.1], [57,8.7,9.7,x], [68,9.4,11,x], [78,10.1,12.4,x,.9],
    [87,10.8,12.9,x,1,.72], [94,10.1,12.6,x,0,.41], [97,9.1,11.5,x,0,.31]
  ], 16, .75)
  block(thigh, 0x2c2c2e, s*18.3, 67, 1.2, 4.55, 17, 14.6, 1.4, .04, .07*s)
  block(thigh, 0x404040, s*18.7, 73, 1.1, 4.86, 5.8, 15, .7, .04, .07*s)
  block(thigh, hem, s*21, 71.4, 4, 1.16, 2.8, 2, .22)
}

function trainer({ loft, block, line }, s, foot) {
  const x = s * 10.1
  loft(foot, 0xaca695, [
    [0,5.8,14.4,x,-5,.38], [.9,6.7,15.2,x,-5,.82], [2.7,6.9,15.2,x,-5],
    [3.1,6.85,15.1,x,-5,.68], [4.2,6.63,14.9,x,-5]
  ], 18, 0, p => { p[1] += Math.max(0, -p[2]-12)**2 * .027 })
  loft(foot, 0x474342, [[3,6.5,14.3,x,-5],[6.7,6.3,14.3,x,-5],[8.2,6.1,11.4,x,-2.8],
    [12.8,5.7,7.5,x,.6],[14.3,5.65,7.2,x,.3]], 16)
  block(foot, 0x807561, x, 7, 8.4, 7.8, 5.1, 2, .84, -.16)
  block(foot, 0xc4bda6, x, 9.2, 8.75, 2.1, 6.7, .87, .34, -.16)
  for (let i = 0; i < 3; i++) {
    line(foot, 0xb0a791, [[x-3.9,7.9+i,-12.8+i*2],[x,9+i,-12.3+i*2],[x+3.9,8+i,-12+i*2]], .31)
  }
}

function cameraRig({ block, loft, line, oval }, rig, strap) {
  const shell = 0x151619, metal = 0x353739, ring = 0x555251
  block(rig, shell, 33,71,-2, 19,13.5,9,1.55)
  block(rig, metal, 33,64,-2, 21,1.8,10,.3)
  block(rig, metal, 30,78,-2, 9,3.6,8,1.21)
  block(rig, metal, 40.2,71,.7, 5,12.8,7.1,1)
  block(rig, shell, 33,84,-2, 3,2.7,16,1)
  for (const s of [-1,1]) {
    block(rig, metal, 33,80,-2+6*s, 2,9,1.7,.26)
    block(rig, metal, 33+10*s,71,-2, 1.1,14,8,.2)
    oval(rig, ring, 33+10.56*s,75,-2, .9,.98,.98)
  }
  // The lens points back over the right hip, so its front glass reads from behind.
  const barrel = [
    [1,5.7,1], [3.6,5.8,.75], [4,5.65,2.1], [5,5.9,2], [5.8,6.2,.8],
    [8,6.1,.62], [8.45,6.5,2], [12,6.4,1.05], [12.6,6,1.1], [16,6,1.1],
    [16.25,6.55,2], [20,6.48,.8], [21.2,6.54,1.3], [21.3,7.2,.7],
    [25,7.6,1.7], [25,7.12,.71], [21,6.5,.41], [21.1,5.83,.2]
  ]
  const pointLens = p => { const y = p[1]; p[1] = 71 - p[2]; p[2] = y }
  loft(rig, metal, barrel.map(([z,r,v]) => [z,r,r,31.9,0,v]), 18, 0, pointLens)
  loft(rig, 0xa23b24, [[15,6.22,6.22,31.9], [15.72,6.22,6.22,31.9]], 18, 0, pointLens)
  oval(rig, 0x142332, 31.9,71,21.33, 5.91,5.91,1.1)
  oval(rig, 0x536783, 33.7,72.44,22.27, 1.27,.76,.13)
  block(rig, 0x901f16, 40.7,77,4.3, 1.5,.72,.86,.22)
  line(blend(strap, rig, 56, 71), 0x242326,
    [[22,75,-3], [21,64,-2.4], [23,49,3], [30,39,2.4], [39,41,-1], [46,56,1], [44,75,-2]], .82, 6)
}

const femur = .447, tibia = .421, ankle = .095, hip = femur + tibia + ankle

// Drive each ankle along a planted interval followed by a swing. The planted
// interval covers speed * elapsed time in local space to keep the sole still.
function step(leg, phase, stride, motion, run) {
  const t = (phase + (leg.side < 0 ? .5 : 0)) % 1
  const stance = mix(.546, .332, run)
  const swing = clamp((t - stance) / (1 - stance))
  const u = clamp(t / stance)
  const reach = stride * stance * .5
  const toe = sin(PI * swing)
  const pitch = .18 * (1 - smooth(0,.2,u)) - .49 * smooth(.58,1,u)
              + .67 * smooth(.16,.9,swing) - toe * (.45 + .55 * run)
  leg.pitch = mix(0, pitch, motion)
  leg.z = mix(.053 * leg.side, reach * (2 * u - .87 - 2 * smooth(.03,1,swing)) +
    (.017 + run*.075) * sin(TAU * swing) * (1 - swing), motion)
  leg.y = ankle + motion * (Math.max(-.166 * pitch, .078 * pitch) +
    toe * (.066 + .15*run) * (1 - swing))
  leg.ceiling = leg.y + sqrt((femur + tibia - .003)**2 - leg.z**2)
}

export function createCharacter() {
  const m = model()
  const hips = m.joint(null, 0, hip * 100, 0)
  const chest = m.joint(hips, 0, 104, 0)
  const head = m.joint(chest, 0, 153, 0)
  hoodie(m, hips, chest, head)
  portrait(m, head)
  m.loft(hips, 0x242426, [
    [81.2,6.9,5.7,0,1.2,.42], [86.5,15.6,11.5,0,1,.61],
    [93,18.6,13,0,.8,.83], [96,17.8,12.9,0,.7,.31]
  ], 19)
  const legs = [-1, 1].map(side => {
    const x = side * 10.1
    const thigh = m.joint(hips, x, hip * 100, 0)
    const shin = m.joint(thigh, x, (ankle + tibia) * 100, 0)
    const foot = m.joint(shin, x, ankle * 100, 0)
    const shoulder = m.joint(chest, side * 22, 145, 0)
    const elbow = m.joint(shoulder, side * 29, 115, 2)
    const wrist = m.joint(elbow, side * 33, 91, -2)
    arm(m, side, shoulder, elbow, wrist)
    trousers(m, side, thigh, shin)
    trainer(m, side, foot)
    if (side === 1) {
      const rig = m.joint(wrist, 33, 84, -2)
      const strap = m.joint(rig, 33, 71, -2)
      cameraRig(m, rig, strap)
    }
    return { side, thigh: m.bones[thigh], shin: m.bones[shin], foot: m.bones[foot],
      shoulder: m.bones[shoulder], elbow: m.bones[elbow], wrist: m.bones[wrist] }
  })
  const object = new THREE.Group()
  object.name = 'Videographer'
  const mesh = m.finish()
  mesh.scale.y = 1.008
  object.add(mesh)
  const [pelvis, spine, neck] = m.bones
  const [rig, strap] = m.bones.slice(-2)
  let time = 0, phase = 0, pace = 0

  function update(dt, speed) {
    time += dt
    pace = THREE.MathUtils.damp(pace, clamp(speed, 0, 4), 12, dt)
    const moving = smooth(0, .56, pace)
    const run = smooth(1.65, 2.96, pace)
    const hz = .758 + pace * .248 + run*.086
    phase = (phase + dt * hz * moving) % 1
    const wave = TAU * phase
    const breath = sin(2.4 * time)
    const armSwing = Math.cos(wave - .28) * moving * Math.min(1, pace * .67)
    const lean = .035 + moving * .04 + run * .14
    const spread = mix(.051, .011, moving)
    for (const leg of legs) step(leg, phase, pace / hz, moving, run)
    const bounce = .5 + .5 * cos(2 * wave)
    const height = Math.min(legs[0].ceiling, legs[1].ceiling,
      hip - .007 - moving * mix(.019 + .044 * bounce, .131 - .069 * bounce, run))
    pelvis.position.set(mix(.013, .023 * sin(wave), moving), height, 0)
    spine.rotation.set(-lean + .006*breath, -.103*armSwing + .019*sin(.84*time), .026*sin(wave)*moving - .009)
    spine.position.y = .077 + .0035*breath
    neck.rotation.set(lean - .039 + .019*sin(time*1.6),
      .09 + .066*armSwing + .116*sin(.72*time), -.021 + .012*sin(time*1.83))
    for (const leg of legs) {
      const { side, z, y, pitch } = leg
      const down = height - y
      const dist = Math.hypot(down, z)
      const thigh = atan2(-z, down) + acos(clamp((femur**2 + dist**2 - tibia**2) / (2*femur*dist), -1))
      const knee = -acos(clamp((dist**2 - femur**2 - tibia**2) / (2*femur*tibia), -1))
      leg.thigh.rotation.set(thigh, 0, side * spread, 'ZXY')
      leg.shin.rotation.x = knee
      leg.foot.rotation.set(pitch - thigh - knee, -side*.11, -side * spread, 'XZY')
      const carrying = side === 1
      const swing = -armSwing * side * (carrying ? .21 : .46)
      leg.shoulder.rotation.set(lean + swing - (carrying ? .056 : .119) + .016*sin(2*time+side),
        side*.043, side * (carrying ? .038 : -.085) + .019*sin(1.3*time))
      leg.elbow.rotation.x = carrying ? .024 + .12 * run : .193 + .74 * run + .13 * moving * sin(wave)
      leg.wrist.rotation.x = -.114 * side * armSwing
    }
    rig.rotation.set(.14 + .07*armSwing, .52 + .043*sin(1.2*time), -.057)
    strap.rotation.x = -.17 + .22 * moving * sin(wave - .13) + .025*sin(2.2*time)
  }
  update(0, 0)
  return { object, update }
}
