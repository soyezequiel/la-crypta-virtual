// With both static clients running on the documented loopback ports.
// No live signer, relays, media servers or analytics are used.
import assert from 'node:assert/strict'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {launchTestBrowser} from './test-browser.mjs'

const CASA='http://127.0.0.1:35187', SKY='http://127.0.0.1:35175'
const mode=process.argv[2]||'signed'
const mobile=mode==='touch'
const guest=mobile||mode==='guest'
const browser=await launchTestBrowser(['--disable-background-networking','--mute-audio'])
const ctx=await browser.newContext({
  viewport:mobile?{width:844,height:390}:{width:1280,height:780},
  isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',locale:'es-AR',
  reducedMotion:mobile?'reduce':'no-preference'
})
const errors=[], trips=[]
const p=await ctx.newPage()
p.setDefaultTimeout(40000)
p.on('pageerror', e=>{errors.push(e.message); console.error('Page error',e.message)})
p.on('framenavigated', f=>{
  if(f===p.mainFrame()) {
    const u=new URL(f.url())
    if (u.hash) trips.push(u.hash)
    console.log('Navigation',u.origin,u.pathname,!!u.hash)
  }
})
const snap=async name=>{
  if(process.env.PORTAL_SHOTS) await p.screenshot({path:process.env.PORTAL_SHOTS+'/'+mode+'-'+name+'.png',timeout:12000})
}
const click=sel=>mobile?p.tap(sel):p.click(sel)
const wait=fn=>p.waitForFunction(fn,null,{timeout:100000})
try {
  const later=p.getByRole('button',{name:/^(Más tarde|Later)$/})
  await p.addLocatorHandler(later,()=>later.click())
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url())
    if ([SKY,CASA].includes(url.origin) || ['data:','blob:'].includes(url.protocol)) return route.continue()
    return route.abort('blockedbyclient')
  })
  const secret=generateSecretKey(), pubkey=getPublicKey(secret), other=getPublicKey(generateSecretKey())
  const profile=finalizeEvent({kind:0,content:JSON.stringify({name:'Valen',display_name:'Valen de prueba'}),
    tags:[],created_at:Math.floor(Date.now()/1000)-5},secret)
  let active=pubkey, grants=0, refuse=mode==='refused'
  await ctx.exposeBinding('__portalPublic',()=>active)
  await ctx.exposeBinding('__portalGrant',({frame},ev)=>{
    if (new URL(frame.url()).origin!==CASA || ev.kind!==28741 || active!==pubkey) throw Error('Unsupported test signature')
    grants++
    return finalizeEvent(ev,secret)
  })
  await ctx.addInitScript(({SKY,CASA})=>{
    if (![SKY,CASA].includes(location.origin)) return
    if (location.origin===SKY) {
      localStorage.setItem('obelisk-sky/prefs',JSON.stringify({shareMotion:false,sound:false}))
      localStorage.setItem('obelisk-sky/controls-seen','1')
    }
    window.nostr={getPublicKey:()=>window.__portalPublic(),signEvent:e=>window.__portalGrant(e)}
  },{SKY,CASA})
  await ctx.routeWebSocket(/.*/,ws=>{
    ws.onMessage(raw=>{
      const [type,id,...filters]=JSON.parse(String(raw))
      if(type==='REQ'){
        if(refuse && filters.some(f=>f.kinds?.includes(39000))) {
          ws.send(JSON.stringify(['CLOSED',id,'restricted: not admitted']))
          return
        }
        if(filters.some(f=>f.kinds?.includes(0)&&f.authors?.includes(pubkey))) ws.send(JSON.stringify(['EVENT',id,profile]))
        ws.send(JSON.stringify(['EOSE',id]))
      } else if(type==='EVENT') ws.send(JSON.stringify(['OK',id.id,true,'']))
    })
  })
  const houseReady=async()=>{
    await wait(()=>window.crypta?.frames>1&&document.body.classList.contains('ready'))
    assert.equal(p.url(),CASA+'/')
  }
  async function selectObelisk() {
    await click('#places')
    const place=p.locator('#rooms button').filter({hasText:'Obelisco de mesa'})
    await (mobile?place.tap():place.click())
    await p.waitForSelector('#sky-portal')
    await wait(()=>crypta.monument.nearby())
    assert.equal(await p.innerText('#name'),'Obelisco de mesa')
    await snap('1-comedor')
  }
  async function requestTrip(keyboard,accept){
    const prompt=p.waitForEvent('dialog',{timeout:5000})
    const action=keyboard?p.keyboard.press('p'):click('#sky-portal')
    const dialog=await prompt
    await (accept?dialog.accept():dialog.dismiss())
    await action
    assert.equal(dialog.type(),'confirm')
    assert.match(dialog.message(),/salir de La Crypta.*Obelisk Sky/)
  }
  async function toSky(keyboard=false){
    await requestTrip(keyboard,false)
    assert.equal(p.url(),CASA+'/')
    assert.equal(await p.locator('#sky-crossing').count(),0)
    assert.ok(await p.isVisible('#sky-portal'))
    await requestTrip(keyboard,true)
    await p.waitForURL(SKY+'/app/**',{timeout:60000})
    await wait(()=>window.__sky&&!document.querySelector('#app').classList.contains('booting'))
    assert.equal(p.url(),SKY+'/app/')
  }
  async function yard(){
    await wait(()=>window.__sky?.controller()&&!document.querySelector('.crypta-portal[open]'))
    await wait(()=>!__sky.world().cam.inIntro)
    await p.waitForTimeout(1400)
    const position=await p.evaluate(()=>{
      const w=__sky.world(),s=w.landmarkSlot('lacrypta'), c=__sky.controller()
      return {error:Math.hypot(s.yard.x-c.pos.x,s.yard.z-c.pos.z),walkable:w.navGrid().isWalkable(s.yard),
        access:document.querySelector('#relay-btn').dataset.state,loggedIn:!!__sky.session().current}
    })
    console.log('Sky courtyard',position)
    await snap('3-patio')
    assert.ok(position.error<0.65)
    assert.equal(position.loggedIn,!guest)
    assert.equal(position.access,guest?'logged-out':refuse?'refused':'open')
    if(!guest) {
      await p.waitForFunction(pk=>__sky.world().profiles.get(pk)?.name==='Valen de prueba',pubkey)
      assert.ok(await p.evaluate(pk=>__sky.session().current.pubkey===pk,pubkey))
    }
  }
  async function returnHome() {
    // Click the actual facade through the player's camera.
    const pt=await p.evaluate(()=>{
      const w=__sky.world(), s=w.landmarkSlot('lacrypta')
      const point=w.camera.position.clone().set(s.door.x,1.35,s.door.z).project(w.camera)
      return [innerWidth*(1+point.x)/2,innerHeight*(1-point.y)/2]
    })
    console.log('Facade at',pt)
    if(mobile)await p.touchscreen.tap(...pt)
    else await p.mouse.click(...pt)
    await p.waitForSelector('#crypta-portal',{timeout:5000})
    assert.equal(await p.locator('#card a[href="https://lacrypta.ar"]').getAttribute('target'),'_blank')
    await snap('4-ficha')
    await click('#crypta-portal')
    await p.waitForURL(CASA+'/**',{timeout:60000})
    await houseReady()
    await p.waitForTimeout(480)
    if(active===pubkey) await snap('5-regreso')
    assert.equal(await p.innerText('#name'),'Obelisco de mesa')
    await wait(()=>crypta.monument.nearby())
    console.log('Home at table, controls available')
  }
  await p.goto(CASA+'/',{waitUntil:'domcontentloaded'})
  await houseReady()
  let original
  if(!guest) {
    await click('#join')
    await click('#extension')
    await wait(()=>crypta.multiplayer.identity && crypta.multiplayer.profile.name==='Valen de prueba')
    original=await p.evaluate(()=>crypta.multiplayer.identity.session)
    await p.evaluate(()=>document.exitPointerLock())
    await p.waitForSelector('#menu')
    console.log('Local NIP-07 visit authorized')
  }
  await selectObelisk()
  await toSky()
  await p.waitForSelector('.crypta-portal[open]')
  await snap('2-acceso')
  if (guest) await click('.crypta-portal button:nth-of-type(2)')
  else {
    await click('.crypta-portal .primary')
    const ext=p.locator('button.nui-method-button').filter({hasText:'NIP-07'}).first()
    await ext.click({timeout:18000})
  }
  await yard()
  await returnHome()
  if (!guest) {
    await wait(()=>crypta.multiplayer.profile?.name==='Valen de prueba')
    assert.ok(await p.evaluate(([pk,session])=>crypta.multiplayer.identity.account===pk&&crypta.multiplayer.identity.session===session,[pubkey,original]))
    assert.equal(grants,1)
    console.log('Same Nostr profile and original visit, no new grant')
    if (mode==='signed') {
      await toSky(true)
      await yard()
      active=other
      await returnHome()
      assert.equal(await p.innerText('#join'),'Elegir cuenta Nostr')
      assert.ok(await p.evaluate(()=>!crypta.multiplayer.identity&&!!localStorage.getItem(crypta.multiplayer.topic+':visit')))
      console.log('Changed extension account, no automatic presence, saved visit preserved')
    }
  }
  assert.equal(ctx.pages().length,1)
  assert.deepEqual(trips,Array(mode==='signed'?2:1).fill(['#portal=1&from=lacrypta&spawn=lacrypta','#portal=1&from=obelisk-sky&spawn=obelisco']).flat())
  assert.deepEqual(errors,[])
  console.log('Round trip passed:',mode)
} catch(e) {
  await snap('failure').catch(()=>{})
  console.log('Visible UI:',await p.locator('body').innerText({timeout:1500}).then(t=>t.slice(0,550)).catch(()=>'unavailable'))
  throw e
} finally {await browser.close()}
