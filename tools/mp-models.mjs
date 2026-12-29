import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {npubEncode,nprofileEncode} from 'nostr-tools/nip19'
import {contacts} from '../src/contacts.js'
import {startLab,loopback} from './mp-lab.mjs'
import {characters} from '../src/multiplayer/characters.js'
import {authorize,kinds} from '../src/multiplayer/identity.js'

// Ephemeral Nostr identities and two in-memory relays. No real account signs.
const owner=generateSecretKey(),guest=generateSecretKey(),other=generateSecretKey()
const key=getPublicKey(guest),npub=npubEncode(key)
const former=generateSecretKey(),formerKey=getPublicKey(former)
const server=await startLab()
// The offline guest has different signed profile versions on the two relays.
const now=Math.floor(Date.now()/1000)
for (const [relay,age] of [['first',0],['second',10]]) {
  const content=JSON.stringify({display_name:age?'Luna anterior':'Luna',name:'luna123'})
  const profile=finalizeEvent({kind:0,created_at:now-age,tags:[],content},guest)
  server.relays.get(relay).store.set(profile.id,profile)
}
const formerProfile=finalizeEvent({kind:0,created_at:now,tags:[],content:'{"name":"Ciro"}'},former)
server.relays.get('second').store.set(formerProfile.id,formerProfile)
const browser=await launchTestBrowser([...loopback,'--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding'])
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
  const assignments=a.locator('#model-assignments')
  const entries=assignments.locator('button')
  await assignments.locator('summary').click()
  assert(await assignments.getByText('Todavía no hay modelos asignados.').isVisible())
  assert.equal(await entries.count(),0)
  await assignments.locator('summary').click()
  await input.fill('npub1incorrecto')
  assert(await save.isDisabled())
  await input.fill('nsec1prueba')
  assert.equal(await input.inputValue(),'')
  assert(await save.isDisabled())
  await input.fill(contacts[0].profile)
  await a.waitForFunction(()=>document.querySelector('#model-photo img')?.naturalWidth>0)
  assert.equal(await a.locator('#model-name').textContent(),contacts[0].name)
  await input.fill(npub)
  await choose('tigre')
  await a.waitForFunction(()=>document.querySelector('#model-name').textContent==='Luna')
  assert.equal(await a.locator('#model-photo img').count(),0)
  assert.equal(await a.locator('#model-photo').textContent(),'L')
  assert(await save.isEnabled())
  await a.locator('#visit').screenshot({path:'work/models-desktop.png'})
  await a.setViewportSize({width:390,height:844})
  await choose('oso')
  await a.waitForFunction(()=>document.querySelector('#model-options input:checked + img')?.naturalWidth>0)
  await a.screenshot({path:'work/models-mobile.png'})
  await choose('tigre')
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
  assert.match(await a.locator('#model-accounts option:checked').textContent(),/^Luna · npub/)
  await a.waitForFunction(()=>document.querySelector('#model-panel [role=status]').textContent.includes('Tigre asignado a Luna'))
  await assignments.locator('summary').click()
  assert.match(await entries.first().innerText(),/Luna.*npub[\s\S]*Tigre/s)
  assert.equal(await entries.count(),1)
  assert.equal(await assignments.locator('summary span').textContent(),'1')
  await a.locator('#visit').screenshot({path:'work/models-assignments-mobile.png'})
  assert(await a.evaluate(()=>document.querySelector('#visit').scrollWidth<=document.querySelector('#visit').clientWidth))
  await input.fill('npub1incorrecto')
  assert(await a.locator('#model-photo').isHidden())
  assert(await a.locator('#model-name').isHidden())
  await entries.first().click()
  assert.equal(await input.inputValue(),npub)
  assert(await a.locator('#model-options input[value=tigre]').isChecked())
  assert(await save.isDisabled())
  assert.equal(await a.locator('#model-name').textContent(),'Luna')
  console.log('Foto, nombre y modelo asignado a cuenta desconectada')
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
  assert.equal(await entries.count(),0)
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
  // Switch both accounts to the same animal mesh, then release just one.
  async function assign(account,id) {
    await a.selectOption('#model-accounts',account)
    await choose(id)
    if (id && account===key) {
      assert(await save.isEnabled())
      await a.waitForTimeout(300)
      await a.locator('#visit').screenshot({path:'work/'+id+'-panel.png'})
    }
    await save.click()
    await a.waitForFunction(()=>!lab.pending)
    await c.waitForFunction(([k,id,model])=>{
      const avatar=avatarFor(k)
      return avatar?.modelId===id && (id ? avatar.character?.body.getObjectByName(model) : !avatar.character)
    },[account,id,characters.get(id)?.model])
  }
  for(const [id,name,bones] of [
    ['gorila','Gorila',33],['pantera','Pantera',42],['avestruz','Avestruz',33],['oso','Oso',34],
    ['escorpion','Escorpion',39],['mapache','Mapache',40],['mucuchies','Mucuchies',40],
    ['aguila','Aguila',37],['lobo','Lobo',40],['elefante','Elefante',49],['vaca','Vaca',40]
  ]) {
    await assign(key,id)
    await assign(getPublicKey(owner),id)
    assert(await c.evaluate(([k,name,bones])=>{
      const a=avatarFor(k).character.body.getObjectByName(name)
      const b=avatarFor(lab.owner).character.body.getObjectByName(name)
      const {clothUV,uv1}=a.geometry.attributes
      const panels=new Set()
      for(let i=0;i<clothUV.count;i++){
        if(!clothUV.getX(i)) continue
        if(!uv1.getX(i)) return false
        panels.add(clothUV.getY(i)<6?0:clothUV.getY(i)<10?1:2)
      }
      if(name==='Pantera' || name==='Avestruz' || name==='Oso') {
        const {fibers,finish}=a.material.uniforms
        if(!fibers.value || !finish.value || !a.skeleton.getBoneByName(name==='Pantera'?'Tail8':'Tail0')) return false
        if(name==='Avestruz' && !a.skeleton.getBoneByName('Nape')) return false
      }
      return panels.size===3 && a.geometry===b.geometry && a.material===b.material &&
        a.skeleton!==b.skeleton && a.skeleton.bones.length===bones &&
        a.skeleton.getBoneByName('Jaw')!==b.skeleton.getBoneByName('Jaw')
    },[key,name,bones]))
    await assign(getPublicKey(owner),'')
    assert(await c.evaluate(([k,name])=>!!avatarFor(k).character.body.getObjectByName(name),[key,name]))
    await assign(key,'')
  }
  await assign(getPublicKey(owner),'tigre')
  await assign(key,'oso')
  assert(!await a.evaluate(k=>lab.admin.animal(k),key))
  console.log('Modelos independientes, tela y cambios en vivo')
  const otherKey=getPublicKey(other)
  const account=a.locator('#model-accounts option[value="'+otherKey+'"]')
  await a.selectOption('#model-accounts',otherKey)
  assert.equal(await account.evaluate(o=>o.parentElement.label),'En línea')
  await choose('oso')
  await c.evaluate(()=>lab.logout())
  await a.waitForFunction(()=>document.querySelector('#model-detail').textContent.startsWith('Sin conexión'))
  assert.equal(await account.evaluate(o=>o.parentElement.label),'Visitas anteriores')
  assert.equal(await input.inputValue(),npubEncode(otherKey))
  assert(await a.locator('#model-options input[value=oso]').isChecked())
  assert.equal(await entries.count(),2)
  console.log('Visita sin modelo y selección conservada al desconectarse')
  await a.click('#model-back')
  assert(await a.locator('#members').isVisible())
  await a.evaluate(()=>lab.logout())
  await a.waitForFunction(()=>!document.querySelector('#open-models'))
  await c.close()
  await b.close()
  // Simulate the public relays returning at most 500 historical events per query.
  // The snapshots are newer than every assignment in this room.
  const topic=await a.evaluate(()=>lab.topic)
  const latestAdmin=Math.max(...[...server.relays.values()].flatMap(relay=>
    [...relay.store.values()].filter(event=>event.kind===kinds.admin).map(event=>event.created_at)))
  const wait=(latestAdmin+1)*1000-Date.now()
  if (wait>0) await new Promise(resolve=>setTimeout(resolve,wait))
  const session=await authorize(topic,{signEvent:event=>finalizeEvent(event,other)})
  try {
    const history=Array.from({length:500},(_,i)=>session.sign(kinds.snapshot,{
      grant:session.grant,changes:[],i
    }))
    for (const relay of server.relays.values()) {
      relay.historyLimit=500
      for (const event of history) relay.store.set(event.id,event)
    }
  } finally {session.close()}
  const fresh=await join(other)
  assert(await fresh.evaluate(k=>lab.admin.modelFor(k)==='oso' && lab.admin.modelFor(lab.owner)==='tigre',key))
  const freshOwner=await join(owner)
  await freshOwner.evaluate(formerKey=>{
    lab.actions.set('former-visit',{author:formerKey,applied:1})
    document.exitPointerLock()
  },formerKey)
  await freshOwner.click('#join')
  await freshOwner.click('#open-models')
  await freshOwner.locator('#model-assignments summary').click()
  const restored=freshOwner.locator('#model-assignments button')
  assert.equal(await restored.count(),2)
  await freshOwner.waitForFunction(([assignedKey,formerKey])=>{
    const select=document.querySelector('#model-accounts')
    return select.querySelector('option[value="'+assignedKey+'"]')?.text.startsWith('Luna · npub') &&
      select.querySelector('option[value="'+formerKey+'"]')?.text.startsWith('Ciro · npub')
  },[key,formerKey])
  assert.match(await restored.filter({hasText:'Oso'}).innerText(),/^Luna[\s\S]*npub/)
  assert.equal(await freshOwner.inputValue('#model-key'),'')
  await freshOwner.locator('#visit').screenshot({path:'work/models-assignments-desktop.png'})
  await restored.filter({hasText:'Oso'}).click()
  assert.equal(await freshOwner.locator('#model-key').inputValue(),npub)
  assert.deepEqual(errors,[])
  console.log('OK · selección, firma, sincronización, cambio en vivo y cierre')
} finally {
  await browser.close()
  await server.close()
}
