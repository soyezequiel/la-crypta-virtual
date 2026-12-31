import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'
import {startLab} from './mp-lab.mjs'

const server=await startLab(0)
const browser=await launchTestBrowser(['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
try {
  const page=await browser.newPage({viewport:{width:1280,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    localStorage.setItem('crypta.graphics.desktop','performance')
    const media=navigator.mediaDevices
    const open=media.getUserMedia.bind(media)
    window.inputs=[]
    media.getUserMedia=async constraints=>{
      window.constraints=constraints.audio
      const stream=await open(constraints)
      inputs.push(stream.getAudioTracks()[0])
      return stream
    }
  })
  await page.goto(server.url+'?multijugador=microphone')
  const settings=async()=>{
    await page.waitForSelector('#join',{timeout:100000})
    await page.click('#settings')
    await page.click('#microphone summary')
  }
  const gain=value=>page.locator('#micGain').fill(String(value))
  const signal=()=>page.waitForFunction(()=>+micMeter.getAttribute('aria-valuenow')>-55)
  await settings()
  assert.equal(await page.evaluate(()=>inputs.length),0)
  await page.click('#micTest')
  await signal()
  assert(await page.evaluate(()=>micSource.textContent.includes(inputs[0].label)&&!constraints.autoGainControl))
  await page.screenshot({path:'work/mic-desktop.png'})
  await page.evaluate(()=>{inputs[0].enabled=false})
  await page.waitForFunction(()=>micHint.textContent.includes('Sin señal'))
  await page.evaluate(()=>{inputs[0].enabled=true})
  await gain(0)
  await page.waitForFunction(()=>micHint.textContent.includes('cero')&&micPeak.textContent==='— dB')
  await gain(150)
  await signal()
  await page.waitForFunction(()=>micDevice.options.length>1)
  const [id]=await page.selectOption('#micDevice',{index:1})
  await page.waitForFunction(()=>inputs.length===2&&micTest.textContent==='Detener prueba')
  assert(await page.evaluate(id=>constraints.deviceId.exact===id&&inputs[0].readyState==='ended',id))
  await page.keyboard.press('Escape')
  assert(await page.evaluate(()=>inputs.every(t=>t.readyState==='ended')))
  console.log('Prueba privada, señal, ganancia, cambio de entrada y cierre OK')

  await page.setViewportSize({width:360,height:640})
  await page.reload()
  await settings()
  await page.waitForFunction(id=>micDevice.value===id,id)
  assert.equal(await page.inputValue('#micGain'),'150')
  await page.evaluate(()=>{
    const media=navigator.mediaDevices
    window.original=media.getUserMedia
    media.getUserMedia=async()=>{throw new DOMException('','NotAllowedError')}
  })
  await page.click('#micTest')
  await page.waitForFunction(()=>micHint.textContent.includes('permisos'))
  await page.screenshot({path:'work/mic-mobile.png'})
  assert(await page.evaluate(()=>prefs.scrollWidth===prefs.clientWidth))
  await page.evaluate(async()=>{
    const media=navigator.mediaDevices
    media.getUserMedia=()=>new Promise(resolve=>window.finish=resolve)
    const pending=micTest.onclick()
    micTest.click()
    finish(await original({audio:true}))
    await pending
    media.getUserMedia=original
  })
  assert(await page.evaluate(()=>inputs[0].readyState==='ended'))
  await page.evaluate(async()=>{
    const media=navigator.mediaDevices
    media.getUserMedia=async()=>{throw new DOMException('','OverconstrainedError')}
    await micTest.onclick()
    media.getUserMedia=original
  })
  assert.match(await page.textContent('#micHint'),/elegí otra/)
  // In private contexts the browser may rotate device IDs across reloads.
  await page.selectOption('#micDevice','')
  await page.click('#micTest')
  await signal()
  await page.click('#join')
  assert(await page.evaluate(()=>inputs.at(-1).readyState==='ended'))
  const beforeJoin=await page.evaluate(()=>inputs.length)
  await page.click('#simulate')
  await page.waitForFunction(()=>crypta.state.active)
  await page.waitForSelector('#voice-action.invite')
  assert.equal(await page.inputValue('#voice'),'off')
  assert.equal(await page.evaluate(()=>inputs.length),beforeJoin)
  await page.keyboard.press('v')
  await page.waitForFunction(()=>crypta.multiplayer.voice.track?.enabled)
  assert.equal(await page.inputValue('#voice'),'open')
  assert.equal(await page.getAttribute('#voice-action','aria-pressed'),'true')
  assert(!await page.isVisible('#voice-action.invite'))
  const start=await page.evaluate(()=>{
    const {sound,table}=crypta
    window.dispatchEvent(new Event('blur'))
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
    table.shoot({x:3.565,y:5.336},1)
    return {clock:sound.audio.ctx.currentTime,x:table.balls[0].x}
  })
  await page.waitForFunction(({clock,x})=>crypta.sound.audio.ctx.currentTime>clock+.35&&
    crypta.table.balls[0].x!==x,start,{polling:50,timeout:4000})
  assert(await page.evaluate(()=>crypta.state.active&&crypta.multiplayer.voice.track.enabled&&
    crypta.sound.audio.ctx.state==='running'&&document.querySelector('#menu').hidden))
  await page.evaluate(()=>{
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.keyboard.press('v')
  assert.equal(await page.inputValue('#voice'),'muted')
  assert(await page.evaluate(()=>!crypta.multiplayer.voice.track&&inputs.at(-1).readyState==='ended'))
  await page.evaluate(()=>localStorage.setItem('crypta.audio.microphone',JSON.stringify({mode:'open',gain:150})))
  await page.reload()
  await page.waitForFunction(()=>window.crypta?.multiplayer?.identity&&document.querySelector('#voice')?.value==='off',null,{timeout:90000})
  assert.equal(await page.evaluate(()=>inputs.length),0)
  await page.click('#enter')
  await page.click('#talk button:first-child')
  await page.waitForFunction(()=>crypta.multiplayer.voice.track?.enabled)
  await page.keyboard.press('v')
  await page.keyboard.press('v')
  await page.waitForFunction(()=>crypta.multiplayer.voice.track?.enabled)
  assert(await page.evaluate(()=>inputs.at(-2).readyState==='ended'&&inputs.at(-1).readyState==='live'))
  await page.evaluate(()=>document.querySelector('#pause').click())
  await page.click('#join')
  await page.keyboard.press('v')
  assert.equal(await page.inputValue('#voice'),'muted')
  assert(await page.evaluate(()=>!crypta.multiplayer.voice.track&&inputs.every(t=>t.readyState==='ended')))
  await page.click('#mic-toggle')
  assert.equal(await page.inputValue('#voice'),'open')
  await page.click('#voice-options')
  await page.keyboard.press('Escape')
  assert(await page.isVisible('#mic-toggle'))
  await page.click('#voice-options')
  await page.click('#voice ~ button')
  assert.equal(await page.inputValue('#micMode'),'open')
  await page.click('#micTest')
  await signal()
  assert(await page.evaluate(()=>!crypta.multiplayer.voice.track.enabled&&inputs.at(-1).enabled))
  await page.screenshot({path:'work/mic-session.png'})
  await page.keyboard.press('Escape')
  await page.click('#enter')
  await page.waitForFunction(()=>crypta.multiplayer.voice.track.enabled)
  // Sample the actual WebRTC track after the slider, independently of the UI meter.
  await page.waitForFunction(()=>crypta.multiplayer.voice.local.level()>.1)
  await page.evaluate(()=>{
    micGain.value=0
    micGain.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await page.waitForTimeout(250)
  for (let i=0;i<10;i++) {
    assert.equal(await page.evaluate(()=>crypta.multiplayer.voice.local.level()),0)
    await page.waitForTimeout(80)
  }
  await page.evaluate(()=>{
    micGain.value=100
    micGain.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await page.waitForFunction(()=>crypta.multiplayer.voice.local.level()>.1)
  await page.evaluate(()=>inputs.at(-1).dispatchEvent(new Event('ended')))
  assert(await page.evaluate(()=>!crypta.multiplayer.voice.track&&voice.value==='off'&&micHint.textContent.includes('desconectó')))
  await page.evaluate(()=>crypta.multiplayer.logout())
  assert(await page.evaluate(()=>inputs.every(t=>t.readyState==='ended')))
  assert.deepEqual(errors,[])
  console.log('Preferencias, permisos, cancelación, prueba con voz abierta y desconexión OK')
} finally {
  await browser.close()
  await server.close()
}
