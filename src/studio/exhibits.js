import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { filmScreen } from '../world/filmScreen.js'
import { textureCanvas } from '../world/textureCanvas.js'
import { asset } from '../data/asset'
import { chapters, padded } from '../data/catalog.mjs'

// Film ID and horizontal focal point, as a fraction of the original still.
// A pair of film prints flanks each of the three studio passages.
const selections = [
  [['bama-cinematic', .62], ['uga-bama-wake-up', .50]],
  [['fetty-wap', .53], ['congress', .5]],
  [['byx-rush', .51], ['dimes-baby', .50]]
]
const ink = '#191916'
const paper = '#faf5e9'
const weight = '"Helvetica Neue", Arial, sans-serif'
const mono = 'Menlo, Consolas, monospace'

function canvas(width, height, name, scale=.5) {
  const surface = textureCanvas(width,height,scale)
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
  const count = chapter.films.length + ' FILMS'
  label(ctx, padded(index), 0, 146, 144, { color: paper, spacing: -7 })
  label(ctx, chapter.title, 236, 146, 144, { spacing: -6, max: 1410 })
  label(ctx, count, 2043, 142, 30, { face: mono, spacing: 3, align: 'right' })
  ctx.fillRect(190, 42, 3, 105)
  ctx.fillRect(5, 192, 2038, 3)
  lettering(group, map, 0, y, width)
}

// Let visitors identify a film even before its preview plays. The lettering
// is printed on the plate itself, so it stays readable in the mirror, too.
function filmPlate(group,film,x,y,z,width){
  const h=188
  const map=canvas(1024,h,film.title+' · label')
  const ctx=map.image.getContext('2d')
  ctx.fillStyle='#1c1b19';ctx.fillRect(0,0,1024,h)
  ctx.fillStyle='#d6af71';ctx.fillRect(0,0,6,h)
  label(ctx,film.title,43,83,63,{color:paper,max:778})
  label(ctx,film.duration,980,77,43,{color:'#f8d196',align:'right',face:mono})
  label(ctx,film.kind.toUpperCase(),46,152,38,{color:'#edd3aa',spacing:2,face:mono,max:932})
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

// Crop both stills into one atlas per passage, decoupled from the live previews.
function hang(group, prints, invalidate) {
  const body = [], trim = [], glass = []
  const gutter = 8
  const height = 540
  const sizes = prints.map(print => Math.round(height * print.w / print.h))
  const width = sizes.reduce((sum, w) => sum + w + 2 * gutter, 0)
  // This atlas copies pixels within its own backing store.
  const map = canvas(width, height, group.name + ' · photographic prints',1)
  const ctx = map.image.getContext('2d', { alpha: false })
  ctx.fillStyle = ink
  ctx.fillRect(0, 0, width, height)
  const pending = new Set()
  let offset = gutter
  for (const [index, print] of prints.entries()) {
    frame(body, trim, print)
    const {x, y, w, h, src, focus} = print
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
      const scale = Math.max(span / iw, height / ih)
      const sw = span / scale, sh = height / scale
      const sx = T.MathUtils.clamp(focus * iw - sw / 2, 0, iw - sw)
      const sy = (ih - sh) / 2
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
  fronts.userData.prints=prints.map(p=>p.id)
  const cancel = () => {
    for (const image of pending) image.onload = image.onerror = null
    pending.clear()
  }
  map.addEventListener('dispose', cancel)
  face.addEventListener('dispose', cancel)
}

export function exhibits(invalidate = () => {},livePreviews=true) {
  const root = new T.Group()
  root.name = 'Portfolio exhibitions'
  for (const [row, selection] of selections.entries()) {
    const index = row + 1
    const group = new T.Group()
    group.name = chapters[index].name
    group.userData.chapter = index
    group.position.set(8, 0, (row - 1) * 6.9)
    group.rotation.y = -Math.PI / 2
    root.add(group)
    const prints = selection.map(([id, focus], i) => {
      const film = chapters[index].films.find(f => f.id === id)
      return { id, film, src: film.poster, focus, x: i ? 2.26 : -2.26, y: 1.53, w: 1.12, h: 2.32 }
    })
    const sign=canvas(1024,416,'Passage')
    const ctx=sign.image.getContext('2d')
    label(ctx,['','MIDFIELD','BACK','FILM'][index],512,145,140,{color:paper,align:'center'})
    label(ctx,['','SUITE','STAGE','GALLERY'][index],512,275,140,{color:paper,align:'center'})
    label(ctx,'↑    ENTER    ↑',512,382,64,{color:paper,align:'center',spacing:10})
    const plaque=addMesh(group,new T.PlaneGeometry(2.35,.955),new T.MeshBasicMaterial({map:sign,transparent:true}))
    plaque.position.set(0,1.58,-3.49)
    hang(group, prints, invalidate)
    for(const {film,x,y,w,h} of prints){
      if(livePreviews){
        const display=filmScreen(film,w,h,invalidate)
        display.position.set(x,y,.109)
        group.add(display)
      }
      filmPlate(group,film,x,.224,.033,w)
    }
    heading(group, index, 5.88, 3.25)
  }
  return root
}
