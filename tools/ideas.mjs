import assert from 'node:assert/strict'
import {mkdtemp,rmdir,unlink} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {nsecEncode} from 'nostr-tools/nip19'
import {owner,now} from '../src/multiplayer/identity.js'
import {kinds,request} from '../src/ideas/events.js'
import {launchTestBrowser} from './test-browser.mjs'
import {startLab} from './mp-lab.mjs'

const admin=generateSecretKey(),writer=generateSecretKey()
const ideaDir=await mkdtemp(join(tmpdir(),'crypta-ideas-'))
const browser=await launchTestBrowser(['--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
const errors=[]
let server
async function visit(path,secret){
  const page=await browser.newPage({viewport:{width:1080,height:740}})
  page.setDefaultTimeout(15000)
  page.on('pageerror',error=>{errors.push(error);console.error(error)})
  await page.exposeFunction('signTest',event=>finalizeEvent(event,secret))
  // Replace only the test browser's copy of the owner's public key.
  await page.route('**/assets/*.js',async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replaceAll(owner,getPublicKey(admin))
    await route.fulfill({response,body})
  })
  await page.addInitScript(key=>{
    window.nostr={getPublicKey:async()=>key,signEvent:event=>window.signTest(event)}
  },getPublicKey(secret))
  await page.goto(server.url+path)
  return page
}
const show=async(page,text)=>page.getByText(text,{exact:true}).filter({visible:true}).first().waitFor()
const openTable=async page=>{
  await page.click('#places')
  await page.locator('#rooms button').filter({hasText:'Mesa de ideas'}).click()
  if(process.argv.includes('--shots'))await page.screenshot({path:'work/idea-table.jpg'})
  await page.keyboard.press('e')
  await page.waitForSelector('#ideas .compose')
}
try{
  server=await startLab(0,undefined,{ideaDir})
  const first=server.relays.get('first'),second=server.relays.get('second')
  const profile=finalizeEvent({kind:0,tags:[],created_at:now(),content:'{"name":"Luna"}'},writer)
  second.store.set(profile.id,profile)
  const game=await visit('?multijugador=ideas',writer)
  await game.waitForSelector('#enter',{timeout:100000})
  await openTable(game)
  await game.click('.compose')
  await show(game,'Entrá con tu cuenta Nostr desde el menú del juego para proponer, votar y comentar.')
  await game.click('#ideas .leave')
  await game.click('#join')
  await game.click('#extension')
  await game.waitForFunction(()=>crypta.multiplayer.loaded&&crypta.state.active)
  await game.evaluate(()=>document.exitPointerLock())
  await openTable(game)
  await game.click('.compose')
  await game.fill('[name=title]','Una biblioteca')
  await game.fill('.new-idea textarea','Intercambiar libros <b>en el patio</b>')
  first.reject=kinds.idea
  second.reject=kinds.idea
  await game.click('.new-idea button')
  await show(game,'Sin confirmación de Nostr. Volvé a intentar para reenviar la misma firma.')
  second.reject=null
  await game.click('.new-idea button')
  await show(game,'Luna')
  if(process.argv.includes('--shots'))await game.screenshot({path:'work/idea-book.jpg'})
  await game.click('.vote')
  await game.waitForSelector('.vote[aria-pressed=true]')
  await game.click('.vote')
  await game.waitForSelector('.vote[aria-pressed=false]')
  await game.click('.vote')
  await game.waitForSelector('.vote[aria-pressed=true]')
  await game.click('.idea-body')
  await game.fill('.reply textarea','¡Me sumo!')
  await game.click('.reply button')
  await show(game,'¡Me sumo!')
  const denied=await visit('ideas.html',writer)
  await denied.click('[value=extension]')
  await show(denied,'Solo la cuenta de Naranja puede entrar.')
  await denied.close()
  const proposal=[...second.store.values()].find(event=>event.kind===kinds.idea)
  assert.equal(proposal.pubkey,getPublicKey(writer))
  const forged=finalizeEvent(request(kinds.visibility,{hidden:true},{id:proposal.id,author:proposal.pubkey}),writer)
  first.store.set(forged.id,forged)
  const earlier=finalizeEvent({...request(kinds.idea,{title:'Otra idea',text:'Una sugerencia'}),created_at:now()-30},writer)
  second.store.set(earlier.id,earlier)
  second.historyLimit=1
  const panel=await visit('ideas.html',admin)
  await panel.click('[value=extension]')
  await show(panel,'Otra idea')
  await show(panel,'Una biblioteca')
  assert.equal(await panel.locator('canvas').count(),0)
  await panel.locator('.idea-body').filter({hasText:'Una biblioteca'}).click()
  await show(panel,'Intercambiar libros <b>en el patio</b>')
  await show(panel,'¡Me sumo!')
  if(process.argv.includes('--shots'))await panel.screenshot({path:'work/idea-panel.jpg'})
  assert.equal(await panel.textContent('.vote'),'👍 1')
  await panel.selectOption('.decisions select','Implementada')
  await panel.exposeFunction('otherAccount',event=>finalizeEvent(event,writer))
  await panel.evaluate(()=>window.nostr.signEvent=window.otherAccount)
  await panel.click('.apply')
  await show(panel,'La cuenta cambió')
  await panel.evaluate(()=>window.nostr.signEvent=window.signTest)
  await panel.click('.apply')
  await show(game,'Implementada')
  await game.click('.leave')
  await show(game,'¡Implementamos tu idea «Una biblioteca»!')
  await panel.click('.visibility')
  await show(panel,'Volver a mostrar')
  await openTable(game)
  await show(game,'Otra idea')
  await show(game,'Sincronizado con Nostr')
  assert.equal(await game.locator('#ideas').getByText('Una biblioteca',{exact:true}).count(),0)
  await panel.click('.visibility')
  await show(game,'Una biblioteca')
  await panel.setViewportSize({width:360,height:720})
  if(process.argv.includes('--shots'))await panel.screenshot({path:'work/idea-mobile.jpg',fullPage:true})
  assert(await panel.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await panel.click('.leave')
  await show(panel,'Usar extensión Nostr')
  await panel.close()
  await game.close()
  await server.close()
  server=await startLab(0,undefined,{ideaDir})
  const fresh=await visit('ideas.html',admin)
  await fresh.click('[value=nsec]')
  await fresh.fill('#key-sign input',nsecEncode(admin))
  await fresh.click('#key-sign .primary')
  await show(fresh,'Una biblioteca')
  await fresh.click('.idea-body')
  await show(fresh,'Implementada')
  await show(fresh,'¡Me sumo!')
  assert.equal(await fresh.textContent('.vote'),'👍 1')
  assert.deepEqual(errors,[])
  console.log('OK · mesa, firmas, permisos, relés limitados, reintento, gestión, aviso y reinicio')
}finally{
  await browser.close()
  await server?.close()
  for(const name of ['first','second']){
    try{await unlink(join(ideaDir,name+'.ndjson'))}catch(error){if(error.code!=='ENOENT')throw error}
  }
  await rmdir(ideaDir)
}
