import assert from 'node:assert/strict'

// Exercise both thresholds in both directions. Use the rendered camera pose
// instead of timing key presses so a slow software GPU cannot miss a stop.
export async function checkLift(p,origin,snap){
  const full=p.viewportSize(),small={width:390,height:260}
  const stage=p.locator('main.walking > canvas.stage')
  const pose=async()=> (await stage.getAttribute('data-pose')).split(',').map(Number)
  const button=name=>p.getByRole('button',{name,exact:true})
  async function walk(key,until){
    await p.keyboard.down(key)
    try{await until()}
    finally{await p.keyboard.up(key)}
  }
  async function choose(name,zone){
    // Lock must have been released on entry or the mouse click would land
    // on the crosshair instead of the selected floor.
    await p.waitForFunction(()=>!document.pointerLockElement)
    await button(name).click()
    await p.setViewportSize(small)
    await p.locator('main.walking > canvas[data-zone="'+zone+'"][data-lift="arrived"]').waitFor()
    const [x,z,yaw]=await pose()
    const studio=zone===0
    assert.ok(Math.abs(x-(studio?-5.94:0))<.1,'same lateral offset after the ride')
    assert.ok(studio?z>11&&z<14.4:z>14&&z<17.2,'arrived inside the cabin')
    assert.ok(Math.abs(Math.cos(yaw)-(studio?-1:1))<.01,'heading preserved inside the car')
  }
  try{
    await p.goto(origin+'/#elevator')
    await p.locator('main.walking > canvas[data-zone="0"][data-pose^="-5.940,7.250,"]').waitFor()
    assert.equal(await button('Development lab').isVisible(),false)
    await snap('elevator')
    await p.setViewportSize(small)
    await walk('w',()=>button('Development lab').waitFor())
    assert.ok((await pose())[1]>12,'step into the car before choosing a floor')
    await p.setViewportSize(full)
    await snap('cabin')
    await choose('Development lab',4)
    await walk('w',()=>p.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.pose.split(',')[1]<13.6))
    // The normal Studio shortcut outside the lift is not the floor button.
    // Wait until the camera is back inside before looking for the latter.
    await walk('s',async()=>{
      await p.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.pose.split(',')[1]>14.65)
      await button('Studio').waitFor()
    })
    await p.setViewportSize(full)
    await choose('Studio',0)
    await walk('s',()=>p.waitForFunction(()=>+document.querySelector('canvas.stage').dataset.pose.split(',')[1]<10.5))
    assert.equal(await button('Development lab').isVisible(),false)
    console.log('Passed studio elevator, lab walk-through and return ride')
  }finally{
    await p.keyboard.press('Home')
    await p.setViewportSize(full)
  }
}
