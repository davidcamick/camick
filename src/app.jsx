import { asset } from './data/asset'
import React, { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, Footprints, Gamepad2, Play, X } from 'lucide-react'
import { chapters, padded } from './data/catalog.mjs'
import { max } from './world/route.mjs'
import { useJourney } from './useJourney'
import Panel from './Panel'

// Custom block lettering with shared radii and a corner-cut K.
function Wordmark() {
  const c = 'M157 61H109C106 47 97 39 81 39C61 39 50 53 50 76S61 113 81 113Q105 113 109 90H157C154 129 125 152 81 152C30 152 1 121 1 76S30 0 81 0C126 0 154 25 157 61Z'
  return <h1 className="wordmark" aria-label="David Camick">
    <span className="given">David</span>
    <svg viewBox="0 0 908 152" aria-hidden="true" fill="currentColor" fillRule="evenodd">
      <path d={c}/>
      <path d="M150 149L204 3H265L320 149H268L261 126H207L200 149ZM217 91H251L234 37Z"/>
      <path d="M324 149V3H392L418 86L445 3H512V149H467V62L438 149H397L369 62V149Z"/>
      <path d="M524 3H573V149H524Z"/>
      <path transform="translate(581 0)" d={c}/>
      <path d="M747 149V3H796V58L844 3H902L841 67L907 149H845L809 99L796 113V149Z"/>
    </svg>
  </h1>
}
function Star() {
  return <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M5 0h2v4l3.5-2 1 1.8L8 6l3.5 2.2-1 1.8L7 8v4H5V8l-3.5 2-1-1.8L4 6 .5 3.8l1-1.8L5 4Z"/></svg>
}
function Location() {
  const display=()=>new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'America/Chicago',hour12:false})
  const [time,setTime]=useState(display)
  useEffect(()=>{const id=setInterval(()=>setTime(display()),1000);return ()=>clearInterval(id)},[])
  return <div className="place mono"><span className="live-dot"/> Tuscaloosa, AL <time>{time} CT</time></div>
}
function Stick({s}) {
  const reset=e=>{s.stickX=s.stickY=0;e.currentTarget.firstChild.style.transform='none'}
  const move=e=>{
    const el=e.currentTarget
    if(!el.hasPointerCapture(e.pointerId))return
    const b=el.getBoundingClientRect()
    const dx=e.clientX-b.x-b.width/2, dy=e.clientY-b.y-b.height/2
    const d=Math.max(30,Math.hypot(dx,dy))
    s.stickX=dx/d;s.stickY=-dy/d
    el.firstChild.style.transform='translate('+s.stickX*30+'px,'+(-s.stickY*30)+'px)'
  }
  return <div className="stick" data-stick="" role="group" aria-label="Drag to walk"
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move(e)}}
    onPointerMove={move} onLostPointerCapture={reset} onPointerCancel={reset}><i/></div>
}

