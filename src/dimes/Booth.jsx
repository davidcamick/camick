import React, { useEffect, useReducer, useRef, useState } from 'react'
import {
  ArrowUpFromLine, AudioLines, ChevronRight, Disc3, Headphones, Lightbulb,
  PartyPopper, Play, SkipForward, SunDim, Upload, Users, VolumeX, Wind, X
} from 'lucide-react'
import { clock, programs, boothSettings, loadTracks } from './dj'
import { modeOf, visibleDensity, toggleProduction, setMode, setDensity } from './modes'
import { DJ_BPM } from './decks'
import './booth.css'

function Slider({name,value,onChange,max=1,step=.01}) {
  const fraction=value/max
  return <label className="db-slider">
    <span>{name}</span>
    <input type="range" aria-label={name} min="0" max={max} step={step} value={value}
      style={{'--amount':fraction*100+'%'}} onChange={e=>onChange(e.target.valueAsNumber)}/>
    <output className="mono">{max===1||max===100?Math.round(fraction*100)+'%':value.toFixed(1)}</output>
  </label>
}

function Music({j,c,enable,change,next,drop,notify}) {
  const [,refresh]=useReducer(n=>n+1,0)
  const [browse,setBrowse]=useState(null)
  const fileInput=useRef(null)
  const dj=j.state.sound?.dj
  const status=dj?.djStatus()
  const live=!c.closed&&j.audio&&!!dj&&c.volume>0
  const source=status?.set
  const groups=[['club','Club set'],['house','Originals'],['local','My files']].map(([id,title])=>({
    id,title,tracks:dj?.tracks(id)||[]
  })).filter(g=>g.tracks.length)
  const group=groups.find(g=>g.id===browse)||groups.find(g=>g.id===source)||groups[0]
  useEffect(()=>{
    const id=setInterval(()=>{if(!document.hidden)refresh()},200)
    return ()=>clearInterval(id)
  },[])
  function choose(i) {
    const mixer=enable()
    if(mixer&&!mixer.selectSet(group.id,i))notify('Preparing this set')
  }
  const load=j.state.boothImport
  const local=status?.set==='local'?status.track:null
  const title=c.closed?'House lights on':status?.track.name||(live?'Opening mix':'Two Dimes')
  const sub=c.closed?'Choose Normal or Slammed in Production':status?.track.artist||
    (live&&dj.loading()?'Loading the club set':'Live in Tuscaloosa')
  return <>
    <div className="db-now">
      <div className="db-caption mono" data-live={live}>
        <span>{live?(status?.transition?status.style:'On air'):'Sound off'}</span>
        <span>{DJ_BPM} BPM</span>
      </div>
      <strong className="db-title">{title}</strong>
      <span className="db-artist">{sub}</span>
      <progress max="1" aria-label="Song progress" value={status&&!c.closed?Math.min(1,status.elapsed/status.duration):0}/>
      <div className="db-next">
        <span>{c.closed?'DJ off duty':status?'Next · '+status.upNext.name:'16 bars per track'}</span>
        <time>{status&&!c.closed?clock(Math.ceil(status.duration-status.elapsed)):''}</time>
      </div>
      <div className="db-grid db-transport">
        <button aria-label={live?'Mute set':'Play set'} onClick={()=>live?j.toggleSound():enable()} disabled={c.closed}>
          {live?<VolumeX/>:<Play fill="currentColor"/>}{live?'Mute':'Play set'}
        </button>
        <button onClick={()=>next()} aria-label="Next song" disabled={c.closed}><SkipForward/>Next</button>
        <button onClick={drop} disabled={c.closed} className="db-accent"><AudioLines/>Drop</button>
      </div>
      <Slider name="Volume" value={c.volume} onChange={v=>{
        change({volume:v})
        if(v>0&&!j.audio&&!c.closed)enable()
      }}/>
    </div>
    {group && <section className="db-section">
      <div className="db-sources" role="group" aria-label="Music source">
        {groups.map(g=><button key={g.id} aria-pressed={group.id===g.id} onClick={()=>setBrowse(g.id)}>
          {g.title} <span className="mono">{g.tracks.length}</span>
        </button>)}
      </div>
      <div className="db-list">
        {group.tracks.map((track,i)=>{
          const active=source===group.id&&status?.index===i
          return <button key={i} onClick={()=>choose(i)} disabled={c.closed}
              aria-current={active?'true':undefined} aria-label={'Play '+track.name}>
            <span className="mono">{String(i+1).padStart(2,'0')}</span>
            <span><strong>{track.name}</strong><small>{track.artist}</small></span>
            {active?<AudioLines/>:<ChevronRight/>}
          </button>
        })}
      </div>
    </section>}
    <section className="db-section">
      <div className="db-grid">
        <button disabled={c.closed||!!load?.busy} onClick={()=>fileInput.current.click()}><Upload/>Load songs</button>
        {load?.busy?<button onClick={()=>{load.abort();j.state.boothImport=null;refresh()}}>Cancel</button>
          :groups.some(g=>g.id==='local')&&<button onClick={()=>{
          dj.setImports(null);setBrowse(null);j.state.boothImport=null;refresh()
        }}>Clear files</button>}
        <input type="file" multiple hidden accept="audio/*" aria-label="Local audio files" ref={fileInput}
          onChange={e=>{
            const files=Array.from(e.target.files)
            e.target.value=''
            if(files.length)loadLocal(files)
          }}/>
      </div>
      <p role="status">{load?.note||'Mix songs from your device. Files stay in this tab.'}</p>
      {local&&<p>Cue at {clock(local.sourceCue)} · {Math.round(local.bpm)} BPM</p>}
    </section>
  </>

  async function loadLocal(files) {
    const mixer=enable(),ctx=mixer?.context()
    if(!ctx)return
    const job={controller:new AbortController(),busy:true,abort(){this.controller.abort()}}
    j.state.boothImport=job
    try{
      const {tracks,failed}=await loadTracks(files,ctx,job.controller.signal,(i,n)=>{
        job.note='Finding the hook · '+i+' / '+n
        refresh()
      })
      if(job.controller.signal.aborted||mixer!==j.state.sound?.dj)return
      if(tracks.length){
        mixer.setImports(tracks)
        setBrowse('local')
      }
      job.note=tracks.length+' ready'+(failed?' · '+failed+' unreadable':'')+' · Files stay in this tab.'
    }catch{
      job.note='Could not mix these files. Try another recording.'
    }finally{
      job.busy=false
      refresh()
    }
  }
}

