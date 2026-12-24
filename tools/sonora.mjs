// End-to-end QA for a production folder, including an extracted portable ZIP.
import {launchTestBrowser} from './test-browser.mjs'
import {preview} from 'vite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {voiceBudget} from '../src/samples.js'
import {portals} from '../src/acoustics.js'
import {Doors} from '../src/doors.js'

const doors=new Doors([],JSON.parse(readFileSync('public/house.json')).openings)
const route=portals(doors)
const salon=doors.list.find(d=>d.parts[0].id==='salon')
assert.equal(route('hall').first.get('salon').id,'salon')
salon.open=false;doors.step(1,{x:0,y:0,z:0})
assert.equal(route('hall').first.get('salon').id,'dining')
const limit=voiceBudget(2)
let drops=0
assert(limit.add(()=>drops++,1));assert(limit.add(()=>{},6))
assert(!limit.add(()=>{},0))
assert(limit.add(()=>{},4));assert.equal(drops,1)
const cues=['effects','outdoors','machines','barrio','music','ensemble','instrument'].map(k=>JSON.parse(readFileSync('src/audio/'+k+'.json')))
const server=process.env.CRYPTA_TEST_URL?{resolvedUrls:{local:[process.env.CRYPTA_TEST_URL]},close(){}}:await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:0}})
const browser=await launchTestBrowser()
try{
 for(const mobile of [false,true]){
  const page=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:960,height:600}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.text().includes('Shader Error'))errors.push(m.text())})
  await page.routeWebSocket('wss://**/*',()=>{})
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
  await page.addInitScript(cues=>{
    const banks=cues.map(c=>Object.entries(c).flatMap(([key,v])=>v.map(([a,d])=>({key,a,d}))))
    const play=AudioBufferSourceNode.prototype.start
    window.heard=[]
    AudioBufferSourceNode.prototype.start=function(t,at,length){
      const item=banks.find(b=>Math.abs(b.at(-1).a+b.at(-1).d-this.buffer.duration)<.15)
        ?.find(x=>at>=x.a-.001&&at<x.a+x.d)
      if(item)heard.push([item.key,item.a,this.playbackRate.value,t])
      return play.apply(this,arguments)
    }
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination){
        window.meter??=this.context.createAnalyser()
        connect.call(this,window.meter)
      }
      return connect.call(this,dest,...args)
    }
  },cues)
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#enter',{timeout:90000})
  const click=sel=>mobile?page.tap(sel):page.click(sel)
  await click('#settings')
  await click('#mix summary')
  await page.locator('[data-bus=objects]').fill('22')
  await page.screenshot({path:'work/sonora/mix-'+(mobile?'touch':'desktop')+'.png'})
  assert.equal(await page.evaluate(()=>localStorage.getItem('crypta.audio.objects')),'22')
  await click('#musicalSteps')
  assert.equal(await page.evaluate(()=>localStorage.getItem('crypta.audio.musicalSteps')),'1')
  await click('#reset')
  assert(!await page.isChecked('#musicalSteps'))
  assert.equal(await page.inputValue('[data-bus=objects]'),'100')
  await click('#settings')
  await click('#enter')
  await page.waitForFunction(()=>crypta.state.active&&crypta.sound.stats.bytes>0)
  const go=async id=>{await page.evaluate(id=>crypta.go(id),id);await page.waitForTimeout(350)}
  const use=async text=>{
    await page.waitForFunction(s=>!document.querySelector('#use').hidden&&document.querySelector('#use').textContent.includes(s),text,{timeout:5000})
    if(mobile)await page.tap('#use')
    else await page.keyboard.press('e')
  }
  const heard=key=>page.waitForFunction(k=>window.heard.some(h=>h[0]===k),key,{timeout:5000})
  await go(75)
  await use('Iniciar lavarropas')
  await heard('lock');await heard('bronzeVoice')
  await heard('spin')
  assert(await page.evaluate(()=>crypta.sound.washing))
  await use('Detener lavarropas');await heard('brake')
  assert(!await page.evaluate(()=>crypta.sound.washing))
  await go(72)
  await use('Patear');await heard('kick');await heard('return')
  await heard('woodVoice')
  await go(78)
  await page.evaluate(()=>crypta.walker.jump())
  await heard('cabinet');await heard('glassVoice')
  await go(58);await use('brasas');await heard('log');await heard('spark')
  await go(4)
  await page.evaluate(()=>{crypta.table.shoot({x:3.565,y:5.336});crypta.walker.onInput?.()})
  await heard('cue');await heard('cloth')
  await page.waitForFunction(()=>!crypta.table.moving)
  const report=await page.evaluate(async()=>{
    const {sound,walker}=crypta
    const ctx=sound.audio.ctx
    const p={x:3.3,y:5.5,z:3.88}
    const wave=new Float32Array(meter.fftSize)
    let peak=0
    heard.length=0
    for(let i=0;i<24;i++){
      walker.onFootfall(2,i%2?1:-1,0)
      sound.coffee('put',p,'wood',i<12?0:1)
      await new Promise(r=>setTimeout(r,28))
      meter.getFloatTimeDomainData(wave)
      for(const s of wave)peak=Math.max(peak,Math.abs(s))
    }
    const list=k=>heard.filter(h=>h[0]===k).map(h=>h[1])
    return {steps:list('wood'),cup:list('cupWood'),stats:sound.stats,peak,rate:ctx.sampleRate}
  })
  console.log({mobile,...report})
  for(const arr of [report.steps,report.cup]){
    assert.equal(arr.length,24)
    assert(arr.every((v,i)=>!i||v!==arr[i-1]))
  }
  assert(Math.max(...report.cup.slice(0,12))<Math.min(...report.cup.slice(12)))
  assert(report.stats.peak<=report.stats.limit&&report.peak>.005&&report.peak<1)
  await page.waitForTimeout(1850)
  assert((await page.evaluate(()=>crypta.sound.stats.sources))<6)
  await page.waitForFunction(()=>crypta.viewer.settled)
  const frames=await page.evaluate(()=>crypta.frames)
  await page.waitForTimeout(350)
  assert.equal(await page.evaluate(()=>crypta.frames),frames)
  // Changing the musical step option must not retrigger every footfall.
  await page.evaluate(()=>{
    const {sound,walker}=crypta
    sound.explore(false);sound.explore(true)
    sound.setMusicalSteps(true)
    heard.length=0
    for(let i=0;i<8;i++)walker.onFootfall(2,i%2?1:-1,0)
  })
  await heard('woodVoice')
  assert.equal(await page.evaluate(()=>heard.filter(h=>h[0]==='woodVoice').length),1)
  assert.deepEqual(errors,[])
  console.log('Mix, laundry cycle, rods, cabinet, fire, variation, peak and idle OK')
  await page.close()
 }
}finally{await browser.close();await server.close()}