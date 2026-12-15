import React,{useRef,useState} from 'react'
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, ChevronsUp, Maximize2, Play, X } from 'lucide-react'
import { padded, projects } from './data/catalog.mjs'
import { projectScreens } from './data/projectScreens.mjs'
import { aboutPhotos } from './data/photos.mjs'
import { asset } from './data/asset.js'

const editions=[
  null,
  ['Football media team','5M+ reel impressions','I travel with Alabama Football to shoot games, edit social reels and make internal films for the team.'],
  ['Head of video','Two Dimes Bama','I lead video at Two Dimes and film live shows for venues and fraternities around Tuscaloosa.'],
]
const shortTitle={'bama-cinematic':'Season film','fsu-static':'Florida State'}
const bio='I film Alabama Football, build apps and study public health. I’m on the pre-med track and hope to become a pediatric endocrinologist.'

function PreviewStack({j}){
  const {chapter}=j
  const start=useRef(null)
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
  return <div className="preview-stack" role="group" aria-label={chapter.name+' previews'}
      onTouchStart={begin} onTouchEnd={finish} onTouchCancel={()=>{start.current=null}}>
    {chapter.films.map(f=>{
      const preview=<>
        <img src={asset(f.poster)} alt="" draggable={false}/>
        <span className="preview-caption"><i><Play size={15} fill="currentColor"/></i>
          <strong>{f.title}</strong>{f.duration&&<small>{f.duration}</small>}
          {f.mobileExternal&&<ArrowUpRight size={16}/>}
        </span>
      </>
      return f.mobileExternal?
        <a key={f.id} href={f.href} target="_blank" rel="noopener noreferrer" aria-label={'Watch '+f.title+' in '+f.provider}>{preview}</a>:
        <button key={f.id} aria-label={'Watch '+f.title} onClick={()=>j.open(f.id)}>{preview}</button>
    })}
    {chapter.id==='lab'&&projects.map(([name,platform],i)=>
      <button key={name} aria-label={name} onClick={()=>j.openPrint({project:i})}>
        <img src={asset(projectScreens[i].src)} alt={projectScreens[i].alt} draggable={false}/>
        <span className="preview-caption"><strong>{name}</strong><small>{platform}</small><ArrowUpRight size={17}/></span>
      </button>)}
    {chapter.id==='camp'&&aboutPhotos.map((photo,i)=>
      <button key={photo.id} aria-label={'View '+photo.title} onClick={()=>j.openPrint({photo:i})}>
        <img src={asset(photo.src)} alt={photo.alt} draggable={false} style={{objectPosition:photo.focus}}/>
        <span className="preview-caption"><strong>{photo.title}</strong><Maximize2 size={16}/></span>
      </button>)}
  </div>
}

function Thumbnails({j}){
  const rail=useRef(null)
  const [end,setEnd]=useState(false)
  const jump=()=>{
    const el=rail.current
    el.scrollTo({left:end?0:el.scrollLeft+el.clientWidth*.9,behavior:j.state.reduced?'instant':'smooth'})
  }
  const list=j.chapter.films
  return <div className={'reel-rail'+(list.length>4?' extended':'')} style={{'--count':Math.min(4,list.length)}}>
    <div className="thumbs" ref={rail} role="group" aria-label={j.chapter.name+' previews'} onScroll={e=>{
      const r=e.currentTarget
      setEnd(r.scrollWidth-r.clientWidth-r.scrollLeft<8)
    }}>
      {list.map(f=><button key={f.id} title={f.title} aria-label={'Watch '+f.title} onClick={()=>j.open(f.id)}>
        <span><img src={asset(f.poster)} alt="" onError={e=>{e.currentTarget.hidden=true}}/>
          <Play size={14} strokeWidth={1.5} fill="currentColor"/>{f.duration&&<small>{f.duration}</small>}
        </span>
        <b>{shortTitle[f.id]||f.title}</b>
      </button>)}
    </div>
    {list.length>4&&<button onClick={jump} aria-label={end?'First films':'More films'} className="more-thumbs">
        {end?<ChevronLeft size={16}/>:<ChevronRight size={16}/>}
      </button>}
  </div>
}

export default function CollectionIntro({j}){
  const {index,chapter}=j
  const close=<button className="quiet-scene" aria-label="Hide overview" onClick={()=>j.overview(false)}><X size={17}/></button>
  const button=index===4?'View projects':index===5?'About me':index===6?'Life Teen films':'View '+chapter.films.length+' films'
  const next=['','Live & events','Original films','Back to studio','More about me','Faith & service','Get in touch']
  const links=<div className="collection-links">
    <button className="primary pill" onClick={()=>j.open('gallery')}>{button}{index===3?<Play size={13} fill="currentColor"/>:<ArrowUpRight size={16}/>}</button>
    <button className="next-destination" onClick={()=>j.step(1)} aria-label={next[index]}>
      {j.compact?<><span><small className="mono">Swipe or tap</small>{next[index]}</span>
        <ChevronsUp aria-hidden="true" size={19} className="swipe-lift"/></>:<>{next[index]}<ArrowRight size={16}/></>}
    </button>
  </div>

  if(j.compact){
    const [role,note,body]=editions[index]||[chapter.category,null,index===5?bio:chapter.intro]
    return <section aria-label={chapter.name+' overview'} className={'collection-intro mobile-collection mobile-'+chapter.id}>
      <div className="preview-heading">
        <div className="edition mono"><span>{padded(index)}</span>{role}{note&&<><i/>{note}</>}</div>
        {close}
        <h2>{index===5?chapter.title:chapter.name}</h2>
        <p>{body}</p>
      </div>
      <PreviewStack j={j}/>
      {links}
    </section>
  }

  if(index>=3)return <section aria-label={chapter.name+' overview'} className={'collection-intro scene-dock dock-'+chapter.id}>
    <div className="dock-title"><h2>{index===5?chapter.title:chapter.name}</h2>{close}</div>
    {index===4&&<div className="extras" role="group" aria-label="Development projects">
      {projects.map(([name],i)=><button key={name} onClick={()=>j.openPrint({project:i})}>
        {name}<ArrowUpRight size={13}/>
      </button>)}
    </div>}
    {index===5&&<p>{bio}</p>}
    {links}
  </section>
  const [role,note,body]=editions[index]
  return <section aria-label={chapter.name+' overview'} className="collection-intro">
    <div className="edition mono"><span>{padded(index)}</span>{role}<i/>{note}</div>
    {close}
    <h2>{chapter.title}</h2>
    <p>{body}</p>
    <Thumbnails j={j}/>
    {links}
  </section>
}
