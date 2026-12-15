import { asset } from './data/asset'
import React, { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, ScanLine, Footprints, Gamepad2, Play, X, RotateCcw, SkipForward, ArrowLeft, Instagram, ArrowRight } from 'lucide-react'
import { chapters, padded, instagram, profile, films } from './data/catalog.mjs'
import { scriptPath, scriptViewBox, crimson } from './venues/alabamaMark.js'
import { gameState } from './venues/drive.mjs'
import { cuts, isVenue } from './venues/routes.mjs'
import { floors } from './studio/elevator.mjs'
import { max } from './world/route.mjs'
import { useJourney } from './useJourney'
import { projects } from './data/catalog.mjs'
import { keepsakes } from './venues/bedroomPath.mjs'
import CollectionIntro from './CollectionIntro'
import Panel from './Panel'
import Booth from './dimes/Booth'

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
function TourNav({j}) {
  return <nav className="tour-nav" aria-label="Tour navigation">
    <button disabled={!j.index} onClick={()=>j.step(-1)}><ArrowLeft size={17}/>Back</button>
    <div className="tour-progress" role="progressbar" aria-label="Tour progress" aria-valuemin={0}
        aria-valuenow={j.index} aria-valuemax={max} aria-valuetext={j.chapter.name}>
      <span className="mono">{j.index?<>{padded(j.index)} <em>/ {padded(max)}</em></>:<><ArrowUp size={13}/> Swipe up</>}</span>
      <div>{chapters.slice(1).map(({id},i)=><i key={id} className={i<j.index?'visited':''}/>)}</div>
    </div>
    <button onClick={()=>j.step(1)}>Next<ArrowRight size={17}/></button>
  </nav>
}
function Broadcast({state}){
  const [play,setPlay]=useState(()=>gameState(state.venueTime))
  useEffect(()=>{
    const id=setInterval(()=>{
      const next=gameState(state.venueTime)
      setPlay(last=>last.clock===next.clock&&last.down===next.down&&last.play===next.play?last:next)
    },140)
    return ()=>clearInterval(id)
  },[state])
  return <div className="game-clock mono" aria-label="Simulated game">
    <span style={{background:crimson}}><svg className="tide-mark" aria-label="Alabama" role="img" viewBox={scriptViewBox}>
      <path d={scriptPath} fill="currentColor"/></svg><b>{play.bama}</b></span><span>TEN <b>{play.tennessee}</b></span>
    <span>Q4　{play.clock}</span><span>{play.down}</span>
  </div>
}
function FloorPanel({journey:j}) {
  return <section className="lift-controls" aria-label="Elevator floors">
    <span className="mono">Choose a floor</span>
    <div>{(j.zone?[0]:[4,6]).map((id,i)=><button key={id} onClick={()=>j.chooseFloor(id)}
      aria-label={floors[id].name} aria-keyshortcuts={j.zone?'E':String(i+1)}>
      <b className="mono">{floors[id].sign}</b>{floors[id].name}
      <kbd>{j.zone?'E':i+1}</kbd>
    </button>)}</div>
  </section>
}
function Controls({journey:j}) {
  const {index,chapter,walking,mode,open,go}=j
  const venue=isVenue(index)
  const sceneTitle=j.touring&&!j.replaying?chapter.name:j.spot||chapter.name
  const show=j.summary&&venue&&!j.touring&&!j.following&&!j.page&&!(walking&&index===1)
  const entrance=!j.zone&&j.focus===15?'Enter David’s room':null
  const prompt=j.focus>=50?keepsakes[j.focus-50]?.title:j.focus>=40?projects[j.focus-40]?.[0]:j.focus===9?(j.scoping?'Leave telescope':'Look through telescope'):j.focus===8?'Watch game':j.focusedTitle||entrance|| (j.focus===7?'@davidcamick':j.focus===10?'Return to studio':j.focus===11?'Midfield suite':j.focus===12?'Go backstage':j.focus===13?'Film museum':
    index===0?'Cover reel + résumé':venue&&chapter.films.length?'View '+chapter.films.length+' films':chapter.name)
  return <>
    <header className="topbar">
      <button className="brand" onClick={()=>go(0)} aria-label="David Camick, home">
        <img src={asset("/mark.svg")} width="55" alt=""/><span className="mono">Portfolio <b>’27</b></span>
      </button>
      <div className="top-actions">
        {!index&&j.graphics==='ready'&&!walking&&<button className="social-toggle" aria-label="Instagram profile" onClick={()=>j.social?go(0):j.showProfile()}><Instagram size={19}/></button>}
        <button className="sound mono" aria-label="Sound" aria-pressed={j.audio} onClick={j.toggleSound}>
          <span className="wave">{[4,10,15,8,13,6,3].map((v,i)=><i key={i} style={{height:v,animationDelay:-i*.27+'s'}}/>)}</span>
          <span>Sound {j.audio?'on':'off'}</span>
        </button>
        <button className="contact-button mono" onClick={()=>open('contact')}>Contact</button>
        <button className="menu-button mono" onClick={()=>open('menu')}>Menu <i/></button>
      </div>
    </header>
    <h1 className="sr">{index?chapter.title:'David Camick — Videographer, developer and student'}</h1>
    {j.graphics==='fallback' && !index && <div className="standby">
      <strong>{index?chapter.title:'CAMICK'}</strong>
      <span className="mono">{j.graphics==='loading'?'Lighting the studio':'Videographer / Developer / Student'}</span>
    </div>}
    {j.social&&<section aria-label="Instagram" className="profile-access">
      <p role="status" className="sr">David Camick on Instagram. {profile.bio.join('. ')}. {profile.tags.join(' ')}</p>
      {profile.work.map(film=><button key={film} className="skip" onClick={()=>j.openPrint({film})}>
        View {films.find(f=>f.id===film).title}
      </button>)}
    </section>}
    {walking&&j.cabin==='choose'&&<FloorPanel journey={j}/>}
    {walking&&!j.cabin&&(j.zone!==0||j.spot)&&<button className="return mono" onClick={j.backToStudio}><ArrowLeft size={14}/>{j.locked?'B · ':''}Studio</button>}
    {j.scoping&&<div className="eyepiece" aria-hidden="true"/>}
    {show&&<CollectionIntro key={index} j={j}/>}
    {walking?(show||j.cabin==='choose'?null:<div className={'finder'+(j.focus>=0?' engaged':'')}>
      {!j.scoping&&<i/>}
      {j.focus>=0&&<button onClick={j.activate} className="mono"><kbd>E</kbd>{prompt} <ArrowUpRight size={14}/></button>}
    </div>):<>
    {index>0 && !show && <div className="chapter-name mono" aria-live="polite" key={sceneTitle}>{padded(index)} &nbsp; / &nbsp; {sceneTitle}</div>}
    {venue&&j.graphics==='ready'&&!(index===5&&j.touring&&!j.zone)&&<nav className="scene-cuts" aria-label="Tour stops">
      {cuts[index].map(([title,seconds])=><button key={title} onClick={()=>j.seek(seconds)} aria-label={'Go to '+title} title={title}
        aria-current={title===j.spot||(title==='Game view'&&j.spot==='Saban Field')?'step':undefined}><span>{title}</span></button>)}
    </nav>}
    {!j.compact&&index===1&&j.zone===1&&!j.touring&&j.spot==='Saban Field'&&j.graphics==='ready'&&<>
      {j.following&&<Broadcast state={j.state}/>}
      <button className="game-view mono" aria-pressed={j.following} onClick={()=>j.followGame(!j.following)}>
        {j.following?<><ArrowLeft size={15}/>Back to suite</>:<><ScanLine size={16}/>Watch game</>}
      </button>
    </>}
    {venue&&j.touring&&<div className="tour-meter"><i/></div>}
    {!j.state.tour?.place&&!show&&(!index||!j.touring)&&<div className="actions" key={'actions'+index}>
      {j.social?<><button aria-label="Back to studio" className="round" onClick={()=>go(0)}><ArrowLeft size={18}/></button>
        <a className="pill primary" href={instagram} target="_blank" rel="noreferrer"><Instagram size={17}/>@davidcamick <ArrowUpRight size={16}/></a></>:!index?<><button className="pill primary" onClick={()=>open('reel')}><Play size={16} fill="currentColor" strokeWidth={1.8}/>Cover reel + résumé</button>
        {!j.scrollOnly&&<button className="pill secondary" disabled={j.graphics==="loading"} onClick={()=>j.graphics==="fallback"?open("menu"):mode(true,true)}>Explore <Footprints size={17}/></button>}</>:
        <>{!j.compact&&<button className="round" aria-label="Previous location" onClick={()=>j.step(-1)}><ChevronLeft size={20}/></button>}
        <button className="pill primary" onClick={()=>j.overview(true)}>Show {chapter.name}<ArrowUpRight size={18}/></button>
        {!j.compact&&<button className="round" aria-label={index===max?'Get in touch':index===3?'Choose next section':'Next location'} onClick={()=>j.step(1)}><ChevronRight size={20}/></button>}</>}
    </div>}
    {!index&&!j.compact&&<Waypoints index={index} go={go}/>}
    {j.compact&&!j.social&&!j.state.tour?.place&&<TourNav j={j}/>}</>}
    {!walking&&venue&&j.graphics==='ready'&& <button onClick={j.touring?j.finish:j.replay} className={'replay mono'+(j.touring?' in-flight':'')}>
      {j.touring?<><SkipForward size={14}/>{j.replaying?'Skip tour':'Skip'}</>:<><RotateCcw size={14}/>Full tour</>}
    </button>}
    <footer className="bottom">
      {j.scoping?<span className="scope-hint mono">{j.locked?'Move mouse':'Drag'} to pan</span>:walking?<><Stick s={j.state}/><span className="move-hint mono">WASD move &nbsp; / &nbsp; {j.locked?"Mouse":"Drag"} look &nbsp; / &nbsp; Shift run &nbsp; / &nbsp; Esc exit</span></>:<Location/>}
      {!walking&&!j.compact && <button className="scroll-tip mono" onClick={()=>j.step(1)}>
        <i className="mouse"/>
        <span>Scroll {index===max?'to contact':index===3?'to choose':'to browse'}</span>
      </button>}
      {j.graphics!=='fallback'&&(walking||(!j.scrollOnly&&!j.compact))&& <button className="walk-toggle mono" aria-label={walking?"Exit walk":"Walk"} aria-pressed={walking} onClick={()=>walking?j.leaveWalk():mode(true,true)}>
        {walking?<><X size={16}/>Exit walk</>:<><span className="keys" aria-hidden="true">{[...'WASD'].map(k=><kbd key={k}>{k}</kbd>)}</span><Gamepad2 className="gamepad" size={21}/><span>Walk</span></>}
      </button>}
      {j.graphics==='fallback'&&!j.compact&&<button className="walk-toggle mono" onClick={()=>open('menu')}>All work <ArrowUpRight size={15}/></button>}
    </footer>
    {walking&&!j.scoping && <span className="stick-label mono"><Footprints size={15}/> Drag to move</span>}
  </>
}

export default function App() {
  const canvas=useRef(null)
  const j=useJourney(canvas)
  const {index,page,graphics,walking}=j
  return <main inert={graphics==='loading'?'':undefined} className={'journey '+graphics+(walking?' walking':'')+(index?' chapter':'')+(page?' presenting':'')+(j.following?' broadcast':'')}>
    <a className="skip" href="#menu" onClick={e=>{e.preventDefault();j.open('menu')}}>Skip to portfolio index</a>
    <canvas ref={canvas} aria-hidden="true" className="stage"/>
    <div className="grade"/>
    <Controls journey={j}/>
    {j.preparing&&<span className="club-pending mono" role="status">Two Dimes &nbsp; / &nbsp; Setting the lights</span>}
    {index===2&&graphics==='ready'&&!page&&(!walking||j.zone===2)&&<Booth journey={j}/>}
    {page && graphics!=='loading' && <Panel journey={j}/>}
  </main>
}
