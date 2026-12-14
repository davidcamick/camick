import { useEffect, useRef, useState } from 'react'
import { chapters, films, instagram, indexOfFilm } from './data/catalog.mjs'
import { address, route, clamp, max } from './world/route.mjs'
import { homeViews, houseArea, bearing, elevation, panTelescope } from './studio/house.mjs'
import { isPortrait, plan } from './studio/motion.mjs'
import { browse, reverseFlight, guide, endpoint, shot, gateZ, advance, crossing, nearby, locationLabel, isVenue, cuts } from './venues/routes.mjs'
import { scrollDrive } from './world/scrollDrive.mjs'
import { createSound } from './world/sound'

const current=()=>address(location.hash || location.pathname)
const portrait=()=>isPortrait(innerWidth/innerHeight)
const overlook=place=>({
  ...homeViews[place],
  ...(place==='fireside'&&portrait()?{yaw:Math.PI-.105}:{})
})
const moves=['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight']
function stop(s){
  s.keys.clear()
  s.stickX=s.stickY=s.speed=s.side=s.forward=0
}
// Keep the browser request in the original key/click gesture. Awaiting a
// render or an effect here loses the activation required for pointer lock.
function requestLook(s,node){
  if(!node||s.page||s.boothOpen||!s.walking||document.pointerLockElement||s.lockRequest)return
  if(!matchMedia('(any-pointer:fine)').matches)return
  s.freeLook=true
  if(!node.requestPointerLock)return
  const ticket={}
  s.lockRequest=ticket
  const failed=()=>{if(s.lockRequest===ticket)s.lockRequest=null}
  // The promise can resolve before pointerlockchange is delivered. Remember
  // the grant even if the user releases it before that queued event runs.
  const granted=()=>{
    if(s.lockRequest===ticket&&document.pointerLockElement===node)s.captured=true
  }
  try{node.requestPointerLock()?.then(granted,failed)}catch{failed()}
}
function unlock(s){
  // A late pointerlockchange after a film opens mustn't end the walk.
  s.captured=false
  s.freeLook=false
  s.lockRequest=null
  if(document.pointerLockElement)document.exitPointerLock()
}

