import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, ArrowRight, Download, Play, Pause, X, Instagram, Mail, Info, ChevronDown, MessageCircle, MountainSnow, Disc3, ChevronsUpDown, DoorOpen } from 'lucide-react'
import { asset } from './data/asset'
import { chapters, films, reel, projects, padded, email, instagram, resume } from './data/catalog.mjs'
import { keepsakes } from './venues/bedroomPath.mjs'
import { backstage } from './world/route.mjs'
import { CONTACT } from './data/site'
import ArtistCredits from './ArtistCredits'
import ProjectDetail from './ProjectDetail'
import { projectScreens } from './data/projectScreens.mjs'
import Contact, { ContinueTour } from './Contact'

import AboutPhotos from './AboutPhotos'
import { aboutPhotos, cardImage, photoPreview } from './data/photos.mjs'

const fallbackPhoto=aboutPhotos.find(photo=>photo.id==='overlook')

function ContactLinks() {
  return <div className="contact-links">
    <a href={'mailto:'+email}><Mail size={17}/><span>{email}</span></a>
    <a href={'sms:'+CONTACT.phone}><MessageCircle size={17}/><span>{CONTACT.phoneLabel}</span></a>
    <a href={instagram} target="_blank" rel="noreferrer"><Instagram size={17}/><span>@davidcamick</span></a>
  </div>
}

function FlashControl({j}){
  const [gentle,set]=useState(j.state.clubControls.gentle)
  return <button aria-pressed={gentle} onClick={()=>{
    const c=j.state.clubControls
    c.gentle=!gentle
    if(c.gentle&&c.look===9)c.look=-1
    j.state.invalidate=true
    set(c.gentle)
  }}>Reduce flashes · {gentle?'On':'Off'}</button>
}

function Menu({j}) {
  const [preview,setPreview]=useState(j.index)
  const selected=chapters[preview]
  const jump=i=>{
    j.go(i,'pushState',false,true)
    j.open(i?'gallery':'reel')
  }
  return <div className="index-grid">
    <div className="index-nav">
      <p className="eyebrow mono">Portfolio &nbsp; / &nbsp; 2027</p>
      {chapters.map(({id,name,films:works},i)=>
        <div className="index-entry" key={id} onMouseEnter={()=>setPreview(i)} onFocus={()=>setPreview(i)}>
          <button className="index-row" onClick={()=>j.go(i)}>
            <small className="mono">{padded(i)}</small>{i?name:'Home'}<ArrowUpRight/>
          </button>
          {i!==0 && <button className="index-shortcut mono" onClick={()=>jump(i)} aria-label={'Open '+name}>
            {works.length?'Films':'Read'}<ArrowRight size={14}/>
          </button>}
        </div>)}
      {j.graphics==='ready'&&!j.scrollOnly&&<div className="house-links">
        <button onClick={()=>j.visit('balcony')}><MountainSnow size={17}/>Mountain balcony</button>
        <button onClick={()=>j.visit('elevator')}><ChevronsUpDown size={17}/>Elevator</button>
        <button onClick={()=>j.visit('room-door')}><DoorOpen size={17}/>David’s room</button>
        <button onClick={()=>j.visit('fireside')}><Disc3 size={17}/>Listening room</button>
      </div>}
      {j.graphics==='ready'&&!j.scrollOnly&&!j.walking&&j.zone!==0&&<div className="house-links">
        <button onClick={j.exploreHere}><DoorOpen size={17}/>Walk here</button>
      </div>}
      {j.index===2&&j.graphics==='ready'&&!j.scrollOnly&&<div className="house-links">
        <button onClick={()=>{j.state.launchDecks=true;j.dismiss()}}><Disc3 size={17}/>DJ booth</button>
        <FlashControl j={j}/>
      </div>}
      {j.index===2&&j.graphics==='ready'&&!j.scrollOnly&&<details className="backstage-list">
        <summary>Artist green rooms</summary>
        {backstage.map(room=><button key={room.id} onClick={()=>j.visit(room.id)}>{room.name}<ArrowUpRight size={15}/></button>)}
      </details>}
      <div className="quick">
        <button onClick={()=>j.open('reel')}>Cover Reel + résumé <Play size={14} fill="currentColor"/></button>
        <button onClick={()=>j.open('contact')}>Contact <ArrowUpRight size={18}/></button>
      </div>
    </div>
    <div className={'menu-preview'+(preview===4?' preview-lab':'')}>
      <Preview key={preview} compact={j.compact} film={selected.films[0] || (preview?{poster:preview===4?projectScreens[2].src:photoPreview(aboutPhotos[0],j.compact)}:reel)}/>
      <div><em className="mono">{selected.category}</em>
        <button onClick={()=>jump(preview)}>
          {preview?'Open '+selected.name:'Watch the reel'}<ArrowRight size={22}/>
        </button>
      </div>
    </div>
  </div>
}

