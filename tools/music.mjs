import {monitorSamples} from './sample-monitor.mjs'
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'

const server=await preview({preview:{host:'127.0.0.1',port:5195,strictPort:true}})
const browser=await launchTestBrowser()
try{
  const errors=[]
  async function open(mobile=false){
    const p=await browser.newPage({viewport:mobile?{width:412,height:870}:{width:960,height:540},hasTouch:mobile})
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)})
    await monitorSamples(p,'music')
    await p.addInitScript(()=>{
      window.panners=[]
      const connect=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(target,...args){
        if(this instanceof PannerNode)panners.push(this)
        if(target===this.context.destination){
          if(!window.meter)window.meter=this.context.createAnalyser()
          connect.call(this,window.meter)
        }
        return connect.call(this,target,...args)
      }
      window.peak=()=>{
        const data=new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(data)
        return Math.max(...data.map(Math.abs))
      }
    })
    await p.goto(server.resolvedUrls.local[0])
    await p.waitForSelector('#enter',{timeout:90000})
    await p.evaluate(()=>{
      // Expose the stage and clear its original listening spot for this test.
      const {plan,layout}=crypta
      plan.apply(new Map([...plan.items.values()].filter(p=>p.event).map(p=>[p.id,p.origin])),layout.active)
      const slider=document.querySelector('#ambience')
      slider.value=0
      slider.dispatchEvent(new Event('input',{bubbles:true}))
    })
    return p
  }
  const page=await open()
  const go=async id=>{
    await page.evaluate(async id=>{crypta.go(id);await new Promise(requestAnimationFrame)},id)
  }
  const count=()=>page.evaluate(()=>samplesPlayed.length)
  const wait=ms=>page.waitForTimeout(ms)
  const use=()=>page.keyboard.press('e')
  const label=async text=>page.waitForFunction(text=>!document.querySelector('#use').hidden&&document.querySelector('#use span').textContent===text,text,{timeout:3000})
  await go(53)
  await page.mouse.click(480,270)
  await page.waitForFunction(()=>panners.some(p=>Math.abs(p.positionY.value-34.14)<.01)&&peak()>.003,null,{timeout:4000})
  assert.equal(await page.evaluate(()=>crypta.state.active),false)
  await page.click('#enter')
  await label('Detener música')
  const position=await page.evaluate(()=>{
    const stage=panners.find(p=>Math.abs(p.positionY.value-34.14)<.01)
    return [stage.positionX.value,stage.positionY.value,stage.positionZ.value]
  })
  await go(57)
  await page.waitForFunction(()=>crypta.pc.nearby())
  await use()
  await page.waitForFunction(()=>crypta.pc.video.currentTime>.75)
  await go(53)
  await label('Escuchar escenario')
  await use()
  await label('Detener música')
  assert(await page.evaluate(()=>crypta.pc.video.paused))
  await use()
  await label('Escuchar escenario')
  await wait(1100)
  assert(await page.evaluate(()=>peak()<.0001))
  console.log('Stage position, laptop priority, stop and silence OK',position)

  await go(79)
  const prior=await count()
  await use()
  await wait(3200)
  assert.equal(await count(),prior+1)
  await use();await use()
  await wait(750)
  assert.equal(await count(),prior+1)
  await go(81)
  await wait(2300)
  assert.equal(await count(),prior+2)
  assert.deepEqual(await page.evaluate(()=>samplesPlayed.slice(-2)),['obelisk','coin'])
  await go(23)
  await wait(300)
  await go(81)
  await wait(1800)
  assert.equal(await count(),prior+2)
  console.log('Single discovery per object OK')

  await go(53)
  await page.keyboard.press('n')
  await wait(7000)
  assert.equal(await count(),prior+2)
  await page.keyboard.press('Space')
  await wait(4200)
  assert.equal(await count(),prior+2)
  await page.waitForFunction(n=>samplesPlayed.length>n,prior+2,{timeout:8500})
  assert.equal(await page.evaluate(()=>samplesPlayed.at(-1)),'night')
  await wait(1700)
  assert(await page.evaluate(()=>peak()>.001))
  await page.keyboard.down('a')
  await wait(380)
  await page.keyboard.up('a')
  await wait(1550)
  assert(await page.evaluate(()=>peak()<.0001))
  console.log('Night garden, jump reset and walking fade OK')
  await page.close()

  const mobile=await open(true)
  await mobile.evaluate(()=>crypta.go(53))
  await mobile.tap('#enter')
  await mobile.waitForSelector('#use')
  await mobile.tap('#use')
  await mobile.waitForFunction(()=>panners.some(p=>Math.abs(p.positionY.value-34.14)<.01)&&peak()>.002)
  await mobile.tap('#pause')
  await mobile.tap('#settings')
  await mobile.locator('#music').fill('0')
  await mobile.waitForTimeout(1150)
  assert(await mobile.evaluate(()=>peak()<.0001))
  await mobile.tap('#reset')
  assert.equal(await mobile.inputValue('#music'),'55')
  console.log('Touch, independent mute and reset OK')
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