export function useJourney(canvas){
  const [[initial,overlay,annex]]=useState(current)
  const [index,setIndex]=useState(initial),[page,setPage]=useState(overlay)
  const [walking,setWalking]=useState(!!annex),[audio,setAudio]=useState(false)
  const [locked,setLocked]=useState(false),[focus,setFocus]=useState(-1)
  const [touring,setTouring]=useState(false),[zone,setZone]=useState(isVenue(initial)?initial:0)
  const [following,setFollowing]=useState(false)
  const [scoping,setScoping]=useState(false)
  const [preparing,setPreparing]=useState(false)
  const [social,setSocial]=useState(false)
  const [spot,setSpot]=useState('')
  const [focusedTitle,setFocusedTitle]=useState('')
  const [graphics,setGraphics]=useState('loading')
  const state=useRef()
  if(!state.current)state.current={
    clubControls:{auto:true,gentle:matchMedia('(prefers-reduced-motion: reduce)').matches,volume:.65,
      lights:true,slammed:true,crowd:true,density:100,bloom:6,haze:8},
    pose:annex?overlook(annex):endpoint(initial,portrait()),index:initial,zone,cut:0,progress:0,venueTime:0,stickX:0,stickY:0,speed:0,side:0,forward:0,
    drive:scrollDrive(),keys:new Set(),followGame:false,walking:!!annex,page:overlay,invalidate:true,focus:-1,
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  const s=state.current
  function telescope(enabled){
    if(!!s.telescope===enabled)return
    stop(s)
    s.telescope=enabled?{yaw:bearing,pitch:elevation}:null
    setScoping(enabled)
    s.invalidate=true
  }
  function change(i,dialog='',method='pushState'){
    if(dialog)telescope(false)
    s.index=i;s.page=dialog;s.invalidate=true
    setPage(dialog);setIndex(i)
    s.sound?.setChapter(i)
    s.sound?.setPaused(!!dialog||document.hidden)
    if(dialog){s.drive.reset();stop(s);unlock(s)}
    const here=!i&&!dialog&&s.walking&&!s.zone&&houseArea(s.pose.x,s.pose.z)
    const url='#'+(here?s.pose.z>11?'fireside':'balcony':route(i,dialog))
    if(method&&location.hash!==url)try{history[method](null,'',url)}catch{}
  }
  function followGame(value){
    s.followGame=value
    s.invalidate=true
    setFollowing(value)
  }
  function mode(enable,capture=false,scrolling=false){
    if(!scrolling)s.drive.reset()
    followGame(false)
    telescope(false)
    if(enable&&!s.world)return
    // A flight can still be in the studio or departing the last venue.
    // Take over the visible room, not the chapter queued in the address bar.
    if(enable&&s.tour&&(isVenue(s.index)?s.index:0)!==s.zone){
      change(s.zone,'','replaceState')
    }
    if(s.waitingForWing){s.waitingForWing=false;setPreparing(false)}
    s.social=false;setSocial(false)
    s.returnIndex=null;s.selectedFilm=null
    stop(s);s.walking=enable;s.tour=null;s.cut=0;s.progress=0;s.invalidate=true
    setTouring(false)
    if(enable){
      delete s.pose.roll
      delete s.pose.eye
      s.focus=-1;setFocus(-1)
    }
    setWalking(enable)
    if(!enable){unlock(s);s.focus=-1;setFocus(-1)}
    else if(capture)requestLook(s,canvas.current)
  }
  function land(dest){
    if(s.waitingForWing){s.waitingForWing=false;setPreparing(false)}
    s.tour=null;s.cut=0;s.progress=0;s.zone=isVenue(dest)?dest:0
    s.pose=endpoint(dest,portrait());s.venueTime=cuts[dest]?.at(-1)?.[1]||0
    s.invalidate=true;setTouring(false);setZone(s.zone)
  }
  function go(i,method='pushState',replay=false,instant=false,scrolling=false){
    const fade=s.cut,dest=clamp(i),prior=s.tour
    const reverse=!replay&&prior?.browsing&&dest===prior.from
    const from=reverse||(!prior&&!s.walking&&!s.social)?s.index:null
    mode(false,false,scrolling)
    if(!scrolling)s.drive.reset(dest-s.index)
    if(instant||(s.reduced&&!replay)||!s.world||(!replay&&!reverse&&s.zone&&s.zone===dest))land(dest)
    else {
      if(replay)s.tour=guide(s.pose,s.zone,dest,portrait(),true)
      else if(reverse)s.tour=reverseFlight(prior,s.elapsed)
      else s.tour=browse(s.pose,s.zone,dest,portrait(),fade)
      s.tour.from=from
      s.tour.full=replay
      s.shotTime=null
      s.elapsed=0;s.progress=0
      setTouring(true)
    }
    change(dest,'',method)
  }
  // Optional studio destinations share zone zero. A menu visit glides through
  // the real door, while a shared link starts at the view with walk enabled.
  function visit(place,historyMove=false){
    const end=overlook(place)
    mode(false)
    change(0,'',null)
    if(!historyMove)try{history.pushState(null,'','#'+place)}catch{}
    if(historyMove||s.zone||s.reduced||!s.world){
      land(0)
      s.pose=end
      mode(true)
      return
    }
    const path=plan(s.pose,0,portrait(),null,end)
    s.tour={duration:path.duration,browsing:true,place,
      sample(t,state){
        state.progress=Math.min(1,t/path.duration)
        const p={}
        path(state.progress,p)
        state.pose=p
      }}
    s.elapsed=0
    setTouring(true)
  }
  function showProfile(){
    mode(false)
    if(s.reduced||!s.world)land(7)
    else {s.tour=guide(s.pose,s.zone,7,portrait());s.elapsed=0;setTouring(true)}
    s.social=true;setSocial(true)
    change(0,'','replaceState')
  }
  function seek(seconds){
    const zone=s.index
    if(!isVenue(zone))return
    mode(false)
    s.zone=zone;s.pose=shot(zone,seconds);s.venueTime=seconds
    s.shotTime=seconds;setZone(zone)
  }
  function clubView(view){
    if(s.index!==2)return
    seek(cuts[2].find(([name])=>name==='DJ booth')[1])
    if(view==='decks')Object.assign(s.pose,{x:-.89,z:-13.80,yaw:Math.PI-.32,pitch:-.585,eye:3.05})
  }
  function leaveWalk(){
    mode(false)
    if(!s.zone)go(s.index)
    else land(s.zone)
  }
  function transfer(code){
    const previous=s.zone
    s.zone=code-10
    if(!s.zone)s.pose={x:6.67,z:gateZ(previous),yaw:Math.PI/2,pitch:0}
    else s.pose=shot(s.zone,0)
    s.focus=-1;setFocus(-1);setZone(s.zone)
    s.venueTime=0;s.cut=s.reduced?0:1
    s.crossed=performance.now()
    change(s.zone,'','pushState')
  }
  function open(dialog){
    const film=films.find(f=>f.id===dialog)
    const i=film?indexOfFilm(film):s.index
    change(i,dialog,s.page?'replaceState':'pushState')
  }
  function close(){
    const index=s.returnIndex??s.index
    s.selectedFilm=s.returnIndex=null
    change(index,'','replaceState')
  }
  function openPrint(hit){
    const film=films.find(f=>f.id===hit?.film)
    if(!film)return false
    // Preserve the camera and chapter when a lounge tile leads into a film
    // from a different collection. The gallery still opens on the exact print.
    s.returnIndex=s.index
    s.selectedFilm=film.id
    change(indexOfFilm(film),'gallery')
    return true
  }
  function activate(){
    if(s.walking&&s.focus===9){
      telescope(!s.telescope)
      return
    }
    if(s.walking&&s.focus===8){
      mode(false)
      land(1)
      followGame(true)
      return
    }
    if(s.walking&&s.focus>=0&&s.focus<10&&openPrint(s.world?.pick()))return
    if(s.walking&&s.focus===7){
      unlock(s);window.open(instagram,'_blank','noopener,noreferrer')
    }else if(s.walking&&s.focus>=10)transfer(s.focus)
    else if(!s.walking||s.focus>=0)open(s.index?'gallery':'reel')
  }
  function toggleSound(){
    if(s.sound){
      s.muted=!s.muted
      s.sound.setMuted(s.muted)
    }
    else{
      try{s.sound=createSound();s.sound.setChapter(s.index)}
      catch{return}
    }
    if(!s.muted&&s.index===2)s.sound?.enableDJ()
    setAudio(!!s.sound&&!s.muted)
    s.invalidate=true
  }
  useEffect(()=>{
    let disposed=false,raf,last=performance.now(),drag,wasPortrait=portrait()
    const node=canvas.current
    const query=matchMedia('(prefers-reduced-motion: reduce)')
    const invalidate=()=>s.invalidate=true
    const preference=()=>{
      s.reduced=query.matches
      s.clubControls.gentle=s.reduced
      if(s.reduced&&s.tour){
        if(s.tour.place)visit(s.tour.place,true)
        else land(s.social?7:s.index)
      }
      invalidate()
    }
    const onBlur=()=>{s.drive.reset();stop(s);drag=null;s.freeLook=false}
    const visibility=()=>{onBlur();s.sound?.setPaused(document.hidden||!!s.page);invalidate();last=performance.now()}
    const back=()=>{
      const [i,p,place]=current()
      if(place){visit(place,true);return}
      mode(false);land(i);change(i,p,null)
    }
    const resize=()=>{
      if(!s.walking&&!s.tour&&wasPortrait!==portrait())land(s.social?7:s.index)
      wasPortrait=portrait();invalidate()
    }
    function failure(error){
      if(disposed)return
      setPreparing(false)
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
      // The decks schedule against the audio clock. In reduced motion the
      // open console only needs a new 3D frame when controls or assets change.
      const still=s.reduced&&!s.followGame&&settled&&(!s.tour||s.boothOpen)
      if(!s.invalidate && (s.page||(s.loadingClub&&s.zone===2)||still||(!s.walking&&!s.tour&&t-last<32)))return
      const dt=clamp((t-last)*.001,.001,.083)
      last=t
      if(s.zone&&!s.page&&(!s.reduced||s.followGame))s.venueTime+=dt
      // Begin loading backstage during the flight. On a slow connection
      // keep the outgoing scene live and reversible until the wing is ready.
      let wingReady=false
      if(s.index===2||s.zone===2){
        try{wingReady=s.world.prepareClub()}catch(error){failure(error);return}
      }
      s.flightSpeed=0
      if(s.walking&&!s.page&&!s.boothOpen&&!s.loadingClub&&!s.telescope){
        s.cut=Math.max(0,s.cut-dt*2.8)
        const held=k=>Number(s.keys.has('Key'+k))
        const dx=held('D')-held('A')+s.stickX,dz=held('W')-held('S')+s.stickY
        const pace=s.zone===1?2.12:2.24
        const speed=(s.keys.has('ShiftLeft')||s.keys.has('ShiftRight')?pace*1.94:pace)/Math.max(1,Math.hypot(dx,dz))
        const f=1-Math.exp(-dt*12)
        s.side+=(dx*speed-s.side)*f;s.forward+=(dz*speed-s.forward)*f
        const {x,z,yaw}=s.pose,a=Math.sin(yaw),b=Math.cos(yaw)
        advance(s.zone,s.pose,(s.side*b-s.forward*a)*dt,(-s.side*a-s.forward*b)*dt)
        s.speed=Math.hypot(s.pose.x-x,s.pose.z-z)/dt
        const portal=crossing(s.zone,s.pose)
        if(portal>0&&t-(s.crossed||0)>490)transfer(portal)
        const atWindow=s.zone===1&&s.pose.z<1.76&&Math.cos(s.pose.yaw)>.72&&
          s.pose.pitch<.12&&s.pose.pitch>-.93
        const next=atWindow?8:nearby(s.zone,s.pose,innerWidth/innerHeight<.635)
        if(next!==s.focus){
          s.focus=next;setFocus(next)
          if(next>=0&&next<7&&next!==s.index)change(next,'','replaceState')
        }
        s.sound?.step(s.speed)
      }else if(s.tour&&!s.page&&!s.loadingClub&&!s.boothOpen){
        const prev=s.pose,zone=s.zone
        const step=Math.min(.125,s.drive.step(dt))
        const waiting=s.index===2&&zone!==2&&!wingReady&&s.tour.browsing&&
          s.tour.seam!=null&&s.elapsed+step>=s.tour.seam-.20
        if(!!s.waitingForWing!==!!waiting){
          s.waitingForWing=!!waiting
          setPreparing(!!waiting)
        }
        if(!waiting)s.elapsed+=step
        s.tour.sample(s.elapsed,s)
        if(zone===s.zone)s.flightSpeed=Math.hypot(s.pose.x-prev.x,s.pose.z-prev.z)/dt
        if(s.zone&&s.shotTime!=null)s.venueTime=s.shotTime
        if(s.elapsed>=s.tour.duration){
          const walkIn=s.tour.place
          s.tour=null;setTouring(false)
          if(walkIn)mode(true)
        }
      }
      if(s.zone!==s.displayZone){s.displayZone=s.zone;setZone(s.zone)}
      const label=locationLabel(s.zone,s.pose.z,s.pose.x)
      if(s.label!==label){
        // Keep shared links accurate after walking back through a door.
        if(!s.zone&&s.walking&&!s.page&&(s.label||label))change(0,'','replaceState')
        s.label=label;setSpot(label)
      }
      try{
        if(s.index===2||s.zone===2||(!s.zone&&s.pose.x>4&&Math.abs(s.pose.z)<2.3)){
          if(!wingReady)wingReady=s.world.prepareClub()
          if(s.zone===2&&!wingReady){
            s.loadingClub=true;s.invalidate=false;setPreparing(true)
            return
          }
        }
      }catch(error){failure(error);return}
      if(s.loadingClub){s.loadingClub=false;setPreparing(false)}
      s.sound?.update?.(s.zone,s.pose.z,s.venueTime,s.reduced&&!s.followGame,s.pose,dt,s.clubControls)
      node.style.opacity=String(1-s.cut)
      node.parentElement.style.setProperty('--travel',s.tour?s.progress:1)
      node.dataset.zone=s.zone
      node.dataset.location=label
      node.dataset.pose=[s.pose.x,s.pose.z,s.pose.yaw,s.pose.pitch].map(v=>v.toFixed(3)).join(',')
      node.dataset.tour=s.tour?'moving':'still'
      s.invalidate=false
      try{
        s.world.frame(s,dt)
        if(s.walking&&!s.page){
          const id=s.focus>0&&s.focus<=7?s.world.pick()?.film:null
          if(s.focusedId!==id){
            s.focusedId=id
            setFocusedTitle(id?films.find(f=>f.id===id)?.title||'':'')
          }
        }
      }catch(error){failure(error)}
    }
    function key(e){
      if(s.boothOpen||e.metaKey||e.altKey||e.ctrlKey||s.page)return
      if(s.telescope&&e.key==='Escape'){telescope(false);return}
      if(e.key==='Escape'&&s.followGame){followGame(false);return}
      if(moves.includes(e.code)){
        if(!s.world||(!s.walking&&e.code.startsWith('Shift')))return
        e.preventDefault()
        if(!s.walking)mode(true)
        if(s.telescope)telescope(false)
        // Walking remains true while a film is up, even though opening it
        // releases the pointer. Reacquire on the next movement key either way.
        if(!e.repeat&&!e.code.startsWith('Shift'))requestLook(s,node)
        s.keys.add(e.code);return
      }
      if(e.repeat)return
      const forward=['ArrowDown','ArrowRight','PageDown'].includes(e.key)
      if(forward||['ArrowUp','ArrowLeft','PageUp'].includes(e.key)){
        e.preventDefault();go(s.index+(forward?1:-1))
      }else if(e.key==='Home')go(0)
      else if(e.key==='End')go(max)
      else if(e.key==='Escape'&&s.walking)leaveWalk()
      else if(e.key==='Escape'&&s.social)go(0)
      else if(e.key==='Escape'&&s.tour?.place)visit(s.tour.place,true)
      else if(e.key==='Escape'&&s.tour)land(s.index)
      else if(e.code==='KeyB'&&!s.zone&&s.walking&&houseArea(s.pose.x,s.pose.z))go(0)
      else if(e.code==='KeyB'&&s.zone){if(s.walking)transfer(10);else go(0)}
      else if(e.code==='KeyE')activate()
      else if(e.code==='KeyM')open('menu')
    }
    const up=e=>s.keys.delete(e.code)
    function travel(delta,swipe=false){
      const dir=s.drive.input(delta,performance.now(),s.tour?s.progress:1,swipe)
      if(dir&&clamp(s.index+dir)!==s.index)go(s.index+dir,'pushState',false,false,true)
    }
    function scroll(e){
      if(s.boothOpen||s.page||e.ctrlKey||Math.abs(e.deltaY)<Math.abs(e.deltaX))return
      travel(e.deltaY*(e.deltaMode===2?innerHeight:e.deltaMode===1?32:1))
    }
    function look(dx,dy,k){
      if(s.telescope){
        panTelescope(s.telescope,dx*k*.48,dy*k*.48)
        invalidate()
        return
      }
      s.pose.yaw-=dx*k
      s.pose.pitch=clamp(s.pose.pitch-dy*k,-1.49,1.49)
      invalidate()
    }
    function lockedLook(e){
      if(!s.walking||s.page||s.boothOpen)return
      // Embedded viewers may refuse Pointer Lock. Keep mouse look usable
      // over the canvas, without double-counting a captured drag.
      if(document.pointerLockElement===node||(s.freeLook&&!drag&&e.target===node))
        look(e.movementX,e.movementY,.00215)
    }
    function lockError(){s.lockRequest=null}
    function lockChange(){
      const held=document.pointerLockElement===node,hadLook=s.captured
      if(held&&(!s.walking||s.page||s.boothOpen)){unlock(s);return}
      s.captured=held
      if(held){s.lockRequest=null;s.freeLook=false;drag=null}
      setLocked(held)
      if(!held&&hadLook&&s.walking&&!s.page&&!s.boothOpen){
        if(s.telescope)telescope(false)
        else leaveWalk()
      }
    }
    function down(e){
      if(s.boothOpen||s.page||e.target!==node||!s.world||e.button!==0)return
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
      if(!s.walking&&Math.abs(dy)>38&&Math.abs(dy)>Math.abs(dx))travel(dy,true)
      else if(Math.hypot(dx,dy)<5){
        if(!s.walking&&s.social){
          const hit=s.world?.pick(e.clientX,e.clientY,true)
          if(hit?.profile)window.open(instagram,'_blank','noopener,noreferrer')
          else if(!openPrint(hit))go(0)
        }
        else if(s.followGame)followGame(false)
        else if(!s.walking&&s.index){
          const hit=s.world?.pick(e.clientX,e.clientY,true)
          if(!chapters[s.index].films.some(f=>f.id===hit?.film)||!openPrint(hit))activate()
        }
        else if(s.walking){
          if(s.focus===9){activate();return}
          if(!openPrint(s.world?.pick(e.clientX,e.clientY))){
            if(s.focus<0&&e.pointerType==='mouse')requestLook(s,node)
            else activate()
          }
        }else if(e.pointerType==='mouse')mode(true,true)
      }
    }
    // The film opens on pointerup. Suppress Chrome's subsequent synthetic
    // touch click so it can't select a second film on the newly opened dialog.
    const finishTouch=e=>{if(e.cancelable)e.preventDefault()}
    node.addEventListener('touchend',finishTouch,{passive:false})
    const events={resize,blur:onBlur,keydown:key,keyup:up,wheel:scroll,pointerdown:down,
      pointermove:pointer,mousemove:lockedLook,pointerup:release,pointercancel:onBlur,popstate:back}
    for(const [name,listener] of Object.entries(events))window.addEventListener(name,listener)
    document.addEventListener('visibilitychange',visibility)
    document.addEventListener('pointerlockchange',lockChange)
    document.addEventListener('pointerlockerror',lockError)
    query.addEventListener('change',preference)
    raf=requestAnimationFrame(tick)
    return ()=>{
      disposed=true;cancelAnimationFrame(raf)
      node.removeEventListener('touchend',finishTouch)
      for(const [name,listener] of Object.entries(events))window.removeEventListener(name,listener)
      document.removeEventListener('visibilitychange',visibility)
      document.removeEventListener('pointerlockchange',lockChange)
      document.removeEventListener('pointerlockerror',lockError)
      query.removeEventListener('change',preference)
      unlock(s);s.world?.dispose();s.world=null;s.sound?.dispose();s.sound=null
    }
  },[])
  return {visit,scoping,replaying:!!s.tour?.full,focusedTitle,following,followGame,clubView,preparing,openPrint,selectedFilm:s.selectedFilm,social,showProfile,zone,spot,seek,touring,leaveWalk,backToStudio:()=>walking&&s.zone?transfer(10):go(0),finish:()=>land(s.index),replay:()=>go(s.index,'replaceState',true),index,chapter:chapters[index],page,open,close,go,mode,walking,audio,toggleSound,graphics,state:s,focus,locked,activate}
}