function Software({initial=0}) {
  const [active,setActive]=useState(initial??0)
  return <div className="projects">{projects.map(([title,kind,,url],i)=>{
    const open=active===i
    return <article key={title} className="project">
      <h3><button aria-expanded={open} aria-controls={'project-'+i} onClick={()=>setActive(open?-1:i)}>
        <span className="project-no mono">{padded(i+1)}</span>
        <span className="project-title">{title}</span>
        <small className="mono">{kind}</small>
        <ChevronDown size={18}/>
      </button></h3>
      <div id={'project-'+i} hidden={!open}>
        {open&&<ProjectDetail index={i}/>}
        {url&&<a className="film-link" href={url} target="_blank" rel="noreferrer">
          {title==='Soar'?'App Store':'River Pitch results'} <ArrowUpRight size={16}/>
        </a>}
      </div>
    </article>
  })}</div>
}

function Footer({j}) {
  const next=chapters[j.index+1]
  return <div className="gallery-tail">
    <button onClick={j.dismiss}>Return to scene</button>
    {!j.walking&&<button onClick={()=>{j.close();j.step(1)}}>{j.index===4?'More about me':next?.name || 'Get in touch'}<ArrowRight size={20}/></button>}
  </div>
}

function Profile({j}) {
  const {index,chapter:c}=j
  const about=c.id==='camp'
  const [expanded,setExpanded]=useState(about&&j.state.selectedPhoto!=null)
  return <>
    <div className={'description '+(about?'bio':'')+(expanded?' bio-expanded':'')}>
      <div hidden={expanded}>
        <div className="eyebrow mono">{padded(index)} / {padded(chapters.length-1)} <i/>{c.category}</div>
        <h2>{c.title}</h2>
        <p>{c.intro}</p><p>{c.detail}</p>
        {about && <ContactLinks/>}
      </div>
      {about && <AboutPhotos initial={j.state.selectedPhoto} expanded={expanded} setExpanded={setExpanded} compact={j.compact}/>}
    </div>
    {c.id==='lab' && <Software initial={j.state.selectedProject}/>}
    {!expanded && <Footer j={j}/>}
  </>
}

function ExternalLink({film}) {
  return <a className="film-link" href={film.href} target="_blank" rel="noreferrer">
    Open in {film.provider}<ArrowUpRight size={16}/>
  </a>
}

// Drive's cross-origin player can crop the video on phones while its audio
// keeps playing. Always use the full viewer there, even on a direct film URL.
function FilmScreen({film,compact,play}) {
  const external=compact&&film.mobileExternal
  if(external)return <a className="showcase-play watch-external" aria-label={'Watch '+film.title+' in '+film.provider}
      href={film.href} target="_blank" rel="noopener noreferrer">
    <img src={asset(film.poster)} alt=""/>
    <span><Play size={15} fill="currentColor"/>Watch in {film.provider}<ArrowUpRight size={16}/></span>
    {film.duration&&<span className="film-duration mono">{film.duration}</span>}
  </a>
  if(play)return <Poster film={film} play={play} compact={compact}/>
  return <iframe allowFullScreen title={film.title} src={film.embed}
    allow="autoplay; fullscreen; picture-in-picture; encrypted-media" referrerPolicy="strict-origin-when-cross-origin"/>
}

