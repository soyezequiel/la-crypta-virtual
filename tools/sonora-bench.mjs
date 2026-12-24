import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const runs=[]
const release=process.argv.includes('--release')
for(const mobile of [false,true]){
 for(let pass=1;pass<=(release?1:3);pass++){
  for(const version of release?['after']:(pass%2?['before','after']:['after','before'])){
   const server=await preview({build:{outDir:version==='before'?'work/sonora/baseline/dist':'dist'},preview:{host:'127.0.0.1',port:0}})
   const browser=await launchTestBrowser()
   try{
    const page=await browser.newPage(mobile?{viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2}:{viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.routeWebSocket('wss://**/*',()=>{})
    const client=await page.context().newCDPSession(page)
    const processClient=await browser.newBrowserCDPSession()
    const cpu=async()=> (await processClient.send('SystemInfo.getProcessInfo')).processInfo.reduce((n,p)=>n+p.cpuTime,0)
    await client.send('Performance.enable')
    const perf=async()=>Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]))
    await page.addInitScript(()=>{
      window.audioBuffers=[]
      const decode=BaseAudioContext.prototype.decodeAudioData
      BaseAudioContext.prototype.decodeAudioData=function(...args){
        const start=performance.now()
        return decode.apply(this,args).then(b=>{
          audioBuffers.push([b.duration,b.numberOfChannels*b.length*4,performance.now()-start])
          return b
        })
      }
    })
    const init=performance.now()
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForSelector('#enter',{timeout:90000})
    const menu=performance.now()-init
    if(mobile)await page.tap('#enter')
    else await page.click('#enter')
    await page.waitForFunction(()=>crypta.state.active&&audioBuffers.length>=2)
    await page.waitForTimeout(480)
    const activated=await page.evaluate(()=>audioBuffers.slice())
    for(const id of [23,4,12,72]){
      await page.evaluate(async id=>{crypta.go(id);await new Promise(requestAnimationFrame)},id)
      await page.waitForFunction(()=>crypta.viewer.settled)
      const start=await page.evaluate(()=>crypta.frames)
      await page.waitForTimeout(320)
      assert.equal(await page.evaluate(()=>crypta.frames),start)
    }
    const t0=await cpu(),a=await perf()
    const times=await page.evaluate(async()=>{
      const {walker,go}=crypta
      const frame=()=>new Promise(requestAnimationFrame)
      const times=[],tick=walker.tick
      walker.tick=function(){tick.call(this,1/60)}
      for(const id of [23,4,23,4,23,4]){
        go(id);walker.keys.add('KeyW')
        let last=await frame()
        for(let i=0;i<100;i++){
          if(i===50)walker.jump()
          walker.look(Math.sin(i*.1)*10,0)
          const t=await frame()
          if(i>=10)times.push(t-last)
          last=t
        }
      }
      walker.stop()
      return times.sort((a,b)=>a-b)
    })
    const b=await perf(),elapsed=b.Timestamp-a.Timestamp
    const processCPU=100*((await cpu())-t0)/elapsed
    const data=await page.evaluate(()=>({resources:performance.getEntriesByType('resource').filter(r=>r.name.includes('.mp3')).map(r=>r.encodedBodySize),pcm:audioBuffers.reduce((s,x)=>s+x[1],0)}))
    const report={version,mobile,pass,menu,activated,frames:times.length,fps:1000*times.length/times.reduce((s,x)=>s+x,0),p95:times[Math.floor(times.length*.95)],elapsed,processCPU,main:100*(b.TaskDuration-a.TaskDuration)/elapsed,heap:b.JSHeapUsedSize,...data}
    assert.deepEqual(errors,[])
    console.log(JSON.stringify(report))
    runs.push(report)
    writeFileSync(release?'work/sonora/release.json':'work/sonora/benchmark.json',JSON.stringify(runs,null,2))
   }finally{await browser.close();await server.close()}
  }
 }
}