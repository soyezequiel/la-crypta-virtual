import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {startLab} from './mp-lab.mjs'

// Isolated, ephemeral accounts. Select the test owner only in the receiving tab.
const server=await startLab()
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
async function join(owner) {
  const page=await browser.newPage({viewport:{width:1120,height:820}})
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(/Shader Error|GL_INVALID|Tigre\.|WebGLProgram/.test(m.text()))errors.push(m.text())})
  page.setDefaultTimeout(45000)
  await page.goto(server.url+'?multijugador=pruebatigre')
  await page.waitForSelector('#enter',{timeout:100000})
  await page.evaluate(owner=>{
    window.lab=crypta.multiplayer
    if(owner)lab.owner=owner
    document.querySelector('#alias').value=owner?'Visita':'Tigre'
  },owner)
  await page.click('#join')
  await page.click('#simulate')
  await page.waitForFunction(()=>lab.identity&&lab.game.state.active)
  console.log('joined',!!owner)
  await page.evaluate(owner=>{
    const pos=owner?[7.33,4.55,4.94]:[7.33,6.65,4.94]
    lab.game.walker.place(['test',0,pos,[7.33,owner?6.65:4.55,owner?4.26:4.92]])
    lab.game.wake()
  },owner)
  return page
}
try{
  const a=await join()
  const b=await join(await a.evaluate(()=>lab.identity.account))
  await b.waitForFunction(()=>[...lab.avatars.values()][0]?.character?.body.visible)
  await b.evaluate(()=>{
    window.tiger=[...lab.avatars.values()][0].character.body
    window.jaw=tiger.getObjectByName('Jaw')
    window.rest=jaw.quaternion.clone()
    window.eye=tiger.getObjectByName('EyeL')
    window.neutral=eye.quaternion.clone()
  })
  console.log('visible',await b.evaluate(()=>[tiger.position.toArray(),lab.game.camera.position.toArray(),lab.game.camera.rotation.toArray()]))
  await b.waitForTimeout(600)
  await b.screenshot({path:'work/tiger-visit.png'})
  assert.equal(await a.evaluate(()=>!!lab.game.scene.getObjectByName('TigreAvatar')),false)
  await a.evaluate(async()=>{
    const context=new AudioContext()
    await context.resume()
    const dest=context.createMediaStreamDestination(),osc=context.createOscillator()
    window.tone=context.createGain()
    tone.gain.value=.13
    osc.frequency.value=320
    osc.connect(tone).connect(dest)
    osc.start()
    navigator.mediaDevices.getUserMedia=async()=>dest.stream.clone()
    const mode=document.querySelector('#voice')
    mode.value='open'
    await mode.onchange()
  })
  await b.waitForFunction(()=>jaw.quaternion.angleTo(rest)>.08)
  console.log('voice',await b.evaluate(()=>[jaw.quaternion.angleTo(rest),eye.quaternion.angleTo(neutral)]))
  await b.waitForFunction(()=>eye.quaternion.angleTo(neutral)>.01)
  await a.evaluate(()=>tone.gain.value=0)
  await b.waitForFunction(()=>jaw.quaternion.angleTo(rest)<.008)
  console.log('quiet')
  await a.evaluate(()=>tone.gain.value=.13)
  await b.waitForFunction(()=>jaw.quaternion.angleTo(rest)>.08)
  await a.evaluate(()=>{const mode=document.querySelector('#voice');mode.value='off';mode.onchange()})
  await b.waitForFunction(()=>jaw.quaternion.angleTo(rest)<.008)
  await a.evaluate(async()=>{
    const mode=document.querySelector('#voice')
    mode.value='push'
    await mode.onchange()
  })
  await a.keyboard.down('v')
  await b.waitForFunction(()=>jaw.quaternion.angleTo(rest)>.08)
  await a.keyboard.up('v')
  await b.waitForFunction(()=>jaw.quaternion.angleTo(rest)<.008)
  console.log('push to talk')
  await b.evaluate(()=>lab.logout())
  assert.equal(await b.evaluate(()=>!!lab.game.scene.getObjectByName('TigreAvatar')),false)
  assert.deepEqual(errors,[])
  console.log('OK · GLB, WebRTC, gaze, silence, mic off, logout')
}finally{await browser.close();await server.close()}
