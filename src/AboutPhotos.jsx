import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Maximize2, Minimize2 } from 'lucide-react'
import { aboutPhotos, cardImage, photoPreview } from './data/photos.mjs'
import { asset } from './data/asset'
import { padded } from './data/catalog.mjs'
import './about.css'

const count=aboutPhotos.length

export default function AboutPhotos({initial,expanded,setExpanded,compact}) {
  const [index,select]=useState(initial??0)
  const photo=aboutPhotos[index]
  const frame=useRef(null), start=useRef(null), swiped=useRef(false)
  const move=delta=>select(i=>(i+delta+count)%count)

  useEffect(()=>{
    function key(e){
      if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault()
        move(e.key==='ArrowRight'?1:-1)
      }else if(expanded&&e.key==='Escape'){
        e.preventDefault()
        setExpanded(false)
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[expanded,setExpanded])

  // The full frame stays in the same dialog. The active photo and control
  // focus survive the change, even if the biography was scrolled on a phone.
  useEffect(()=>{
    frame.current.closest('.panel-content').scrollTop=0
  },[expanded])

  function begin(e){
    if(!e.isPrimary||e.button!==0)return
    swiped.current=false
    start.current={x:e.clientX,y:e.clientY,id:e.pointerId}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function finish(e){
    const p=start.current
    if(!p||p.id!==e.pointerId)return
    start.current=null
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    swiped.current=Math.hypot(dx,dy)>12
    if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.4)move(dx<0?1:-1)
  }

  const src=asset(photoPreview(photo,compact&&!expanded))
  const title=expanded?'Return to bio':'Expand photo'
  return <section className="about-photos" data-photo={photo.id} aria-label="Photos of David Camick" aria-roledescription="carousel">
    <button ref={frame} className="photo-frame" aria-label={title} title={title} aria-expanded={expanded}
      aria-describedby="photo-description" onPointerDown={begin} onPointerUp={finish}
      onPointerCancel={()=>{start.current=null}}
      onClick={e=>{if(!swiped.current||e.detail===0)setExpanded(!expanded)}}
      style={{'--photo-backdrop':'url("'+src+'")'}}>
      <img key={photo.id} src={src} decoding="async" alt={photo.alt} draggable={false} style={{objectPosition:photo.focus}}/>
      <span>{expanded?<><Minimize2 size={15}/>Back to bio</>:<Maximize2 size={16}/>}</span>
    </button>
    <div className="photo-caption">
      <button className="round" aria-label="Previous photo" onClick={()=>move(-1)}><ArrowLeft size={17}/></button>
      <div aria-live="polite" aria-atomic="true">
        <span className="mono">{padded(index+1)} / {padded(count)}</span>
        <strong>{photo.title}</strong>
        <span id="photo-description" className="sr">{photo.alt}</span>
      </div>
      <button className="round" aria-label="Next photo" onClick={()=>move(1)}><ArrowRight size={17}/></button>
    </div>
    <div className="photo-strip" role="group" aria-label="Choose a photo">
      {aboutPhotos.map((item,i)=>
        <button key={item.id} aria-label={'Show '+item.title} aria-current={i===index?'true':undefined}
          onClick={()=>select(i)}>
          <img src={asset(cardImage(item.src,compact))} decoding="async" alt="" draggable={false} style={{objectPosition:item.focus}}/>
        </button>)}
    </div>
  </section>
}