function Production({c,change,fire,reduced}) {
  const mode=modeOf(c)
  const canSync=!reduced&&!c.gentle&&!c.closed&&c.lights&&c.look!==10
  const select=(key,label)=><label className="db-select">{label}
    <select aria-label={label} value={c[key]} onChange={e=>change({[key]:Number(e.target.value)})}>
      <option value="-1">Auto</option>
      {programs[key].map((name,i)=><option key={i} value={i}
        disabled={key==='look'&&c.gentle&&i===9}>{name}</option>)}
    </select>
  </label>
  return <>
    <section className="db-section">
      <h3 className="mono">Room</h3>
      <div className="db-grid">
        {['Closed','Normal','Slammed'].map(name=><button key={name} aria-pressed={mode===name.toLowerCase()}
          onClick={()=>{setMode(c,name.toLowerCase());change()}}>{name}</button>)}
      </div>
      <Slider name="Density" max={100} step={1} value={visibleDensity(c)} onChange={v=>{setDensity(c,v);change()}}/>
      <div className="db-grid">
        <button aria-pressed={c.crowd} onClick={()=>fire('crowd')}><Users/>Crowd</button>
        <button aria-pressed={c.lights} onClick={()=>fire('lights')}><Lightbulb/>Show lights</button>
      </div>
    </section>
    <section className="db-section">
      <h3 className="mono">Stage effects</h3>
      <div className="db-grid">
        <button onClick={()=>fire('co2')} disabled={c.closed}><Wind/>CO₂</button>
        <button onClick={()=>fire('confetti')} disabled={c.closed}><PartyPopper/>Confetti</button>
      </div>
      <Slider name="Haze" value={c.haze} max={20} step={.1} onChange={haze=>change({haze})}/>
      <Slider name="Bloom" value={c.bloom} max={12} step={.1} onChange={bloom=>change({bloom})}/>
      <label className="db-check">Effects on drops
        <input type="checkbox" checked={c.auto&&canSync} disabled={!canSync}
          onChange={e=>change({auto:e.target.checked})}/>
      </label>
    </section>
    <section className="db-section">
      <h3 className="mono">Light programs</h3>
      {select('look','Lighting')}
      {select('rigStyle','Moving heads')}
      {select('laserStyle','Lasers')}
      {select('visualStyle','LED walls')}
    </section>
    <p className="db-shortcuts">J · DJ set　 P · Production　 G · Reduce flashes<br/>N · Next song　 Q · CO₂　 R · Confetti<br/>C · Crowd　 L · Show lights</p>
  </>
}

