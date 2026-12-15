import * as T from 'three'
import { asset } from '../data/asset.js'
import { textureCanvas } from './textureCanvas.js'

// Only the closest visible exhibits get video decoders. Production monitors
// showing the same cut sample a single texture and stay frame-locked.
function cover(texture,image,ratio) {
  const w=image.videoWidth||image.width,h=image.videoHeight||image.height
  const a=w/h
  texture.repeat.set(Math.min(1,ratio/a),Math.min(1,a/ratio))
  texture.offset.set((1-texture.repeat.x)*.5,(1-texture.repeat.y)*.5)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}
function printedCard(film){
  const c=textureCanvas(768,432)
  const ctx=c.getContext('2d')
  const g=ctx.createLinearGradient(0,0,768,432)
  g.addColorStop(0,'#394942');g.addColorStop(.52,'#17252b');g.addColorStop(1,'#664839')
  ctx.fillStyle=g;ctx.fillRect(0,0,768,432)
  ctx.fillStyle='#ffd9a7';ctx.font='22px monospace';ctx.textAlign='center'
  ctx.fillText(film.kind.toUpperCase(),384,169,720)
  ctx.fillStyle='#fffbf1';ctx.font='600 58px Helvetica, sans-serif'
  ctx.fillText(film.title,384,245,702)
  ctx.resetTransform()
  return c
}

export function filmScreen(film,width,height,invalidate=()=>{}) {
  const ratio=width/height
  const artwork=printedCard(film)
  const still=cover(new T.CanvasTexture(artwork),artwork,ratio)
  still.anisotropy=4
  const material=new T.MeshBasicMaterial({map:still,color:new T.Color(.94,.92,.91),fog:false})
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),material)
  mesh.name='Screen · '+film.title
  const poster=new Image()
  poster.crossOrigin='anonymous'
  poster.decoding='async'
  poster.onload=()=>{
    // Draw into the original backing store. WebGL cannot resize an
    // immutable texture after its first upload.
    const w=poster.naturalWidth,h=poster.naturalHeight
    const scale=Math.max(artwork.width/w,artwork.height/h)
    artwork.getContext('2d').drawImage(poster,(artwork.width-w*scale)/2,
      (artwork.height-h*scale)/2,w*scale,h*scale)
    still.needsUpdate=true
    invalidate()
  }
  // A local title plate is available for remote-only artwork. Request
  // that thumbnail on approach, never at the studio's first paint.
  if(film.poster.startsWith('/'))poster.src=asset(film.poster)
  mesh.userData={film:film.id,display:{film,still,ratio,poster},dispose(){
    poster.onload=null
    still.dispose()
  }}
  return mesh
}

const point=new T.Vector3(),dir=new T.Vector3(),clip=new T.Vector3()
export function previewDeck(mobile){
  const active=new Map(),failed=new Set()
  let faces=[]
  function release(id){
    const source=active.get(id)
    if(!source)return
    active.delete(id)
    const {video,views}=source
    for(const v of views.values())v.dispose()
    video.onplaying=video.onerror=null
    video.pause()
    video.removeAttribute('src')
    video.load()
  }
  function show(f,map){
    if(f.material.map===map)return
    f.material.map=map
    f.material.needsUpdate=true
  }
  function stop(){
    for(const f of faces)show(f,f.userData.display.still)
    for(const id of active.keys())release(id)
  }
  function watch(root){
    stop()
    faces=[]
    root.traverse(obj=>{if(obj.userData.display?.film)faces.push(obj)})
  }
  // Three uses a separate sRGB shader for video. Compile the actual screen
  // material in this room's lighting without starting a decoder per film.
  function warmVideo(renderer,camera,scene){
    const screen=faces.find(f=>f.userData.display.film.preview)
    if(!screen||navigator.connection?.saveData)return
    const video=new T.VideoTexture(document.createElement('video'))
    video.colorSpace=T.SRGBColorSpace
    show(screen,video)
    try{return renderer.compileAsync(screen,camera,scene)}
    finally{
      show(screen,screen.userData.display.still)
      video.dispose()
    }
  }
  function start(film){
    const video=document.createElement('video')
    video.muted=video.defaultMuted=video.loop=video.playsInline=true
    video.preload='auto'
    video.setAttribute('playsinline','')
    const source={video,views:new Map(),playing:false}
    active.set(film.id,source)
    video.onplaying=()=>source.playing=true
    const fail=()=>{
      if(active.get(film.id)===source)failed.add(film.id)
    }
    video.onerror=fail
    video.src=asset(film.preview)
    video.play()?.catch(fail)
    return source
  }
  function update(camera,suspended){
    if(suspended||document.hidden||navigator.connection?.saveData){
      if(active.size)stop()
      return
    }
    const ranks=new Map()
    for(const f of faces){
      const {film,poster}=f.userData.display
      f.getWorldPosition(point)
      f.getWorldDirection(dir)
      clip.copy(point).project(camera)
      point.sub(camera.position)
      const d=point.length()
      if(clip.z>1||clip.z< -1||d>10.5||point.dot(dir)>-.18*d||
        Math.abs(clip.x)>1.06+2.6/d||Math.abs(clip.y)>1.02+1.3/d)continue
      if(!poster.src)poster.src=asset(film.poster)
      if(!film.preview||failed.has(film.id))continue
      const weight=d+Math.abs(clip.x)*1.8+Math.abs(clip.y)-(active.has(film.id)?.5:0)
      if(weight<(ranks.get(film)??Infinity))ranks.set(film,weight)
    }
    // On a phone only the closest screen needs a live video surface.
    const budget=mobile?1:4
    const visible=[...ranks.keys()].sort((a,b)=>ranks.get(a)-ranks.get(b)).slice(0,budget)
    for(const id of active.keys())if(!visible.some(f=>f.id===id))release(id)
    for(const film of visible)if(!active.has(film.id))start(film)
    for(const f of faces){
      const {film,ratio,still}=f.userData.display
      const feed=active.get(film.id)
      if(!feed?.playing||!feed.video.videoWidth){show(f,still);continue}
      if(!feed.views.has(ratio)){
        const v=new T.VideoTexture(feed.video)
        feed.views.set(ratio,cover(v,feed.video,ratio))
      }
      show(f,feed.views.get(ratio))
    }
  }
  return {watch,warmVideo,update,dispose:stop,get count(){return active.size}}
}
