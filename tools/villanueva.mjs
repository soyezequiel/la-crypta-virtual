import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import {PerspectiveCamera} from 'three'
import {Walker} from '../src/walk.js'
import {Doors} from '../src/doors.js'
import {pickupFootprint,roadCones,streetWalk,parking,streetTrees,lights,poles,binX,binY} from '../src/street-layout.js'

const read=name=>readFileSync('public/'+name)
const fleet=read('fleet.bin')
const street=streetWalk(JSON.parse(fleet.subarray(4,4+fleet.readUInt32LE())))
const doors=new Doors([],JSON.parse(read('house.json')).openings,read('sight.bin'))
const walker=new Walker(new PerspectiveCamera(),read('walk.bin'),doors,read('clearance.bin'))
walker.street=street
for(const [x,y] of [...parking,...roadCones,...streetTrees,...poles.map(x=>[x,-7.125]),...lights.map(x=>[x-.6,-20.36]),
 [141,-20.61],[-18.36,-19.19],[-25.36,-8.85],pickupFootprint,[binX,binY],[-61,-15],[146,-13],[5,-23],[95,-6]])assert.equal(walker.height(x,y,10),null,[x,y].join())
for(let i=0;i<300;i++)street.traffic(i*.15,{x:23.05,y:-14.2},1/60)
assert(Math.abs(street.car-18.70)<1e-6)
assert.equal(walker.height(18.7,-14.2,8),null)
for(let i=0;i<1200;i++)street.traffic(null,{x:23.05,y:-12},1/60)
assert.equal(street.car,null)
assert.equal(walker.height(20,-14.2,8),8)
assert.equal(walker.headroom(20,-14.2,8),2)

// Identical route in Node and in the packed WebGL world (including furniture).
function route({walker:w,doors}){
  const p=w.camera.position
  const gate=doors.list.find(d=>d.parts[0].id==='streetL')
  let steps=0,distance=0
  function check(condition,msg){if(!condition)throw Error(msg+' at '+p.toArray())}
  function travel(x,y,blocked=false){
    const d=Math.hypot(x-p.x,y-p.y)
    w.stop()
    w.keys.add('KeyW')
    w.yaw=Math.atan2(x-p.x,y-p.y)
    for(let i=0;i<Math.ceil(d*60/1.78+5);i++){
      w.tick(1/60)
      steps++
    }
    w.stop()
    if(blocked)check(p.y> -5.78,'closed gate')
    else{
      check(Math.hypot(p.x-x,p.y-y)<.05,'missed '+[x,y])
      distance+=d
    }
  }
  gate.open=gate.twin.open=false
  doors.step(1,{x:9,y:8,z:1.56})
  w.place(['garage',null,[1.74,-3.98,1.56],[1.74,-8,1.56]])
  travel(1.74,-7.78,true)
  travel(1.74,-3.98)
  gate.open=gate.twin.open=true
  doors.step(1,p)
  check(gate.t===1,'gate did not open')
  travel(1.74,-6.52)
  travel(-17.45,-6.52)
  travel(-17.45,-21.98)
  travel(15.1,-21.98)
  travel(15.1,-6.52)
  for(const y of [-6.52,-14,-21.98])for(const x of [-18.1,20.1])check(w.height(x,y,10)===null,'street boundary')
  travel(1.74,-6.52)
  travel(1.74,-3.98)
  gate.open=gate.twin.open=false
  doors.step(1,p)
  check(gate.t===0,'gate failed to close')
  return {steps,metres:distance,end:p.toArray()}
}
console.log('Walk',route({walker,doors}))
if(!process.argv.includes('--browser'))process.exit(0)

const server=await preview({build:{outDir:'dist'},preview:{host:'127.0.0.1',port:5414,strictPort:true}})
const browser=await launchTestBrowser(['--disable-gpu-watchdog'])
const out='work/villa30/qa/'
mkdirSync(out,{recursive:true})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  await page.routeWebSocket(/.*/,()=>{})
  await page.addInitScript(()=>{
    localStorage.setItem('crypta.graphics.desktop','balanced')
    const raf=requestAnimationFrame.bind(window)
    window.requestAnimationFrame=fn=>raf(t=>{if(!window.freeze)fn(t)})
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(()=>window.crypta?.frames>=3,null,{timeout:100000})
  await page.evaluate(()=>{window.freeze=true})
  console.log('Browser',await page.evaluate('('+route.toString()+')(window.crypta)'))
  const shots={
    zabala:[-38,-14.2,2.31,-79,-15,7],garcia:[130,-14,2.32,151,-16,3.3],
    ochava:[140,-13,2.2,137,-23,4],ub:[101,-12.91,2.42,99,-30,4.95],
    casa:[4.41,-14.21,2.24,5,-1.25,4.15],reja:[8,-14.52,2.5,12,-32,6.1],
    torres:[107,-14.28,2.4,113,-1,7],sur:[-29,-14.29,2.29,17,-14.5,3.85],
    norte:[128,-14.29,2.23,71,-15,4.65],noche:[80,-14.34,1.48,105,-16,3],
    patio:46,jardin:47,fachada:49,porton:55,vereda:70,balcon:50,inicio:89,
    esquinaZ:90,universidad:91,esquinaT:92
  }
  for(const [name,shot] of Object.entries(shots)){
    const {jpg,...metrics}=await page.evaluate(([name,shot])=>{
      const {camera,viewer,renderer,go}=crypta
      if(typeof shot==='number')go(shot)
      else{
        camera.position.fromArray(shot)
        camera.lookAt(...shot.slice(3))
      }
      viewer.u.night.value=Number(name==='noche')
      camera.fov=65
      camera.updateProjectionMatrix()
      let tris
      for(let i=0;i<12;i++)tris=viewer.render(1/60,i===0,i===0)
      const jpg=renderer.domElement.toDataURL('image/jpeg',.93).split(',')[1]
      return {jpg,tris,error:renderer.getContext().getError()}
    },[name,shot])
    writeFileSync(out+name+'.jpg',Buffer.from(jpg,'base64'))
    console.log(name,metrics)
    assert.equal(metrics.error,0)
  }
  // Block on one pixel to include GPU completion. These timings are not FPS.
  console.log('balanced, 1280x720, ms',await page.evaluate(()=>{
    const {camera,viewer,renderer}=crypta,gl=renderer.getContext()
    const pixel=new Uint8Array(4),result=[]
    for(const [x,y,dx] of [[123,-14.45,-1],[-40,-14.5,1],[134,-14.4,1],[6,-14.41,0]]){
      camera.position.set(x,y,1.56)
      camera.lookAt(x+dx*20,dx?y:0,dx?2.66:4.11)
      const times=[]
      let tris
      for(let i=0;i<44;i++){
        camera.position.x+=.013
        const start=performance.now()
        tris=viewer.render(1/60,i===0,true)
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        if(i>=12)times.push(performance.now()-start)
      }
      times.sort((a,b)=>a-b)
      result.push([x,tris,+times[16].toFixed(2),+times[30].toFixed(2)])
    }
    return result
  }))
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
