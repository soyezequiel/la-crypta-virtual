import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {launchTestBrowser} from './test-browser.mjs'
import {preview} from 'vite'

const dir='work/candles-qa'
mkdirSync(dir,{recursive:true})
const server=await preview({preview:{host:'127.0.0.1',port:0}})
const browser=await launchTestBrowser()
try{
 for(const mobile of [false,true]){
   const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1120,height:760},
     hasTouch:mobile,isMobile:mobile})
   const url=server.resolvedUrls.local[0],errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await p.routeWebSocket('wss://**/*',()=>{})
   await p.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/wall/')?
     r.continue():r.fulfill({json:{}}))
   const wait=fn=>p.waitForFunction(fn,null,{timeout:7000})
   const snap=name=>p.screenshot({path:dir+'/'+name+(mobile?'-movil':'')+'.jpg',quality:94})
   const action=(key,name)=>mobile?p.tap('#bottles [data-action='+name+']',{timeout:4000}):p.keyboard.press(key)
   const aim=point=>p.evaluate(at=>{
     const {walker:w,camera:c}=crypta
     const d=c.position.clone().fromArray(at).sub(c.position)
     w.yaw=Math.atan2(d.x,d.y);w.pitch=Math.atan2(d.z,Math.hypot(d.x,d.y));w.aim()
   },point)
   await p.goto(url+'#velas')
   await p.waitForSelector('#enter',{timeout:90000})
   if(mobile)await p.tap('#enter')
   else await p.click('#enter')
   await wait(()=>crypta.state.active)
   await p.evaluate(()=>{
     window.candles=crypta.bottles.items.filter(b=>b.candle)
     window.fiat=candles[1]
   })
   const status=()=>p.evaluate(()=>[crypta.camera.position.toArray(),document.querySelector('#interaction').innerText,
     ...candles.map(b=>[b.mode,...b.group.position.toArray()])])
   try{
     await p.waitForTimeout(550)
     await snap('repisa')
     assert.equal(await p.evaluate(()=>candles.length),5)
     assert(await p.evaluate(()=>{
       const labels=candles.map(b=>b.group.children.find(m=>m.material.uniforms.art?.value))
       const ref=labels[1]
       return ref.material.uniforms.art.value.image.width===228&&labels.every(m=>
         m.material.uniforms.art.value===ref.material.uniforms.art.value&&
         m.geometry.attributes.uv.array.every((v,i)=>v===ref.geometry.attributes.uv.array[i]))
     }))
     await wait(()=>fiat.group.children[0].material.uniforms.pickupFocus.value===1)
     await action('e','pickup')
     await wait(()=>crypta.bottles.held===fiat&&fiat.group.position.distanceTo(crypta.camera.position)<.57)
     await p.waitForTimeout(400)
     await snap('mano')
     assert(await p.evaluate(()=>candles.every(b=>b===fiat||b.mode==='home')))
     if(!mobile){
       await aim([.822,5.42,4.432])
       await p.waitForTimeout(350)
       await action('e','place')
       await wait(()=>fiat.mode==='rest')
       await snap('apoyada')
       const pos=await p.evaluate(()=>fiat.group.position.toArray())
       console.log('Shelf',pos)
       assert(Math.abs(pos[2]-4.478)<.006&&Math.abs(pos[1]-5.42)<.01)
       await aim(pos)
       await p.waitForTimeout(320)
       await action('e','pickup')
       await wait(()=>crypta.bottles.held===fiat)
     }
     await aim([1.52,4.86,3.4])
     await p.waitForTimeout(800)
     if(mobile){
       const box=await p.locator('[data-action=throw]').boundingBox()
       const input=await p.context().newCDPSession(p)
       await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]})
       await wait(()=>document.querySelector('#grip-aim.full'))
       await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     }else{
       await p.keyboard.down('f')
       await wait(()=>document.querySelector('#grip-aim.full'))
       await p.keyboard.up('f')
     }
     await wait(()=>fiat.mode==='broken')
     await wait(()=>fiat.parts.every(p=>p.mode==='rest'))
     await snap('rotura')
     // The parquet in the billiard room lies at 3.112 m, below the kitchen.
     assert(await p.evaluate(()=>fiat.parts.length===9&&fiat.parts.every(p=>p.group.visible&&p.group.position.z>=3.111)
       &&fiat.parts.some(p=>p.group.position.z<3.13)
       &&candles.every(b=>b===fiat||b.mode==='home'&&b.parts.every(p=>!p.group.visible))))
     await action('r','return')
     await wait(()=>fiat.mode==='home'&&fiat.group.position.equals(fiat.home)&&fiat.parts.every(p=>!p.group.visible))
     if(!mobile){
       await p.evaluate(()=>{
         for(const b of [candles[0],candles[2]])b.onHit(8,'stone')
         crypta.walker.aim()
       })
       await action('r','return')
       await wait(()=>candles[0].mode==='home'&&candles[2].mode==='broken')
       await action('r','return')
       await wait(()=>candles.every(b=>b.mode==='home'&&b.parts.every(p=>p.mode==='stored')))
     }
     assert.deepEqual(errors,[])
     console.log(mobile?'Touch':'Desktop','candle pickup, break, debris and restore OK')
   }catch(error){
     console.log(errors,await status(),await p.evaluate(()=>fiat.parts.map(p=>[p.surface,p.mode,...p.group.position.toArray()])))
     await snap('error')
     throw error
   }
   await p.close()
 }
}finally{await browser.close();await server.close()}
