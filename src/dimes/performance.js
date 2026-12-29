import { DJ_BEAT, DJ_BPM, moves, eqCuts } from './decks.js'
import { scratchPosition, shouldScratch } from './scratch.js'
import { BINS_PER_BEAT } from './waveFormat.js'

const clamp=x=>Math.max(0,Math.min(1,x))
function ramp(x,a,b) {
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
const mix=(a,b,t)=>a+(b-a)*t
const angularRate=-(100/3)*2*Math.PI/60*DJ_BEAT
const point=()=>({x:0,y:0,z:0,curl:0,twist:0,raise:0,focus:0})
// Same linear automation as the AudioParams in decks.js. No wall-clock
// integration or frame counting, so seeking and skipped frames are harmless.
function read(points,b,initial) {
  if(!points) return initial
  if(b<=points[0][0])return points[0][1]
  for(let i=1;i<points.length;i++) {
    const [end,v]=points[i], [start,from]=points[i-1]
    if(b<=end)return mix(from,v,(b-start)/(end-start))
  }
  return points.at(-1)[1]
}
function playhead(move,b) {
  if (move.roll && b>=62 && b<64) {
    for(const [start,duration] of move.roll) {
      if(b<64+start+duration)return 62+Math.max(0,b-64-start)
    }
    return 62
  }
  if(!move.rate || b<63)return b
  // Integrate the vinyl brake's piecewise linear speed exactly.
  let pos=63, start=63, speed=1
  for(const [at,v] of move.rate) {
    const end=at+64
    if(b<end)return pos+(b-start)*(speed+read(move.rate,b-64,1))*.5
    pos+=(end-start)*(speed+v)*.5
    speed=v
    start=end
  }
  return pos+(b-start)*speed
}
function meter(wave,b,gain) {
  if(!wave || gain<=0)return 0
  let peak=0
  const i=Math.min(wave.length/4-1,Math.floor((8+b)*BINS_PER_BEAT))
  // A short peak hold and decay rather than a random 4-on-the-floor pulse.
  for(let k=0;k<=14 && i>=k;k++)
    peak=Math.max(peak,wave[(i-k)*4]*(1-k*.042))
  return clamp(Math.sqrt(gain)*peak/227)
}
function setPlayer(p,tracks,index,pos,gain,bass,filter,playing,cue=false,touch=0) {
  p.index=(index+tracks.length)%tracks.length
  p.position=pos
  p.angle=pos*angularRate
  p.gain=clamp(gain)
  p.bass=Math.max(-1,Math.min(1,bass))
  p.filter=Math.max(-1,Math.min(1,filter))
  p.playing=playing
  p.cue=cue
  p.touch=touch
  p.vu=meter(tracks[p.index].wave,pos,touch ? .36 : gain)
}
const highPass=hz=>Math.log(hz/20)/Math.log(100)
const lowPass=hz=>Math.log(hz/19500)/Math.log(40)
// Each point is a fingertip contact in the mixer's world coordinate system.
// Lift and uncurl between detents, even when the control moves in transit.
function target(out,id,side,p,d) {
  out.x=.03*side
  out.y=2.355
  out.z=-12.70
  out.curl=.96
  out.twist=d.filter*.54
  out.focus=.8
  out.raise=0
  switch (id) {
    case 'bass':out.z=-12.65;out.twist=d.bass*.53;break
    case 'level':out.y=2.348;out.z=-12.841+.098*d.gain;out.twist=0;out.curl=.6;break
    case 'cue':out.y=2.336;out.z=-12.725;out.twist=0;out.curl=.75;break
    case 'cross':out.x=-p.cross*.12;out.y=2.348;out.z=-12.892;out.curl=.52;out.twist=0;break
    case 'jog':{
      const rotation=(d.position+8)*angularRate
      const phase=1.63+.28*side-rotation
      out.x=side*.345+.068*Math.cos(phase)
      out.z=-12.757+.068*Math.sin(phase)
      out.y=2.349;out.curl=.06;out.twist=.50*rotation
      out.focus=1
      break
    }
    case 'rest':case 'raise':
      out.x=.214*side; out.y=2.397+.017*Math.sin(p.beat*Math.PI)
      out.z=-12.913;out.twist=.06*side;out.curl=.32;out.focus=.07
      out.raise=id==='raise'?1:0
      break
  }
}
const travelKeys=['x','y','z','twist','curl','focus','raise']
function pose(hand,tmp,side,p,player,keys) {
  const b=p.beat
  let i=0
  while(i+1<keys.length && keys[i+1][0]<=b)i++
  const [at,from]=keys[i], [until,to]=keys[i+1]??keys[i]
  target(hand,from,side,p,player)
  if (from===to)return
  target(tmp,to,side,p,player)
  const f=ramp(b,at,until)
  const reach=Math.hypot(tmp.x-hand.x,tmp.z-hand.z)
  for(const k of travelKeys)hand[k]=mix(hand[k],tmp[k],f)
  hand.y+=4*f*(1-f)*(.028+.15*reach)
}
const liveKeys=[
 [0,'level'],[2,'level'],[3,'rest'],[6,'rest'],[7.5,'bass'],[10,'bass'],
 [12,'rest'],[15,'rest'],[16,'filter'],[20,'filter'],[22,'rest'],[28,'rest'],
 [29,'level'],[33,'level'],[34,'rest'],[39,'rest'],[40,'bass'],[44,'bass'],
 [46,'rest'],[50,'rest'],[51,'filter'],[55,'filter'],[56,'level'],[58,'level'],
 [59,'filter'],[62,'filter'],[62.85,'cross'],[64,'cross'],
]
const idleKeys=[
 [0,'cross'],[1.3,'cross'],[2.6,'rest'],[5,'rest'],[6.5,'raise'],[9,'raise'],
 [10.6,'rest'],[13,'rest'],[14,'cue'],[14.35,'cue'],[15,'rest'],[22,'rest'],
 [23,'level'],[26,'level'],[27,'rest'],[32,'rest'],[33.5,'raise'],[36,'raise'],
 [37.6,'rest'],[40,'rest'],[41,'bass'],[45,'bass'],[46,'rest'],
 [47.9,'jog'],[50,'jog'],[51,'rest'],[53,'rest'],[54,'cue'],[54.4,'cue'],
 [55.7,'level'],[57.2,'level'],[58,'bass'],[60,'bass'],[61,'filter'],
 [62,'filter'],[63,'level'],[64,'level'],
]
const noScratch=idleKeys.map(([b,c])=>[b,c==='jog'?'rest':c])
export function makePerformance() {
  const p={players:[{},{},{},{}],hands:[point(),point()],bpm:DJ_BPM}
  const tmp=point()
  return function update(status) {
    if(!status?.tracks?.length)return null
    const {tracks,index,next,move,previousMove}=status
    const b=status.beat
    const active=1+((status.serial+status.revision-1)&1)
    const idle=3-active
    Object.assign(p,{beat:b,tracks,active,incoming:idle,style:move.name,transition:b>=56,
      index,next,serial:status.serial,revision:status.revision,slot:tracks[index].slot,
      nextSlot:tracks[next].slot})
    const end=b-64
    const outgoingLevel=read(move.out,end,1)
    const high=highPass(read(move.high,end,20))
    const low=lowPass(read(move.low,end,19500))
    const cut=highPass(read(eqCuts,b,20))
    const dial=b>=16 && b<=20 ? cut : 0
    const trim=dial ? 0 : -cut
    setPlayer(p.players[active],tracks,index,playhead(move,b),outgoingLevel,trim-high,low+high+dial,true)
    if(move.roll && b>=62) p.players[active].vu=meter(tracks[index].wave,p.players[active].position,.55)
    const scratch=shouldScratch(tracks[next])
    const handOn=scratch && b>=47.9 && b<=50
    if (b<3 && previousMove) {
      setPlayer(p.players[idle],tracks,index-1,playhead(previousMove,64+b),
        read(previousMove.out,b,0),-1,lowPass(read(previousMove.low,b,19500)),b<2)
    } else {
      const position=b>=56?end:handOn?scratchPosition(end):-8
      const bass=highPass(read(move.bass,end,20))*ramp(b,41,44.7)
      setPlayer(p.players[idle],tracks,next,position,read(move.intro,end,0),-bass,bass,
        b>=56,b>=14 && b<54.2,handOn?1:0)
    }
    setPlayer(p.players[0],tracks,index+2,-8,0,0,0,false)
    setPlayer(p.players[3],tracks,index+3,-8,0,0,0,false)
    const crossStart=move.roll?62.85:move.taps?62.9:63.05
    p.cross=(active===1?-1:1)*.78*(1-2*ramp(b,crossStart,64))
    for(let h=0;h<2;h++){
      const channel=2-h
      pose(p.hands[h],tmp,2*h-1,p,p.players[channel],
        channel===active?liveKeys:scratch?idleKeys:noScratch)
    }
    return p
  }
}

// Virtual transport for render captures and machines without a sound device.
export function simulatedStatus(tracks,totalBeat,revision=1) {
  const serial=Math.floor(totalBeat/64), index=serial%tracks.length, beat=totalBeat%64
  const moveAt=i=>moves[tracks[i%tracks.length].move??(i%moves.length)]
  return {tracks,index,next:(index+1)%tracks.length,beat,serial,revision,
    move:moveAt(serial),previousMove:serial ? moveAt(serial-1):null}
}
