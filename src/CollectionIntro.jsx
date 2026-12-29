import React,{useEffect,useRef,useState} from 'react'
import { ArrowRight, ArrowUpRight, ChevronsUp, Maximize2, Play, X } from 'lucide-react'
import { chapters, padded, projects } from './data/catalog.mjs'
import { projectScreens } from './data/projectScreens.mjs'
import { aboutPhotos, cardImage } from './data/photos.mjs'
import { asset } from './data/asset.js'

const editions=[
  null,
  ['Football media team','I travel with Alabama Football to shoot games, edit social reels and make internal films for the team. My reels have earned over 5 million impressions.'],
  ['Head of video','I lead video at Two Dimes and film live shows for venues and fraternities around Tuscaloosa.'],
]
const bio='I film Alabama Football, build apps and study public health. I’m on the pre-med track and hope to become a pediatric endocrinologist.'
// Feature Soar without changing the desk numbers or deep links in the lab.
const labOrder=[2,1,4,3,0]

function PreviewStack({j}){
  const {chapter}=j
  const start=useRef(null),list=useRef(null)
  // Native lazy loading reaches well beyond this short scroll area. Keep
  // unseen artwork off the connection if someone moves to the next room.
  const defer=j.compact&&typeof IntersectionObserver!=='undefined'&&!window.__camickFiles
  useEffect(()=>{
    if(!defer)return
    const observer=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)if(isIntersecting){
        target.src=target.dataset.preview
        observer.unobserve(target)
      }
    },{root:list.current,rootMargin:'48px 0px'})
    list.current.querySelectorAll('img[data-preview]').forEach(img=>observer.observe(img))
    return ()=>observer.disconnect()
  },[defer])
  function artwork(path,first){
    const src=asset(cardImage(path,j.compact))
    if(first)return {src}
    return defer ? {'data-preview':src} : {src,loading:'lazy'}
  }
  // Let the browser pan the list. Only a fresh outward swipe that starts
  // at an edge can leave the chapter, never the swipe that reached it.
  function begin(e){
    const el=e.currentTarget
    start.current=e.touches.length===1?{
      x:e.touches[0].clientX,y:e.touches[0].clientY,
      top:el.scrollTop<=1,bottom:el.scrollHeight-el.clientHeight-el.scrollTop<=1
    }:null
  }
  function finish(e){
    const from=start.current
    start.current=null
    if(!from||j.walking||e.changedTouches.length!==1)return
    const dx=from.x-e.changedTouches[0].clientX,dy=from.y-e.changedTouches[0].clientY
    if(Math.abs(dy)<64||Math.abs(dy)<Math.abs(dx)*1.4)return
    if(dy>0?from.bottom:from.top)j.step(Math.sign(dy),true)
  }
  return <div ref={list} className="preview-stack" role="group" aria-label={chapter.name+' previews'}
      onTouchStart={begin} onTouchEnd={finish} onTouchCancel={()=>{start.current=null}}>
    {chapter.films.map((f,i)=>{
      const external=j.compact&&f.mobileExternal
      const preview=<>
        <img {...artwork(f.poster,i===0)} decoding="async" alt="" draggable={false}/>
        <span className="preview-caption"><i><Play size={15} fill="currentColor"/></i>
          <strong>{f.title}</strong>{f.duration&&<small>{f.duration}</small>}
          {external&&<ArrowUpRight size={16}/>}
        </span>
      </>
      return external?
        <a key={f.id} href={f.href} target="_blank" rel="noopener noreferrer" aria-label={'Watch '+f.title+' in '+f.provider}>{preview}</a>:
        <button key={f.id} aria-label={'Watch '+f.title} onClick={()=>j.open(f.id)}>{preview}</button>
    })}
    {chapter.id==='lab'&&labOrder.map(i=>{
      const [name,platform,summary]=projects[i]
      return <button key={name} aria-label={name} onClick={()=>j.openPrint({project:i})}>
        <img {...artwork(projectScreens[i].src,i===labOrder[0])} decoding="async" alt={projectScreens[i].alt} draggable={false}/>
        <span className="preview-caption"><strong>{name}</strong><small>{platform}</small><ArrowUpRight size={17}/></span>
        {i===labOrder[0]&&<span className="project-summary">{summary}</span>}
      </button>
    })}
    {chapter.id==='camp'&&aboutPhotos.map((photo,i)=>
      <button key={photo.id} aria-label={'View '+photo.title} onClick={()=>j.openPrint({photo:i})}>
        <img {...artwork(photo.src,i===0)} decoding="async" alt={photo.alt} draggable={false} style={{objectPosition:photo.focus}}/>
        <span className="preview-caption"><strong>{photo.title}</strong><Maximize2 size={16}/></span>
      </button>)}
  </div>
}

export default function CollectionIntro({j}){
  const {index,chapter}=j
  // A direct link may start in a dialog. Wait to mount the list until it's
  // needed, then retain its scroll position across subsequent dialog visits.
  const [showStack,setShowStack]=useState(!j.page)
  useEffect(()=>{if(!j.page)setShowStack(true)},[j.page])
  const button=index===4?'View projects':index===5?'About me':index===6?'Life Teen films':'View '+chapter.films.length+' films'
  const next=['','Live & events','Original films','Back to studio','More about me','Faith & service','Get in touch']
  const [role,body]=editions[index]||[chapter.category,index===5?bio:chapter.intro]
  return <section aria-label={chapter.name+' overview'} className={'collection-intro collection-'+chapter.id+(j.compact?' mobile-collection':'')}>
    <header className="preview-heading">
      <div className="edition mono"><span>{padded(index)} / {padded(chapters.length-1)}</span><i/>{role}</div>
      <div className="collection-tools">
        <button className="mono" onClick={()=>j.open('menu')}>Menu</button>
        <button className="quiet-scene round" aria-label="Hide overview" onClick={()=>j.overview(false)}><X size={20}/></button>
      </div>
      <h2>{index===5?chapter.title:chapter.name}</h2>
      <p>{body}</p>
    </header>
    {(!j.page||showStack)&&<PreviewStack j={j}/>}
    <div className="collection-links">
      <button className="primary pill" onClick={()=>j.open('gallery')}>{button}<ArrowUpRight size={16}/></button>
      <button className="next-destination" onClick={()=>j.step(1)} aria-label={next[index]}>
        {j.compact?<><span><small className="mono">Swipe or tap</small>{next[index]}</span>
          <ChevronsUp aria-hidden="true" size={23} className="swipe-lift"/></>:<>{next[index]}<ArrowRight size={19}/></>}
      </button>
    </div>
  </section>
}