function Reel({compact}) {
  const external=compact&&reel.mobileExternal
  return <article className="player">
    <div className="player-head">
      <div>
        <span className="eyebrow mono">2027 portfolio</span>
        <h2>{reel.title}</h2>
      </div>
      <a className="pill primary" href={asset(resume)} target="_blank" rel="noreferrer"><Download size={16}/> 2026 résumé <small>PDF</small></a>
    </div>
    <div className="screen" style={{backgroundImage:'url("'+asset(reel.poster)+'")'}}><FilmScreen film={reel} compact={compact}/></div>
    {!external&&<div className="player-foot"><ExternalLink film={reel}/></div>}
  </article>
}

// One silent decoder for the selected title. Keep the original still visible
// until playback starts, including browsers that decline inline autoplay.
function Preview({film,compact,paused=false,onPlaying}) {
  const [posterError,setPosterError]=useState(false)
  const [running,setRunning]=useState(false)
  const [allow,setAllow]=useState(false)
  const [hidden,setHidden]=useState(false)
  const [failed,setFailed]=useState(false)
  const video=useRef(null)
  useEffect(()=>{
    if(compact)return
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    const connection=navigator.connection
    const update=()=>{
      setHidden(document.hidden)
      setAllow(!motion.matches&&!connection?.saveData)
    }
    update()
    document.addEventListener('visibilitychange',update)
    for(const q of [motion,connection])q?.addEventListener?.('change',update)
    return ()=>{
      document.removeEventListener('visibilitychange',update)
      for(const q of [motion,connection])q?.removeEventListener?.('change',update)
    }
  },[compact])
  const motion=!compact&&allow&&film.preview&&!failed
  useEffect(()=>{
    const node=video.current
    if(!node)return
    if(paused||hidden){node.pause();return}
    let live=true
    node.muted=true
    node.play()?.catch(error=>{
      if(live&&error.name!=='AbortError')setFailed(true)
    })
    return ()=>{live=false; node.pause()}
  },[motion,paused,hidden])
  useEffect(()=>{onPlaying?.(!!motion&&running)},[motion,running,onPlaying])
  return <>
    {posterError?<span className="poster-fallback mono">{film.provider==='YouTube'?'Life Teen · Camp Covecrest':film.kind}</span>:
      <img src={asset(film.poster)} loading="lazy" decoding="async" alt="" onError={()=>setPosterError(true)}/>}
    {motion&&<video aria-hidden="true" ref={video} muted playsInline loop disablePictureInPicture
      src={asset(film.preview)} onPlaying={()=>setRunning(true)} onError={()=>setFailed(true)}
      className={running?'running':''}/>}
  </>
}

function Poster({film,play,compact}) {
  const [paused,setPaused]=useState(false)
  const [motion,setMotion]=useState(false)
  return <>
    <button className="showcase-play" aria-label={'Play '+film.title} onClick={play}>
      <Preview film={film} compact={compact} paused={paused} onPlaying={setMotion}/>
      <span className="play-icon"><Play size={22} fill="currentColor" strokeWidth={1}/></span>
      {film.duration&&<span className="film-duration mono">{film.duration}</span>}
    </button>
    {motion&&<button className="loop-toggle mono" aria-label={paused?'Resume preview':'Pause preview'} onClick={()=>setPaused(!paused)}>
      {paused?<Play size={12} fill="currentColor"/>:<Pause size={12} fill="currentColor"/>}Preview
    </button>}
  </>
}

