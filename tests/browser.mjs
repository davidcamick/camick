import { checkLift } from './lift-browser.mjs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir, access, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Isolated build smoke tests. Never send traffic to the live portfolio, social
// profiles, or third-party film providers during continuous integration.
const server=await preview({preview:{host:'127.0.0.1',port:4173,strictPort:true}})
const origin='http://127.0.0.1:4173'
const angle=process.platform==='darwin'&&process.env.CAMICK_METAL==='1'?'metal':'swiftshader'
const browser=await chromium.launch({executablePath:process.env.CAMICK_EXECUTABLE,channel:process.env.CAMICK_BROWSER||undefined,args:['--enable-unsafe-swiftshader','--use-angle='+angle]})
await mkdir('review',{recursive:true})
const errors=[]
const viewport=process.env.CAMICK_VIEWPORT
if(viewport)assert.ok(['desktop','phone'].includes(viewport))
try {
  for(const [name,width,height,mobile] of [['desktop',1180,740,false],['phone',390,844,true]]){
    if(viewport&&viewport!==name)continue
    const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?1:.85})
    p.setDefaultTimeout(90000)
    // Headless macOS can refuse Pointer Lock even with focus. On that
    // backend only, check that mouse movement still steers after every
    // refusal. CI and browsers granting the lock must use actual capture.
    if(angle==='metal')await p.addInitScript(()=>{
      window.lockErrors=0
      document.addEventListener('pointerlockerror',()=>window.lockErrors++)
    })
    async function capture(action){
      const previous=await p.evaluate(()=>window.lockErrors)
      await action()
      const result=await p.waitForFunction(count=>{
        const hint=document.querySelector('.move-hint')?.textContent
        if(document.pointerLockElement===document.querySelector('canvas')&&hint?.includes('Mouse look'))return 'locked'
        if(count!=null&&window.lockErrors>count&&hint?.includes('Drag look'))return 'fallback'
      },previous,{timeout:13000})
      const locked=(await result.jsonValue())==='locked'
      if(!locked)console.log('Headless macOS declined pointer capture. Testing free look.')
      return locked
    }
    async function releaseLook(){
      if(await p.evaluate(()=>!!document.pointerLockElement))await p.evaluate(()=>document.exitPointerLock())
      else await p.keyboard.press('Escape')
      await p.locator('main:not(.walking)').waitFor()
    }
    // Keep software-rendered CI deterministic between interactions.
    await p.emulateMedia({reducedMotion:'reduce'})
    p.on('console',m=>{if(m.text().includes('Studio cannot render'))errors.push(m.text())})
    p.on('console',m=>{if(m.text().startsWith('Passed '))console.log(m.text())})
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}else if(m.type()==='warning')console.log(m.text().slice(0,320))})
    await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},body:'',contentType:'text/html'}))
    await p.goto(origin)
    const walkHere=async()=>{
      await button('Menu').click()
      await button('Walk here').click()
      await p.locator('main.walking').waitFor()
    }
    const button=text=>p.getByRole('button',{name:text,exact:true})
    async function swipe(fromY,toY,x=170){
      const touch=await p.context().newCDPSession(p)
      try{
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:fromY}]})
        await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:toY}]})
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      }finally{await touch.detach()}
    }
    // Inside a preview list the same vertical gesture scrolls the list.
    async function swipeHeading(direction){
      const heading=p.locator('.collection-intro h2')
      await heading.waitFor()
      const rect=await heading.boundingBox()
      const y=rect.y+rect.height/2
      await swipe(y,Math.max(8,y-direction*130),rect.x+rect.width/3)
    }
    const stack=p.locator('.collection-intro .preview-stack')
    const previewCounts={football:4,live:7,museum:3,lab:5,story:5,faith:3}
    const cardActions={
      football:['View 4 films','Live & events'],
      live:['View 7 films','Original films'],
      museum:['View 3 films','Back to studio'],
      lab:['View projects','More about me'],
      story:['About me','Faith & service'],
      faith:['Life Teen films','Get in touch']
    }
    const snap=async label=>{
      await p.locator('.stage[data-tour=still]').waitFor()
      // The studio choice animates after the camera settles. Measure the
      // finished surface even when rendering on a slow software GPU.
      await p.locator('.collection-intro,dialog.panel[open]').evaluateAll(async elements=>{
        const transitions=elements.flatMap(el=>el.getAnimations())
        await Promise.allSettled(transitions.map(animation=>animation.finished))
      })
      await p.waitForTimeout(275)
      if(mobile){
        assert.equal(await p.locator('.tour-nav,.tour-progress').count(),0,label)
        assert.equal(await p.getByRole('button',{name:/^(Back|Next)$/i}).count(),0,label)
        assert.equal(await p.getByText(/^Swipe up$/i).count(),0,label)
      }
      if(mobile&&cardActions[label]){
        const links=p.locator('.collection-intro .collection-links button')
        await links.first().waitFor()
        assert.deepEqual(await links.evaluateAll(rows=>rows.map(b=>b.getAttribute('aria-label')||b.innerText.trim())),cardActions[label],label)
        assert.ok(await links.last().locator('.swipe-lift').isVisible())
        assert.ok(await links.first().evaluate(b=>b.classList.contains('primary')&&b.offsetHeight>=44))
      }
      if(await p.locator('dialog.panel[open]').count()){
        const rect=await p.locator('dialog.panel').boundingBox()
        assert.ok(rect.width>=width*.93&&rect.height>=height*.93,label+' fills the viewport, measured '+rect.width+' × '+rect.height)
      }
      if(cardActions[label]){
        const card=await p.locator('.collection-intro').boundingBox()
        assert.ok(Math.abs(card.x+card.width/2-width/2)<1,label+' centered horizontally')
        assert.ok(Math.abs(card.y+card.height/2-height/2)<1,label+' centered vertically')
        assert.ok(card.width>=width*.93&&card.height>=height*.93,label+' fills the viewport')
        assert.equal(await stack.locator('button,a').count(),previewCounts[label],label)
        if(mobile){
          assert.equal(await p.locator('.collection-intro :is(.thumbs,.extras,.reel-rail)').count(),0,label)
          if(['football','live','museum'].includes(label)){
            assert.equal(await stack.locator('a[href^="https://drive.google.com/file/d/"][href$="/view"][target="_blank"][rel~="noopener"]').count(),previewCounts[label])
          }
          // Check the first screen before scrolling through deferred artwork.
          if(label==='live')assert.ok(await stack.locator('img:not([src])').count()>0)
          const top=await stack.evaluate(el=>el.scrollTop)
          for(const img of await stack.locator('img').all()){
            await img.scrollIntoViewIfNeeded()
            await p.waitForFunction(el=>el.naturalWidth>0,await img.elementHandle(),{timeout:5000})
            await img.evaluate(el=>el.decode())
          }
          await stack.evaluate((el,y)=>{el.scrollTop=y},top)
          assert.ok(await stack.evaluate(el=>{
            const buttons=[...el.querySelectorAll('button,a')]
            const cards=buttons.map(b=>b.getBoundingClientRect())
            return el.clientWidth>=el.closest('.collection-intro').clientWidth*.8&&
              /auto|scroll/.test(getComputedStyle(el).overflowY)&&el.scrollWidth<=el.clientWidth+1&&
              buttons.every((button,i)=>{
                const images=button.querySelectorAll('img')
                return images.length===1&&images[0].naturalWidth>=800&&
                  ['cards','portfolio'].some(folder=>images[0].currentSrc.startsWith(location.origin+'/assets/'+folder+'/'))&&
                  cards[i].width>=el.clientWidth*.9&&cards[i].height>=80&&(!i||cards[i].top>=cards[i-1].bottom-1)
              })
          }),label+' has vertically stacked full-width previews with local thumbnails')
        }
      }
      const layout=await p.evaluate(()=>[...document.querySelectorAll('main > .heading, main > .actions > button, main > .actions > a, main > header button,dialog[open] h2')].filter(el=>el.offsetWidth>0).map(el=>{
        const b=el.getBoundingClientRect()
        return [el.getAttribute('aria-label')||el.textContent,b.left,b.right,b.top,b.bottom]
      }))
      for (const [item,left,right] of layout)assert.ok(left>=-1 && right<=width+1,'Outside viewport '+item)
      await p.screenshot({path:'review/'+name+'-'+label+'.jpg',quality:86})
      console.log(name,label,layout)

    }
    await p.locator('.journey.ready').waitFor()
    const stage=p.locator('.stage')
    const canvas=p.locator('canvas[data-gi=ready]')
    const canPlay=await p.evaluate(()=>!!document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"'))
    const still=()=>stage.locator('img').evaluate(async img=>{
      await img.decode()
      return new URL(img.currentSrc).pathname
    })
    if(mobile){
      assert.equal(await p.locator('canvas,#first-light,main[inert]').count(),0)
      assert.equal(await still(),'/assets/tour/studio.avif')
    }else{
      await canvas.waitFor()
      console.log('HDR target',await canvas.getAttribute('data-hdr'))
    }
    // Observe real WebGL frames before the browser discards its back buffer.
    // Test motion separately from the reduced-motion views at each stop.
    async function enableMotion(){
      // Chrome can acknowledge emulateMedia before the change event has
      // reached the tour. Wait for two frame boundaries on software GPUs.
      await p.emulateMedia({reducedMotion:'no-preference'})
      await p.waitForFunction(()=>matchMedia('(prefers-reduced-motion: no-preference)').matches)
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    }
    const travelViewport=mobile?{width:195,height:422}:{width:360,height:226}
    async function fly(label,trigger){
      // Same aspect ratio at lower resolution for software GPU travel.
      // Restore the full viewport for every interaction and layout check.
      await p.setViewportSize(travelViewport)
      await enableMotion()
      await canvas.evaluate((node,{mobile,label})=>{
        const sheet=document.createElement('canvas')
        const w=mobile?120:300,h=Math.round(w*innerHeight/innerWidth)
        sheet.width=w*3;sheet.height=h*3
        const ctx=sheet.getContext('2d')
        let count=0,moving=false
        const locations=new Set()
        const observer=new MutationObserver(()=>{
          if(node.dataset.tour!=='moving'){
            if(moving){
              observer.disconnect()
              window.travelResult={locations:[...locations],count,picture:sheet.toDataURL('image/jpeg',.84).split(',')[1]}
            }
            return
          }
          moving=true
          if(Number(node.style.opacity)<.995)throw new Error('Blackout during '+node.dataset.location)
          const u=Number(node.parentElement.style.getPropertyValue('--travel'))
          if(!locations.has(node.dataset.location))console.log('Passed',label,node.dataset.location)
          locations.add(node.dataset.location)
          // Exercise repeated scroll through the two longer approaches.
          if(label!=='aisle'&&u<.68)window.dispatchEvent(new WheelEvent('wheel',{deltaY:93}))
          if(count<9&&u>=[.04,.10,.2,.30,.38,.45,.57,.73,.9][count]){
            ctx.drawImage(node,w*(count%3),h*Math.floor(count/3),w,h)
            count++
          }
        })
        window.travelResult=null
        observer.observe(node,{attributes:true,attributeFilter:['data-tour']})
      },{mobile,label})
      if(!mobile)await p.mouse.move(215,135)
      await trigger()
      await p.waitForFunction(()=>window.travelResult||document.querySelector('canvas[data-tour=moving]')!==null,null,{timeout:25000})
      const handle=await p.waitForFunction(()=>window.travelResult,null,{timeout:240000}).catch(async error=>{
        console.log('Last flight frame',await canvas.evaluate(node=>[location.hash,node.dataset.pose,node.dataset.location,node.dataset.tour]))
        throw error
      })
      const {locations,count,picture}=await handle.jsonValue()
      await handle.dispose()
      console.log('Flight',name,label,locations)
      await writeFile('review/'+name+'-'+label+'-flight.jpg',Buffer.from(picture,'base64'))
      assert.equal(count,9)
      await p.emulateMedia({reducedMotion:'reduce'})
      await p.setViewportSize({width,height})
      return locations
    }
    // Start facing out from the room shortcut, back into the studio, then
    // walk forward again. Collect every rendered panel position, even on a
    // fast GPU where Playwright could miss a crossing between two commands.
    async function walkThrough(room,id){
      const west=id==='balcony'
      await p.setViewportSize({width:540,height:338})
      const yaw=Number((await canvas.getAttribute('data-pose')).split(',')[2])
      const heading=west?Math.PI/2:Math.PI
      await p.mouse.move(270,162)
      await p.mouse.down()
      await p.mouse.move(270+(yaw-heading)/.0036,162,{steps:2})
      await p.mouse.up()
      await p.waitForFunction(a=>Math.abs(Number(document.querySelector('canvas').dataset.pose.split(',')[2])-a)<.01,heading)
      await canvas.evaluate((node,west)=>{
        const trail=window.doorTrail=[]
        const sheet=window.doorFrames=document.createElement('canvas')
        const w=300,h=Math.round(w*innerHeight/innerWidth)
        sheet.width=3*w;sheet.height=h
        let shot=0
        window.doorObserver=new MutationObserver(()=>{
          const [x,z]=node.dataset.pose.split(',').map(Number)
          const lift=Number(node.dataset.doors.split(',')[west?0:2])
          const dist=west?-8-x:z-11
          trail.push({dist,lift,room:node.dataset.location})
          if(shot===0?dist< -2.46:shot===1?dist>=-1.72:shot===2&&dist>=-.64){
            sheet.getContext('2d').drawImage(node,w*shot++,0,w,h)
          }
        })
        window.doorObserver.observe(node,{attributes:true,attributeFilter:['data-pose']})
      },west)
      for(const direction of [-1,1]){
        const key=direction===1?'w':'s'
        await p.keyboard.down('Shift')
        await p.keyboard.down(key)
        try{
          await p.waitForFunction(sign=>window.doorTrail.at(-1)?.dist*sign>2.46,direction,{timeout:55000})
        }finally{await p.keyboard.up(key);await p.keyboard.up('Shift')}
        const frames=await p.evaluate(()=>window.doorTrail.splice(0))
        const threshold=frames.filter(f=>Math.abs(f.dist)<.42)
        assert.ok(threshold.length && threshold.every(f=>f.lift===1),id+' fully open at crossing')
        assert.ok(frames.some(f=>f.lift>.08&&f.lift<.92),id+' slides partway')
        assert.equal(frames.at(-1).lift,0,id+' closes behind walker')
        assert.equal(frames.at(-1).room,direction===1?room:'')
      }
      const picture=await p.evaluate(()=>{
        window.doorObserver.disconnect()
        return window.doorFrames.toDataURL('image/jpeg',.84).split(',')[1]
      })
      await writeFile('review/'+name+'-'+id+'-door.jpg',Buffer.from(picture,'base64'))
      if(west){
        // Turn north along the terrace and walk up to the eyepiece.
        const turn=async dx=>canvas.dispatchEvent('mousemove',{movementX:dx,movementY:0,bubbles:true})
        const [x,z,a]=(await canvas.getAttribute('data-pose')).split(',').map(Number)
        const aim=Math.atan2(x+10.64,z+6.2)
        await turn(Math.round((a-aim)/.00215))
        await p.waitForFunction(goal=>Math.abs(+document.querySelector('canvas').dataset.pose.split(',')[2]-goal)<.01,aim)
        await p.keyboard.down('Shift')
        await p.keyboard.down('w')
        try{await p.locator('.finder.engaged').getByText(/Look through telescope/).waitFor({timeout:55000})}
        finally{await p.keyboard.up('w');await p.keyboard.up('Shift')}
        await p.keyboard.press('e')
        await p.locator('canvas[data-lens=telescope]').waitFor()
        const before=await canvas.getAttribute('data-pose')
        const pan=await canvas.getAttribute('data-pan')
        await snap('telescope')
        await turn(-133)
        await p.waitForFunction(old=>document.querySelector('canvas').dataset.pan!==old,pan)
        await p.keyboard.press('e')
        await p.locator('canvas[data-lens=wide]').waitFor()
        assert.equal(await canvas.getAttribute('data-pose'),before)
        console.log('Passed telescope pan and return at the tripod')
      }
      await p.keyboard.press('b')
      await p.setViewportSize({width,height})
      console.log('Passed',name,room,'round trip through both sides of the door')
    }
    if(!mobile){
      assert.equal(await canvas.getAttribute('data-staged'),'6')
      assert.equal(await canvas.getAttribute('data-primed'),'ready')
    }
    await snap('home')
    const pose=async()=> mobile ? still() : (await canvas.getAttribute('data-pose')).split(',').map(Number)
    const start=await pose()
    await p.keyboard.press('w')
    await p.mouse.move(width*.7,height*.4)
    await p.mouse.down()
    await p.mouse.move(width*.3,height*.4,{steps:3})
    await p.mouse.up()
    assert.deepEqual(await pose(),start)
    assert.equal(await p.locator('.walking,.walk-toggle,.move-hint,.keys').count(),0)
    if(mobile){
      assert.ok(await button('Swipe up to browse').isVisible())
      assert.equal(await p.locator('.sound,.contact-button,.wave,[data-stick]').count(),0)
      assert.equal(await button('Explore').count(),0)
      assert.ok(await p.locator('a.social-toggle[href*="instagram.com/davidcamick"]').isVisible())
      const loaded=await p.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname))
      assert.deepEqual(loaded.filter(file=>/\.(mp3|mp4)$|\/(renderer|club|explore|Booth|audio|waves|sound)-/.test(file)),[])
      assert.deepEqual(loaded.filter(file=>/\.(webp|avif)$/.test(file)),['/assets/tour/studio.avif'])
      await button('Menu').tap()
      assert.equal(await p.locator('.house-links,.backstage-list').count(),0)
      await snap('menu')
    }
    await button('Contact').click()
    for(const link of ['sms:','mailto:','https://www.instagram.com/'])await p.locator('dialog .contact a[href^="'+link+'"]').waitFor()
    await snap('contact')
    await button('Close').click()
    if(!mobile){
      // Both detours are optional and must return to the same landing shot.
      for(const [room,id] of [['Mountain balcony','balcony'],['Listening room','fireside']]){
        await button('Menu').click()
        await button(room).click()
        await button('Exit walk').waitFor()
        await p.locator('canvas[data-location="'+room+'"]').waitFor()
        await snap(id)
        await walkThrough(room,id)
        await button('Explore').waitFor()
        await p.locator('canvas[data-location=""]').waitFor()
      }
      await button('Instagram profile').click()
      await p.locator('.actions a[href*="instagram.com/davidcamick"]').waitFor()
      await snap('social')
      // Select the centre film on the glass in real viewport coordinates.
      await p.mouse.click(590,501)
      await p.locator('dialog .showcase[data-film="matroda"]').waitFor()
      await button('Close').click()
      await button('Back to studio').waitFor()
      await button('Back to studio').click()
      await button('Explore').waitFor()
      await p.waitForFunction(expected=>document.querySelector('canvas').dataset.pose.startsWith(expected),
        '0.750,4.000,')
      await capture(()=>button('Explore').click())
      await canvas.dispatchEvent('mousemove',{movementX:-600,movementY:0,bubbles:true})
      await p.waitForFunction(a=>Number(document.querySelector('canvas').dataset.pose.split(',')[2])>a+.8,start[2])
      await snap('look')
      await p.keyboard.down('w')
      await p.waitForFunction(()=>Number(document.querySelector('canvas').dataset.pose.split(',')[0])<.68)
      await p.keyboard.up('w')
      await releaseLook()
    }
    if(mobile)await swipe(461,260)
    else {
      const locations=await fly('arrival',()=>p.mouse.wheel(0,600))
      for(const label of ['Suite entrance','Midfield suite','Saban Field'])assert.ok(locations.includes(label),label)
    }
    await button('View 4 films').waitFor()

    await p.locator('.stage[data-zone="1"]').waitFor()
    if(mobile)assert.equal(await still(),'/assets/tour/football.avif')
    else assert.ok(Number(await canvas.getAttribute('data-people'))>40000)
    await snap('football')
    if(mobile){
      assert.equal(await button('Walk').count(),0)
      const rect=await stack.boundingBox()
      await swipe(rect.y+rect.height*.75,rect.y+rect.height*.25,rect.x+rect.width/2)
      await p.waitForFunction(()=>document.querySelector('.collection-intro .preview-stack')?.scrollTop>0,null,{timeout:5000})
      assert.equal(await stage.getAttribute('data-zone'),'1')
      assert.equal(await p.locator('dialog[open]').count(),0)
    }else assert.equal(await stack.locator('button').count(),4)
    if(mobile){
      const revenge=stack.getByRole('link',{name:'Watch Revenge in Google Drive'})
      assert.ok((await revenge.getAttribute('href')).endsWith('161jqiYb439pP4qnf8kUWEfzrjzxVbno6/view'))
      await button('View 4 films').tap()
      assert.equal(await p.locator('.presenting .collection-intro .preview-stack').count(),1)
      assert.ok(await stack.isHidden())
      assert.equal(await p.locator('dialog iframe').count(),0)
    }else{
      await button('Watch Revenge').click()
      await p.locator('dialog .showcase[data-film="revenge"] iframe').waitFor()
    }
    await button('Close').click()
    assert.equal(await button('Watch game').count(),0)
    assert.equal(await p.locator('.collection-intro,dialog[open]').count(),0)
    if(mobile){
      await button('Show Alabama Football').tap()
      await swipeHeading(-1)
      await p.locator('.stage[data-zone="0"]').waitFor()
      await swipe(461,260)
      await button('View 4 films').waitFor()
    }else{
      await button('Go to Midfield suite').click()
      await walkHere()
      await p.keyboard.down('w')
      try{
        await p.locator('main.walking .finder').getByText(/Watch game/).waitFor()
        assert.equal(await p.locator('.collection-intro').count(),0)
      }finally{await p.keyboard.up('w')}
      await p.keyboard.press('e')
      await p.locator('canvas[data-lens="field"]').waitFor()
      await p.locator('.game-clock .tide-mark path').waitFor()
      await snap('zoom')
      await button('Back to suite').click()
      await p.locator('canvas[data-lens="wide"]').waitFor()
      await button('Hide overview').click()
      await button('Full tour').click()
      await p.locator('canvas[data-tour=moving]').waitFor()
      assert.equal(await p.locator('.replay').count(),0)
      await p.keyboard.press('Escape')
      await p.locator('canvas[data-tour=still][data-zone="1"]').waitFor()
      await button('Hide overview').click()
    }
    if(!mobile){
      for(const [location,key] of [['Suite entrance','hallway'],['Midfield suite','suite'],['Film wall','filmwall'],['Game view','midfield']]){
        await button('Go to '+location).click()
        await snap(key)
      }
    }
    if(!mobile)await button('Show Alabama Football').click()
    await button('View 4 films').click()
    await p.locator('dialog .showcase[data-film="bama-cinematic"]').waitFor()
    assert.equal(await p.locator('dialog .film-picker button').count(),4)
    await snap('gallery')
    if(!mobile&&await p.evaluate(()=>!!document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"'))){
      await p.emulateMedia({reducedMotion:'no-preference'})
      const clip=p.locator('dialog video')
      await clip.waitFor()
      await p.waitForFunction(()=>document.querySelector('dialog video')?.currentTime>0.04,null,{timeout:22000})
      assert.deepEqual(await clip.evaluate(v=>[v.muted,v.loop,v.playsInline]),[true,true,true])
      await button('Pause preview').click()
      await p.waitForFunction(()=>document.querySelector('dialog video').paused)
      await p.emulateMedia({reducedMotion:'reduce'})
      console.log('Inline preview played muted and stopped on demand')
    }
    await button('Next film').click()
    await p.locator('dialog .showcase[data-film="uga-bama-wake-up"]').waitFor()
    await p.keyboard.press('ArrowLeft')
    const playSeason=p.locator('dialog .showcase[data-film="bama-cinematic"] .showcase-play')
    if(mobile){
      assert.match(await playSeason.getAttribute('href'),/1JPU80gZaFEnmOituk-XxD1GGd_xtFuBe\/view$/)
      assert.equal(await p.locator('dialog iframe').count(),0)
    }else{
      await playSeason.click()
      await p.locator('iframe[src*="1JPU80gZaFEnmOituk-XxD1GGd_xtFuBe"]').waitFor()
    }
    await button('Close').click()
    if(mobile)await swipe(461,260)
    else {
      const locations=await fly('wing',()=>p.keyboard.press('ArrowDown'))
      for(const label of ['Backstage','Production','Stage wing','DJ booth','Main stage'])assert.ok(locations.includes(label),label)
    }
    await button('View 7 films').waitFor()
    await p.locator('.stage[data-zone="2"]').waitFor()
    // The original scene's street and shop crowds are outside this route.
    if(mobile)assert.equal(await still(),'/assets/tour/live.avif')
    else assert.equal(Number(await canvas.getAttribute('data-people')),2997)
    await snap('live')
    await button('Menu').click()
    if(mobile){
      assert.equal(await p.locator('.house-links,.backstage-list').count(),0)
      await button('Return').click()
    }else{
      await button('DJ booth').click()
      await p.locator('dialog.db-dialog[open]').waitFor()
      await snap('booth')
      await button('Play set').click()
      await p.getByRole('button',{name:/Club set\s*9/}).waitFor({timeout:30000})
      await p.waitForFunction(()=>document.querySelector('.db-title')?.innerText!=='Opening mix')
      const title=await p.locator('.db-title').innerText()
      const elapsed=await p.locator('.db-now progress').evaluate(el=>el.value)
      await p.waitForFunction(t=>document.querySelector('.db-now progress').value!==t,elapsed,{timeout:10000})
      await button('Next song').click()
      await p.waitForFunction(t=>document.querySelector('.db-title').innerText!==t,title,{timeout:15000})
      console.log('DJ audio clock advanced and the next track became active')
      await button('Close DJ booth').click()
      await button('Menu').click()
      await p.locator('.backstage-list summary').click()
      await button('The Chainsmokers').click()
      await p.locator('canvas[data-location*="Chainsmokers"]').waitFor()
      await snap('backstage')
      await button('Go to Production').click()
      await snap('production')
      await button('Go to DJ booth').click()
      await snap('dj')
      await button('Go to Backstage').click()
      await snap('hall')
      await p.setViewportSize({width:620,height:389})
      // Backstage cut faces the film wall. Turn to the first dressing room.
      const [startX,startZ,a]=(await canvas.getAttribute('data-pose')).split(',').map(Number)
      const aim=Math.atan2(startX-30,startZ+20)
      await walkHere()
      await canvas.dispatchEvent('mousemove',{movementX:Math.round((a-aim)/.00215),movementY:0,bubbles:true})
      await p.waitForFunction(goal=>Math.abs(Number(document.querySelector('canvas').dataset.pose.split(',')[2])-goal)<.015,aim)
      await p.keyboard.down('Shift')
      await p.keyboard.down('w')
      try{await p.waitForFunction(()=>Number(document.querySelector('canvas').dataset.pose.split(',')[1])< -19.55,null,{timeout:50000})}
      finally{await p.keyboard.up('w');await p.keyboard.up('Shift')}
      await p.locator('canvas[data-location*="Fetty Wap"]').waitFor()
      await snap('fetty-room')
      await releaseLook()
      await p.setViewportSize({width,height})
    }
    if(await button('Show Live & events').isVisible())await button('Show Live & events').click()
    await button('View 7 films').click()
    assert.equal(await p.locator('dialog .film-picker button').count(),7)
    const currentFilm=id=>p.locator('dialog .showcase[data-film="'+id+'"]').waitFor({timeout:12000})
    await currentFilm('fetty-wap')
    if(mobile){
      assert.equal(await p.locator('dialog iframe,dialog video').count(),0)
      assert.match(await p.locator('dialog .showcase-play').getAttribute('href'),/1atHEhl5HSrl0ULOfwXM4mycElXqCafsN\/view$/)
    }
    await snap('events')
    for(const id of ['tee-grizzley','congress']){
      await button('Next film').click()
      await currentFilm(id)
    }
    await button('Artist credits').click()
    const credits=p.locator('dialog .artist-credits')
    await credits.getByText('The Chainsmokers',{exact:true}).waitFor()
    await credits.getByText('NLE Choppa',{exact:true}).waitFor()
    assert.equal(await credits.locator('.credits-list button').count(),6)
    await snap('credits')
    await button('Back to film').click()
    await currentFilm('congress')
    await button('Select FSU night').click()
    await button('Next film').click()
    await button('View Tee Grizzley film').click()
    await currentFilm('tee-grizzley')
    await button('Close').click()
    if(mobile){
      await enableMotion()
      await p.keyboard.press('ArrowDown')
      if(canPlay){
        const film=stage.locator('video.playing')
        await film.waitFor({timeout:4000})
        assert.match(await film.getAttribute('src'),/live-films\.mp4$/)
        assert.ok(await film.evaluate(v=>v.muted&&v.playsInline))
        await p.waitForFunction(()=>document.querySelector('.stage video')?.currentTime>.25,null,{timeout:4000})
      }
      await stage.locator('video').waitFor({state:'detached',timeout:5000})
      assert.equal(await still(),'/assets/tour/films.avif')
    }else{
      const aisle=await fly('aisle',()=>p.keyboard.press('ArrowDown'))
      for(const label of ['Film museum','Film collection','GTA 6 in real life','Dimes Baby'])assert.ok(aisle.includes(label),label)
    }
    await button('View 3 films').waitFor()
    await p.locator('.stage[data-zone="3"]').waitFor()
    await snap('museum')
    await button('Hide overview').click()
    for(const [id,x] of [['dimes-baby',mobile?107:490],['gta-two-dimes',mobile?283:690]]){
      if(mobile)await p.touchscreen.tap(x,332)
      else await p.mouse.click(x,267)
      await p.locator('dialog .showcase[data-film="'+id+'"]').waitFor()
      await button('Close').click()
    }
    const choice=p.getByRole('dialog',{name:'Choose next section'})
    if(mobile){
      await button('Show Original films').tap()
      await button('View 3 films').waitFor()
    }
    // Test normal motion from the actual film wall. An extra flick cannot
    // start Football or reveal a decision over the outgoing room.
    await enableMotion()
    if(mobile)await swipeHeading(1)
    else {
      // The museum starts its projector previews when motion is active.
      await p.waitForFunction(()=>Number(document.querySelector('canvas').dataset.previews)>0)
      await p.keyboard.press('ArrowDown')
    }
    if(!mobile||canPlay){
      await p.locator('.stage[data-zone="3"][data-tour=moving]').waitFor({timeout:25000})
      assert.equal(await choice.count(),0)
      await p.keyboard.press('ArrowDown')
      if(mobile)await stage.locator('video.playing').waitFor({timeout:4000})
      else{
        await p.setViewportSize(travelViewport)
        await p.locator('canvas[data-zone="0"][data-tour=moving]').waitFor({timeout:150000})
        await p.setViewportSize({width,height})
      }
      assert.equal(await choice.count(),0)
    }
    await choice.getByRole('button',{name:'Development'}).waitFor({timeout:180000})
    assert.equal(await stage.getAttribute('data-tour'),'still')
    if(mobile)assert.equal(await still(),'/assets/tour/studio.avif')
    else assert.ok((await canvas.getAttribute('data-pose')).startsWith('0.750,4.000,'))
    assert.equal(new URL(p.url()).hash,'#overlook/continue')
    await choice.getByRole('button',{name:'About me'}).waitFor()
    await snap('studio-choice')
    await p.emulateMedia({reducedMotion:'reduce'})
    await choice.getByRole('button',{name:'Contact'}).click()
    await p.locator('.contact a[href^="mailto:"]').waitFor()
    assert.equal(await stage.getAttribute('data-zone'),'0')
    await button('Close').click()
    await p.goBack()
    await p.locator('.stage[data-zone="3"][data-tour=still]').waitFor()
    await button('View 3 films').waitFor()
    if(!mobile){
      await p.emulateMedia({reducedMotion:'no-preference'})
      await p.waitForFunction(()=>Number(document.querySelector('canvas').dataset.previews)>0)
      await p.emulateMedia({reducedMotion:'reduce'})
      await p.waitForFunction(()=>document.querySelector('canvas').dataset.previews==='0')
    }
    // Hit the actual in-world screen, check focus and pose restoration.
    await button('Hide overview').click()
    const atScreen=await pose()
    if(mobile){
      assert.ok(await p.evaluate(()=>document.elementFromPoint(195,422)?.matches('.mobile-stage')))
      await p.touchscreen.tap(195,422)
    }else await p.mouse.click(590,370)
    // Let any synthetic mouse events from this tap settle before checking
    // selection. Opening a different film must be a separate gesture.
    const exhibit=p.locator('dialog .showcase')
    await exhibit.waitFor({timeout:15000})
    if(mobile)await p.waitForTimeout(400)
    assert.equal(await exhibit.getAttribute('data-film'),'byx-rush')
    await button('Close').click()
    assert.deepEqual(await pose(),atScreen)
    if(!mobile){
      // Walk to an actual projection in mouse-look mode. Opening a film
      // should release the cursor. WASD must reacquire it on every return.
      await walkHere()
      await p.keyboard.down('w')
      await p.waitForFunction(()=>Number(document.querySelector('canvas').dataset.pose.split(',')[1])<2.35,null,{timeout:60000})
      await p.keyboard.up('w')
      await p.locator('.finder.engaged').waitFor({timeout:8000})
      await p.mouse.wheel(0,180)
      await p.keyboard.press('ArrowDown')
      assert.equal(await p.locator('main.walking canvas[data-zone="3"]').count(),1)
      assert.equal(await p.locator('.collection-intro,dialog[open]').count(),0)
      for(const key of ['s','w']){
        await p.keyboard.press('e')
        await currentFilm('byx-rush')
        await p.waitForFunction(()=>!document.pointerLockElement)
        await p.locator('dialog .showcase-play').click()
        await p.locator('dialog iframe').waitFor()
        await button('Close').click()
        await button('Exit walk').waitFor()
        await capture(()=>p.keyboard.press(key))
        const yaw=Number((await canvas.getAttribute('data-pose')).split(',')[2])
        const dx=key==='s'?12:-12
        await canvas.dispatchEvent('mousemove',{movementX:dx,movementY:0,bubbles:true})
        await p.waitForFunction(goal=>Math.abs(Number(document.querySelector('canvas').dataset.pose.split(',')[2])-goal)<.004,
          yaw-dx*.00215,{timeout:12000})
      }
      console.log('WASD restored mouse look after closing the film twice')
      await releaseLook()
      await p.waitForFunction(()=>!document.pointerLockElement,null,{timeout:12000})
      console.log('Museum after mouse release',await p.evaluate(()=>[location.hash,document.querySelector('main').className,
        document.querySelector('.move-hint')?.textContent,document.querySelector('.replay')?.textContent]))
      await button('Hide overview').click()
      await button('Full tour').waitFor({timeout:12000})
      await button('Go to The slate').click()
      await snap('slate')
      await button('Go to Film collection').click()
      await snap('rush')
      await p.mouse.click(590,370)
      await p.locator('dialog .showcase[data-film="byx-rush"]').waitFor()
      await button('Close').click()
    }
    if(mobile)await swipe(461,260)
    else await p.mouse.wheel(0,350)
    await choice.getByRole('button',{name:'Development'}).click()
    await snap('lab')
    await p.locator('.stage[data-zone="4"]').waitFor()
    await stack.getByRole('button',{name:'Bama Line',exact:true}).click()
    await p.locator('#project-1:not([hidden])').waitFor()
    await p.waitForFunction(()=>document.querySelector('.project-capture img')?.naturalWidth>0)
    await button('Enlarge').click()
    await button('Fit').click()
    await button('Close').click()
    await button('Show Development').click()
    await button('View projects').click()
    await p.locator('dialog').getByText('Feed Bama',{exact:true}).waitFor()
    await button('Close').click()
    await p.goto(origin+'/#camp/gallery')
    await p.locator('dialog .bio').waitFor()
    assert.equal(await p.locator('dialog .showcase').count(),0)
    await p.locator('.about-photos[data-photo=camera]').waitFor()
    await p.waitForFunction(()=>{
      const thumbs=[...document.querySelectorAll('.photo-strip img')]
      return thumbs.length===5&&thumbs.every(img=>img.naturalWidth>0)
    },null,{timeout:14000})
    await snap('bio')
    await button('Next photo').click()
    await p.locator('.about-photos[data-photo=field]').waitFor()
    await button('Show The creative team').click()
    await button('Expand photo').click()
    await p.locator('.bio-expanded .about-photos[data-photo=crew]').waitFor()
    await snap('expanded')
    await button('Return to bio').click()
    await p.locator('.bio:not(.bio-expanded)').waitFor()
    await button('Close').click()
    await button('Show About me').click()
    await snap('story')
    await p.locator('.stage[data-zone="5"]').waitFor()
    assert.doesNotMatch(await p.locator('.collection-intro').innerText(),/printer|Atlanta|Lion/i)
    assert.equal(await button('Go to Lion').count(),0)
    await p.goto(origin+'/#faith/gallery')
    await p.locator('dialog .showcase[data-film="covecrest-5"]').waitFor()
    assert.equal(await p.locator('dialog .film-picker button').count(),3)
    await button('Close').click()
    await button('Show Faith & service').click()
    await snap('faith')
    await p.locator('.stage[data-zone="6"]').waitFor()
    if(mobile)await swipeHeading(1)
    else await p.mouse.wheel(0,390)
    await button('Back to start').click()
    await p.locator('.stage[data-zone="0"]').waitFor()
    console.log('Passed chapter loop from cathedral through contact to studio')
    if(!mobile){
      await checkLift(p,origin,snap)
      // Isolate pointer capture from the compositor screenshot pass.
      await p.keyboard.press('Home')
      await p.waitForFunction(()=>document.querySelector('canvas').dataset.pose.startsWith('0.750,4.000,'))
      const locked=await capture(()=>button('Explore').click())
      const before=(await pose())[2]
      await p.evaluate(()=>{
        window.lockedDelta=0
        document.addEventListener('mousemove',e=>{if(document.pointerLockElement)window.lockedDelta+=e.movementX})
      })
      if(locked)await p.mouse.move(835,300,{steps:4})
      const delta=await p.evaluate(()=>window.lockedDelta)
      console.log('Playwright horizontal delta under pointer lock', delta)
      // Some headless backends deliver absolute cursor coordinates with zero
      // movement under lock. Exercise the same relative input path explicitly.
      if(Math.abs(delta)<8){
        console.log('Testing a relative mouse event')
        await canvas.dispatchEvent('mousemove',{movementX:96,movementY:26,bubbles:true})
      }
      const expected=before-(delta+(Math.abs(delta)<8?96:0))*.00215
      await p.waitForFunction(target=>Math.abs(Number(document.querySelector('canvas').dataset.pose.split(',')[2])-target)<.004,expected,{timeout:12000})
      await releaseLook()
      await button('Explore').waitFor()
    }
    if(mobile){
      await p.goto(origin+'/#room-door')
      await button('About me').waitFor()
      for(const [place,zone] of [['elevator',0],['backstage/fetty-wap',2],['balcony',0],['fireside',0]]){
        await p.goto(origin+'/#'+place)
        await p.locator('.stage[data-zone="'+zone+'"]').waitFor()
        await p.keyboard.press('w')
        assert.equal(await p.locator('.walking,.walk-toggle,[data-stick],.finder').count(),0)
        assert.equal(await button('Explore').count(),0)
      }
      // Low power mode can leave play() pending without reporting an error.
      // Navigation must still finish, with no decoder or loader left behind.
      await enableMotion()
      await p.evaluate(()=>{HTMLMediaElement.prototype.play=()=>new Promise(()=>{})})
      await button('Swipe up to browse').tap()
      await button('View 4 films').waitFor({timeout:3500})
      assert.equal(await p.locator('.stage video,#first-light').count(),0)
      await p.setViewportSize({width:height,height:width})
      await p.waitForFunction(()=>document.querySelector('.stage img')?.currentSrc.endsWith('/football-wide.avif'))
      await p.setViewportSize({width,height})
      await p.emulateMedia({reducedMotion:'reduce'})
      console.log('Passed stalled flight and rotation in the phone tour')
      const studio='**/assets/tour/studio.avif'
      await p.route(studio,r=>r.fulfill({contentType:'image/avif',body:'invalid image'}))
      await p.goto(origin+'/?check=decode')
      await p.waitForFunction(()=>{
        const img=document.querySelector('.mobile-stage img')
        return img?.currentSrc.endsWith('/studio.webp')&&img.naturalWidth===1296
      },null,{timeout:10000})
      await p.unroute(studio)
      assert.equal(await p.locator('.mobile-stage .standby').count(),0)
      console.log('Passed recovery from an unreadable AVIF studio shot')
    }
    await p.goto(origin+'/resume/')
    await p.locator('dialog a[href$=".pdf"]').waitFor()
    if (mobile && await access('dist/Camick-2027.html').then(()=>true,()=>false)) {
      await p.goto(origin+'/Camick-2027.html')
      await p.locator('.journey.ready').waitFor()
      await button('Cover Reel + résumé').click()
      await p.locator('dialog a[href^="blob:"]').waitFor()
      await p.locator('dialog a.showcase-play[href$="1W6gNDy5tgLfgEZT6KZJ6igLquwW3gAHJ/view"]').waitFor()
      assert.equal(await p.locator('dialog iframe').count(),0)
      await button('Close').click()
      await swipe(461,260)
      await button('View 4 films').waitFor()
      await p.locator('canvas').evaluate(c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
      await p.locator('.journey.fallback').waitFor({timeout:5000})
      await button('Live & events').tap()
      await button('Original films').tap()
      await button('Back to studio').tap()
      await choice.getByRole('button',{name:'About me'}).tap()
      await button('About me').waitFor()
      console.log('Passed mobile fallback navigation after WebGL loss')
      await p.goto(origin+'/?lite=1#football')
      await p.locator('.journey.fallback').waitFor()
      await button('View 4 films').waitFor()
      assert.equal(await p.locator('canvas[data-primed]').count(),0)
    }
    await p.close()
  }
  assert.deepEqual(errors,[])
} finally {
  if(errors.length)console.log(errors)
  await browser.close()
  await new Promise(r=>server.httpServer.close(r))
}
