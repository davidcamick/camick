import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { abs, exp, sin, cos, hypot, PI, floor } = Math
const { clamp, lerp } = T.MathUtils
const bell = x => exp(-x*x)

// Tileable material grain. Linear grayscale lets the same data modulate
// reflectance, the roughness of the finish, and tiny raised surface details.
function grain(size, repeat, draw) {
  let seed = 78927
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const grid = Float32Array.from({ length: 65536 }, random)
  const cell = (x,z) => grid[((z & 255) << 8) + (x & 255)]
  function noise(u,v,n) {
    const x = u*n, z = v*n, i = floor(x), j = floor(z)
    const l = (i+1)%n, k = (j+1)%n
    return lerp(lerp(cell(i,j),cell(l,j),x-i),lerp(cell(i,k),cell(l,k),x-i),z-j)
  }
  const pixels = new Uint8Array(4*size*size)
  for (let j=0; j<size; ++j) for (let i=0; i<size; ++i) {
    const v = clamp(draw(i/size,j/size,random(),noise,i,j),0,1)
    const p = (i + j*size)*4
    pixels[p]=pixels[p+1]=pixels[p+2]=Math.round(v*255)
    pixels[p+3]=255
  }
  const tex = new T.DataTexture(pixels,size,size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(repeat,repeat)
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function finishes() {
  const leather = grain(256,2,(u,v,r,n) => {
    const k = n(u,v,42)
    return .64 + .19*n(u,v,4) + .15*r + .08*k - .17*bell((k-.48)*18)
  })
  const wool = grain(256,9,(u,v,r,n,i,j) =>
    .27 + .15*n(u,v,5) + .21*r + .19*n(0,v,86) + .24*abs(sin(i*PI/4 + floor(j/3)*PI/2)))
  const rock = grain(256,1,(u,v,r,n) => {
    const fault = v*3 + u + n(u,v,6)*.42 + n(u,v,23)*.14
    return .39 + .20*n(u,v,4) + r*.25 + .45*bell(sin(fault*PI)*28)
  })
  const finish = (roughness, map, scale, metalness=0) => new T.MeshStandardMaterial({
    vertexColors:true, roughness, metalness,
    ...(map ? { map, bumpMap:map, bumpScale:scale, roughnessMap:map } : {})
  })
  return {
    hide:finish(.53,leather,.00074), rug:finish(1,wool,.0013),
    marble:finish(.44,rock,.00038), matte:finish(.74),
    enamel:finish(.2), metal:finish(.34,null,0,.83)
  }
}

// Work in the local axes of each cushion. Round the cage, inflate between the
// button lines and pull the seams inward. The same surface locates the welt
// and each button, so all three stay in register when the padding changes.
function upholster(add,material,kind,origin,angle,seed) {
  const arm=kind==='arm', back=kind==='back'
  const [a,b,c,r]=arm ? [.513,.222,.113,.089] : back ? [.337,.147,.374,.094] : [.390,.138,.374,.092]
  const us = back ? [0] : [-1/3,1/3]
  const vs = arm ? [0] : [-1/3,1/3]
  const tint = new T.Color(arm ? 0x994524 : back ? 0x9f4926 : 0xab4f29)
  const p = new T.Vector3(), outward = new T.Vector3()
  function surface(u,w,v) {
    const x=u*a,y=w*b,z=v*c
    p.set(clamp(x,r-a,a-r),clamp(y,r-b,b-r),clamp(z,r-c,c-r))
    outward.set(x-p.x,y-p.y,z-p.z).normalize()
    p.addScaledVector(outward,r)
    const top = Math.max(0,outward.y)
    const du = (u-(back ? 0 : Math.sign(u || 1)/3))*a
    const dv = (v-(arm ? 0 : Math.sign(v || 1)/3))*c
    const radial = hypot(du,dv)
    const pit = bell(radial/.052)
    const channelU = bell((du+.003*sin(32*v+seed))/.023)
    const channelV = bell((dv+.002*sin(27*u+seed))/.022)
    const channel = channelU + (arm ? 0 : channelV)
    const tension = cos(7*Math.atan2(dv,du)+.53*sin(100*radial)+seed)
    const wrinkle = tension * .0055 * bell((radial-.052)/.046)
    const ripple = sin(27*u + 13*v + sin(v*21)+seed) + .7*cos(49*v-4*u+seed)
    const inflated = (1-u*u)*(1-v*v)
    const pleat = top*(arm ? .72 : 1)*(.017*channel + .034*pit)
    const side = (abs(outward.x)*channelV+abs(outward.z)*channelU)
    p.addScaledVector(outward,
      .015*top*inflated + .009*(1-w*w) + .0025*ripple*(.83-.55*inflated)
      + top*wrinkle - pleat - side*.009*(.55+.43*w))
    p.z += .0028*sin(8*u+seed)*sin(3*w)
    p.x += .0024*sin(8*v+seed)
    // Contact darkening deep in the folds, burnishing on stretched edges.
    return (.91+.057*sin(12*u+4*v+seed)+.045*ripple+.13*(1-inflated))
      * (1-.28*side) * (1-pleat*10.6) * (.78+.22*w)
  }
  const body = new T.BoxGeometry(2,2,2,arm?24:30,8,arm?10:30)
  const pos=body.attributes.position, rgb=[]
  const seams=new Map()
  for(let i=0;i<pos.count;i++) {
    const u=pos.getX(i),w=pos.getY(i),v=pos.getZ(i)
    const value=surface(u,w,v)
    pos.setXYZ(i,p.x,p.y,p.z)
    rgb.push(tint.r*value,tint.g*value,tint.b*value)
    // Box faces keep separate UV islands. Average the shared edge normals.
    if(Number(abs(u)===1)+Number(abs(w)===1)+Number(abs(v)===1)>1){
      const key=[u,w,v].map(f=>Math.round(f*1000)).join(',')
      if(!seams.has(key))seams.set(key,[])
      seams.get(key).push(i)
    }
  }
  body.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  body.computeVertexNormals()
  const normals=body.attributes.normal
  for(const ids of seams.values()){
    outward.setScalar(0)
    for(const i of ids)outward.add(p.fromBufferAttribute(normals,i))
    outward.normalize()
    for(const i of ids)normals.setXYZ(i,outward.x,outward.y,outward.z)
  }
  const place = (geometry,color) => add(geometry.rotateZ(angle).translate(...origin),material,color)
  place(body)
  const edge=[]
  for(let side=0;side<4;side++)for(let j=0;j<24;j++){
    const a0=j/12-1
    const [u,v]=[[1,a0],[-a0,1],[-1,-a0],[a0,-1]][side]
    surface(u,.94,v)
    edge.push(p.clone())
  }
  const welt = new T.TubeGeometry(new T.CatmullRomCurve3(edge,true),96,.0034,5,true)
  place(welt,0x652a17)
  for(const u of us)for(const v of vs){
    surface(u,1,v)
    const button = new T.SphereGeometry(.014,9,5).scale(1,.46,1)
    place(button.translate(p.x,p.y+.005,p.z),0x783114)
  }
}

export function lounge() {
  const group = new T.Group()
  group.name='Reading lounge'
  const m = finishes(), batches = new Map()
  function add(geo,mat,hex) {
    if(!geo.attributes.color){
      const tint=new T.Color(hex)
      const rgb=new Float32Array(geo.attributes.position.count*3)
      for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i)
      geo.setAttribute('color',new T.BufferAttribute(rgb,3))
    }
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat).push(geo)
  }
  function slab(mat,color,center,dimensions,r=0,yaw=0) {
    const geo=r ? new RoundedBoxGeometry(...dimensions,2,r) : new T.BoxGeometry(...dimensions)
    add(geo.rotateY(yaw).translate(...center),mat,color)
  }
  const disk = (mat,hex,x,y,z,r,h) =>
    add(new T.CylinderGeometry(r,r,h,32).translate(x,y,z),mat,hex)

  slab(m.rug,0xc8b9a3,[0,.0075,0],[2.88,.015,2.92],.006)
  for(const side of [-1,1]) {
    for(const [d,size] of [[1.38,.018],[1.406,.005],[1.357,.005]]){
      slab(m.rug,0x63584c,[0,.015,side*d],[2.866,.0014,size])
    }
  }

  // Recessed plinth and hardware, shadow gap, three individually stuffed bays.
  for(const x of [-1.189,-.435])for(const z of [-1.12,1.12]){
    disk(m.metal,0x241e19,x,.056,z,.038,.082)
    disk(m.metal,0x997451,x,.026,z,.039,.013)
  }
  slab(m.matte,0x281912,[-.79,.103,0],[.923,.069,2.51],.025)
  slab(m.hide,0x652912,[-.80,.154,0],[1.024,.115,2.648],.045)
  for(let i=-1;i<=1;i++){
    upholster(add,m.hide,'seat',[-.657,.283,.739*i],.04+.008*i,2.4*i)
    upholster(add,m.hide,'back',[-1.123,.54,.739*i],-1.353+.017*i,2.7+i)
  }
  for(const side of [-1,1]){
    upholster(add,m.hide,'arm',[-.802,.391,1.211*side],-.043,3.2*side)
  }

  // Honed stone above a recessed, bronzed two-part pedestal.
  slab(m.matte,0x231d19,[.7,.034,.07],[.47,.038,1.02],.012)
  for(const z of [-.265,.405]){
    slab(m.metal,0x6d5039,[.7,.168,z],[.54,.242,.35],.021)
    slab(m.matte,0x251e1a,[.7,.281,z],[.56,.031,.37],.009)
  }
  slab(m.marble,0x5d5148,[.7,.317,.07],[.774,.068,1.512],.028)

  // Hardcover monographs. The inset pages leave the boards and spine proud.
  function book(x,y,z,w,h,d,angle,color) {
    const part = (dx,dy,dz,dimensions,hex) => slab(m.matte,hex,
      [x+dx*cos(angle)+dz*sin(angle), y+dy, z-dx*sin(angle)+dz*cos(angle)],dimensions,0,angle)
    part(0,.002,0,[w,.004,d],color)
    part(0,h-.002,0,[w,.004,d],color)
    part(-w/2+.003,h/2,0,[.006,h,d],color)
    part(0,h/2,0,[w-.008,h-.008,d-.009],0xc9bfae)
    for(let i=1;i<=4;i++)part(0,.004+(h-.008)*i/5,0,[w-.0078,.00065,d-.0085],0x938572)
    return part
  }
  book(.664,.351,-.267,.337,.048,.424,-.097,0x2b2927)
  const cover=book(.683,.399,-.249,.289,.032,.375,.045,0xe1d7c6)
  cover(.005,.0325,-.025,[.22,.0007,.229],0x292723)
  disk(m.matte,0xb24d27,.69,.4325,-.271,.086,.0009)
  cover(-.044,.0325,.124,[.128,.0007,.007],0x2b2925)
  cover(-.068,.0325,.137,[.08,.0007,.003],0x2b2925)

  // Turned stoneware cup with a rounded lip, hollow center, handle and crema.
  const cx=.648, cz=.403
  const lathe=(profile,y,hex)=>{
    const shape=profile.map(([r,height])=>new T.Vector2(r,height))
    add(new T.LatheGeometry(shape,36).translate(cx,y,cz),m.enamel,hex)
  }
  lathe([[0,0],[.044,0],[.079,.009],[.081,.012],[.079,.014],[.042,.006],[0,.006]],.351,0xd8cebb)
  lathe([[0,0],[.028,0],[.029,.004],[.036,.013],[.043,.043],[.044,.063],
    [.043,.065],[.040,.065],[.039,.063],[.036,.041],[.027,.014],[0,.012]],.357,0xeae0ce)
  add(new T.TorusGeometry(.019,.0048,8,24).translate(cx+.046,.391,cz),m.enamel,0xeae0ce)
  disk(m.enamel,0xa06a3d,cx,.407,cz,.0377,.002)
  disk(m.enamel,0x4c2717,cx,.408,cz,.034,.001)

  for(const [material,parts] of batches) {
    const merged=mergeGeometries(parts)
    parts.forEach(p=>p.dispose())
    const piece=new T.Mesh(merged,material)
    piece.name='Lounge / '+Object.keys(m).find(k=>m[k]===material)
    piece.castShadow=piece.receiveShadow=true
    group.add(piece)
  }
  group.userData.bounds=[
    {x0:-1.37,x1:-.23,z0:-1.37,z1:1.37},
    {x0:.31,x1:1.09,z0:-.69,z1:.83}
  ]
  return group
}
