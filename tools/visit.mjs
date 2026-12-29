import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'
import {resolve,sep} from 'node:path'
import {readFileSync} from 'node:fs'

// Serve the built application from disk, including in offline environments.
// No relay, wallet, account or local signature archive is contacted.
const browser=await launchTestBrowser()
const origin='http://127.0.0.1:5187'
const root=resolve('dist')
try{
  for(const mobile of [false,true]){
    const p=await browser.newPage({isMobile:mobile,hasTouch:mobile,
      viewport:mobile?{width:390,height:844}:{width:960,height:540}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
    await p.routeWebSocket('wss://**/*',()=>{})
    await p.route('**/*',async route=>{
      const u=new URL(route.request().url())
      if(u.origin!==origin||u.pathname==='/wall/info')return route.fulfill({json:{}})
      const path=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)))
      assert(path.startsWith(root+sep))
      await route.fulfill({path})
    })
    const first=JSON.parse(readFileSync('dist/house.json')).streams[0]
    if(mobile){
      // Browsers can deny persistent storage even on a secure origin.
      await p.addInitScript(()=>Object.defineProperty(window,'caches',{
        get(){throw new DOMException('Storage blocked','SecurityError')}
      }))
    }else{
      // A bad cached gzip must be discarded before the visitor retries.
      await p.goto(origin+'/house.json')
      await p.evaluate(async file=>{
        const cache=await caches.open('crypta-geometry:/')
        await cache.put(file,new Response('truncated'))
      },first)
    }
    await p.goto(origin+'/')
    if(!mobile){
      await p.waitForSelector('#retry',{timeout:90000})
      assert(await p.evaluate(async file=>!(await caches.match(file)),first))
      await p.click('#retry')
    }
    await p.waitForSelector('#enter',{timeout:90000})
    p.setDefaultTimeout(7000)
    const go=i=>p.evaluate(id=>crypta.go(id),i)
    const use=()=>mobile?p.tap('#use'):p.keyboard.press('e')
    const label=txt=>p.waitForFunction(s=>!document.querySelector('#use').hidden&&document.querySelector('#use span').textContent===s,txt)
    // No test-only camera placement. The actual first frame must be playable.
    assert.equal(await p.textContent('#name'),'Mesa de billar')
    assert.equal(await p.textContent('#floor'),'Comedor')
    await label('Tirar con la blanca')
    assert(await p.evaluate(()=>crypta.play.target()?.precise))
    const initial=await p.evaluate(()=>crypta.table.balls.map(b=>b.x))
    if(mobile)await p.tap('#use')
    else await p.click('#use')
    await p.waitForFunction(()=>crypta.table.moving)
    assert.equal(await p.evaluate(()=>crypta.state.active),false)
    await p.waitForFunction(()=>!crypta.table.moving)
    assert(await p.evaluate(xs=>crypta.table.balls.some((b,i)=>i>0&&b.x!==xs[i]),initial))
    // Start the walking-controls check with a fresh rack, at the same spot.
    await p.evaluate(()=>crypta.table.restore(crypta.multiplayer.initial.get('pool').balls))
    if(mobile){
      await p.tap('#enter')
      const input=await p.context().newCDPSession(p)
      await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:89,y:715}]})
      await label('Tirar con la blanca')
      await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }else{
      await p.keyboard.down('w')
      await label('Tirar con la blanca')
      await p.keyboard.up('w')
    }
    const positions=await p.evaluate(()=>crypta.table.balls.map(b=>b.x))
    await use()
    await p.waitForFunction(()=>crypta.table.moving)
    await p.waitForFunction(()=>!crypta.table.moving)
    assert(await p.evaluate(xs=>crypta.table.balls.some((b,i)=>i>0&&b.x!==xs[i]),positions))
    if(mobile)await p.tap('#pause')
    else await p.keyboard.press('Escape')
    await p.waitForSelector('#menu')
    await p.getByRole('button',{name:'Muro',exact:true}).click()
    await p.waitForSelector('#wall-dock .archive')
    assert.equal(await p.textContent('#name'),'Muro de firmas')
    assert(await p.locator('#wall-dock .here').evaluate(b=>b.scrollHeight<=b.clientHeight))
    for(const [name,action] of [['Metegol','Patear en el metegol'],['Fogón','Avivar las brasas'],['Billar','Tirar con la blanca']]){
      await p.getByRole('button',{name,exact:true}).click()
      await label(action)
      assert.equal(await p.evaluate(()=>crypta.state.active),false)
      if(name==='Metegol'){
        await p.click('#use')
        await p.waitForSelector('#use',{state:'hidden'})
        await label(action)
      }
    }
    if(mobile)await p.tap('#enter')
    else await p.click('#enter')
    await p.waitForFunction(()=>crypta.state.active)
    await go(3)
    if(mobile)await p.tap('#pause')
    else await p.keyboard.press('Escape')
    await p.waitForSelector('#menu')
    await p.waitForSelector('#grip-aim',{state:'hidden'})
    assert.equal(await p.textContent('#name'),'Comedor')
    if(mobile)await p.tap('#enter')
    else await p.click('#enter')
    await p.waitForFunction(()=>crypta.state.active)
    await p.evaluate(()=>crypta.walker.place(['Portón',null,[1.62,5,1.56],[1.62,3.3,1.16]]))
    await label('Abrir portón')
    await p.waitForSelector('#grip-aim')
    if(mobile)await p.touchscreen.tap(125,415)
    else await use()
    await p.waitForFunction(()=>crypta.doors.list[1].t===1)
    await use()
    await p.waitForFunction(()=>crypta.doors.list[1].t===0)
    await go(74)
    await p.waitForSelector('#coffee [data-action="grab"]')
    await p.waitForFunction(()=>crypta.cafe.pickup?.value===1)
    if(mobile){
      await p.touchscreen.tap(172,328)
      await p.waitForSelector('#reward')
      assert.equal(await p.evaluate(()=>crypta.cafe.state),'empty')
    }
    await go(59)
    await label('Apagar el neón')
    await use()
    await label('Encender el neón')
    await use()
    await label('Apagar el neón')
    await go(58)
    await label('Avivar las brasas')
    await use()
    await p.keyboard.press('n')
    await p.evaluate(()=>crypta.skyShow.zap({sats:777,payment:'abc012'}))
    await p.waitForTimeout(500)
    assert.equal(await p.evaluate(()=>crypta.skyShow.waiting),1)
    if(mobile)await p.tap('#sky-alert')
    else await p.keyboard.press('z')
    await p.waitForFunction(()=>crypta.skyShow.uniforms.meteorCount.value===1)
    assert.equal(await p.evaluate(()=>crypta.renderer.getContext().getError()),0)
    assert.deepEqual(errors,[])
    await p.close()
    console.log(mobile?'Táctil OK':'Escritorio OK')
  }
}finally{await browser.close()}
