import {build,preview} from 'vite'
import {chromium} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const dir='work/avatar-audit',outDir=dir+'/scene'
const check=process.argv.includes('--check')
const capture=check || process.argv.includes('--capture')
const trace=process.argv.includes('--gc')
if (!process.argv.includes('--reuse')) {
  await build({configFile:false,logLevel:'error',publicDir:false,
    build:{outDir,rolldownOptions:{input:'tools/avatar-scene.js',output:{entryFileNames:'scene.js'}}}})
  await writeFile(outDir+'/index.html','<!doctype html><script type="module" src="/scene.js"></script>')
}
const server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0}})
let browser
try {
  browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--enable-unsafe-swiftshader','--enable-precise-memory-info']})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error' && !m.text().includes('404')) errors.push(m.text())})
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(()=>window.sample)
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const cpu=async()=>(await cdp.send('Performance.getMetrics')).metrics.find(m=>m.name==='TaskDuration').value
  let collections=0
  cdp.on('Tracing.dataCollected',({value})=>{
    for(const event of value) {
      if(event.ph==='X' && (event.name==='MinorGC' || event.name==='MajorGC')) collections++
    }
  })
  const results=[]
  const info=await page.evaluate(()=>window.info)
  console.log(info)
  for(let run=0;run<(capture?1:3);run++) {
    for(const count of capture?[1]:[1,5,10,25,50]) {
      await cdp.send('HeapProfiler.collectGarbage')
      if(trace) {
        collections=0
        await cdp.send('Tracing.start',{categories:'devtools.timeline,v8',transferMode:'ReportEvents'})
      }
      const start=await cpu()
      const row=await page.evaluate(args=>sample(...args),[count,capture])
      row.cpuMs=Math.round(1000*((await cpu())-start))
      if(trace) {
        const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve))
        await cdp.send('Tracing.end')
        await done
        row.collections=collections
      }
      // Check live JS separately from transient allocations sampled during drawing.
      await cdp.send('HeapProfiler.collectGarbage')
      row.after.heapMB=Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize/1000)/1000
      if (capture) {
        const png=Buffer.from(row.png.split(',')[1],'base64')
        await writeFile(dir+'/avatars.png',png)
        if(check) assert(png.equals(await readFile('docs/avatars/baseline.png')),'PNG differs. Check renderer and image.')
        delete row.png
      }
      assert.equal(row.after.geometries,0)
      assert.equal(row.after.textures,2)
      assert.equal(row.calls,capture?info.ids.length:count*(count===10?2:1))
      console.log(JSON.stringify({run,...row}))
      results.push({run,...row})
    }
  }
  assert.deepEqual(errors,[])
  if(!capture) await writeFile(dir+'/bench.json',JSON.stringify({info,results},null,2))
} finally {
  await browser?.close()
  await server.close()
}
