import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {npubEncode,nprofileEncode} from 'nostr-tools/nip19'
import {startLab} from './mp-lab.mjs'

// Ephemeral Nostr identities and two in-memory relays. No real account signs.
const owner=generateSecretKey(),guest=generateSecretKey(),other=generateSecretKey()
const key=getPublicKey(guest),npub=npubEncode(key)
const server=await startLab()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
async function join(secret) {
  const page=await browser.newPage({viewport:{width:1120,height:820}})
  page.setDefaultTimeout(40000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.exposeFunction('signInLab',event=>finalizeEvent(event,secret))
  await page.goto(server.url+'?multijugador=modelos')
  await page.waitForSelector('#enter',{timeout:100000})
  await page.evaluate(([owner,key])=>{
    window.lab=crypta.multiplayer
    lab.owner=owner
    window.nostr={getPublicKey:()=>key,signEvent:window.signInLab}
    window.avatarFor=account=>{
      const peer=[...lab.mesh.peers.values()].find(p=>p.account===account)
      return lab.avatars.get(peer?.id)
    }
  },[getPublicKey(owner),getPublicKey(secret)])
  await page.click('#join')
  await page.click('#extension')
  await page.waitForFunction(()=>lab.loaded && lab.game.state.active)
  return page
}
try {
  const a=await join(owner)
  await a.evaluate(()=>document.exitPointerLock())
  await a.click('#join')
  await a.click('#open-models')
  const input=a.locator('#model-key'),save=a.locator('#model-panel [type=submit]')
  const choose=id=>a.locator('#model-options input[value="'+id+'"]').check()
  await input.fill('npub1incorrecto')
  assert(await save.isDisabled())
  await input.fill('nsec1prueba')
  assert.equal(await input.inputValue(),'')
  assert(await save.isDisabled())
  await input.fill(npub)
  await choose('tigre')
  assert(await save.isEnabled())
  await a.locator('#visit').screenshot({path:'work/models-desktop.png'})
  await a.setViewportSize({width:390,height:844})
  await a.screenshot({path:'work/models-mobile.png'})
  assert(await a.evaluate(()=>document.querySelector('#visit').scrollWidth<=document.querySelector('#visit').clientWidth))
  await a.evaluate(()=>{
    window.approve=lab.adminSigner
    lab.adminSigner=()=>({signEvent:async()=>{throw Error('Cancelada')}})
  })
  await save.click()
  await a.waitForFunction(()=>document.querySelector('#model-panel [role=status]').textContent.includes('No se pudo firmar'))
  assert.equal(await a.evaluate(k=>lab.admin.modelFor(k),key),'')
  await a.evaluate(()=>lab.adminSigner=window.approve)
  await save.click()
  await a.waitForFunction(k=>lab.admin.modelFor(k)==='tigre' && !lab.pending,key)
  assert(!await a.evaluate(k=>lab.admin.animal(k),key))
  console.log('Modelo asignado a cuenta desconectada')
  await a.setViewportSize({width:1120,height:820})
  const b=await join(guest)
  assert.equal(await b.locator('#open-models').count(),0)
  await b.waitForFunction(k=>lab.admin.modelFor(k)==='tigre',key)
  assert.equal(await b.evaluate(()=>lab.admin.act('avatar',lab.owner,'')),false)
  await a.waitForFunction(k=>avatarFor(k)?.character,key)
  const c=await join(other)
  await c.waitForFunction(k=>avatarFor(k)?.character && avatarFor(lab.owner)?.character,key)
  assert(await c.evaluate(k=>{
    const a=avatarFor(k).character.body.getObjectByName('Tigre')
    const b=avatarFor(lab.owner).character.body.getObjectByName('Tigre')
    return a.geometry===b.geometry && a.skeleton!==b.skeleton && a.material===b.material
  },key))
  console.log('Dos tigres, una geometría y dos esqueletos')
  await a.selectOption('#model-accounts',key)
  await choose('')
  await save.click()
  await c.waitForFunction(k=>avatarFor(k) && !avatarFor(k).character && !lab.admin.modelFor(k),key)
  assert(await c.evaluate(()=>!!avatarFor(lab.owner).character))
  await input.fill(nprofileEncode({pubkey:key,relays:[]}))
  await choose('tigre')
  await save.click()
  await c.waitForFunction(k=>avatarFor(k)?.character,key)
  await a.waitForFunction(()=>!lab.pending)
  await a.selectOption('#model-accounts',getPublicKey(owner))
  await choose('')
  await save.click()
  await c.waitForFunction(()=>!avatarFor(lab.owner)?.character && !lab.admin.modelFor(lab.owner))
  assert(await c.evaluate(k=>!!avatarFor(k)?.character,key))
  await choose('tigre')
  await save.click()
  await c.waitForFunction(()=>!!avatarFor(lab.owner)?.character)
  await a.waitForFunction(()=>!lab.pending)
  await a.click('#model-back')
  assert(await a.locator('#members').isVisible())
  await a.evaluate(()=>lab.logout())
  await a.waitForFunction(()=>!document.querySelector('#open-models'))
  await c.close()
  await b.close()
  const fresh=await join(other)
  await fresh.waitForFunction(k=>lab.admin.modelFor(k)==='tigre',key)
  assert.deepEqual(errors,[])
  console.log('OK · selección, firma, sincronización, cambio en vivo y cierre')
} finally {
  await browser.close()
  await server.close()
}