function Waypoints({index,go}) {
  return <nav className="waypoints" aria-label="Locations">{chapters.map(({id,name},i)=>
    <button key={id} onClick={()=>go(i)} aria-label={name} aria-current={i===index?'step':undefined}>
      <span className="mono">{padded(i+1)} &nbsp; {name}</span><i/>
    </button>)}</nav>
}
function Controls({journey:j}) {
  const {index,chapter,walking,mode,open,go}=j
  return <>
    <header className="topbar">
      <button className="brand" onClick={()=>go(0)} aria-label="David Camick, home">
        <img src={asset("/mark.svg")} width="55" alt=""/><span className="mono">Portfolio <b>’27</b></span>
      </button>
      <div className="top-actions">
        <button className="sound mono" aria-label="Sound" aria-pressed={j.audio} onClick={j.toggleSound}>
          <span className="wave">{[4,10,15,8,13,6,3].map((v,i)=><i key={i} style={{height:v,animationDelay:-i*.27+'s'}}/>)}</span>
          <span>Sound {j.audio?'on':'off'}</span>
        </button>
        <button className="menu-button mono" onClick={()=>open('menu')}>Menu <i/></button>
      </div>
    </header>
    <div key={index} aria-live="polite" className={'heading '+(index?'inner':'intro')}>
      {!index?<><Wordmark/><nav aria-label="Explore by interest" className="roles">
          <button onClick={()=>go(1)}>Videographer</button><Star/>
          <button onClick={()=>go(4)}>Developer</button><Star/>
          <button onClick={()=>go(5)}>Student</button>
        </nav></>:
        <><span className="eyebrow mono">{padded(index)} / 05 <i/>{chapter.category}</span><h1>{chapter.title}</h1></>}
    </div>
    <div className="actions" key={'actions'+index}>
      {!index?<><button className="pill primary" onClick={()=>open('reel')}><Play size={16} fill="currentColor" strokeWidth={1.8}/>Cover reel + résumé</button>
        <button className="pill secondary" onClick={()=>go(1)}>Explore <ArrowDown size={17}/></button></>:
        <><button className="round" aria-label="Previous location" onClick={()=>go(index-1)}><ChevronLeft size={20}/></button>
        <button className="pill primary" onClick={()=>open('gallery')}>{index===4?'View projects':index===5?'My story & Life Teen':'View '+chapter.films.length+' films'} <ArrowUpRight size={18}/></button>
        <button className="round" aria-label={index===max?'Back to start':'Next location'} onClick={()=>go(index===max?0:index+1)}>{index===max?<ArrowUp size={18}/>:<ChevronRight size={20}/>}</button></>}
    </div>
    <Waypoints index={index} go={go}/>
    <footer className="bottom">
      {walking?<><Stick s={j.state}/><span className="move-hint mono">WASD to move &nbsp; / &nbsp; Shift to run &nbsp; / &nbsp; E to open</span></>:<Location/>}
      {!walking && <button className="scroll-tip mono" onClick={()=>go(index===max?0:index+1)}>
        {index===max?<ArrowUp size={15}/>:<i className="mouse"/>}
        <span>{index===max?'Back to start':<><span className="scroll-word">Scroll</span><span className="swipe-word">Swipe</span> to fly</>}</span>
      </button>}
      {j.graphics!=='fallback'&& <button className="walk-toggle mono" aria-label={walking?"Exit walk":"Walk"} aria-pressed={walking} onClick={()=>mode(!walking)}>
        {walking?<><X size={16}/>Exit walk</>:<><span className="keys" aria-hidden="true">{[...'WASD'].map(k=><kbd key={k}>{k}</kbd>)}</span><Gamepad2 className="gamepad" size={21}/><span>Walk</span></>}
      </button>}
      {j.graphics==='fallback'&&<button className="walk-toggle mono" onClick={()=>open('menu')}>All work <ArrowUpRight size={15}/></button>}
    </footer>
    {walking && <span className="stick-label mono"><Footprints size={15}/> Drag to move</span>}
  </>
}

export default function App() {
  const canvas=useRef(null)
  const j=useJourney(canvas)
  const {chapter,index,page,graphics,walking}=j
  return <main className={'journey '+graphics+(walking?' walking':'')+(index?' chapter':'')}>
    <a className="skip" href="#menu" onClick={e=>{e.preventDefault();j.open('menu')}}>Skip to portfolio index</a>
    {graphics!=='ready' && <picture className="backdrop" key={index}>
      <source media="(max-aspect-ratio:4/5)" srcSet={asset('/world/'+(index?chapter.id+'-portrait':'portrait')+'.webp')}/>
      <img src={asset('/world/'+chapter.id+'.webp')} alt=""/>
    </picture>}
    <canvas ref={canvas} aria-hidden="true" className="stage"/>
    <div className="grade"/><div className="grain"/>
    <Controls journey={j}/>
    {page && <Panel journey={j}/>}
  </main>
}
