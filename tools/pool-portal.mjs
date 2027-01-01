import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {createServer} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'

// Simulate the private PC origin. No request reaches a running Director or Sky.
const out='work/pool-portal'
mkdirSync(out,{recursive:true})
const server=await (await createServer({mode:'director',server:{host:'127.0.0.1',port:5217,strictPort:true,hmr:false},
  cacheDir:out+'/vite'})).listen()
const browser=await launchTestBrowser()
try{
  const page=await browser.newPage({viewport:{width:1024,height:720},serviceWorkers:'block'})
  const local='http://127.0.0.1:5196',key='f'.repeat(48),errors=[],trips=[]
  const snap=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:94})
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)})
  await page.routeWebSocket(/.*/,()=>{})
  await page.route('**/*',async route=>{
    const request=route.request(),u=new URL(request.url())
    if(u.origin===local){
      if(u.pathname.startsWith('/notes'))return route.fulfill({json:[]})
      if(u.pathname==='/wall/info')return route.fulfill({json:{}})
      const url=new URL(u.pathname+u.search,server.resolvedUrls.local[0])
      assert.equal(url.origin,new URL(server.resolvedUrls.local[0]).origin)
      return route.fulfill({response:await route.fetch({url:url.href,maxRedirects:0})})
    }
    if(request.isNavigationRequest()){
      trips.push({url:request.url(),headers:await request.allHeaders(),body:request.postData()})
      return route.fulfill({contentType:'text/html',body:'Viaje simulado'})
    }
    return route.fulfill({json:{}})
  })
  await page.goto(local+'/#director='+key)
  await page.waitForSelector('#enter',{timeout:60000})
  await page.click('#places')
  await page.locator('#rooms button').filter({hasText:'Obelisco de mesa'}).click()
  await page.waitForSelector('#sky-portal')
  assert.equal(page.url(),local+'/')
  const travel=async(keyboard,accept)=>{
    const pending=page.waitForEvent('dialog',{timeout:5000})
    const action=keyboard?page.keyboard.press('p'):page.click('#sky-portal')
    const dialog=await pending
    assert.equal(dialog.type(),'confirm')
    assert.match(dialog.message(),/Obelisk Sky/)
    if(accept)await dialog.accept()
    else await dialog.dismiss()
    await action
  }
  await travel(false,false)
  assert.equal(trips.length,0)
  await page.click('#enter')
  await page.waitForFunction(()=>crypta.state.active)
  const look=async(pos,target,pool=false)=>page.evaluate(([pos,target,pool])=>{
    const {walker:w,camera:c,table}=crypta
    const toWorld=a=>c.position.clone().fromArray(a).applyMatrix4(table.inverse.clone().invert())
    const aim=pool?toWorld(target):c.position.clone().fromArray(target)
    c.position.copy(pool?toWorld(pos):c.position.clone().fromArray(pos))
    const d=aim.sub(c.position)
    w.yaw=Math.atan2(d.x,d.y)
    w.pitch=Math.atan2(d.z,Math.hypot(d.x,d.y))
    w.aim()
    c.updateMatrixWorld()
  },[pos,target,pool])
  const monument=()=>look([.886,9.227,4.96],[.664,8.784,4.618])
  await monument()
  await page.waitForSelector('#sky-portal')
  await snap('111-viajar')
  await page.keyboard.press('e')
  await page.waitForFunction(()=>crypta.monument.active)
  await travel(true,false)
  assert.equal(trips.length,0)
  console.log('PC · clic y P permiten cancelar el viaje, E conserva la miniatura')

  // Play both shots from the starting rack with the reported bearings and power.
  await page.evaluate(()=>{crypta.go(89);crypta.table.aim.power=6})
  await look([5.2,5.5,4.6725],[3.152,5.471+.3252009220033647/1.955581443405703,3.885],true)
  await page.waitForSelector('#sky-portal',{state:'hidden'})
  await page.waitForSelector('#use.aiming')
  await page.waitForFunction(()=>crypta.table.aim.shot?.vx < -1.96)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>!crypta.table.moving,null,{timeout:10000})
  assert(await page.evaluate(()=>Math.abs(crypta.table.balls[0].x-2.57447)<.001))
  await look([5.2,5.5,4.6725],[2.574473820568343-.6*.2677454769711563/1.9490427186096284,6.012931997146591,3.885],true)
  await page.waitForFunction(()=>crypta.table.aim.shot?.vy>1.94)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>!crypta.table.moving,null,{timeout:10000})
  const ball=await page.evaluate(()=>crypta.table.balls[3])
  assert.deepEqual([ball.x,ball.y,ball.z],[2.352,6.189,3.629])
  await page.keyboard.down('x')
  await page.waitForFunction(()=>crypta.walker.crouch>.99)
  await look([2.58,7.14,4.0525],[2.352,6.31,3.685],true)
  await page.waitForTimeout(600)
  await snap('110-red')
  await page.keyboard.up('x')
  await page.waitForFunction(()=>crypta.walker.crouch<.01)
  console.log('Billar · tiro con E, bola retenida en la red de la esquina')
  await page.evaluate(()=>crypta.go(79))
  await monument()
  await page.waitForSelector('#sky-portal')
  await travel(true,true)
  await page.waitForURL('https://sky.obelisk.ar/app#portal=1&from=lacrypta&spawn=lacrypta',{timeout:10000})
  assert.equal(trips.length,1)
  assert.equal(trips[0].url,'https://sky.obelisk.ar/app')
  assert.equal(trips[0].body,null)
  assert.equal(trips[0].headers.referer,undefined)
  assert.equal(trips[0].headers.authorization,undefined)
  assert(!JSON.stringify(trips).includes(key))
  assert.deepEqual(errors,[])
  console.log('Portal · destino interceptado sin clave, cuerpo, referente ni anotaciones')
}finally{
  await browser.close()
  await server.close()
}
