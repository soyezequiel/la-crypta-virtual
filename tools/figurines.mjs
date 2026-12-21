import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright'
import {preview} from 'vite'

const dir='work/figurines-qa'
mkdirSync(dir,{recursive:true})
const server=await preview({preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
 for(const mobile of [false,true]){
   const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1120,height:760},
     isMobile:mobile,hasTouch:mobile})
   const url=server.resolvedUrls.local[0],errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await p.routeWebSocket('wss://**/*',()=>{})
   await p.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/wall/')?
     r.continue():r.fulfill({json:{}}))
   const wait=fn=>p.waitForFunction(fn,null,{timeout:7000})
   const snap=name=>p.screenshot({path:dir+'/'+name+(mobile?'-movil':'')+'.jpg',quality:94})
   const action=(key,name)=>mobile?p.tap('#bottles [data-action='+name+']',{timeout:4000}):p.keyboard.press(key)
   const aim=at=>p.evaluate(point=>{
     const {walker:w,camera:c}=crypta
     const d=c.position.clone().fromArray(point).sub(c.position)
     w.yaw=Math.atan2(d.x,d.y);w.pitch=Math.atan2(d.z,Math.hypot(d.x,d.y));w.aim()
   },at)
   await p.goto(url+'#velas')
   await p.waitForSelector('#enter',{timeout:90000})
   if(mobile)await p.tap('#enter')
   else await p.click('#enter')
   await wait(()=>crypta.state.active)
   try{
     const names=await p.evaluate(()=>{
       window.figures=crypta.bottles.items.filter(b=>b.figurine)
       return figures.map(b=>b.name)
     })
     assert.equal(new Set(names).size,9)
     for(const name of names){
       await p.evaluate(name=>{
         window.figure=figures.find(b=>b.name===name)
         const b=figure
         crypta.walker.place(['repisa',null,[1.56,b.home.y,4.96],b.home.toArray()])
       },name)
       await aim(await p.evaluate(()=>figure.home.toArray()))
       await wait(()=>figure.group.children[0].material.uniforms.pickupFocus.value===1)
       if(name==='Nori')await snap('seleccion')
       await action('e','pickup')
       await wait(()=>crypta.bottles.held===figure&&figure.group.position.distanceTo(figure.home)>.15)
       await p.waitForTimeout(540)
       assert.equal(await p.evaluate(()=>figure.group.children.length),1)
       assert.deepEqual(await p.evaluate(()=>crypta.bottles.items.filter(b=>b!==figure&&b.mode!=='home').map(b=>b.name)),[])
       if(name==='Nori'){
         await snap('mano')
         if(mobile)await action(null,'inspect')
         else await p.mouse.down({button:'right'})
         await wait(()=>crypta.bottles.inspecting)
         await p.waitForTimeout(400)
         await p.evaluate(()=>{window.before=figure.group.quaternion.clone()})
         if(mobile){
           const input=await p.context().newCDPSession(p)
           for(const [type,x,y] of [['touchStart',120,450],['touchMove',225,520],['touchEnd']])
             await input.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]})
         }else await p.mouse.move(680,405,{steps:5})
         await wait(()=>figure.group.quaternion.angleTo(before)>.15)
         await snap('giro')
         if(mobile)await action(null,'inspect')
         else await p.mouse.up({button:'right'})
       }
       if(name==='Gato'){
         await aim([.822,5.42,4.432])
         await p.waitForTimeout(450)
         await action('e','place')
         await wait(()=>figure.mode==='rest'&&!crypta.bottles.held)
         assert(await p.evaluate(()=>Math.abs(figure.group.position.y-5.42)<.01&&Math.abs(figure.group.position.z-figure.h/2-4.432)<.004))
         await snap('apoyado')
         await aim(await p.evaluate(()=>figure.group.position.toArray()))
         await wait(()=>figure.group.children[0].material.uniforms.pickupFocus.value===1)
         await action('e','pickup')
         await wait(()=>crypta.bottles.held===figure)
       }
       await action('r','return')
       assert(await p.evaluate(()=>figure.mode==='home'&&figure.group.position.equals(figure.home)&&figure.group.quaternion.equals(figure.rotation)))
       console.log(mobile?'Touch':'Desktop',name,'OK')
     }
     // Toss the last figurine down the aisle and check that the base stays attached.
     await wait(()=>figure.group.children[0].material.uniforms.pickupFocus.value===1)
     await action('e','pickup')
     await wait(()=>crypta.bottles.held===figure&&figure.group.position.distanceTo(figure.home)>.15)
     await aim([1.52,5.98,3.4])
     await p.waitForTimeout(750)
     await action('f','throw')
     await wait(()=>!crypta.bottles.held&&figure.mode==='rest')
     assert(await p.evaluate(()=>figure.group.visible&&figure.group.position.z<4.4&&figure.group.children.length===1))
     await snap('suelo')
     assert.deepEqual(errors,[])
   }catch(e){
     console.log(errors,await p.evaluate(()=>[crypta.camera.position.toArray(),document.querySelector('#interaction').innerText,
       ...figures.map(b=>[b.name,b.mode,...b.group.position.toArray()])]))
     await snap('error');throw e
   }
   await p.close()
 }
}finally{await browser.close();await server.close()}