function Showcase({j,playing}) {
  const {chapter:c}=j
  const list=c.films
  const [details,setDetails]=useState(false)
  const [credits,setCredits]=useState(false)
  const active=list.findIndex(f=>f.id===playing?.id)
  const [selected,setSelected]=useState(()=>Math.max(0,active,list.findIndex(f=>f.id===j.selectedFilm)))
  const pos=active>=0?active:selected
  const film=list[pos]
  const external=j.compact&&film.mobileExternal
  const touch=useRef(null), holder=useRef(null)
  useEffect(()=>{
    if(!j.compact||credits)return
    // The parent dialog is still hidden when the first film mounts.
    const id=requestAnimationFrame(()=>{
      const selected=holder.current?.querySelector('.film-picker [aria-current]')
      if(!selected)return
      const rail=selected.parentNode
      rail.scrollTo({left:selected.offsetLeft+(selected.offsetWidth-rail.clientWidth)/2,behavior:j.state.reduced?'instant':'smooth'})
    })
    return ()=>cancelAnimationFrame(id)
  },[pos,j.compact,j.state,credits])
  const showCredits=()=>{
    // Unmount the remote player to stop the soundtrack while reading.
    if(playing)j.open('gallery')
    setSelected(pos)
    setDetails(false)
    setCredits(true)
  }
  const step=to=>{
    if(c.additionalArtists&&!credits&&to===list.length)return showCredits()
    const index=(to+list.length)%list.length
    if(index===pos&&!credits)return
    const panel=holder.current?.closest('.panel-content')
    if(panel)panel.scrollTop=0
    setCredits(false)
    setDetails(false)
    setSelected(index)
    if(playing)j.open(list[index].id)
  }
  const move=direction=>step(credits?(direction<0?pos:0):pos+direction)
  const previousCredits=useRef(false)
  useEffect(()=>{
    if(credits===previousCredits.current)return
    previousCredits.current=credits
    const panel=holder.current?.closest('.panel-content')
    if(panel)panel.scrollTop=0
    holder.current?.querySelector(credits?'.artist-credits h2':'.showcase-play')?.focus({preventScroll:true})
  },[credits])
  // Keep the same selection when returning from a deep-linked player.
  useEffect(()=>{
    if(active>=0){setSelected(active);setDetails(false)}
    const scroller=holder.current?.closest('.panel-content')
    if(scroller)scroller.scrollTop=0
  },[active])
  useEffect(()=>{
    if(details)holder.current?.querySelector('.collection')?.scrollIntoView({block:'nearest'})
  },[details])
  function key(e){
    if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      move(e.key==='ArrowRight'?1:-1)
    }
  }
  useEffect(()=>{
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  function swipe(e){
    const start=touch.current
    touch.current=null
    if(!start||e.changedTouches.length!==1)return
    const {clientX,clientY}=e.changedTouches[0]
    const dx=clientX-start.clientX,dy=clientY-start.clientY
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1)
  }
  return <article ref={holder} className="showcase" data-film={credits?undefined:film.id}
      onTouchStart={e=>{touch.current=e.touches.length===1&&!e.target.closest('.film-picker')?e.touches[0]:null}}
      onTouchEnd={swipe} onTouchCancel={()=>{touch.current=null}}>
    {credits?<ArtistCredits chapter={c} select={step} back={()=>step(pos)} compact={j.compact}/>:<div className="showcase-main">
      <div className="screen feature-screen" key={'frame-'+film.id}>
        <FilmScreen film={film} compact={j.compact} play={playing?null:()=>j.open(film.id)}/>
      </div>
      <div className="film-info" aria-live="polite" aria-atomic="true">
        <div key={film.id}>
          <span className="eyebrow mono">{film.kind}</span>
          <h2>{film.title}</h2>
          <p>{film.note}</p>
        </div>
        <div className="film-links">
          {!external&&<ExternalLink film={film}/>}
          {!playing&&<button className="context-link" aria-expanded={details} aria-controls="collection"
            onClick={()=>setDetails(!details)}><Info size={15}/>About this series</button>}
        </div>
        <div id="collection" className="collection" hidden={!details||!!playing}>
          <p>{c.intro}</p><p>{c.detail}</p>
        </div>
        {c.additionalArtists&&<button className="artist-link" aria-label="Artist credits" onClick={showCredits}>
          <span>Artist credits{!playing&&<small>{c.additionalArtists.join(', ')} & more</small>}</span>
          <ArrowRight size={17}/>
        </button>}
      </div>
      <nav className="film-nav" aria-label="Browse films">
        <button className="round" aria-label="Previous film" onClick={()=>step(pos-1)}><ArrowLeft size={20}/></button>
        <span className="film-position mono">{padded(pos+1)} <span>/ {padded(list.length)}</span></span>
        <div className="film-picker">{list.map((f,i)=>
          <button key={f.id} onClick={()=>step(i)} aria-label={'Select '+f.title} title={f.title}
            aria-current={i===pos?'true':undefined}>{j.compact?<><img src={asset(cardImage(f.poster))} loading="lazy" decoding="async" alt=""
              onError={e=>{const src=asset(photoPreview(fallbackPhoto));if(e.currentTarget.getAttribute('src')!==src)e.currentTarget.src=src}}/>
              <span>{f.title}</span></>:<i/>}</button>)}</div>
        <button className="round" aria-label="Next film" onClick={()=>step(pos+1)}><ArrowRight size={20}/></button>
      </nav>
    </div>}
  </article>
}

