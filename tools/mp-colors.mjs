import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {startLab} from './mp-lab.mjs'
import {colorsFor} from '../src/multiplayer/colors.js'

assert.deepEqual(colorsFor('tigre',{skin:'#ff0000',cloth:'#ab12cf'}),{model:'tigre',cloth:'#ab12cf'})
assert.deepEqual(colorsFor('',{skin:42,cloth:'red'}),{model:'',cloth:'',skin:''})

// Ephemeral Nostr identities and two in-memory relays. No real account signs.
const owner=generateSecretKey(),guest=generateSecretKey()
const key=getPublicKey(guest)
const server=await startLab()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
async function join(secret) {
  const page=await browser.newPage({viewport:{width:1120,height:820}})
  page.setDefaultTimeout(40000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(/Shader Error|GL_INVALID|WebGLProgram/.test(m.text())){errors.push(m.text());console.log(m.text())}})
  await page.exposeFunction('signInLab',event=>finalizeEvent(event,secret))
  await page.goto(server.url+'?multijugador=colores')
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
async function edit(page) {
  await page.evaluate(()=>document.exitPointerLock())
  await page.click('#join')
  await page.click('#open-appearance')
  await page.waitForSelector('#appearance-preview canvas')
  await testCloth(page)
}
async function testCloth(page) {
  const canvas=page.locator('#appearance-preview canvas')
  // Exclude the overlapping hover controls when comparing the fabric.
  const {x,y,width,height}=await canvas.boundingBox()
  const shot=()=>page.screenshot({clip:{x:x+width*.29,y:y+height*.48,width:width*.42,height:height*.5}})
  const still=await shot()
  await page.click('#try-cloth')
  await page.waitForTimeout(410)
  assert(!still.equals(await shot()),'the garment should respond to wind')
  // Allow slower WebGL sessions to settle, but require an exact match.
  const deadline=Date.now()+6000
  await page.waitForTimeout(1800)
  while (!still.equals(await shot())) {
    assert(Date.now()<deadline,'the garment should return to rest')
    await page.waitForTimeout(200)
  }
}
const color=(page,channel,hex)=>page.locator('#appearance-'+channel+' button[value="'+hex+'"]').click()
const save=page=>page.click('#appearance [type=submit]')
async function resume(page) {
  await page.click('#appearance-back')
  await page.click('#back')
  if (!await page.evaluate(()=>lab.game.state.active)) await page.click('#enter')
}
try {
  const a=await join(owner),b=await join(guest)
  await a.evaluate(()=>{lab.game.walker.place(['test',0,[7.33,4.55,4.94],[7.33,6.65,4.26]]);lab.game.wake()})
  await b.evaluate(()=>{lab.game.walker.place(['test',0,[7.33,6.65,4.94],[7.33,4.55,4.26]]);lab.game.wake()})
  await a.waitForFunction(k=>avatarFor(k)?.basic,key)
  await b.waitForFunction(()=>avatarFor(lab.owner)?.character?.body.visible)
  await edit(b)
  assert.equal(await b.locator('#appearance-skin').isVisible(),true)
  assert.equal(await b.locator('#open-models').count(),0)
  await color(b,'skin','#a36447')
  await color(b,'cloth','#b28ad4')
  await b.locator('#visit').screenshot({path:'work/colors/basic.png'})
  assert(!await a.evaluate(k=>avatarFor(k).colors.cloth,key))
  await save(b)
  await a.waitForFunction(k=>avatarFor(k).color.getHex()===0xb28ad4 && avatarFor(k).skin.getHex()===0xa36447,key)
  await b.setViewportSize({width:390,height:844})
  await b.screenshot({path:'work/colors/mobile.png'})
  assert(await b.evaluate(()=>lab.dialog.scrollWidth<=lab.dialog.clientWidth))
  await b.setViewportSize({width:1120,height:820})
  await resume(b)
  await a.waitForTimeout(350)
  await a.screenshot({path:'work/colors/remote-basic.png'})
  await edit(a)
  assert.equal(await a.locator('#appearance-skin').isVisible(),false)
  await color(a,'cloth','#439b8c')
  await a.locator('#visit').screenshot({path:'work/colors/tiger.png'})
  await save(a)
  await b.waitForFunction(()=>avatarFor(lab.owner).colors?.cloth==='#439b8c')
  await resume(a)
  await b.waitForTimeout(650)
  await b.screenshot({path:'work/colors/remote-tiger.png'})
  assert(!await b.evaluate(()=>Object.hasOwn(avatarFor(lab.owner).colors,'skin')))
  console.log('OK · independent colors and previews')
  await edit(b)
  await a.evaluate(()=>document.exitPointerLock())
  await a.click('#join')
  await a.click('#open-models')
  await a.selectOption('#model-accounts',key)
  const assign=async model=>{
    await a.locator('#model-options input[value="'+model+'"]').check()
    await a.click('#model-panel [type=submit]')
    await a.waitForFunction(()=>!lab.pending)
  }
  await assign('tigre')
  await b.waitForSelector('#appearance-skin',{state:'hidden'})
  await b.waitForSelector('#appearance-preview canvas')
  await color(b,'cloth','#dc5267')
  await save(b)
  await a.waitForFunction(k=>avatarFor(k)?.character && avatarFor(k).colors.cloth==='#dc5267',key)
  assert(!await a.evaluate(k=>Object.hasOwn(avatarFor(k).colors,'skin'),key))
  for(const [id,name,tint] of [['gorila','Gorila','#819ad7'],['pantera','Pantera','#439b8c'],['avestruz','Avestruz','#b28ad4'],['oso','Oso','#dc5267']]) {
    await assign(id)
    await b.waitForFunction(name=>document.querySelector('#appearance-model').textContent===name,name)
    await b.waitForSelector('#appearance-preview canvas')
    assert.equal(await b.locator('#appearance-skin').isVisible(),false)
    assert.equal(await b.inputValue('#cloth-color'),'#252127')
    await testCloth(b)
    await color(b,'cloth',tint)
    await b.waitForTimeout(300)
    await b.locator('#visit').screenshot({path:'work/colors/'+id+'.png'})
    await save(b)
    await a.waitForFunction(([k,id,name,tint])=>avatarFor(k)?.character?.body.getObjectByName(name) &&
      avatarFor(k).colors?.model===id && avatarFor(k).colors.cloth===tint,[key,id,name,tint])
  }
  await assign('tigre')
  await b.waitForFunction(()=>document.querySelector('#cloth-color').value==='#dc5267')
  await assign('')
  await b.waitForSelector('#appearance-skin')
  await a.waitForFunction(k=>!avatarFor(k).character && avatarFor(k).skin.getHex()===0xa36447 && avatarFor(k).color.getHex()===0xb28ad4,key)
  assert.equal(await b.inputValue('#skin-color'),'#a36447')
  console.log('OK · live reassignment and saved colors')
  await b.click('#appearance-back')
  await b.click('#logout')
  assert.equal(await b.locator('#open-appearance').count(),0)
  await b.click('#extension')
  await b.waitForFunction(()=>lab.loaded && lab.game.state.active)
  await edit(b)
  assert.equal(await b.inputValue('#cloth-color'),'#b28ad4')
  await b.locator('#skin-color').fill('#7c543d')
  await b.locator('#cloth-color').fill('#197dea')
  await save(b)
  await a.waitForFunction(k=>avatarFor(k)?.skin.getHex()===0x7c543d && avatarFor(k).color.getHex()===0x197dea,key)
  await b.click('#appearance-reset')
  await save(b)
  await a.waitForFunction(k=>avatarFor(k)?.colors?.cloth==='' && avatarFor(k).skin.getHex()===0xffe6bf,key)
  assert.deepEqual(errors,[])
  console.log('OK · rejoin, custom colors and reset')
} finally {
  await browser.close()
  await server.close()
}
