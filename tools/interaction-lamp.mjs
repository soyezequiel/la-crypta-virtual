import assert from 'node:assert/strict'
import {scene} from './interaction-scene.mjs'

for(const mobile of [false,true])await scene({mobile},async page=>{
 if(mobile)await page.tap('#enter')
 else await page.click('#enter')
 await page.waitForFunction(()=>crypta.state.active)
 // go() queues a draw. Until it runs, settled and the visible action can
 // still describe the pool table on the opening screen.
 const frame=await page.evaluate(()=>{crypta.go(49);return crypta.frames})
 await page.waitForFunction(n=>crypta.frames>n&&crypta.viewer.settled,frame)
 await page.evaluate(()=>{
  const {state}=crypta
  window.lamp={on:false,hits:0,disposed:0}
  lamp.remove=state.interactions.register({
   id:'lamp',priority:45,
   detect:ctx=>ctx.active&&(!ctx.pointer||Math.abs(ctx.pointer.clientX-innerWidth/2)<40),
   describe:()=>lamp.on?'Apagar lámpara':'Encender lámpara',
   execute(){lamp.on=!lamp.on;lamp.hits++},
   dispose(){lamp.disposed++}
  })
 })
 await page.waitForFunction(()=>!document.querySelector('#use').hidden)
 const label=()=>page.textContent('#use span')
 assert.equal(await label(),'Encender lámpara')
 assert.equal(await page.evaluate(()=>{
  const observer=new MutationObserver(()=>{})
  observer.observe(document.querySelector('#use'),{attributes:true,subtree:true,childList:true,characterData:true})
  for(let i=0;i<30;i++)crypta.state.prompt()
  const count=observer.takeRecords().length
  observer.disconnect()
  return count
 }),0)
 if(mobile){
  await page.touchscreen.tap(600,170)
  assert.equal(await page.evaluate(()=>lamp.hits),0)
  await page.touchscreen.tap(400,225)
 }else await page.keyboard.press('e')
 await page.waitForFunction(()=>document.querySelector('#use span').textContent==='Apagar lámpara')
 if(mobile)await page.tap('#use')
 else await page.mouse.click(400,225)
 await page.waitForFunction(()=>document.querySelector('#use span').textContent==='Encender lámpara')
 await page.evaluate(()=>{lamp.remove();lamp.remove()})
 await page.waitForFunction(()=>document.querySelector('#use').hidden)
 assert.deepEqual(await page.evaluate(()=>{
  window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}))
  return [lamp.hits,lamp.on,lamp.disposed,document.querySelector('#use').hidden]
 }),[2,false,1,true])
 console.log('Lamp, unchanged DOM and removal OK',mobile?'touch':'desktop')
})