export default function Panel({journey:j}) {
  const panel=useRef(null), close=useRef(null), outside=useRef(false)
  const {page}=j
  const memory=page==='memory'&&keepsakes[j.state.keepsake]
  const film=page==='reel'?reel:films.find(f=>f.id===page)
  const viewing=film && film!==reel
  const showcase=(page==='gallery' && j.chapter.films.length>0)||viewing
  const label=memory?.title || film?.title || (page==='gallery'?j.chapter.name:page==='menu'?'Portfolio index':page==='continue'?'Choose next section':'Contact David')
  const section=showcase?'showcase-'+j.chapter.id:page==='gallery'?j.chapter.id:page
  useEffect(()=>{
    const el=panel.current
    el.showModal()
    return ()=>el.close()
  },[])
  useEffect(()=>{
    close.current?.focus({preventScroll:true})
    panel.current.querySelector('.panel-content').scrollTop=0
  },[section])
  useEffect(()=>{
    document.title=label+' — David Camick'
    return ()=>{document.title='David Camick — Videographer, Developer & Student'}
  },[label])
  const beyond=e=>{
    if(e.target!==panel.current)return false
    const b=panel.current.getBoundingClientRect()
    return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom
  }
  const backToChapter=j.summary&&!j.walking&&(showcase||page==='gallery')
  const variant=showcase?(viewing?'cinema playing':'cinema'):film?'film':'pane-'+section
  return <dialog className={'panel '+variant} ref={panel}
    onPointerDown={e=>{outside.current=beyond(e)}} onClick={e=>{if(outside.current&&beyond(e))j.dismiss()}}
    onCancel={e=>{e.preventDefault();j.dismiss()}} aria-label={label}>
    <div className="panel-bar">
      <button className="mono" onClick={()=>backToChapter||page==='menu'?j.close():viewing?j.open('gallery'):j.open('menu')}>
        <ArrowLeft size={16}/>{backToChapter?(showcase?'Films':'Overview'):viewing?'Films':page==='menu'?'Return':'All sections'}
      </button>
      {showcase&&<span className="panel-chapter mono"><i/>{j.chapter.name}</span>}
      <button ref={close} className="round" aria-label="Close" onClick={j.dismiss}><X size={20}/></button>
    </div>
    <div className="panel-content" key={section} role="region" aria-label={label} tabIndex={0}>
      {page==='menu'?<Menu j={j}/>:page==='contact'?<Contact j={j}/>:page==='continue'?<ContinueTour j={j}/>
        :memory?<article className="memory-text"><span className="eyebrow mono">David Camick · At home</span>
          <h2>{memory.title}</h2><p>{memory.body}</p>
          <div className="gallery-tail"><button onClick={j.close}>Back to my room</button>
          <button onClick={()=>j.open('gallery')}>About me <ArrowRight size={17}/></button></div></article>
        :film===reel?<Reel compact={j.compact}/>:showcase?<Showcase j={j} playing={film}/>:<Profile j={j}/>}
    </div>
  </dialog>
}
