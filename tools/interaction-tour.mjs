import assert from 'node:assert/strict'
import {scene} from './interaction-scene.mjs'

const dir=process.argv[2]||'dist'
for(const mobile of [false,true])await scene({dir,mobile},async page=>{
 const action=()=>mobile?page.tap('#use'):page.keyboard.press('e')
 const count=()=>page.evaluate(()=>window.plays)
 const go=id=>page.evaluate(id=>crypta.go(id),id)
 await page.evaluate(()=>{
  window.plays=0
  crypta.pc.intent=()=>{plays++}
  crypta.go(57)
 })
 // Paused tour, explicit point. A single physical click must not also trigger E.
 if(mobile)await page.touchscreen.tap(400,225)
 else await page.mouse.click(400,225)
 assert.equal(await count(),1)
 assert(!await page.evaluate(()=>crypta.state.active))
 await page.keyboard.press('e')
 assert.equal(await count(),2)
 await go(49)
 await page.keyboard.press('e')
 assert.equal(await count(),2)
 await go(57)
 if(mobile)await page.tap('#enter')
 else await page.click('#enter')
 await page.waitForFunction(()=>crypta.state.active&&!document.querySelector('#use').hidden)
 assert.equal(await page.textContent('#use span'),'Ver Intro de la CC')
 await action()
 assert.equal(await count(),3)
 if(!mobile){
  // Pointer lock is virtual in this browser. Moving from the entry button
  // back to the centre would turn the camera after the capture grace period.
  // Send a real click at the current aim, with no intervening mousemove.
  await page.mouse.down()
  await page.mouse.up()
  assert.equal(await count(),4)
 }
 // In exploration, check coordinate taps separately from the centre button.
 if(mobile){
  await page.touchscreen.tap(400,225)
  assert.equal(await count(),4)
  await page.evaluate(()=>{
   const {walker,bottles}=crypta
   const jar=bottles.items.find(b=>b.name==='Frasco')
   walker.place(['test',null,[7.814,15.59,4.96],jar.home.toArray()])
   bottles.take(jar)
  })
  const toss=page.locator('#bottles [data-action=throw]')
  await toss.waitFor()
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  for(const loseCapture of [false,true]){
   const box=await toss.boundingBox()
   const x=box.x+box.width/2,y=box.y+box.height/2
   await toss.evaluate(button=>{
    window.captureEvents=[]
    window.captureTest=new AbortController()
    for(const name of ['pointerdown','gotpointercapture','pointercancel','lostpointercapture','pointerup'])
     button.addEventListener(name,e=>captureEvents.push([e.type,e.pointerId]),{signal:captureTest.signal})
   })
   await touch('touchStart',[{x,y}])
   await touch('touchMove',[{x:x+18,y}])
   await page.waitForFunction(()=>captureEvents.some(([type])=>type==='gotpointercapture'))
   await page.waitForFunction(()=>document.querySelector('#grip-aim').classList.contains('charging'))
   if(loseCapture){
    await toss.evaluate(button=>button.releasePointerCapture(captureEvents.find(([type])=>type==='gotpointercapture')[1]))
    await touch('touchMove',[{x:x+70,y}])
    await touch('touchEnd')
   }else await touch('touchCancel')
   const events=await page.evaluate(()=>{captureTest.abort();return captureEvents})
   const id=events[0][1]
   assert(events.some(([type,source])=>source===id&&type===(loseCapture?'lostpointercapture':'pointercancel')))
   await page.waitForFunction(()=>!document.querySelector('#grip-aim').classList.contains('charging'))
   assert.equal(await page.evaluate(()=>crypta.bottles.held?.name),'Frasco')
  }
  await page.evaluate(()=>{crypta.bottles.release('return');crypta.go(57)})
 }
 const before=await count()
 const result=await page.evaluate(()=>{
  const {walker,bottles,go,state,doors,pay,mural}=crypta
  const key=(code='KeyE',opts={})=>window.dispatchEvent(new KeyboardEvent('keydown',{code,...opts}))
  const initial=plays
  key('KeyC')
  key('KeyE',{ctrlKey:true})
  key('KeyE',{repeat:true})
  const low=walker.crouching&&plays===initial+1
  key('KeyC')
  bottles.update(0,true,false)
  state.prompt()
  go(49)
  key()
  const changed=plays===initial+1
  go(57)
  const descriptor=Object.getOwnPropertyDescriptor(pay,'active')
  Object.defineProperty(pay,'active',{get:()=>true,configurable:true})
  key()
  const modal=plays===initial+1
  Object.defineProperty(pay,'active',descriptor)
  const jar=bottles.items.find(b=>b.name==='Frasco')
  bottles.take(jar)
  key('KeyF')
  window.dispatchEvent(new Event('blur'))
  window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyF'}))
  const cancelled=state.active&&bottles.held===jar&&!bottles.chargeSource
  key('KeyR')
  document.querySelector('#pause').click()
  // Competing detectors at the same camera position, no external dialog.
  const calls=[]
  mural.target=()=>true
  mural.open=()=>calls.push('wall')
  pay.target=()=> 'pos'
  pay.open=()=>calls.push('pos')
  key()
  mural.target=()=>false
  key()
  pay.target=()=>false
  key()
  const priority=plays===initial+2
  walker.place(['door',null,[1.62,5,1.56],[1.62,3.3,1.16]])
  const door=doors.nearby(walker.camera,walker.yaw)
  const sight=doors.sight
  doors.sight=new Uint8Array(sight.length).fill(255)
  const occluded=!doors.nearby(walker.camera,walker.yaw)
  doors.sight=sight
  const open=door.open
  key()
  return {low,changed,modal,cancelled,calls,priority,occluded,paused:open===door.open}
 })
 assert.deepEqual(result,{low:true,changed:true,modal:true,cancelled:true,calls:['wall','pos'],priority:true,occluded:true,paused:true})
 assert.equal(await count(),before+2)
 console.log(mobile?'touch':'mouse',result)
})
