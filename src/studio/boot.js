// The live page paints this before fetching JS. The standalone file instead
// takes the same template from its head when the bundled script executes.
const template=document.getElementById('first-light-template')
if(template?.content.childElementCount)document.body.prepend(template.content)
template?.remove()
let screen=document.getElementById('first-light')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let shown=0,target=0,frame=0,complete=false,timer,enter,animation
const fill=screen?.querySelector('.scale i')
const digits=screen?.querySelectorAll('b span')
const rolls=[]

function setDigits(value){
  for(const roll of rolls)roll.cancel()
  rolls.length=0
  const text=String(value).padStart(2,'0').padStart(3,' ')
  digits.forEach((digit,i)=>{digit.textContent=text[i]})
}

// Move each column through the digits it actually crosses. Carry over the
// tens only as the units approach zero, even during a large burst of work.
function rollDigits(start,end,timing){
  digits.forEach((digit,i)=>{
    const unit=10**(2-i)
    const first=Math.floor(start/unit),last=Math.floor(end/unit)
    if(first===last)return
    const lines=Array.from({length:last-first},(_,n)=>(first+n+1)%10)
    lines.unshift(digit.textContent||' ')
    const keys=[{offset:0,transform:'translateY(0)'}]
    // The ones strip scrolls continuously. Higher places hold still
    // through 0…9, then roll together for the final step from 9 to 0.
    for(let n=unit===1?last:first+1;n<=last;n++){
      const at=n*unit-start
      if(unit>1&&at>1)keys.push({offset:(at-1)/(end-start),transform:keys.at(-1).transform})
      keys.push({offset:at/(end-start),transform:'translateY('+(-100*(n-first))+'%)'})
    }
    if(keys.at(-1).offset<1)keys.push({offset:1,transform:keys.at(-1).transform})
    digit.textContent=lines.join('\n')
    rolls.push(digit.animate(keys,timing))
  })
}

function paint(value){
  shown=value
  const label=String(Math.floor(shown))
  if(screen.getAttribute('aria-valuenow')!==label)screen.setAttribute('aria-valuenow',label)
}

function dismiss(){
  cancelAnimationFrame(frame)
  animation?.cancel()
  for(const roll of rolls)roll.cancel()
  rolls.length=0
  clearTimeout(timer)
  screen?.remove()
  screen=null
  const theme=document.querySelector('meta[name="theme-color"]')
  if(theme)theme.content='#141311'
  const reveal=enter
  enter=null
  reveal?.()
}
function advance(){
  // Batch progress reports while the previous stretch is still moving.
  // Restarting it for every downloaded file can pin the meter near zero.
  if(animation)return
  const start=shown,end=target
  const transform=value=>'scaleX('+value/100+')'
  fill.style.transform=transform(end)
  if(reduced.matches||!fill.animate){
    paint(end)
    setDigits(end)
    if(complete)dismiss()
    return
  }
  // Keep the rule and number on the compositor while geometry is built.
  const steps=end-start
  const timing={duration:Math.min(850,125+steps*18),easing:'cubic-bezier(.27,.35,.53,.84)',fill:'both'}
  animation=fill.animate([{transform:transform(start)},{transform:transform(end)}],timing)
  rollDigits(start,end,timing)
  function tick(){
    if(!screen)return
    const fraction=animation.effect.getComputedTiming().progress??0
    paint(fraction<1?start+(end-start)*fraction:end)
    if(fraction<1){
      frame=requestAnimationFrame(tick)
      return
    }
    animation.cancel()
    setDigits(end)
    animation=null
    if(target>end)advance()
    else if(complete){
      screen.addEventListener('transitionend',dismiss,{once:true})
      screen.classList.add('complete')
      timer=setTimeout(dismiss,1080)
    }
  }
  frame=requestAnimationFrame(tick)
}

export function bootProgress(percent){
  if(!screen||complete||!Number.isFinite(percent))return
  const next=Math.min(99,Math.floor(percent))
  if(next<=target)return
  target=next
  advance()
}
export function finishBoot(failed=false,onEnter){
  if(!screen){onEnter?.();return}
  if(failed){dismiss();return}
  if(complete)return
  enter=onEnter
  complete=true
  target=100
  advance()
}
