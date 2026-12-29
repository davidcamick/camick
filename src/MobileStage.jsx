import React,{useEffect,useRef,useState} from 'react'
import { poster } from './world/mobileTour.mjs'

// Use the browser's inline video compositor. There is no drawing loop,
// decoder or 3D scene running while the visitor is reading the portfolio.
function Flight({trip,state,finish,prepareStill}){
  const ref=useRef(null)
  useEffect(()=>{
    const video=ref.current
    let active=true,timer,lastTime=0
    const done=()=>{if(active)finish(trip)}
    // Low power mode can refuse play(), or leave it pending indefinitely.
    // A frozen connection must never block the next collection.
    const guard=()=>{
      clearTimeout(timer)
      // Allow one initial HD buffer, then bail out quickly on any stall.
      const bufferingHD=!video.readyState&&trip.clip.includes('/hd/')
      if(!document.hidden)timer=setTimeout(done,bufferingHD?1400:850)
    }
    const update=()=>{
      if(video.currentTime<=lastTime)return
      // Once the movie covers the outgoing shot, decode its destination
      // underneath it so the old room never flashes through on arrival.
      if(lastTime<.2&&video.currentTime>=.2)prepareStill(trip)
      lastTime=video.currentTime
      if(video.duration>0)state.progress=lastTime/video.duration
      guard()
    }
    const visibility=()=>{
      guard()
      if(document.hidden)video.pause()
      else video.play()?.catch(error=>{if(error.name!=='AbortError')done()})
    }
    video.onplaying=()=>{video.classList.add('playing');guard()}
    video.ontimeupdate=update
    video.onerror=video.onended=done
    video.muted=true
    video.src=trip.clip
    document.addEventListener('visibilitychange',visibility)
    visibility()
    return ()=>{
      active=false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange',visibility)
      video.onplaying=video.ontimeupdate=video.onended=video.onerror=null
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  },[trip])
  return <video ref={ref} muted playsInline disablePictureInPicture/>
}

export default function MobileStage({stage,journey:j}){
  const trip=j.state.tour
  const [webpOnly,setWebpOnly]=useState(false)
  const [failed,setFailed]=useState(false)
  const [arriving,prepareStill]=useState(null)
  const zone=trip&&trip===arriving?j.index:j.zone
  useEffect(()=>{document.getElementById('studio-cover')?.remove()},[])
  return <div ref={stage} className="stage mobile-stage" aria-hidden="true"
      data-zone={j.zone} data-tour={trip?'moving':'still'}>
    <picture>
      {!webpOnly&&<>
        <source type="image/avif" media="(orientation:landscape)" srcSet={poster(zone,true,'avif')}/>
        <source type="image/avif" srcSet={poster(zone,false,'avif')}/>
      </>}
      <source media="(orientation:landscape)" srcSet={poster(zone,true)}/>
      {/* A detached img with src starts a second download in WebKit before
          React inserts it into this picture. Let the browser select one source. */}
      <source srcSet={poster(zone,false)}/>
      <img alt="" draggable="false" onLoad={()=>setFailed(false)} onError={e=>{
        // Picture handles unsupported codecs but doesn't retry a broken file.
        if(!webpOnly&&e.currentTarget.currentSrc.endsWith('.avif'))setWebpOnly(true)
        else setFailed(true)
      }}/>
    </picture>
    {failed&&<div className="standby"><strong>CAMICK</strong></div>}
    {trip&&<Flight key={trip.clip} trip={trip} state={j.state} finish={j.finishFlight} prepareStill={prepareStill}/>}
  </div>
}
