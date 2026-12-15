import assert from 'node:assert/strict'
import { floors,inCar } from '../src/studio/elevator.mjs'

// Enter on foot, aim at the actual wall keys and ride consecutively without
// leaving the car. Sample the rendered pose so slow software GPUs can keep up.
export async function checkLift(p,origin,snap){
  const full=p.viewportSize(),small={width:390,height:260}
  const stage=p.locator('main.walking > canvas.stage')
  const pose=async()=> (await stage.getAttribute('data-pose')).split(',').map(Number)
  async function walk(key,until){
    await p.keyboard.down(key)
    try{await until()}
    finally{await p.keyboard.up(key)}
  }
  const board=()=>stage.and(p.locator('[data-lift="choose"]')).waitFor()
  async function look(yaw,pitch){
    const [,,a,b]=await pose()
    const locked=await p.evaluate(()=>!!document.pointerLockElement)
    const k=locked ? .00215 : .0036
    const x=Math.round((a-yaw)/k),y=Math.round((b-pitch)/k)
    if(locked){
      await stage.evaluate((c,[movementX,movementY])=>c.dispatchEvent(new MouseEvent('mousemove',
        {bubbles:true,movementX,movementY})),[x,y])
    }else{
      const u=(full.width-x)/2,v=(full.height-y)/2
      await p.mouse.move(u,v)
      await p.mouse.down()
      await p.mouse.move(u+x,v+y)
      await p.mouse.up()
    }
    await p.waitForFunction(([yaw,pitch])=>{
      const [,,a,b]=document.querySelector('canvas.stage').dataset.pose.split(',').map(Number)
      return Math.abs(a-yaw)<.01&&Math.abs(b-pitch)<.01
    },[yaw,pitch])
  }
  async function choose(from,to,side=1){
    await p.setViewportSize(full)
    const [x,z]=await pose()
    const local=inCar(from,{x,z,yaw:0})
    const dx=1.272*side-local.x,dz=local.z-1.6
    const y=1.55+Math.sign(floors[to].level)*.319
    const pitch=Math.atan2(y-1.56,Math.hypot(dx,dz))
    await look(floors[from].angle-Math.atan2(dx,dz),pitch)
    if(from===0)await snap('cabin')
    // With pointer lock the click uses the reticle. If pointer lock was
    // refused, the canvas receives the click in ordinary screen coordinates.
    if(await p.evaluate(()=>!!document.pointerLockElement))
      await stage.dispatchEvent('pointerdown',{button:0,pointerType:'mouse'})
    else await p.mouse.click(full.width/2,full.height/2)
    await stage.and(p.locator('[data-lift="riding"]')).waitFor()
    await p.setViewportSize(small)
    await stage.and(p.locator('[data-zone="'+to+'"][data-lift="arrived"]')).waitFor()
    const [X,Z,Y,P]=await pose()
    const arrived=inCar(to,{x:X,z:Z,yaw:Y,pitch:P})
    assert.ok(Math.hypot(arrived.x-local.x,arrived.z-local.z)<.01,'same passenger position')
    assert.ok(Math.abs(arrived.yaw+Math.atan2(dx,dz))<.01&&Math.abs(P-pitch)<.01,'heading preserved')
    await p.setViewportSize(full)
  }
  try{
    await p.goto(origin+'/#elevator')
    await stage.and(p.locator('[data-zone="0"][data-pose^="-5.940,7.250,"]')).waitFor()
    await snap('elevator')
    await p.setViewportSize(small)
    await walk('w',board)
    assert.ok((await pose())[1]>12,'step into the car before choosing a floor')
    assert.equal(await p.locator('.lift-controls,.collection-intro,dialog[open]').count(),0)
    await choose(0,6)
    await choose(6,4)
    await look(0,0)
    await p.setViewportSize(small)
    await walk('w',()=>p.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.pose.split(',')[1]<13.6))
    await walk('s',board)
    await choose(4,0,-1)
    await look(Math.PI,0)
    await p.setViewportSize(small)
    await walk('s',()=>p.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.pose.split(',')[1]<10.5))
    assert.equal(await p.locator('nav[aria-label="Elevator floors"]').count(),0)
    console.log('Passed wall buttons, direct chapel to lab ride, disembarkation and return to studio')
  }finally{
    await p.keyboard.press('Home')
    await p.setViewportSize(full)
  }
}
