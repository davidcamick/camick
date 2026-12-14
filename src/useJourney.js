import { useEffect, useRef, useState } from 'react'
import { chapters, films, indexOfFilm } from './data/catalog.mjs'
import { address, route, clamp, max } from './world/route.mjs'
import { makePose, plan, move, isPortrait } from './studio/motion.mjs'
import { createSound } from './world/sound'

const current=()=>address(location.hash || location.pathname)
const portrait=()=>isPortrait(innerWidth/innerHeight)
const moves=['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight']
function stop(s){
  s.keys.clear()
  s.stickX=s.stickY=s.speed=s.side=s.forward=0
}
function unlock(){
  if(document.pointerLockElement)document.exitPointerLock()
}

function pointing({x,z,yaw,pitch}){
  if(Math.abs(pitch)>1.1)return -1
  const a=-Math.sin(yaw),b=-Math.cos(yaw)
  // A ray to the actual wall or monitor. Only the near face is interactive.
  if(b<-.24&&z>=-3.4&&z<4.3&&Math.abs(x+a*(-3.4-z)/b)<3.75)return 0
  if(a>.28&&x>2.86){
    const hit=z+b*(8-x)/a
    if(Math.abs(hit)<10.15)return Math.round(hit/6.9)+2
  }
  if(b<-.35&&z< -4.5&&Math.abs(x+a*(-10.25-z)/b)<2.5)return 4
  if(b>.35&&z>4.4&&Math.abs(x+2+a*(11-z)/b)<2.5)return 5
  return -1
}

