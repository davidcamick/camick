import { asset } from './data/asset'
import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, ArrowRight, Download, Play, X, Instagram, Mail } from 'lucide-react'
import { chapters, films, reel, projects, padded, email, instagram, resume } from './data/catalog.mjs'

function ContactLinks() {
  return <div className="contact-links">
    <a href={'mailto:'+email}><Mail size={17}/>{email}</a>
    <a href={instagram} target="_blank" rel="noreferrer"><Instagram size={17}/>@davidcamick</a>
    <a href="tel:+14047250528">(404) 725-0528</a>
  </div>
}

function Menu({j}) {
  const [preview,setPreview]=useState(j.index)
  return <div className="index-grid">
    <div className="index-nav">
      <p className="eyebrow mono">Portfolio &nbsp; / &nbsp; 2027</p>
      {chapters.map(({id,name},i)=>
        <button className="index-row" key={id} onClick={()=>j.go(i)} onMouseEnter={()=>setPreview(i)} onFocus={()=>setPreview(i)}>
          <small className="mono">{padded(i)}</small>{i?name:'Home'}<ArrowUpRight/>
        </button>)}
      <div className="quick">
        <button onClick={()=>j.open('reel')}>Cover reel + résumé <Play size={14} fill="currentColor"/></button>
        <button onClick={()=>j.open('contact')}>Contact <ArrowUpRight size={18}/></button>
      </div>
    </div>
    <div className="menu-preview">
      <img key={preview} src={asset(preview>3?'/assets/other assets/hero-me.jpg':chapters[preview].films[0]?.poster||reel.poster)} alt=""/>
      <div><em className="mono">{chapters[preview].category}</em>
        <button onClick={()=>{j.go(preview);j.open(preview?'gallery':'reel')}}>
          {preview?'Open '+chapters[preview].name:'Watch the reel'}<ArrowRight size={22}/>
        </button>
      </div>
    </div>
  </div>
}

function Card({film,open}) {
  const [playing,play]=useState(false)
  const preview=()=>{
    if(!window.__camickFiles&&film.preview&&!navigator.connection?.saveData&&matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches)play(true)
  }
  return <button className="card" onClick={()=>open(film.id)} onMouseEnter={preview} onMouseLeave={()=>play(false)}>
    <span className="still">
      <img loading="lazy" src={asset(film.poster)} alt="" onError={e=>{e.currentTarget.onerror=null;e.currentTarget.style.visibility='hidden'}}/>
      {playing && <video muted playsInline autoPlay loop src={asset(film.preview)} poster={asset(film.poster)}/>}
      <span className="play"><Play size={16} fill="currentColor"/></span>
      {film.duration&&<span className="duration mono">{film.duration}</span>}
    </span>
    <strong>{film.title}<ArrowUpRight size={19}/></strong>
    <span className="note">{film.note}</span>
  </button>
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

function Gallery({j}) {
  const {index:i,chapter:c}=j
  return <>
    <div className={'description '+(i===5?'bio':'')}>
      <div>
        <div className="eyebrow mono">{padded(i)} / 05 <i/>{c.category}</div>
        <h2>{c.title}</h2>
        <p>{c.intro}</p><p>{c.detail}</p>
        {i===5 && <ContactLinks/>}
      </div>
      {i===5 && <img className="self" src={asset("/assets/other assets/hero-me.jpg")} alt="David Camick with his camera"/>}
    </div>
    {i===5&&<h3 className="camp-head">Life Teen <span>Summer 2026</span></h3>}
    {i===4?<Software/>:<div className="cards">
      {c.films.map(f=><Card key={f.id} film={f} open={j.open}/>)}
    </div>}
    <div className="gallery-tail">
      <button onClick={()=>j.open('menu')}>All sections</button>
      <button onClick={()=>i===5?j.open('contact'):j.go(i+1)}>{i===5?'Get in touch':chapters[i+1].name}<ArrowRight size={20}/></button>
    </div>
  </>
}
function Player({j,film}) {
  const cover=film===reel
  const list=j.chapter.films, other=list[(list.indexOf(film)+1)%list.length]
  return <article className="player">
    <div className="player-head">
      <div>
        <span className="eyebrow mono">{cover?'2027 portfolio':j.chapter.name}</span>
        <h2>{film.title}</h2>
      </div>
      {cover&&<a className="pill primary" href={asset(resume)} target="_blank" rel="noreferrer"><Download size={16}/> 2026 résumé <small>PDF</small></a>}
    </div>
    <div className="screen" style={{backgroundImage:'url("'+asset(film.poster)+'")'}}>
      <iframe key={film.id} title={film.title} src={film.embed} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>
    </div>
    <div className="player-foot">
      <p>{film.note}</p>
      <a href={film.href} target="_blank" rel="noreferrer">Open in {film.provider}<ArrowUpRight size={17}/></a>
    </div>
    {other&&<button className="up-next" onClick={()=>j.open(other.id)}>Next film <b>{other.title}</b> <ArrowRight size={18}/></button>}
  </article>
}

export default function Panel({journey:j}) {
  const panel=useRef(null), close=useRef(null)
  const {page}=j
  const film=page==='reel'?reel:films.find(f=>f.id===page)
  const viewing=film && film!==reel
  const label=film?.title || (page==='gallery'?j.chapter.name:page==='menu'?'Portfolio index':'Contact David')
  useEffect(()=>{
    const el=panel.current
    el.showModal()
    return ()=>el.close()
  },[])
  useEffect(()=>{
    close.current?.focus({preventScroll:true})
    panel.current.scrollTop=0
    document.title=label+' — David Camick'
    return ()=>{document.title='David Camick — Videographer, Developer & Student'}
  },[page,label])
  return <dialog className={'panel '+(film?'film':'')} ref={panel} onCancel={e=>{e.preventDefault();j.close()}} aria-label={label}>
    <div className="panel-bar">
      <button className="mono" onClick={()=>viewing?j.open('gallery'):page!=='menu'?j.open('menu'):j.close()}>
        <ArrowLeft size={16}/>{viewing?j.chapter.name:page==='menu'?'Return':'All sections'}
      </button>
      <button ref={close} className="round" aria-label="Close" onClick={j.close}><X size={20}/></button>
    </div>
    <div className="panel-content" key={page}>
      {page==='menu'?<Menu j={j}/>:page==='contact'?
        <div className="contact"><span className="eyebrow mono">David Camick &nbsp; / &nbsp; Tuscaloosa, AL</span>
          <h2>Get in touch</h2><ContactLinks/>
          <button className="pill secondary" onClick={()=>j.open('reel')}>Cover reel + résumé <ArrowUpRight size={17}/></button>
        </div>
        :film?<Player film={film} j={j}/>:<Gallery j={j}/>}
    </div>
  </dialog>
}
