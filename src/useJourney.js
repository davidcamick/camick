import { throughDoor } from './venues/bedroomPath.mjs'
import { cabinZone, floors, inCar, onFloor, rideFrame } from './studio/elevator.mjs'
import { useEffect, useRef, useState } from 'react'
import { chapters, films, instagram, indexOfFilm } from './data/catalog.mjs'
import { backstage, address, route, clamp, max, tourStep } from './world/route.mjs'
import { homeViews, houseArea, bearing, elevation, panTelescope } from './studio/house.mjs'
import { isPortrait, plan } from './studio/motion.mjs'
import { studioExit, browse, rewind, reverseFlight, guide, endpoint, shot, advance, crossing, nearby, locationLabel, isVenue, cuts } from './venues/routes.mjs'
import { scrollDrive } from './world/scrollDrive.mjs'
import { flightFor, pickPrint } from './world/mobileTour.mjs'

import { bootProgress,finishBoot } from './studio/boot'
const current=tourOnly=>address(location.hash || location.pathname,tourOnly)
const portrait=()=>isPortrait(innerWidth/innerHeight)
const compactControls=()=>matchMedia('(pointer:coarse), (max-width:835px)')
const overlook=place=>({
  ...(homeViews[place]||backstage.find(room=>room.id===place)?.pose),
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
  // Keep the world chosen at entry for its entire lifetime. Rotating a phone
  // or resizing a window changes the layout, never the assets we can enter.
  const mobile='mobileTour' in document.documentElement.dataset
  const [scrollOnly]=useState(()=>mobile||compactControls().matches)
  const [[initial,overlay,annex]]=useState(()=>current(scrollOnly))
  const [index,setIndex]=useState(initial),[page,setPage]=useState(overlay)
  const [walking,setWalking]=useState(!!annex&&!initial),[audio,setAudio]=useState(false)
  const [locked,setLocked]=useState(false),[focus,setFocus]=useState(-1)
  const [touring,setTouring]=useState(false),[zone,setZone]=useState(isVenue(initial)?initial:0)
  const [following,setFollowing]=useState(false)
  const [compact,setCompact]=useState(()=>compactControls().matches)
  const [scoping,setScoping]=useState(false)
  const [summary,setSummary]=useState(!!initial&&!annex)
  const [cabin,setCabin]=useState('')
  const [preparing,setPreparing]=useState(false)
  const [social,setSocial]=useState(false)
  const [spot,setSpot]=useState('')
  const [focusedTitle,setFocusedTitle]=useState('')
  const [graphics,setGraphics]=useState(mobile?'ready':'loading')
  const state=useRef()
  if(!state.current)state.current={
    mobile,scrollOnly,onTrack:!!initial&&!annex,overview:!!initial&&!annex,sunrise:initial||annex||overlay||matchMedia('(prefers-reduced-motion: reduce)').matches?1:0,
    clubControls:{auto:true,gentle:matchMedia('(prefers-reduced-motion: reduce)').matches,volume:.65,
      lights:true,slammed:true,crowd:true,density:100,bloom:6,haze:8},
    pose:annex?overlook(annex):endpoint(initial,portrait()),index:initial,zone,cut:0,progress:0,venueTime:0,stickX:0,stickY:0,speed:0,side:0,forward:0,
    drive:scrollDrive(),keys:new Set(),followGame:false,walking,page:overlay,invalidate:true,focus:-1,
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  const s=state.current
  function overview(value){
    if(value===s.overview||(value&&s.walking))return
    s.overview=value
    setSummary(value)
  }
  function telescope(enabled){
    if(!!s.telescope===enabled)return
    stop(s)
    s.telescope=enabled?{yaw:bearing,pitch:elevation}:null
    setScoping(enabled)
    s.invalidate=true
  }
  function change(i,dialog='',method='pushState'){
    if(dialog)telescope(false)
    if(i!==5||dialog!=='gallery')s.selectedPhoto=null
    s.index=i;s.page=dialog;s.invalidate=true
    setPage(dialog);setIndex(i)
    s.sound?.setChapter(i)
    s.sound?.setPaused(!!dialog||document.hidden)
    if(dialog){s.drive.reset();stop(s);unlock(s)}
    const here=!i&&!dialog&&s.walking&&!s.zone&&houseArea(s.pose.x,s.pose.z)
    const url='#'+(here?here==='Elevator'?'elevator':here==='Listening room'?'fireside':'balcony':route(i,dialog))
    if(method&&location.hash!==url)try{history[method](null,'',url)}catch{}
  }
  function followGame(value){
    s.followGame=value
    s.invalidate=true
    setFollowing(value)
  }
  function cabinStatus(status){
    if(status===s.cabin)return
    s.cabinPointer=null
    s.cabin=status
    setCabin(status)
    s.invalidate=true
  }
  function leaveCar(){
    s.ride=null
    s.liftFrame=null
    cabinStatus('')
  }
  function chooseFloor(dest){
    if(!s.walking||s.page||!s.cabin||s.ride||!floors[dest]||dest===s.zone)return
    stop(s)
    const levels=Math.abs(floors[dest].level-floors[s.zone].level)
    const duration=s.reduced?1.1:2.36+levels*.23
    s.ride={from:s.zone,to:dest,duration,elapsed:0}
    cabinStatus('riding')
  }
  function ride(dt){
    const trip=s.ride
    trip.elapsed+=dt
    const u=Math.min(trip.elapsed/trip.duration,1)
    s.liftFrame=rideFrame(trip.from,trip.to,u)
    if(u>=.5&&s.zone!==trip.to){
      // Preserve the actual passenger pose, including looking sideways or
      // backing through the door. Both gates remain shut over this change.
      s.pose=onFloor(trip.to,inCar(trip.from,s.pose))
      s.zone=trip.to
      s.venueTime=0
      setZone(s.zone)
      change(s.zone)
    }
    if(u>=.735&&!trip.chimed){
      trip.chimed=true
      s.sound?.arrivalChime()
    }
    if(u===1){
      s.ride=null
      s.liftFrame=null
      cabinStatus('arrived')
    }
  }
  function board(){
    const position=cabinZone(s.zone,s.pose,!!s.cabin)
    if(position!=='inside'){
      if(s.cabin)leaveCar()
    }else if(!s.cabin){
      // Pause at the controls without releasing the player's view.
      stop(s)
      s.focus=-1;setFocus(-1)
      cabinStatus('choose')
    }
    return !!position
  }
  function mode(enable,capture=false,scrolling=false){
    if(!scrolling)s.drive.reset()
    followGame(false)
    telescope(false)
    if(enable&&(!s.world||s.scrollOnly))return
    leaveCar()
    overview(false)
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
    const {arrival,resumeWalk}=s.tour||{}
    leaveCar()
    if(s.waitingForWing){s.waitingForWing=false;setPreparing(false)}
    s.tour=null;s.cut=0;s.progress=0;s.zone=isVenue(dest)?dest:0
    s.pose=endpoint(dest,portrait());s.venueTime=cuts[dest]?.at(-1)?.[1]||0
    s.invalidate=true;setTouring(false);setZone(s.zone)
    s.onTrack=!!s.zone
    if(resumeWalk){mode(true);return}
    overview(!!s.zone)
    if(arrival&&!dest)change(0,arrival,'replaceState')
  }
  function finishFlight(trip){
    // Ignore an old playback promise after a new swipe or history change.
    if(s.tour===trip)land(s.index)
  }
  function go(i,method='pushState',replay=false,instant=false,scrolling=false,arrival=''){
    const fade=s.cut,dest=clamp(i),prior=s.tour
    const backwards=!prior&&!s.walking&&!s.social&&s.onTrack&&(s.zone===dest+1||(!dest&&s.zone===3))
    const reverse=!replay&&prior?.browsing&&dest===prior.from
    const from=reverse||(!prior&&!s.walking&&!s.social)?s.index:null
    mode(false,false,scrolling)
    if(!scrolling)s.drive.reset(dest-s.index)
    let clip
    if(mobile&&!instant&&!prior&&!s.reduced&&portrait()){
      const source=canvas.current?.querySelector('img')?.currentSrc
      const transfer=source&&performance.getEntriesByName(source,'resource').at(-1)
      clip=flightFor(from,dest,navigator.connection,transfer)
    }
    if(clip){
      s.tour={clip,from,arrival}
      setTouring(true)
    }
    else if(instant||(s.reduced&&!replay)||!s.world||(!replay&&!reverse&&s.zone&&s.zone===dest))land(dest)
    else {
      if(replay)s.tour=guide(s.pose,s.zone,dest,portrait(),true)
      else if(reverse)s.tour=reverseFlight(prior,s.elapsed)
      else if(backwards)s.tour=rewind(s.zone,dest,portrait())
      else s.tour=browse(s.pose,s.zone,dest,portrait(),fade)
      s.tour.from=from
      s.tour.full=replay
      s.tour.arrival=arrival
      s.shotTime=null
      s.elapsed=0;s.progress=0
      setTouring(true)
    }
    change(dest,s.tour?'':arrival,method)
  }
  function step(direction,scrolling=false){
    if(s.walking||s.tour?.resumeWalk||s.page)return
    // A follow-up flick can accelerate the pullback, but must never send
    // someone on to Football before they have seen the studio choices.
    if(s.tour?.arrival){
      if(direction<0)go(3,'replaceState',false,false,scrolling)
      return
    }
    const [dest,dialog]=tourStep(s.index,direction)
    // A flick during the approach can finish that shot, but should
    // never also dismiss the collection that has just come into view.
    if(dialog&&s.tour){land(s.index);if(scrolling)return}
    if(dest!==s.index)go(dest,'pushState',false,false,scrolling,dialog)
    else if(dialog)open(dialog)
  }
  function exploreHere(){
    if(s.scrollOnly||!s.world)return
    close()
    mode(true,true)
  }
  // Optional studio destinations share zone zero. A menu visit glides through
  // the real door, while a shared link starts at the view with walk enabled.
  function visit(place,historyMove=false){
    if(s.scrollOnly)return
    const end=overlook(place)
    if(place.startsWith('backstage/')){
      mode(false)
      s.onTrack=false
      s.zone=2;s.pose=end;s.venueTime=0
      setZone(2)
      change(2,'',null)
      if(!historyMove)try{history.pushState(null,'','#'+place)}catch{}
      return
    }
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
    if(s.scrollOnly)return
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
    s.onTrack=seconds===cuts[zone].at(-1)[1]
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
    leaveCar()
    const previous=s.zone
    s.onTrack=false
    overview(false)
    s.zone=code-10
    const bedroom=code===15||(previous===5&&s.pose.z>=8)
    if(bedroom){
      s.pose=throughDoor(s.pose,previous===5)
      s.pose.z=Math.min(s.pose.z,previous===5?11.189:7.999)
    }
    else if(!s.zone)s.pose=studioExit(previous)
    else s.pose=shot(s.zone,0)
    s.focus=-1;setFocus(-1);setZone(s.zone)
    s.venueTime=0;s.cut=bedroom||s.reduced?0:1
    s.crossed=performance.now()
    change(s.zone,'','pushState')
  }
  function open(dialog){
    if(mobile&&s.tour)land(s.index)
    const film=films.find(f=>f.id===dialog)
    const i=film?indexOfFilm(film):s.index
    change(i,dialog,s.page?'replaceState':'pushState')
  }
  function close(){
    const index=s.returnIndex??s.index
    s.selectedProject=s.keepsake=s.selectedFilm=s.returnIndex=null
    change(index,'','replaceState')
  }
  function dismiss(){
    overview(false)
    close()
  }
  function detail(code){
    if(code>=50){s.keepsake=code-50;open('memory')}
    else {s.selectedProject=code-40;open('gallery')}
  }
  function openPrint(hit){
    if(hit?.keepsake!=null){
      if(!s.walking&&[51,54,55].includes(hit.keepsake))return false
      detail(hit.keepsake);return true
    }
    if(hit?.project!=null){detail(40+hit.project);return true}
    if(hit?.photo!=null){s.selectedPhoto=hit.photo;open('gallery');return true}
    if(hit?.profile){
      unlock(s)
      window.open(instagram,'_blank','noopener,noreferrer')
      return true
    }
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
    if(s.walking&&s.focus>=40){detail(s.focus);return}
    if(s.walking&&s.cabin){chooseFloor(s.world.pickFloor());return}
    if(s.walking&&!s.zone&&s.focus===15){
      // Clicking the bedroom door guides the visitor over its threshold.
      // Once inside they can walk up to a photo or object to open it.
      go(5)
      if(s.tour)s.tour.resumeWalk=true
      else mode(true,true)
      return
    }
    if(s.walking&&s.focus===9){
      telescope(!s.telescope)
      return
    }
    if(s.walking&&s.focus===8&&!compactControls().matches){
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
    if(s.scrollOnly||!s.createSound)return
    if(s.sound){
      s.muted=!s.muted
      s.sound.setMuted(s.muted)
    }
    else{
      try{s.sound=s.createSound();s.sound.setChapter(s.index)}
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
    const controls=compactControls()
    const changeControls=()=>{
      setCompact(controls.matches)
      if(controls.matches&&s.followGame)followGame(false)
      s.invalidate=true
    }
    const invalidate=()=>s.invalidate=true
    const preference=()=>{
      s.sunrise=1
      s.reduced=query.matches
      s.clubControls.gentle=s.reduced
      if(s.reduced&&s.tour){
        if(s.tour.place)visit(s.tour.place,true)
        else land(s.social?7:s.index)
      }
      invalidate()
    }
    const onBlur=()=>{s.drive.reset();stop(s);drag=null;s.freeLook=false}
    const visibility=()=>{
      onBlur()
      if(document.hidden)s.world?.suspend()
      s.sound?.setPaused(document.hidden||!!s.page)
      invalidate()
      last=performance.now()
    }
    const back=()=>{
      const [i,p,place]=current(s.scrollOnly)
      if(place){visit(place,true);return}
      mode(false);land(i);change(i,p,null)
    }
    const resize=()=>{
      if(mobile){
        if(s.tour&&!portrait())land(s.index)
      }else if(!s.walking&&!s.tour&&wasPortrait!==portrait())land(s.social?7:s.index)
      wasPortrait=portrait();invalidate()
    }
    function failure(error){
      if(disposed)return
      const world=s.world,arrival=s.tour?.arrival
      s.world=null
      s.warming=s.loadingClub=false
      setPreparing(false)
      if(error)console.warn('Studio cannot render. Keeping the portfolio index active.',error)
      finishBoot(true)
      setGraphics('fallback')
      mode(false)
      land(s.index)
      if(arrival&&!s.page)change(0,arrival,'replaceState')
      world?.dispose()
    }
    async function start(){
      s.warming=true
      bootProgress(6)
      const [{createWorld},audioModule]=await Promise.all([
        import('./studio/renderer'),
        s.scrollOnly?null:import('./world/sound').catch(()=>null)
      ])
      s.createSound=audioModule?.createSound
      if(disposed)return
      bootProgress(13)
      await new Promise(done=>requestAnimationFrame(done))
      if(disposed)return
      const world=await createWorld(node,()=>{
        if(disposed)return
        finishBoot(false,()=>{
          if(disposed)return
          s.entered=true
          setGraphics('ready')
          last=performance.now()
          invalidate()
        })
      },()=>failure(),invalidate,bootProgress,s.scrollOnly)
      if(disposed){world.dispose();return}
      s.world=world
      bootProgress(22)
      await world.warmUp()
      if(disposed||s.world!==world)return
      s.warming=false
      bootProgress(98)
      last=performance.now()
      invalidate()
    }
    // This address also works when the browser can't allocate a WebGL context.
    if(new URLSearchParams(location.search).get('lite')==='1')failure()
    else if(!mobile)start().catch(failure)
    function tick(t){
      if(disposed)return
      raf=requestAnimationFrame(tick)
      if(!s.world||s.warming||document.hidden)return
      const settled=!s.keys.size&&!s.stickX&&!s.stickY&&Math.abs(s.side)+Math.abs(s.forward)<.001
      // The decks schedule against the audio clock. In reduced motion the
      // open console only needs a new 3D frame when controls or assets change.
      const still=s.reduced&&!s.ride&&!s.followGame&&settled&&(!s.tour||s.boothOpen)
      const idle=!s.walking&&!s.tour&&s.sunrise===1
      if(!s.invalidate && (s.page||(s.loadingClub&&s.zone===2)||still||(idle&&t-last<(s.overview&&controls.matches?65:32))))return
      const dt=clamp((t-last)*.001,.001,.083)
      last=t
      if(s.entered&&s.sunrise<1)s.sunrise=Math.min(1,s.sunrise+Math.min(dt,.045)/5.25)
      if(node.dataset.sunrise!=='1.000')node.dataset.sunrise=s.sunrise.toFixed(3)
      if(s.zone&&!s.page&&(!s.reduced||s.followGame))s.venueTime+=dt
      // Begin loading backstage during the flight. On a slow connection
      // keep the outgoing scene live and reversible until the wing is ready.
      let wingReady=false
      if(s.index===2||s.zone===2){
        try{wingReady=s.world.prepareClub()}catch(error){failure(error);return}
      }
      s.flightSpeed=0
      if(s.ride&&!s.page)ride(dt)
      else if(s.walking&&!s.page&&!s.boothOpen&&!s.loadingClub&&!s.telescope){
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
        const boarded=board()
        const portal=boarded?-1:crossing(s.zone,s.pose)
        if(portal>0&&(portal===15||s.zone===5||t-(s.crossed||0)>490))transfer(portal)
        const atWindow=s.zone===1&&!controls.matches&&s.pose.z<1.76&&Math.cos(s.pose.yaw)>.72&&
          s.pose.pitch<.12&&s.pose.pitch>-.93
        const hit=boarded?-1:atWindow?8:nearby(s.zone,s.pose,innerWidth/innerHeight<.635)
        const next=s.zone===5&&hit===10?-1:hit
        if(next!==s.focus){
          s.focus=next;setFocus(next)
          if(next>=0&&next<7&&next!==s.index)change(next,'','replaceState')
        }
        s.sound?.step(s.speed)
      }else if(s.tour&&!s.page&&!s.loadingClub&&!s.boothOpen){
        const prev=s.pose,zone=s.zone
        const returning=!!s.tour.arrival
        const step=Math.min(.125,s.drive.step(dt)*(returning?1.32:1))
        const waiting=s.index===2&&zone!==2&&!wingReady&&s.tour.browsing&&
          s.tour.seam!=null&&s.elapsed+step>=s.tour.seam-.20
        if(!!s.waitingForWing!==!!waiting){
          s.waitingForWing=!!waiting
          setPreparing(!!waiting)
        }
        if(!waiting)s.elapsed+=step
        const wasMoving=s.liftFrame&&s.liftFrame.exit===0
        s.tour.sample(s.elapsed,s)
        if(wasMoving&&s.liftFrame?.exit>0)s.sound?.arrivalChime()
        if(zone===s.zone)s.flightSpeed=Math.hypot(s.pose.x-prev.x,s.pose.z-prev.z)/dt
        if(s.zone&&s.shotTime!=null)s.venueTime=s.shotTime
        // Give the opening shot a moment in the clear before showing choices.
        if(returning&&s.elapsed>=s.tour.duration+.46)land(0)
        else if(!returning&&s.elapsed>=s.tour.duration){
          const walkIn=s.tour.place||s.tour.resumeWalk
          s.tour=null;setTouring(false)
          if(walkIn)mode(true)
          else {
            s.onTrack=!!s.zone
            overview(!!s.zone)
          }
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
      node.dataset.lift=s.cabin||(s.liftFrame?'riding':'idle')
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
      if(s.warming||(s.world&&!s.entered)||s.boothOpen||e.metaKey||e.altKey||e.ctrlKey||s.page)return
      if(e.key==='Escape'&&s.overview){overview(false);return}
      if(s.telescope&&e.key==='Escape'){telescope(false);return}
      if(e.key==='Escape'&&s.followGame){followGame(false);return}
      if(s.cabin&&!e.repeat){
        if(e.code==='Digit0'){chooseFloor(0);return}
        if(e.code==='Digit1'){chooseFloor(6);return}
        if(e.code==='Digit4'){chooseFloor(4);return}
        if(e.code==='Enter'&&!e.target.closest?.('button,a')){activate();return}
      }
      if(moves.includes(e.code)){
        if(!s.walking||s.ride||!s.world||(s.cabin==='choose'&&e.repeat))return
        e.preventDefault()
        if(s.telescope)telescope(false)
        // Walking remains true while a film is up, even though opening it
        // releases the pointer. Reacquire on the next movement key either way.
        if(!e.repeat&&!s.cabin&&!e.code.startsWith('Shift'))requestLook(s,node)
        s.keys.add(e.code);return
      }
      if(e.repeat)return
      if(e.target.closest?.('.preview-stack')&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))return
      const forward=['ArrowDown','ArrowRight','PageDown'].includes(e.key)
      if(forward||['ArrowUp','ArrowLeft','PageUp'].includes(e.key)){
        if(e.target.closest?.('.thumbs,.extras')&&['ArrowLeft','ArrowRight'].includes(e.key))return
        e.preventDefault();step(forward?1:-1)
      }else if(e.key==='Home')go(0)
      else if(e.key==='End')go(max)
      else if(e.key==='Escape'&&s.walking)leaveWalk()
      else if(e.key==='Escape'&&s.social)go(0)
      else if(e.key==='Escape'&&s.tour?.place)visit(s.tour.place,true)
      else if(e.key==='Escape'&&s.tour)land(s.index)
      else if(e.code==='KeyB'&&s.cabin){if(s.zone)chooseFloor(0)}
      else if(e.code==='KeyB'&&!s.zone&&s.walking&&houseArea(s.pose.x,s.pose.z))go(0)
      else if(e.code==='KeyB'&&s.zone){if(s.walking)transfer(10);else go(0)}
      else if(e.code==='KeyE'&&s.walking)activate()
      else if(e.code==='KeyM')open('menu')
    }
    const up=e=>s.keys.delete(e.code)
    function travel(delta,swipe=false){
      if(mobile&&swipe&&s.tour&&delta>0){
        if(!s.tour.arrival)land(s.index)
        return
      }
      const dir=s.drive.input(delta,performance.now(),s.tour?s.progress:1,swipe)
      if(dir)step(dir,true)
    }
    let stackWheelAt=-Infinity
    function scroll(e){
      if(s.walking||s.warming||(s.world&&!s.entered)||s.boothOpen||s.page||e.ctrlKey||Math.abs(e.deltaY)<Math.abs(e.deltaX))return
      // Keep momentum inside a scrollable grid. A new wheel gesture at an
      // edge advances the tour, just like a fresh swipe on the phone.
      const list=e.target.closest?.('.preview-stack')
      if(list){
        const now=performance.now()
        const canScroll=e.deltaY>0?list.scrollHeight-list.scrollTop-list.clientHeight>1:list.scrollTop>1
        if(canScroll||now-stackWheelAt<170){stackWheelAt=now;return}
      }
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
      if(document.pointerLockElement===node||(s.freeLook&&!s.cabin&&!drag&&e.target===node))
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
      swiped=false
      if(s.boothOpen||s.page||s.warming||e.button!==0||(e.pointerType==='touch'&&!e.isPrimary))return
      if(s.overview&&!e.target.closest?.('.collection-intro'))return
      if(e.target!==node){
        if(e.target.closest?.('.preview-stack'))return
        if(!s.walking&&e.pointerType==='touch'&&e.target.closest?.('.collection-intro,.scroll-tip,.actions,.swipe-intro')){
          drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,onPanel:true}
        }
        return
      }
      if(!s.world&&!mobile){
        if(e.pointerType==='touch')drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,onPanel:true}
        return
      }
      if(document.pointerLockElement===node){activate();return}
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY}
      node.setPointerCapture(e.pointerId)
    }
    function pointer(e){
      if(s.cabin&&!s.ride&&!document.pointerLockElement&&e.pointerType==='mouse'){
        s.cabinPointer=e.target===node&&!drag?{x:e.clientX,y:e.clientY}:null
        invalidate()
      }
      if(!drag||drag.onPanel||drag.id!==e.pointerId||s.page||document.pointerLockElement)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(s.walking)look(dx,dy,e.pointerType==='touch'?.005:.0036)
      drag.x=e.clientX;drag.y=e.clientY
    }
    let swiped=false
    function preventSwipeClick(e){
      if(swiped&&e.detail){e.preventDefault();e.stopPropagation()}
      swiped=false
    }
    function release(e){
      if(!drag||drag.id!==e.pointerId)return
      const dx=drag.startX-e.clientX,dy=drag.startY-e.clientY
      const onPanel=drag.onPanel
      drag=null
      if(s.page)return
      if(!s.walking&&Math.abs(dy)>38&&Math.abs(dy)>Math.abs(dx)){swiped=true;travel(dy,true)}
      else if(!onPanel&&Math.hypot(dx,dy)<5){
        if(mobile&&s.tour)land(s.index)
        else if(!s.walking&&s.social){
          const hit=s.world?.pick(e.clientX,e.clientY,true)
          if(hit?.profile)window.open(instagram,'_blank','noopener,noreferrer')
          else if(!openPrint(hit))go(0)
        }
        else if(s.followGame)followGame(false)
        else if(!s.walking&&s.index){
          const hit=mobile?pickPrint(s.zone,node.getBoundingClientRect(),e.clientX,e.clientY):s.world?.pick(e.clientX,e.clientY,true)
          if(!openPrint(hit)){
            if(s.overview)overview(false)
            else overview(true)
          }
        }
        else if(s.walking){
          if(s.cabin){chooseFloor(s.world.pickFloor(e.clientX,e.clientY));return}
          if(s.focus===9){activate();return}
          if(!openPrint(s.world?.pick(e.clientX,e.clientY))){
            if(s.focus<0&&e.pointerType==='mouse')requestLook(s,node)
            else activate()
          }
        }
      }
    }
    // The film opens on pointerup. Suppress Chrome's subsequent synthetic
    // touch click so it can't select a second film on the newly opened dialog.
    const finishTouch=e=>{if(e.cancelable)e.preventDefault()}
    node.addEventListener('touchend',finishTouch,{passive:false})
    window.addEventListener('click',preventSwipeClick,true)
    const events={resize,blur:onBlur,keydown:key,keyup:up,wheel:scroll,pointerdown:down,
      pointermove:pointer,mousemove:lockedLook,pointerup:release,pointercancel:onBlur,popstate:back}
    for(const [name,listener] of Object.entries(events))window.addEventListener(name,listener)
    document.addEventListener('visibilitychange',visibility)
    document.addEventListener('pointerlockchange',lockChange)
    document.addEventListener('pointerlockerror',lockError)
    query.addEventListener('change',preference)
    controls.addEventListener('change',changeControls)
    if(!mobile)raf=requestAnimationFrame(tick)
    return ()=>{
      disposed=true;cancelAnimationFrame(raf)
      node.removeEventListener('touchend',finishTouch)
      window.removeEventListener('click',preventSwipeClick,true)
      for(const [name,listener] of Object.entries(events))window.removeEventListener(name,listener)
      document.removeEventListener('visibilitychange',visibility)
      document.removeEventListener('pointerlockchange',lockChange)
      document.removeEventListener('pointerlockerror',lockError)
      query.removeEventListener('change',preference)
      controls.removeEventListener('change',changeControls)
      unlock(s);s.world?.dispose();s.world=null;s.sound?.dispose();s.sound=null
    }
  },[])
  return {compact:compact||scrollOnly,dismiss,step,finishFlight,exploreHere,cabin,chooseFloor,summary,overview,scrollOnly,visit,scoping,replaying:!!s.tour?.full,focusedTitle,following,followGame,clubView,preparing,openPrint,selectedFilm:s.selectedFilm,social,showProfile,zone,spot,seek,touring,leaveWalk,backToStudio:()=>walking&&s.zone?transfer(10):go(0),replay:()=>go(s.index,'replaceState',true),index,chapter:chapters[index],page,open,close,go,mode,walking,audio,toggleSound,graphics,state:s,focus,locked,activate}
}