export default function Booth({journey:j}) {
  const s=j.state
  const c=boothSettings(s)
  const [tab,setTab]=useState(null)
  const [message,setMessage]=useState('')
  const [,refresh]=useReducer(n=>n+1,0)
  const dialog=useRef(null),launcher=useRef(null),timer=useRef(null),hit=useRef(null)
  const open=!!tab

  function change(value){
    Object.assign(c,value)
    s.invalidate=true
    refresh()
  }
  function notify(value) {
    clearTimeout(timer.current)
    setMessage(value)
    timer.current=setTimeout(()=>setMessage(''),1950)
  }
  function toggleGentle() {
    const gentle=!c.gentle
    change({gentle,look:gentle&&c.look===9?-1:c.look})
    notify(gentle?'Reduced flashing':'Standard lighting')
  }
  function show(next) {
    if(!open){
      s.boothOpen=true
      if(s.zone!==2)j.clubView('dj')
      s.keys.clear()
      s.stickX=s.stickY=s.speed=s.side=s.forward=0
      if(document.pointerLockElement)document.exitPointerLock()
    }
    setTab(next)
  }
  function close(){
    s.boothOpen=false
    setTab(null)
  }
  function enable(){
    if(c.closed){notify('Choose Normal or Slammed in Production');return}
    if(c.volume===0)change({volume:.65})
    if(!j.audio||s.muted||!s.sound)j.toggleSound()
    const mixer=s.sound?.enableDJ()
    if(!mixer?.context()){
      notify('Audio is unavailable in this browser')
      return
    }
    return mixer
  }
  function next(){
    const mixer=enable()
    if(!mixer)return
    const status=mixer.djStatus()
    if(status){mixer.nextTrack();notify(status.upNext.name)}
    else notify('Preparing the mix')
  }
  function fire(action) {
    if(action==='crowd'||action==='lights'){
      toggleProduction(c,action);change()
      notify((action==='lights'?'Show lights':'Crowd')+(c[action]?' on':' off'))
    }else{
      if(c.closed){notify('The club is closed');return}
      s.clubEffects?.[action]?.()
      if(!s.muted)s.sound?.dj?.[action]?.()
      s.invalidate=true
      notify(action==='co2'?'CO₂':'Confetti')
    }
  }
  function drop(){
    const mixer=enable()
    if(!mixer)return
    const delay=mixer.drop()
    clearTimeout(hit.current)
    hit.current=setTimeout(()=>{
      if(c.closed||s.page||s.zone!==2)return
      for(const action of ['co2','confetti']){
        s.clubEffects?.[action]?.()
        if(!s.muted)mixer[action]()
      }
      s.invalidate=true
    },Math.max(0,delay||0)*1000)
    notify('Drop queued')
  }

  useEffect(()=>{
    if(!open)return
    const el=dialog.current
    el.showModal()
    return ()=>{
      el.close()
      launcher.current?.focus({preventScroll:true})
    }
  },[open])
  useEffect(()=>{if(dialog.current)dialog.current.scrollTop=0},[tab])
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    media.addEventListener('change',refresh)
    return ()=>media.removeEventListener('change',refresh)
  },[])
  useEffect(()=>()=>{
    s.boothOpen=false
    clearTimeout(timer.current)
    clearTimeout(hit.current)
    if(s.boothImport?.busy){s.boothImport.abort();s.boothImport=null}
  },[s])
  useEffect(()=>{
    const shortcuts={
      KeyJ:()=>tab==='music'?close():show('music'),KeyP:()=>tab==='show'?close():show('show'),
      KeyG:toggleGentle,KeyN:next,KeyQ:()=>fire('co2'),KeyR:()=>fire('confetti'),
      KeyC:()=>fire('crowd'),KeyL:()=>fire('lights')
    }
    function key(e){
      if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||s.page||s.index!==2)return
      if(open&&e.code==='Escape'){e.preventDefault();e.stopPropagation();close();return}
      if(e.target.matches?.('select,input,textarea'))return
      if(shortcuts[e.code]){e.preventDefault();e.stopPropagation();shortcuts[e.code]()}
    }
    window.addEventListener('keydown',key,true)
    return ()=>window.removeEventListener('keydown',key,true)
  })

  return <>
    <div className="db-tools">
      <button ref={launcher} className="db-open mono" onClick={()=>show('music')} aria-label="DJ booth" aria-haspopup="dialog" aria-expanded={open}>
        <Headphones size={16}/>DJ booth <kbd>J</kbd>
      </button>
      <button className="db-gentle mono" onClick={toggleGentle} aria-label="Reduce flashes" aria-pressed={c.gentle} title="Reduce flashes (G)">
        <SunDim size={17}/>{c.gentle?'Reduced flashes':'Reduce flashes'}
      </button>
    </div>
    {message&&!open&&<div className="db-toast" role="status">{message}</div>}
    {open&&<dialog ref={dialog} className="db-dialog" aria-label="Two Dimes DJ booth"
      onCancel={e=>{e.preventDefault();close()}}
      onClick={e=>{if(e.target===e.currentTarget)close()}}>
      <div className="db-inside">
        <header className="db-header">
          <div className="db-row">
            <div><span className="mono">Two Dimes</span><h2>DJ booth</h2></div>
            <button className="round" aria-label="Close DJ booth" onClick={close}><X size={20}/></button>
          </div>
          <div className="db-grid">
            <button aria-pressed={tab==='music'} onClick={()=>show('music')}><Disc3/>DJ set</button>
            <button aria-pressed={tab==='show'} onClick={()=>show('show')}><AudioLines/>Production</button>
          </div>
          <label className="db-check"><span><SunDim size={16}/>Reduce flashes</span>
            <input type="checkbox" checked={c.gentle} onChange={toggleGentle}/>
          </label>
        </header>
        {tab==='music'?<Music {...{j,c,enable,change,next,drop,notify}}/>:<Production {...{c,change,fire}} reduced={s.reduced}/>}
        <div className="db-grid db-views">
          <button onClick={()=>{close();j.clubView('dj')}}><Headphones/>DJ view</button>
          <button onClick={()=>{close();j.clubView('decks')}}><ArrowUpFromLine/>Decks view</button>
        </div>
        {message&&<div className="db-note" role="status">{message}</div>}
      </div>
    </dialog>}
  </>
}
