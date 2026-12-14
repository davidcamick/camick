import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, ArrowRight, Download, Play, X, Instagram, Mail } from 'lucide-react'
import { asset } from './data/asset'
import { chapters, films, reel, projects, padded, email, instagram, resume } from './data/catalog.mjs'

const portrait = '/assets/other assets/hero-me.jpg'

function ContactLinks() {
  return <div className="contact-links">
    <a href={'mailto:'+email}><Mail size={17}/>{email}</a>
    <a href={instagram} target="_blank" rel="noreferrer"><Instagram size={17}/>@davidcamick</a>
    <a href="tel:+14047250528">(404) 725-0528</a>
  </div>
}

function Menu({j}) {
  const [preview,setPreview]=useState(j.index)
  const selected=chapters[preview]
  const jump=i=>{
    j.go(i)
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
      <div className="quick">
        <button onClick={()=>j.open('reel')}>Cover reel + résumé <Play size={14} fill="currentColor"/></button>
        <button onClick={()=>j.open('contact')}>Contact <ArrowUpRight size={18}/></button>
      </div>
    </div>
    <div className="menu-preview">
      <img key={preview} src={asset(selected.films[0]?.poster || (preview?portrait:reel.poster))} alt=""
        onError={e=>{e.currentTarget.hidden=true}}/>
      <div><em className="mono">{selected.category}</em>
        <button onClick={()=>jump(preview)}>
          {preview?'Open '+selected.name:'Watch the reel'}<ArrowRight size={22}/>
        </button>
      </div>
    </div>
  </div>
}

function Software() {
  return <div className="projects">{projects.map(([title,kind,body,url],i)=>{
    const Wrapper=url?'a':'article'
    return <Wrapper key={title} className="project" {...(url?{href:url,target:'_blank',rel:'noreferrer'}:{})}>
      <span className="project-no mono">{padded(i+1)}</span>
      <div><small className="mono">{kind}</small><h3>{title}{url&&<ArrowUpRight/>}</h3></div>
      <p>{body}</p>
    </Wrapper>
  })}</div>
}

function Footer({j}) {
  const next=chapters[j.index+1]
  return <div className="gallery-tail">
    <button onClick={()=>j.open('menu')}>All sections</button>
    <button onClick={()=>next?j.go(j.index+1):j.open('contact')}>{next?.name || 'Get in touch'}<ArrowRight size={20}/></button>
  </div>
}

function Profile({j}) {
  const {index,chapter:c}=j
  const about=c.id==='camp'
  return <>
    <div className={'description '+(about?'bio':'')}>
      <div>
        <div className="eyebrow mono">{padded(index)} / {padded(chapters.length-1)} <i/>{c.category}</div>
        <h2>{c.title}</h2>
        <p>{c.intro}</p><p>{c.detail}</p>
        {about && <ContactLinks/>}
      </div>
      {about && <img className="self" src={asset(portrait)} alt="David Camick with his camera"/>}
    </div>
    {c.id==='lab' && <Software/>}
    <Footer j={j}/>
  </>
}

function ExternalLink({film}) {
  return <a className="film-link" href={film.href} target="_blank" rel="noreferrer">
    Open in {film.provider}<ArrowUpRight size={16}/>
  </a>
}

function Embed({film}) {
  return <iframe title={film.title} src={film.embed}
    allow="autoplay; fullscreen; picture-in-picture; encrypted-media" referrerPolicy="strict-origin-when-cross-origin"/>
}

function Reel() {
  return <article className="player">
    <div className="player-head">
      <div>
        <span className="eyebrow mono">2027 portfolio</span>
        <h2>{reel.title}</h2>
      </div>
      <a className="pill primary" href={asset(resume)} target="_blank" rel="noreferrer"><Download size={16}/> 2026 résumé <small>PDF</small></a>
    </div>
    <div className="screen" style={{backgroundImage:'url("'+asset(reel.poster)+'")'}}><Embed film={reel}/></div>
    <div className="player-foot"><p>{reel.note}</p><ExternalLink film={reel}/></div>
  </article>
}

function Poster({film,play}) {
  const [motion,setMotion]=useState(false)
  const [unavailable,setUnavailable]=useState(false)
  const hover=()=>{
    if(!window.__camickFiles&&film.preview&&!navigator.connection?.saveData&&
      matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches)setMotion(true)
  }
  return <button className="showcase-play" aria-label={'Play '+film.title} onClick={play}
      onMouseEnter={hover} onMouseLeave={()=>setMotion(false)}>
    {unavailable?<span className="poster-fallback mono">{film.provider==='YouTube'?'Life Teen • Camp Covecrest':film.kind}</span>:
      <img src={asset(film.poster)} alt="" onError={()=>setUnavailable(true)}/>}
    {motion && <video muted playsInline autoPlay loop src={asset(film.preview)} poster={asset(film.poster)} onError={()=>setMotion(false)}/>}
    <span className="play-icon"><Play size={23} fill="currentColor" strokeWidth={1}/></span>
    {film.duration && <span className="film-duration mono">{film.duration}</span>}
  </button>
}

function Showcase({j,playing}) {
  const {chapter:c}=j
  const list=c.films
  const active=list.findIndex(f=>f.id===playing?.id)
  const [selected,setSelected]=useState(()=>Math.max(0,active,list.findIndex(f=>f.id===j.selectedFilm)))
  const pos=active>=0?active:selected
  const film=list[pos]
  const touch=useRef(null), holder=useRef(null)
  const step=to=>{
    const index=(to+list.length)%list.length
    if(index===pos)return
    const panel=holder.current?.closest('dialog')
    if(panel?.scrollTop>64)panel.scrollTop=0
    setSelected(index)
    if(playing)j.open(list[index].id)
  }
  // Keep the same selection when returning from a deep-linked player.
  useEffect(()=>{if(active>=0)setSelected(active)},[active])
  function key(e){
    if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      step(pos+(e.key==='ArrowRight'?1:-1))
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
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)step(pos+(dx<0?1:-1))
  }
  return <article ref={holder} className="showcase" data-film={film.id}>
    <div className="showcase-main" onTouchStart={e=>{touch.current=e.touches.length===1?e.touches[0]:null}}
        onTouchEnd={swipe} onTouchCancel={()=>{touch.current=null}}>
      <div className="screen feature-screen" key={'frame-'+film.id}>
        {playing?<Embed film={film}/>:<Poster film={film} play={()=>j.open(film.id)}/>}
      </div>
      <div className="film-info" aria-live="polite" aria-atomic="true">
        <div key={film.id}>
          <span className="eyebrow mono">{film.kind}</span>
          <h2>{film.title}</h2>
          <p>{film.note}</p>
          <ExternalLink film={film}/>
        </div>
      </div>
      <nav className="film-nav" aria-label="Browse films">
        <button className="round" aria-label="Previous film" onClick={()=>step(pos-1)}><ArrowLeft size={20}/></button>
        <span className="film-position mono">{padded(pos+1)} <span>/ {padded(list.length)}</span></span>
        <div className="film-picker">{list.map((f,i)=>
          <button key={f.id} onClick={()=>step(i)} aria-label={'Select '+f.title} title={f.title}
            aria-current={i===pos?'true':undefined}><i/></button>)}</div>
        <button className="round" aria-label="Next film" onClick={()=>step(pos+1)}><ArrowRight size={20}/></button>
      </nav>
    </div>
    <section className="collection">
      <div><span className="eyebrow mono">{c.category}</span><h3>{c.title}</h3></div>
      <div><p>{c.intro}</p><p>{c.detail}</p></div>
    </section>
    <Footer j={j}/>
  </article>
}

