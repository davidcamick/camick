import { useEffect, useRef, useState } from 'react'
import { chapters, films, indexOfFilm } from './data/catalog.mjs'
import { address, route, walk, clamp, max } from './world/route.mjs'
import { createSound } from './world/sound'

const current = () => address(location.hash || location.pathname)
const moveKeys = ['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight']
const clearInput = s => { s.keys.clear(); s.stickX=s.stickY=0; s.speed=0 }
const locationFor = (i,page) => '#'+route(i,page)
const now = () => performance.now()

export function useJourney(canvas) {
  const [[initial,overlay]]=useState(current)
  const [index,setIndex]=useState(initial), [page,setPage]=useState(overlay)
  const [walking,setWalking]=useState(false), [audio,setAudio]=useState(false)
  const [graphics,setGraphics]=useState('loading')
  const state=useRef(null)
  if (!state.current) state.current={
    at:initial, index:initial, to:initial, x:0, speed:0, yaw:0, stickX:0, stickY:0,
    mouseX:0, mouseY:0, page:overlay, walking:false, keys:new Set(), sound:null,
    world:null, invalidate:true, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  const s=state.current
  function change(i,dialog='',method='pushState') {
    s.index=i; s.page=dialog; s.invalidate=true
    setPage(dialog);setIndex(i)
    s.sound?.setChapter(i)
    s.sound?.setPaused(!!dialog || document.hidden)
    if(dialog)clearInput(s)
    const url=locationFor(i,dialog)
    if(method && location.hash!==url) {
      try { history[method](null,'',url) } catch { /* restricted file viewers */ }
    }
  }
  function mode(enable) {
    if(enable && !s.world)return
    clearInput(s)
    s.walking=enable; setWalking(enable)
    if(!enable)s.to=s.index
    else { s.yaw=0; s.at=s.to; s.x=0 }
    s.invalidate=true
  }
  function go(i,method='pushState') {
    if(s.walking)mode(false)
    const target=clamp(i)
    if(Math.abs(target-s.at)>1.1) s.at=target-Math.sign(target-s.at)*.86
    s.to=target
    change(target,'',method)
  }
  function open(dialog) {
    const film=films.find(f=>f.id===dialog)
    const i=film?indexOfFilm(film):s.index
    change(i,dialog,s.page?'replaceState':'pushState')
  }
  function close() {change(s.index,'','replaceState')}
  function toggleSound() {
    if(s.sound){s.sound.dispose();s.sound=null}
    else {
      try {s.sound=createSound();s.sound.setChapter(s.index)}
      catch {return}
    }
    setAudio(!!s.sound)
  }
  useEffect(()=>{
    let disposed=false, raf, last=now(), lastWheel=0, lock=0, wheel=0, touch
    const node=canvas.current
    const query=matchMedia('(prefers-reduced-motion: reduce)')
    const invalidate=()=>{s.invalidate=true}
    const preference=()=>{s.reduced=query.matches;invalidate()}
    const onBlur=()=>{clearInput(s);touch=undefined}
    const visibility=()=>{onBlur();s.sound?.setPaused(document.hidden||!!s.page);invalidate();last=now()}
    const back=()=>{
      const [i,p]=current()
      mode(false);s.to=i;s.at=i
      change(i,p,null)
    }
    function failure(error) {
      if(disposed)return
      if(error)console.warn('3D view unavailable. Keeping the film index active.',error)
      setGraphics('fallback');mode(false);s.world?.dispose();s.world=null
    }
    import('./world/engine').then(({createWorld})=>{
      if(disposed)return
      s.world=createWorld(node,()=>setGraphics('ready'),()=>failure(),invalidate)
      invalidate()
    }).catch(failure)
    function tick(t) {
      if(disposed)return
      raf=requestAnimationFrame(tick)
      const dt=clamp((t-last)/1000,.001,.065); last=t
      if(document.hidden || (s.page && !s.invalidate && s.drew && !s.waiting))return
      const moving=s.keys.size || s.stickX || s.stickY || s.speed>0
      if(s.reduced && !moving && s.drew && !s.invalidate && !s.waiting)return
      if(s.walking) {
        const pressed=k=>Number(s.keys.has('Key'+k))
        const dx=pressed('D')-pressed('A')+s.stickX
        const forward=pressed('W')-pressed('S')+s.stickY
        const move=walk(s.at,s.x,dx,forward,dt,s.keys.has('ShiftLeft')||s.keys.has('ShiftRight'))
        s.at=move.at; s.x=move.x; s.speed=move.speed
        if(move.speed>.01)s.yaw=move.yaw
        if(Math.round(s.at)!==s.index)change(Math.round(s.at),'','replaceState')
      } else {
        const before=s.at
        const amount=s.reduced?1:1-Math.exp(-5*dt)
        s.at+=(s.to-s.at)*amount
        s.x*=1-amount
        if(Math.abs(s.to-s.at)<.001)s.at=s.to
        s.speed=s.reduced?0:Math.min(Math.abs(before-s.at)*18/dt,3.6)
      }
      s.sound?.step(s.speed)
      if(s.world){
        try {s.world.frame(s,dt);s.drew=true;s.waiting=!s.world.loaded?.()}
        catch(error){failure(error)}
      }
      s.invalidate=false
    }
    function key(e) {
      if(e.metaKey||e.altKey||e.ctrlKey||s.page)return
      if(moveKeys.includes(e.code)){
        if(!s.world || (!s.walking && e.code.startsWith('Shift')))return
        e.preventDefault()
        if(!s.walking)mode(true)
        s.keys.add(e.code)
        return
      }
      if(e.repeat)return
      const forward=['ArrowDown','ArrowRight','PageDown'].includes(e.key)
      if(forward || ['ArrowUp','ArrowLeft','PageUp'].includes(e.key)){
        e.preventDefault();go(s.index+(forward?1:-1))
      } else if(e.key==='Home')go(0)
      else if(e.key==='End')go(max)
      else if(e.key==='Escape' && s.walking)mode(false)
      else if(e.code==='KeyE')open(s.index?'gallery':'reel')
      else if(e.code==='KeyM')open('menu')
    }
    const up=e=>s.keys.delete(e.code)
    function scroll(e) {
      if(s.page || e.ctrlKey || Math.abs(e.deltaY)<Math.abs(e.deltaX))return
      const t=now()
      if(t-lastWheel>155 || Math.sign(wheel)!==Math.sign(e.deltaY))wheel=0
      const gap=t-lastWheel
      lastWheel=t
      if(t<lock || (gap<110 && Math.abs(e.deltaY)<5))return
      wheel+=e.deltaY*(e.deltaMode?36:1)
      if(Math.abs(wheel)>22){go(s.index+Math.sign(wheel));wheel=0;lock=t+810}
    }
    function down(e) {
      if(s.page||!e.isPrimary||e.target.closest('button,a,[data-stick]'))return
      touch={x:e.clientX,y:e.clientY}
    }
    function pointer(e) {
      if(s.page || e.pointerType==='touch')return
      s.mouseX=e.clientX/innerWidth*2-1;s.mouseY=e.clientY/innerHeight*2-1
      if(!s.world)return
      node.style.cursor=s.index&&s.world.hit(e.clientX,e.clientY)?'pointer':''
    }
    function release(e) {
      const point=touch;touch=null
      if(!point||s.page)return
      const dy=point.y-e.clientY,dx=point.x-e.clientX
      if(Math.abs(dy)>38 && Math.abs(dy)>Math.abs(dx))go(s.index+Math.sign(dy))
      else if(Math.hypot(dx,dy)<9) {
        const film=s.world?.hit(e.clientX,e.clientY)
        if(film)open(film.id)
      }
    }
    const events={resize:invalidate,blur:onBlur,keydown:key,keyup:up,wheel:scroll,
      pointerdown:down,pointermove:pointer,pointerup:release,pointercancel:onBlur,popstate:back}
    for(const [name,listener] of Object.entries(events))window.addEventListener(name,listener)
    document.addEventListener('visibilitychange',visibility)
    query.addEventListener('change',preference)
    raf=requestAnimationFrame(tick)
    return ()=>{
      disposed=true;cancelAnimationFrame(raf)
      for(const [name,listener] of Object.entries(events))window.removeEventListener(name,listener)
      document.removeEventListener('visibilitychange',visibility)
      query.removeEventListener('change',preference)
      s.drew=false;s.invalidate=true;s.world?.dispose();s.world=null;s.sound?.dispose();s.sound=null
    }
  },[])
  return {index,chapter:chapters[index],page,open,close,go,mode,walking,audio,toggleSound,graphics,state:s}
}
