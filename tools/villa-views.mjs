// Compare four paired stations and the 1480 × 900 close-up. The first six directions
// are estimated from vanishing points. 07 and 08 include the Maps pitch and heading.
import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [folder='after',...only]=process.argv.slice(2)
assert(/^[a-z0-9_-]+$/i.test(folder))
const out='work/villa30/'+folder+'/'
mkdirSync(out,{recursive:true})
const [,x,y,z,yaw,pitch,,,vertical]=JSON.parse(readFileSync('src/photo-angles.json')).find(p=>p[0]==='1365')
const photo=[x,y,z,yaw+56.336,pitch,Math.atan(Math.tan(vertical*Math.PI/360)*1480/900)*360/Math.PI]
const views={
 '01':[9.54,-14.68,2.58,30.5,-5.3,109],
 '02':[9.54,-14.68,2.58,146.33,-4,96],
 '03':[-30.78,-14.49,2.49,283,2.5,97],
 '04':[-30.78,-14.49,2.49,143,-1,94],
 '05':[125.5,-14.67,2.57,145.5,-3,99],
 '06':[125.5,-14.67,2.57,357,0,97],
 '07':[86.4,-14.78,2.48,57,48,90],
 '08':[86.4,-14.78,2.48,56,-7.89,90],
 'estate':[9.53,-14.67,2.48,236,12,90],
 '1377':[-10.6,-14.72,2.48,58,18,90],
 '1365':photo,
 'night1365':[...photo,1],
 'door':[17.708,-8.06,1.56,56.336,0,83],
 'upper':[19.88,-14.75,2.52,53.336,24,95],
 '1361':[39.84,-14.31,2.48,56,12,90],
 '1391':[-40.9,-14.6,2.48,56,12,90],
 '1385':[-30.78,-14.49,2.48,56,12,90],
 'UB':[113.5,-14.63,2.51,236,12,90],
 '1335':[104.74,-14.78,2.48,56,12,90],
 '1314':[141,-15,2.48,227,12,90],
 'tower':[-51,-14.43,2.5,322,12,90],
 '1357':[60,-14.62,2.5,56,12,90],
 'night':[-30.78,-14.49,2.49,143,-1,94,1]
}
const server=await preview({build:{outDir:'dist'},preview:{host:'127.0.0.1',port:5421,strictPort:true}})
const browser=await launchTestBrowser(['--disable-gpu-watchdog'])
try{
 const errors=[]
 const detailViews=['1365','night1365','upper','door']
 const focus=only.length>0&&only.every(key=>detailViews.includes(key))
 const page=await browser.newPage({viewport:focus?{width:1480,height:900}:{width:1536,height:720}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-670))})
 await page.routeWebSocket(/.*/,()=>{})
 await page.addInitScript(focus=>{
   localStorage.setItem('crypta.graphics.desktop',focus?'high':'balanced')
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=fn=>raf(t=>{if(!window.freeze)fn(t)})
 },focus)
 await page.goto(server.resolvedUrls.local[0])
 await page.waitForFunction(()=>window.crypta?.frames>=3||document.querySelector('#status')?.textContent.includes('No se pudo'),null,{timeout:110000})
 assert.deepEqual(errors,[])
 await page.evaluate(()=>{window.freeze=true})
 for(const [name,v] of Object.entries(views)){
   if(only.length?!only.includes(name):detailViews.includes(name))continue
   const {jpg,...metrics}=await page.evaluate(([x,y,z,heading,tilt,horizontal,dark=0])=>{
     const {camera,renderer,viewer}=crypta
     const r=Math.PI/180,yaw=(heading-56.336)*r
     camera.position.set(x,y,z)
     camera.rotation.set(Math.PI/2+tilt*r,0,-yaw,'ZXY')
     camera.fov=horizontal===90&&x===86.4 ? 90 : 2*Math.atan(Math.tan(horizontal*r*.5)/camera.aspect)/r
     viewer.u.night.value=dark
     viewer.resetView()
     let tris
     for(let i=0;i<16;i++)tris=viewer.render(1/60,i===0,i===0)
     const jpg=renderer.domElement.toDataURL('image/jpeg',.963).split(',')[1]
     return {jpg,tris,error:renderer.getContext().getError()}
   },v)
   writeFileSync(out+name+'.jpg',Buffer.from(jpg,'base64'))
   console.log(name,metrics)
   assert.equal(metrics.error,0)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