export default function Panel({journey:j}) {
  const panel=useRef(null), close=useRef(null)
  const {page}=j
  const film=page==='reel'?reel:films.find(f=>f.id===page)
  const viewing=film && film!==reel
  const showcase=(page==='gallery' && j.chapter.films.length>0)||viewing
  const label=film?.title || (page==='gallery'?j.chapter.name:page==='menu'?'Portfolio index':'Contact David')
  const section=showcase?'showcase-'+j.chapter.id:page
  useEffect(()=>{
    const el=panel.current
    el.showModal()
    return ()=>el.close()
  },[])
  useEffect(()=>{
    close.current?.focus({preventScroll:true})
    panel.current.scrollTop=0
  },[section])
  useEffect(()=>{
    document.title=label+' — David Camick'
    return ()=>{document.title='David Camick — Videographer, Developer & Student'}
  },[label])
  return <dialog className={'panel '+(showcase?'cinema':film?'film':'')} ref={panel}
    onCancel={e=>{e.preventDefault();j.close()}} aria-label={label}>
    <div className="panel-bar">
      <button className="mono" onClick={()=>viewing?j.open('gallery'):page!=='menu'?j.open('menu'):j.close()}>
        <ArrowLeft size={16}/>{viewing?'Films':page==='menu'?'Return':'All sections'}
      </button>
      {showcase&&<span className="panel-chapter mono">{j.chapter.name}</span>}
      <button ref={close} className="round" aria-label="Close" onClick={j.close}><X size={20}/></button>
    </div>
    <div className="panel-content" key={section}>
      {page==='menu'?<Menu j={j}/>:page==='contact'?
        <div className="contact"><span className="eyebrow mono">David Camick &nbsp; / &nbsp; Tuscaloosa, AL</span>
          <h2>Get in touch</h2><ContactLinks/>
          <button className="pill secondary" onClick={()=>j.open('reel')}>Cover reel + résumé <ArrowUpRight size={17}/></button>
        </div>
        :film===reel?<Reel/>:showcase?<Showcase j={j} playing={film}/>:<Profile j={j}/>}
    </div>
  </dialog>
}
