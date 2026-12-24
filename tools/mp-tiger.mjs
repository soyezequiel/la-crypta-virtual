import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'
import {startLab} from './mp-lab.mjs'
import {characters} from '../src/multiplayer/characters.js'

// Isolated, ephemeral accounts. The simulated owner signs its own change.
const id=[...characters.keys()].find(id=>process.argv.includes('--'+id)) || 'tigre'
const {model:name}=characters.get(id)
const prefix=id==='tigre'?'tiger':id
const server=await startLab()
const loopback=process.argv.includes('--loopback') ? ['--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns'] : []
const browser=await launchTestBrowser([...loopback,'--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
const errors=[]
async function join(owner) {
  const page=await browser.newPage({viewport:{width:1120,height:820}})
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(/Shader Error|GL_INVALID|Tigre\.|Gorila\.|Pantera\.|Avestruz\.|Oso\.|WebGLProgram/.test(m.text()))errors.push(m.text())})
  page.setDefaultTimeout(45000)
  await page.goto(server.url+'?multijugador=pruebatigre')
  await page.waitForSelector('#enter',{timeout:100000})
  await page.evaluate(([owner,name])=>{
    window.lab=crypta.multiplayer
    if(owner)lab.owner=owner
    document.querySelector('#alias').value=owner?'Visita':name
  },[owner,name])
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
  if (id!=='tigre') {
    await a.waitForFunction(()=>lab.loaded)
    assert(await a.evaluate(id=>{
      lab.owner=lab.identity.account
      return lab.admin.act('avatar',lab.owner,id)
    },id))
    await a.waitForFunction(()=>!lab.pending)
  }
  const b=await join(await a.evaluate(()=>lab.identity.account))
  await b.waitForFunction(name=>[...lab.avatars.values()][0]?.character?.body.visible && lab.game.scene.getObjectByName(name+'Avatar'),name)
  await b.evaluate(()=>{
    window.remoteBody=[...lab.avatars.values()][0].character.body
    window.jaw=remoteBody.getObjectByName('Jaw')
    window.rest=jaw.quaternion.clone()
    window.eye=remoteBody.getObjectByName('EyeL')
    window.neutral=eye.quaternion.clone()
  })
  console.log('visible',await b.evaluate(()=>[remoteBody.position.toArray(),lab.game.camera.position.toArray(),lab.game.camera.rotation.toArray()]))
  await b.waitForTimeout(600)
  await b.screenshot({path:'work/'+prefix+'-visit.png'})
  await a.keyboard.down('x')
  await b.waitForFunction(()=>[...lab.avatars.values()][0].root.crouch===1)
  await b.screenshot({path:'work/'+prefix+'-crouch.png'})
  await a.keyboard.up('x')
  await b.waitForFunction(()=>[...lab.avatars.values()][0].root.crouch===0)
  if (id!=='tigre') {
    await b.evaluate(()=>{
      lab.game.walker.place(['test',0,[7.33,5.43,4.94],[7.33,6.65,4.92]])
      lab.game.wake()
    })
    await b.waitForTimeout(700)
    await b.screenshot({path:'work/'+prefix+'-close.png'})
  }
  if(id==='pantera' || id==='avestruz' || id==='oso') {
    await b.evaluate(id=>{
      window.tip=remoteBody.getObjectByName(id==='pantera'?'Tail8':'Tail0')
      window.tailPose=tip.quaternion.clone()
    },id)
    await b.waitForFunction(()=>tip.quaternion.angleTo(tailPose)>.02)
  }
  assert.equal(await a.evaluate(name=>!!lab.game.scene.getObjectByName(name+'Avatar'),name),false)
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
  if(id==='avestruz' || id==='oso') await b.screenshot({path:'work/'+prefix+'-voz.png'})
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
  assert.equal(await b.evaluate(name=>!!lab.game.scene.getObjectByName(name+'Avatar'),name),false)
  assert.deepEqual(errors,[])
  console.log('OK · GLB, WebRTC, gaze, silence, mic off, logout')
}finally{await browser.close();await server.close()}
