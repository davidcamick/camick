// The live page mounts this before fetching JS. The standalone build keeps
// the head template and inlines the application into a fresh body instead.
const template=document.getElementById('first-light-template')
if(template?.content.childElementCount)document.body.prepend(template.content)
template?.remove()
let screen=document.getElementById('first-light')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let shown=1,target=1,frame=0,lastTime=0,complete=false

function paint(value){
  if(!screen)return
  shown=value
  const label=String(Math.floor(shown))
  screen.style.setProperty('--level',String(shown/100))
  if(screen.getAttribute('aria-valuenow')!==label){
    screen.setAttribute('aria-valuenow',label)
    screen.querySelector('b').textContent=label+'%'
  }
}

function dismiss(){
  cancelAnimationFrame(frame)
  screen?.remove()
  screen=null
}

function animate(time){
  frame=0
  if(!screen)return
  // Ease to the latest real milestone. A stalled request never earns
  // fictional progress. The moving glint continues entirely in CSS.
  const dt=Math.min(60,Math.max(0,time-lastTime))
  lastTime=time
  const step=(target-shown)*dt/70
  paint(reduced.matches?target:Math.min(target,shown+Math.max(step,dt*.085)))
  if(shown<target)frame=requestAnimationFrame(animate)
  else if(complete){
    screen.querySelector('.readout span').textContent='Portfolio ready'
    screen.classList.add('complete')
    // Don't wait for a transition event in hidden tabs.
    setTimeout(dismiss,760)
  }
}

export function bootProgress(percent,status){
  if(!screen||complete||!Number.isFinite(percent))return
  if(status&&percent>=target)screen.querySelector('.readout span').textContent=status
  target=Math.max(target,Math.min(99,percent))
  if(reduced.matches)paint(target)
  else if(!frame&&target>shown){
    lastTime=performance.now()
    frame=requestAnimationFrame(animate)
  }
}

export function finishBoot(failed=false){
  if(!screen)return
  if(failed||reduced.matches){dismiss();return}
  if(complete)return
  complete=true
  screen.style.pointerEvents='none'
  target=100
  if(!frame){
    lastTime=performance.now()
    frame=requestAnimationFrame(animate)
  }
}
