import { films } from '../data/catalog.mjs'
import { aboutPhotos } from '../data/photos.mjs'
import { asset, cachedMedia } from '../data/asset.js'

// Local excerpts are fast-start H.264. Keep the compressed bytes, never a
// decoder per movie. In particular Safari can request byte ranges for a
// <video> even when an ordinary GET for the URL is already in HTTP cache.
export function primeMedia(){
  const controller=new AbortController()
  const { signal }=controller
  const owned=new Map()
  async function load(progress=()=>{}){
    if(window.__camickFiles){progress(1);return}
    const paths=new Set([...aboutPhotos.map(p=>p.src), ...films.map(f=>f.poster)])
    if(!navigator.connection?.saveData){
      for(const f of films)if(f.preview)paths.add(f.preview)
      paths.add('/assets/dimes/club.mp3')
    }
    const queue=[...paths].filter(p=>p.startsWith('/'))
    const total=queue.length
    let completed=0
    // Optional artwork must never strand a visitor behind the opening titles.
    const limit=setTimeout(()=>controller.abort(),14500)
    async function worker(){
      while(queue.length&&!signal.aborted){
        const path=queue.shift()
        try{
          const response=await fetch(asset(path),{signal,cache:'force-cache'})
          if(!response.ok)continue
          const bytes=await response.blob()
          if(signal.aborted||!bytes.size)continue
          if(/\.mp4$/.test(path)){
            const url=URL.createObjectURL(bytes)
            owned.set(path,url)
            cachedMedia.set(path,url)
          }
        }catch{/* Use the normal URL on demand if prefetch was interrupted. */}
        finally{progress(++completed/total)}
      }
    }
    try{await Promise.all(Array.from({length:5},worker))}
    finally{clearTimeout(limit);progress(1)}
  }
  return {load,dispose(){
    controller.abort()
    for(const [key,url] of owned){
      if(cachedMedia.get(key)===url)cachedMedia.delete(key)
      URL.revokeObjectURL(url)
    }
    owned.clear()
  }}
}
