import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const server=await preview({preview:{host:'127.0.0.1',port:5211}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 for(const mobile of [false,true]){
  const errors=[]
  const viewport=mobile?{width:390,height:844}:{width:1280,height:900}
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'&&!/ERR_NAME_NOT_RESOLVED/.test(m.text())){errors.push(m.text());console.log(m.text().slice(0,600))}})
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(server.resolvedUrls.local[0]))errors.push(r.url())})
  await page.goto(server.resolvedUrls.local[0]+'#chimenea')
  await page.waitForFunction(()=>window.crypta?.frames>2,null,{timeout:90000})
  const names=['Chimenea','Kodak Ektar H35N','Burn the Fiat','Guardachispas','Baño de cortesía','Stickers del baño','Cristalero']
  const files=['chimenea','ektar','vela','guardachispas','cortesia','stickers','cristalero']
  for(const [i,name] of names.entries()){
    if(i)await page.click('#next')
    assert.equal(await page.textContent('#name'),name)
    await page.waitForFunction(()=>crypta.viewer.settled,null,{timeout:60000})
    if(!i)assert.ok(await page.evaluate(()=>Math.abs(crypta.camera.position.y-5.628)<.01))
    console.log(name,await page.evaluate(()=>[crypta.viewer.quality,...crypta.camera.position.toArray(),crypta.camera.fov]))
    assert.equal(await page.evaluate(()=>crypta.renderer.getContext().getError()),0)
    if(i===6)break
    const style=await page.addStyleTag({content:'body>*:not(canvas){visibility:hidden!important}'})
    const path=(mobile?'work/movil-':'review/piso1-')+files[i]+'.jpg'
    await page.screenshot({path,quality:95})
    await style.evaluate(node=>node.remove())
  }
  await page.click('#prev')
  if(mobile)await page.tap('#enter')
  else await page.click('#enter')
  await page.waitForFunction(()=>crypta.state.active&&!crypta.walker.exitPhoto)
  const [x,y,z]=await page.evaluate(()=>crypta.camera.position.toArray())
  console.log('Explorar',x,y,z)
  assert.ok(x>9&&x<10&&y>7&&y<8.9&&z>4.8)
  if(mobile)await page.tap('#pause')
  else await page.keyboard.press('Escape')
  await page.click('#places')
  await page.locator('#rooms button').filter({hasText:/^Chimenea/}).click()
  await page.keyboard.press('n')
  await page.waitForFunction(()=>crypta.viewer.u.night.value===1&&crypta.viewer.settled)
  if(mobile)await page.tap('#enter')
  else await page.click('#enter')
  await page.waitForFunction(()=>crypta.state.active&&!crypta.walker.exitPhoto)
  assert.ok(await page.evaluate(()=>{
    const {camera,walker}=crypta
    const {x,y,z}=camera.position
    return walker.height(x,y,walker.level)!==null&&Math.abs(walker.yaw-Math.atan2(.81-x,5.628-y))<.01&&z>4.5
  }))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close();await server.close()}
