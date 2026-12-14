import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { filmScreen } from '../world/filmScreen.js'
import { asset } from '../data/asset'
import { chapters, padded, projects } from '../data/catalog.mjs'

// Film ID and horizontal focal point, as a fraction of the original still.
// Each wide print is flanked by details from two different films.
const selections = [
  [['bama-cinematic', .62], ['fsu-static', .5], ['uga-bama-wake-up', .50]],
  [['fetty-wap', .53], ['tee-grizzley', .5], ['congress', .5]],
  [['byx-rush', .51], ['gta-two-dimes', .5], ['dimes-baby', .50]]
]
const ink = '#191916'
const paper = '#faf5e9'
const weight = '"Helvetica Neue", Arial, sans-serif'
const mono = 'Menlo, Consolas, monospace'

function canvas(width, height, name) {
  const surface = document.createElement('canvas')
  surface.width = width
  surface.height = height
  const map = new T.CanvasTexture(surface)
  map.name = name
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function label(ctx, title, x, y, size, options = {}) {
  const { color = ink, spacing = 0, face = weight, bold = 700, align = 'left', max = 4096 } = options
  ctx.font = bold + ' ' + size + 'px ' + face
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.letterSpacing = spacing + 'px'
  ctx.fillText(title, x, y, max)
}

function addMesh(group, geometry, material, shadow = false) {
  const mesh = new T.Mesh(geometry, material)
  mesh.name = material.name
  mesh.receiveShadow = true
  mesh.castShadow = shadow
  group.add(mesh)
  return mesh
}

function batch(group, pieces, material) {
  const geometry = mergeGeometries(pieces)
  pieces.forEach(piece => piece.dispose())
  return addMesh(group, geometry, material, true)
}

// Cut vinyl on concrete. Alpha testing leaves the wall visible between letters
// and keeps type in the opaque pass when viewed through multiple doorways.
function lettering(group, map, x, y, width) {
  const height = width * map.image.height / map.image.width
  const geometry = new T.PlaneGeometry(width, height).translate(x, y, .005)
  const material = new T.MeshStandardMaterial({
    name: map.name, map, alphaTest: .32, roughness: .73
  })
  addMesh(group, geometry, material)
}

function heading(group, index, width, y) {
  const chapter = chapters[index]
  const map = canvas(2048, 202, chapter.name + ' · wall title')
  const ctx = map.image.getContext('2d')
  const count = index === 4 ? projects.length + ' PROJECTS' : chapter.films.length + ' FILMS'
  label(ctx, padded(index), 0, 146, 144, { color: paper, spacing: -7 })
  label(ctx, chapter.title, 236, 146, 144, { spacing: -6, max: 1410 })
  label(ctx, count, 2043, 142, 30, { face: mono, spacing: 3, align: 'right' })
  ctx.fillRect(190, 42, 3, 105)
  ctx.fillRect(5, 192, 2038, 3)
  lettering(group, map, 0, y, width)
}

// Let visitors identify a film even before its preview plays. The lettering
// is printed on the plate itself, so it stays readable in the mirror, too.
function filmPlate(group,film,x,y,z,width,compact=false){
  const h=compact?92:188
  const map=canvas(1024,h,film.title+' · label')
  const ctx=map.image.getContext('2d')
  ctx.fillStyle='#1c1b19';ctx.fillRect(0,0,1024,h)
  ctx.fillStyle='#d6af71';ctx.fillRect(0,0,6,h)
  if(compact){
    label(ctx,film.title,512,65,54,{color:paper,align:'center',max:974})
  }else{
    label(ctx,film.title,43,83,63,{color:paper,max:778})
    label(ctx,film.duration,980,77,43,{color:'#f8d196',align:'right',face:mono})
    label(ctx,film.kind.toUpperCase(),46,152,38,{color:'#edd3aa',spacing:2,face:mono,max:932})
  }
  const plate=addMesh(group,new T.PlaneGeometry(width,width*h/1024),
    new T.MeshBasicMaterial({map,name:map.name}))
  plate.position.set(x,y,z)
  plate.userData.film=film.id
}

// Short rear spacer, folded black metal chassis and an inset champagne edge.
// The outer rail projects 12 mm in front of the print, catching the low sun.
function frame(body, trim, {x, y, w, h}) {
  const box = (target, a, b, c, dx, dy, dz, radius = 0) => {
    const geometry = radius
      ? new RoundedBoxGeometry(a, b, c, 1, radius)
      : new T.BoxGeometry(a, b, c).toNonIndexed()
    target.push(geometry.translate(x + dx, y + dy, dz))
  }
  box(body, w - .17, h - .17, .051, 0, 0, .025)
  box(body, w + .056, h + .056, .055, 0, 0, .078, .005)
  for (const s of [-1, 1]) {
    box(body, w + .056, .021, .018, 0, s * (h / 2 + .0175), .111, .002)
    box(body, .021, h + .014, .018, s * (w / 2 + .0175), 0, .111, .002)
    box(trim, w + .014, .007, .006, 0, s * (h / 2 + .0035), .108)
    box(trim, .007, h, .006, s * (w / 2 + .0035), 0, .108)
  }
}

// A separate atlas per wall keeps the portrait crops at native resolution
// without retaining nine landscape textures or uploading a multi-megapixel
// original portrait. Only the actual stills for this wall are decoded.
function hang(group, prints, invalidate) {
  const body = [], trim = [], glass = []
  const gutter = 8
  const height = prints.length === 1 ? 1248 : 540
  const sizes = prints.map(print => Math.round(height * print.w / print.h))
  const width = sizes.reduce((sum, w) => sum + w + 2 * gutter, 0)
  const map = canvas(width, height, group.name + ' · photographic prints')
  const ctx = map.image.getContext('2d', { alpha: false })
  ctx.fillStyle = ink
  ctx.fillRect(0, 0, width, height)
  const pending = new Set()
  let offset = gutter
  for (const [index, print] of prints.entries()) {
    frame(body, trim, print)
    const {x, y, w, h, src, focus, zoom = 1, centerY = .5} = print
    const geometry = new T.PlaneGeometry(w, h).translate(x, y, .107)
    const uv = geometry.attributes.uv
    const start = offset, span = sizes[index]
    for (let k = 0; k < uv.count; k++) {
      uv.setX(k, (start + uv.getX(k) * span) / width)
    }
    glass.push(geometry)
    offset += span + 2 * gutter

    const image = new Image()
    pending.add(image)
    image.decoding = 'async'
    image.onload = () => {
      if (!pending.delete(image)) return
      const iw = image.naturalWidth, ih = image.naturalHeight
      const scale = zoom * Math.max(span / iw, height / ih)
      const sw = span / scale, sh = height / scale
      const sx = T.MathUtils.clamp(focus * iw - sw / 2, 0, iw - sw)
      const sy = T.MathUtils.clamp(centerY * ih - sh / 2, 0, ih - sh)
      ctx.drawImage(image, sx, sy, sw, sh, start, 0, span, height)
      // Extrude boundary pixels to keep neighbouring frames out of the mip chain.
      for (const side of [0, span]) {
        const u = start + side
        ctx.drawImage(map.image, side ? u - 1 : u, 0, 1, height,
          side ? u : u - gutter, 0, gutter, height)
      }
      map.needsUpdate = true
      invalidate()
    }
    image.onerror = () => pending.delete(image)
    image.src = asset(src)
  }
  batch(group, body, new T.MeshStandardMaterial({
    name: 'Anodized aluminum', color: 0x28292a, roughness: .38, metalness: .62
  }))
  batch(group, trim, new T.MeshStandardMaterial({
    name: 'Champagne liner', color: 0xcfb085, roughness: .32, metalness: .7
  }))
  // Printed lightbox glass shares one sRGB map for dye and restrained backlight.
  // Its specular reflection still tracks the room environment and the viewer.
  const face = new T.MeshStandardMaterial({
    name: map.name, map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .48,
    color: 0xcacaca, roughness: .29, metalness: 0, envMapIntensity: .42
  })
  const fronts=batch(group, glass, face)
  fronts.castShadow=false
  // Each print contributes two triangles to the merged glass geometry.
  if(prints[0].id)fronts.userData.prints=prints.map(p=>p.id)
  const cancel = () => {
    for (const image of pending) image.onload = image.onerror = null
    pending.clear()
  }
  map.addEventListener('dispose', cancel)
  face.addEventListener('dispose', cancel)
}

function portrait(group, invalidate) {
  const chapter = chapters[5]
  hang(group, [{
    src: '/assets/about/camera.webp', x: -1.14, y: 1.68, w: 1.56, h: 2.34,
    focus: .5, centerY: .51, zoom: 1.08
  }], invalidate)
  const map = canvas(1152, 1152, 'About David · wall lettering')
  const ctx = map.image.getContext('2d')
  label(ctx, '05', 0, 72, 76, { color: paper, spacing: -4 })
  label(ctx, 'ABOUT ME', 137, 69, 35, { face: mono, spacing: 5 })
  ctx.fillRect(4, 103, 1139, 3)
  label(ctx, 'David', 0, 320, 229, { spacing: -12 })
  label(ctx, 'Camick', 0, 518, 229, { spacing: -12 })
  let baseline = 617
  for (const text of [chapter.intro, chapter.detail.replace('these weekly', 'weekly')]) {
    ctx.font = '500 36px ' + weight
    ctx.letterSpacing = '0px'
    let line = ''
    for (const word of text.split(' ')) {
      const next = line ? line + ' ' + word : word
      if (ctx.measureText(next).width > 1125) {
        ctx.fillText(line, 6, baseline)
        baseline += 47
        line = word
      } else line = next
    }
    ctx.fillText(line, 6, baseline)
    baseline += 79
  }
  lettering(group, map, 1.06, 1.68, 2.34)
}

export function exhibits(invalidate = () => {}) {
  const root = new T.Group()
  root.name = 'Portfolio exhibitions'
  const station = (index, x, z, angle) => {
    const group = new T.Group()
    group.name = chapters[index].name
    group.userData.chapter = index
    group.position.set(x, 0, z)
    group.rotation.y = angle
    root.add(group)
    return group
  }
  for (const [row, selection] of selections.entries()) {
    const index = row + 1
    const group = station(index, 8, (row - 1) * 6.9, -Math.PI / 2)
    const prints = selection.map(([id, focus], i) => {
      const film = chapters[index].films.find(f => f.id === id)
      return {
        id, src: film.poster, focus, x: (i - 1) * 2.43, y: 1.68,
        w: i === 1 ? 3.52 : .96, h: 1.98
      }
    })
    {
      prints.splice(1,1)
      for(const print of prints){print.x*=.93; print.w=1.12; print.h=2.32; print.y=1.53}
      const sign=canvas(1024,416,'Passage')
      const ctx=sign.image.getContext('2d')
      label(ctx,['','MIDFIELD','BACK','FILM'][index],512,145,140,{color:paper,align:'center'})
      label(ctx,['','SUITE','STAGE','GALLERY'][index],512,275,140,{color:paper,align:'center'})
      label(ctx,'↑    ENTER    ↑',512,382,64,{color:paper,align:'center',spacing:10})
      const plaque=addMesh(group,new T.PlaneGeometry(2.35,.955),new T.MeshBasicMaterial({map:sign,transparent:true}))
      plaque.position.set(0,1.58,-3.49)
    }
    hang(group, prints, invalidate)
    for(const print of prints){
      const film=chapters[index].films.find(f=>f.id===print.id)
      const display=filmScreen(film,print.w,print.h,invalidate)
      display.position.set(print.x,print.y,.109)
      group.add(display)
      filmPlate(group,film,print.x,.224,.033,print.w)
    }
    heading(group, index, 5.88, 3.25)
  }
  const desk=station(4,0,-11,0)
  heading(desk,4,3.95,2.31)
  const directions=(parent,y,z,name)=>{
    const map=canvas(1440,114,name+' • directions')
    const c=map.image.getContext('2d')
    c.fillStyle='#241f1c';c.fillRect(0,0,1440,114)
    label(c,name,36,75,49,{color:'#ffbc79',face:mono})
    label(c,'ELEVATOR BY THE PORTRAIT',1401,73,42,{color:paper,align:'right',face:mono})
    addMesh(parent,new T.PlaneGeometry(2.47,.196).translate(0,y,z),
      new T.MeshBasicMaterial({map}))
  }
  directions(desk,2.82,.008,'B4   LAB')
  portrait(station(5, -2, 11, Math.PI), invalidate)
  // Small chapel-like recess on the walnut side of the central partition.
  const mission=station(6,0,-4.035,Math.PI)
  const brass=new T.MeshStandardMaterial({color:0xd4a562,metalness:.5,roughness:.29,emissive:0xffc489,emissiveIntensity:.36})
  for(const [w,h,y] of [[.047,1.04,2.72],[.66,.047,2.87]]){
    const cross=addMesh(mission,new T.BoxGeometry(w,h,.055),brass,true)
    cross.position.set(0,y,.047)
  }
  const plaque=canvas(1500,460,'Camp Covecrest')
  const c=plaque.image.getContext('2d')
  c.shadowBlur=15;c.shadowColor='#160900'
  label(c,'06   /   FAITH & SERVICE',750,91,57,{color:paper,face:mono,align:'center',spacing:8})
  label(c,'Life Teen',750,304,216,{color:paper,align:'center',spacing:-7})
  label(c,'COVECREST    /    SUMMER 2026',750,424,46,{color:paper,face:mono,align:'center',spacing:6})
  addMesh(mission,new T.PlaneGeometry(3.18,.975).translate(0,1.48,.016),new T.MeshBasicMaterial({map:plaque,transparent:true}))
  directions(mission,3.55,.024,'01   CHAPEL')
  // Three small moving windows below the engraved mission plaque.
  for(const [i,film] of chapters[6].films.entries()){
    const bezel=addMesh(mission,new T.BoxGeometry(1.26,.73,.06),brass)
    bezel.position.set((i-1)*1.36,.55,.04)
    const print=filmScreen(film,1.232,.697,invalidate)
    print.position.set(bezel.position.x,.55,.071)
    mission.add(print)
    filmPlate(mission,film,bezel.position.x,.105,.025,1.232,true)
  }
  return root
}
