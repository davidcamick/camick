// Inputs use signed CSS pixels (positive advances) and a monotonic ms clock.
// The caller owns chapter bounds, reduced motion and when to pause the clock.
export function scrollDrive(){
  let direction,sign,previous,started,distance,peak,boost
  function reset(travel=0){
    direction=Math.sign(travel)
    previous=started=-Infinity
    sign=distance=peak=boost=0
  }
  reset()

  function input(pixels,now,progress=1,swipe=false){
    if(!pixels||!Number.isFinite(pixels))return 0
    const gap=now-previous,amount=Math.abs(pixels),next=Math.sign(pixels)
    const fresh=swipe||gap>155||sign!==next
    if(fresh){
      distance=peak=0
      if(progress>=1)boost=0
    }
    previous=now
    sign=next
    // Cap outlier deltas (page scroll or a large initial flick), then
    // relax the threshold so a steady, lighter scroll will still register.
    peak=Math.max(Math.min(amount,100),peak*Math.exp(-gap/490))
    // A trackpad flick trails off into dozens of tiny wheel events. They
    // belong to this chapter even when reduced motion made arrival instant.
    if(amount<peak*.58)return 0
    if(direction===next){
      if(progress<1)boost=Math.min(2.3,boost+Math.min(1.3,amount/105))
      if(progress<.76||(!fresh&&now-started<340))return 0
    }
    distance+=amount
    if(distance<18)return 0
    if(direction!==next)boost=0
    distance=0
    started=now
    direction=next
    return next
  }

  // Integrate the exponentially slowing extra speed over this whole frame.
  // A single wheel tick always plays at 1x. A second push carries forward
  // even after the finger lifts and decays equally at 30, 60 or 120 Hz.
  function step(seconds){
    const remaining=boost*Math.exp(-seconds/.55)
    const extra=(boost-remaining)*.55
    boost=remaining
    return seconds+extra
  }
  return {input,step,reset}
}
