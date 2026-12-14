// Beats are measured from the first downbeat of each 64-beat edit, after
// its pickup. Cue data stays with the recording when the queue is shuffled.
// [start of lift, return of bass, accent strength, optional physical effect]
const moments=[
  [],
  [[30,32,.48]],
  [[16,20,.73]],
  [[29,33,.78]],
  [[44,52,1,'co2']],
  [],
  [[30,32,.48]],
  [[24,32,1,'co2']],
  [[32,48,1,'confetti']],
]
const smooth=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x))
export function phrases(show,p,beat) {
  const b=p?.beat??((beat+48)%64)
  const slot=p?.slot, next=p?.nextSlot
  const downbeat=slot===4?4:0
  const toDrop=64-b+(next===4?4:0)
  const length=slot===4?4:8
  let lift=Math.max(0,1-(64-b)/length)*(length/(length+(next===4?4:0)))
  let impact=(p?.serial===0 && downbeat===0) ? 0 : (1-smooth((b-downbeat)/2))
  let countdown=toDrop
  if (b<downbeat) {
    lift=(b+8)/12
    impact=0
    countdown=downbeat-b
  }
  for (const [start,end,strength] of moments[slot]??[]) {
    if(b>=start && b<end) {
      lift=(b-start)/(end-start)
      countdown=end-b
    }
    if(b>=end && b<end+2)impact=strength*(1-smooth((b-end)/2))
  }
  show.build=lift
  show.impact=impact
  // Bring the scanners out for the opening fan, a middle phrase and
  // selected peaks. Let the moving heads carry the verses on their own.
  const opening=smooth((b-downbeat+.55)/.5)*(1-smooth((b-downbeat-8)/3))
  const middle=smooth((b-18)/2)*(1-smooth((b-24)/2))
  const chorus=smooth((b-32)/1.5)*(1-smooth((b-40)/3))
  const sustain=slot===8?0:chorus
  const release=(moments[slot]??[]).reduce((v,[,at,scale])=>
    Math.max(v, b>=at && scale>=.7 ? 1-smooth((b-at-6)/3):0),0)
  show.lasers=Math.max(opening,middle*.64,sustain*.87,release,impact,smooth((lift-.43)/.4)*.72)
  return countdown
}

// Use edge crossings rather than frame windows. No carry-over from a
// manual seek, a different set, a disabled show or a suspended browser.
export function createDropCaller(){
  let last, lastCO2=-Infinity,lastFoil=-Infinity,lastFX=-Infinity
  return function check(s,t,enabled) {
    const old=last
    last=s ? {beat:s.beat,serial:s.serial,revision:s.revision,t,enabled} : null
    if(!enabled || !old?.enabled || !s || old.revision!==s.revision ||
      t-old.t>.7 || t<old.t || t-lastFX<12)return
    const slot=s.tracks[s.index].slot
    const entered=s.serial===old.serial+1 && s.beat<1 && old.beat>62
    let fx
    if (entered && (slot===1 || (slot==null && s.serial%4===2)))fx='co2'
    if (entered && slot==null && s.serial%8===0)fx='confetti'
    if(old.serial===s.serial) {
      for(const [,drop,,effect] of moments[slot]??[])
        if(effect && old.beat<drop && s.beat>=drop)fx=effect
    }
    if(fx==='co2' && t-lastCO2>=25)lastCO2=t
    else if(fx==='confetti' && t-lastFoil>=105)lastFoil=t
    else return
    lastFX=t
    return fx
  }
}

// Signed beats around a crowd jump. Read both sides of the current mix so
// the crouch before the kick survives a shuffled transition. A room reaction
// doesn't consume an FX cue and continues if the operator holds back the jets.
export function jumpBeat(p) {
  if(!p)return Infinity
  const {slot,nextSlot,serial,beat}=p
  const opening=(id,n)=>id==null ? n%2===0 : id===0 || id===1 || id===2 || id===4 || id===5
  if(opening(slot,serial) && (serial>0 || slot===4)){
    const elapsed=beat-(slot===4?4:0)
    if(elapsed<9)return elapsed
  }
  for(const [,cut,strength] of moments[slot]??[]) {
    if(strength>=.9 && beat>=cut-4 && beat<cut+9)return beat-cut
  }
  if(beat>=60 && opening(nextSlot,serial+1) && nextSlot!==4)return beat-64
  return Infinity
}
