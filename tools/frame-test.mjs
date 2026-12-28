import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'

const server=await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:0}})
const browser=await launchTestBrowser(['--enable-webgl-developer-extensions'])
try{
  for(const mobile of [false,true]){
    const viewport=mobile?{width:390,height:844}:{width:1280,height:800}
    const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:2})
    const errors=[]
    page.on('pageerror',error=>{errors.push(error.message);console.error(error)})
    page.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
    await page.route('https://**',r=>r.abort())
    await page.addInitScript(mobile=>{
      // Use the same automatic starting preset on every test host.
      Object.defineProperty(navigator,'hardwareConcurrency',{value:8})
      Object.defineProperty(navigator,'deviceMemory',{value:8})
      const gl=WebGL2RenderingContext.prototype,read=gl.getParameter
      gl.getParameter=function(key){return key===0x9246?'Apple M2':read.call(this,key)}
      // Don't touch the user's clipboard or open WhatsApp.
      Object.defineProperty(navigator,'clipboard',{value:mobile?undefined:{writeText:async t=>{window.copied=t}}})
      if(mobile){
        const proto=WebGL2RenderingContext.prototype,ext=proto.getExtension
        proto.getExtension=function(name){
          return name==='EXT_disjoint_timer_query_webgl2'?null:ext.call(this,name)
        }
        // Skip two animation ticks per request to exercise the slow path.
        const raf=requestAnimationFrame.bind(window)
        window.requestAnimationFrame=fn=>raf(()=>raf(()=>raf(fn)))
      }
    },mobile)
    await page.goto(server.resolvedUrls.local[0]+'?prueba30=1&keep=yes#cocina')
    await page.waitForSelector('#frame-test',{timeout:90000})
    const initial=await page.evaluate(()=>crypta.viewer.quality)
    assert.equal(initial,'balanced')
    const label=mobile?'mobile':'desktop'
    console.log(label,'started')
    await page.screenshot({path:'work/fps-'+label+'-running.png',scale:'css'})
    await page.waitForSelector('#ft-copy',{timeout:60000})
    const report=await page.evaluate(()=>crypta.frameReport)
    console.log(report.text)
    await page.screenshot({path:'work/fps-'+label+'.png',scale:'css'})
    assert.equal(report.rows.length,4)
    assert.equal(await page.evaluate(()=>crypta.viewer.quality),initial)
    assert(await page.evaluate(()=>['mobile','desktop'].every(key=>!localStorage.getItem('crypta.graphics.'+key))))
    assert(report.rows.every(r=>r.count>10&&r.duration>=3900&&r.calls>0&&r.triangles>0&&r.timings.cpu.p95>0))
    if(mobile){
      assert(report.rows.every(r=>!r.gpu&&r.fps<40))
      assert(!report.replay&&report.comparison.includes('720p'))
      assert(report.baseline>12&&report.baseline<40)
      assert(report.diagnosis.includes('en pausa'))
      assert.equal(report.raw.size,report.worst.size)
      assert(report.rows.every(r=>Number(r.size.split('×')[0])>=720))
    }
    const link=new URL(await page.locator('#ft-wa').getAttribute('href'))
    console.log('URL length',link.href.length)
    assert.equal(link.origin,'https://wa.me')
    assert.equal(link.searchParams.get('text'),report.text)
    assert.equal(new URL(await page.locator('.ft-back').getAttribute('href')).search,'?keep=yes')
    assert(!report.text.includes('keep=yes'))
    await page.click('#ft-copy')
    const copied=await page.evaluate(()=>{
      const area=document.querySelector('#frame-test textarea')
      return window.copied??area.value.slice(area.selectionStart,area.selectionEnd)
    })
    assert.equal(copied,report.text)
    if(mobile){
      assert(await page.locator('#frame-test textarea').isVisible())
      await page.setViewportSize({width:320,height:568})
    }else await page.click('#frame-test summary')
    assert(await page.locator('.ft-stages tbody tr').count()>=8)
    await page.locator('.ft-stages').scrollIntoViewIfNeeded()
    await page.screenshot({path:'work/fps-'+label+'-details.png',scale:'css'})
    assert(await page.locator('#frame-test').evaluate(el=>el.scrollWidth<=el.clientWidth))
    assert.equal(await page.evaluate(()=>crypta.renderer.getContext().getError()),0)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close();await server.close()}