export function useJourney(canvas){
  const [[initial,overlay]]=useState(current)
  const [index,setIndex]=useState(initial),[page,setPage]=useState(overlay)
  const [walking,setWalking]=useState(false),[audio,setAudio]=useState(false)
  const [locked,setLocked]=useState(false),[focus,setFocus]=useState(-1)
  const [graphics,setGraphics]=useState('loading')
  const state=useRef()
  if(!state.current)state.current={
    pose:makePose(initial,portrait()),index:initial,stickX:0,stickY:0,speed:0,side:0,forward:0,
    keys:new Set(),walking:false,page:overlay,invalidate:true,focus:-1,
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  const s=state.current
  function change(i,dialog='',method='pushState'){
    s.index=i;s.page=dialog;s.invalidate=true
    setPage(dialog);setIndex(i)
    s.sound?.setChapter(i)
    s.sound?.setPaused(!!dialog||document.hidden)
    if(dialog){stop(s);unlock()}
    const url='#'+route(i,dialog)
    if(method&&location.hash!==url)try{history[method](null,'',url)}catch{}
  }
  function mode(enable,capture=false){
    if(enable&&!s.world)return
    stop(s);s.walking=enable;s.tour=null;s.invalidate=true
    setWalking(enable)
    if(!enable){unlock();s.focus=-1;setFocus(-1)}
    else if(capture&&matchMedia('(pointer:fine)').matches){
      // Drag look stays available in viewers without Pointer Lock.
      try{canvas.current.requestPointerLock?.()?.catch(()=>{})}catch{}
    }
  }
  function go(i,method='pushState'){
    mode(false)
    const dest=clamp(i)
    if(s.reduced||!s.world)s.pose=makePose(dest,portrait())
    else {s.tour=plan(s.pose,dest,portrait());s.started=performance.now()}
    change(dest,'',method)
  }
  function open(dialog){
    const film=films.find(f=>f.id===dialog)
    const i=film?indexOfFilm(film):s.index
    change(i,dialog,s.page?'replaceState':'pushState')
  }
  function close(){change(s.index,'','replaceState')}
  function activate(){
    if(!s.walking||s.focus>=0)open(s.index?'gallery':'reel')
  }
  function toggleSound(){
    if(s.sound){s.sound.dispose();s.sound=null}
    else{
      try{s.sound=createSound();s.sound.setChapter(s.index)}
      catch{return}
    }
    setAudio(!!s.sound)
  }
  useEffect(()=>{
    let disposed=false,raf,last=performance.now(),wheel=0,lastWheel=0,gate=0,drag,wasPortrait=portrait()
    const node=canvas.current
    const query=matchMedia('(prefers-reduced-motion: reduce)')
    const invalidate=()=>s.invalidate=true
    const preference=()=>{s.reduced=query.matches;invalidate()}
    const onBlur=()=>{stop(s);drag=null}
    const visibility=()=>{onBlur();s.sound?.setPaused(document.hidden||!!s.page);invalidate();last=performance.now()}
    const back=()=>{
      const [i,p]=current()
      mode(false);s.pose=makePose(i,portrait());change(i,p,null)
    }
    const resize=()=>{
      if(!s.walking&&wasPortrait!==portrait()){s.pose=makePose(s.index,portrait());s.tour=null}
      wasPortrait=portrait();invalidate()
    }
    function failure(error){
      if(disposed)return
      if(error)console.warn('Studio cannot render. Keeping the portfolio index active.',error)
      setGraphics('fallback');mode(false);s.world?.dispose();s.world=null
    }
    import('./studio/renderer').then(({createWorld})=>{
      if(disposed)return
      s.world=createWorld(node,()=>setGraphics('ready'),()=>failure(),invalidate)
      invalidate()
    }).catch(failure)
    function tick(t){
      if(disposed)return
      raf=requestAnimationFrame(tick)
      if(!s.world||document.hidden)return
      const settled=!s.keys.size&&!s.stickX&&!s.stickY&&Math.abs(s.side)+Math.abs(s.forward)<.001
      if(!s.invalidate && (s.page||(!s.tour&&s.reduced&&settled)||(!s.walking&&!s.tour&&t-last<32)))return
      const dt=clamp((t-last)*.001,.001,.083)
      last=t
      if(s.walking){
        const held=k=>Number(s.keys.has('Key'+k))
        const dx=held('D')-held('A')+s.stickX,dz=held('W')-held('S')+s.stickY
        const speed=(s.keys.has('ShiftLeft')||s.keys.has('ShiftRight')?3.95:2.06)/Math.max(1,Math.hypot(dx,dz))
        const f=1-Math.exp(-dt*12)
        s.side+=(dx*speed-s.side)*f;s.forward+=(dz*speed-s.forward)*f
        const {x,z,yaw}=s.pose,a=Math.sin(yaw),b=Math.cos(yaw)
        move(s.pose,(s.side*b-s.forward*a)*dt,(-s.side*a-s.forward*b)*dt)
        s.speed=Math.hypot(s.pose.x-x,s.pose.z-z)/dt
        const next=pointing(s.pose)
        if(next!==s.focus){
          s.focus=next;setFocus(next)
          if(next>=0&&next!==s.index)change(next,'','replaceState')
        }
        s.sound?.step(s.speed)
      }else if(s.tour){
        const ratio=s.reduced?1:(t-s.started)/(s.tour.duration*1000)
        s.tour(ratio,s.pose)
        if(ratio>=1)s.tour=null
      }
      node.dataset.pose=[s.pose.x,s.pose.z,s.pose.yaw,s.pose.pitch].map(v=>v.toFixed(3)).join(',')
      node.dataset.tour=s.tour?'moving':'still'
      s.invalidate=false
      try{s.world.frame(s,dt)}catch(error){failure(error)}
    }
    function key(e){
      if(e.metaKey||e.altKey||e.ctrlKey||s.page)return
      if(moves.includes(e.code)){
        if(!s.world||(!s.walking&&e.code.startsWith('Shift')))return
        e.preventDefault()
        if(!s.walking)mode(true)
        s.keys.add(e.code);return
      }
      if(e.repeat)return
      const forward=['ArrowDown','ArrowRight','PageDown'].includes(e.key)
      if(forward||['ArrowUp','ArrowLeft','PageUp'].includes(e.key)){
        e.preventDefault();go(s.index+(forward?1:-1))
      }else if(e.key==='Home')go(0)
      else if(e.key==='End')go(max)
      else if(e.key==='Escape'&&s.walking)go(s.index)
      else if(e.code==='KeyE')activate()
      else if(e.code==='KeyM')open('menu')
    }
    const up=e=>s.keys.delete(e.code)
    function scroll(e){
      if(s.page||e.ctrlKey||Math.abs(e.deltaY)<Math.abs(e.deltaX))return
      const t=performance.now(),gap=t-lastWheel
      if(gap>155||Math.sign(wheel)!==Math.sign(e.deltaY))wheel=0
      lastWheel=t
      if(t<gate||(gap<110&&Math.abs(e.deltaY)<5))return
      wheel+=e.deltaY*(e.deltaMode?36:1)
      if(Math.abs(wheel)>22){go(s.index+Math.sign(wheel));wheel=0;gate=t+910}
    }
    function look(dx,dy,k){
      s.pose.yaw-=dx*k
      s.pose.pitch=clamp(s.pose.pitch-dy*k,-1.49,1.49)
      invalidate()
    }
    function lockedLook(e){
      if(document.pointerLockElement===node&&s.walking&&!s.page)look(e.movementX,e.movementY,.00215)
    }
    function lockChange(){
      const held=document.pointerLockElement===node
      setLocked(held)
      if(!held&&s.walking&&!s.page)go(s.index)
    }
    function down(e){
      if(s.page||e.target!==node||!s.world||e.button!==0)return
      if(document.pointerLockElement===node){activate();return}
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY}
      node.setPointerCapture(e.pointerId)
    }
    function pointer(e){
      if(!drag||drag.id!==e.pointerId||s.page||document.pointerLockElement)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(!s.walking&&e.pointerType==='mouse'&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5)mode(true)
      if(s.walking)look(dx,dy,e.pointerType==='touch'?.005:.0036)
      drag.x=e.clientX;drag.y=e.clientY
    }
    function release(e){
      if(!drag||drag.id!==e.pointerId)return
      const dx=drag.startX-e.clientX,dy=drag.startY-e.clientY
      drag=null
      if(s.page)return
      if(!s.walking&&Math.abs(dy)>38&&Math.abs(dy)>Math.abs(dx))go(s.index+Math.sign(dy))
      else if(Math.hypot(dx,dy)<5){
        if(!s.walking&&s.index)activate()
        else if(e.pointerType==='mouse')mode(true,true)
        else if(s.walking)activate()
      }
    }
    const events={resize,blur:onBlur,keydown:key,keyup:up,wheel:scroll,pointerdown:down,
      pointermove:pointer,mousemove:lockedLook,pointerup:release,pointercancel:onBlur,popstate:back}
    for(const [name,listener] of Object.entries(events))window.addEventListener(name,listener)
    document.addEventListener('visibilitychange',visibility)
    document.addEventListener('pointerlockchange',lockChange)
    query.addEventListener('change',preference)
    raf=requestAnimationFrame(tick)
    return ()=>{
      disposed=true;cancelAnimationFrame(raf)
      for(const [name,listener] of Object.entries(events))window.removeEventListener(name,listener)
      document.removeEventListener('visibilitychange',visibility)
      document.removeEventListener('pointerlockchange',lockChange)
      query.removeEventListener('change',preference)
      unlock();s.world?.dispose();s.world=null;s.sound?.dispose();s.sound=null
    }
  },[])
  return {index,chapter:chapters[index],page,open,close,go,mode,walking,audio,toggleSound,graphics,state:s,focus,locked,activate}
}
