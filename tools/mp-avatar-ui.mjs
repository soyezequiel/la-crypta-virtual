import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {launchTestBrowser} from './test-browser.mjs'
import {createServer} from 'vite'

// Run the real panel in an isolated document without logging in or opening relays.
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},
  optimizeDeps:{entries:['src/multiplayer/appearance-preview.js','src/multiplayer/model-panel.js','tools/avatar-fixture.js']}})
let browser
try {
  await server.listen()
  browser=await launchTestBrowser()
  const page=await browser.newPage()
  const models=[]
  page.on('request',r=>{if(r.url().includes('.glb')) models.push(r.url())})
  await page.route('**/panel.html',route=>route.fulfill({contentType:'text/html',
    body:'<!doctype html><dialog id="visit"><div id="members"></div></dialog>'}))
  await page.goto(server.resolvedUrls.local[0]+'panel.html')
  const ids=await page.evaluate(async()=>{
    const {characters}=await import('/src/multiplayer/characters.js')
    const {modelPanel}=await import('/src/multiplayer/model-panel.js')
    const {createCatalog}=await import('/src/multiplayer/avatars/core/registry.js')
    const {default:fixture}=await import('/tools/avatar-fixture.js')
    await import('/src/multiplayer/visit.css')
    if(characters.has(fixture.id)) throw Error('Test character in production')
    const extra=createCatalog([fixture]).get(fixture.id)
    characters.set(extra.id,extra)
    const dialog=document.querySelector('#visit')
    const lab={dialog,relays:[],mesh:{peers:new Map()},owner:'0'.repeat(64),topic:'selector',loaded:true}
    const auth={modelFor:()=>'',assignments:new Map()}
    const panel=modelPanel(lab,auth)
    // Come and go while the panel is hidden, then start a new visit.
    const account='1'.repeat(64)
    lab.mesh.peers.set('first',{account,name:'Sol'})
    panel.refresh()
    lab.mesh.peers.clear()
    panel.refresh()
    panel.dispose()
    lab.actions=new Map([['change',{author:'2'.repeat(64),applied:1}]])
    const reopened=modelPanel(lab,auth)
    dialog.showModal()
    document.querySelector('#open-models').click()
    const accounts=document.querySelector('#model-accounts')
    const previous=accounts.querySelector('optgroup[label="Visitas anteriores"]')
    if (previous?.children.length!==2 || !previous.firstChild.text.startsWith('Sol · npub'))
      throw Error('Falta una visita anterior')
    for (const id of ['second','third']) lab.mesh.peers.set(id,{id,account,name:'Sol'})
    reopened.refresh()
    const matches=accounts.querySelectorAll('option[value="'+account+'"]')
    if (matches.length!==1 || matches[0].parentElement.label!=='En línea')
      throw Error('Cuenta repetida o desconectada')
    const count=id=>document.querySelector('#model-options input[value="'+id+'"]').parentElement.querySelector('.model-count').textContent
    const offline='2'.repeat(64)
    auth.assignments.set(account,'tigre')
    auth.assignments.set(offline,'tigre')
    reopened.refresh()
    if (count('tigre')!=='2 usuarios') throw Error('Conteo de cuentas únicas')
    auth.assignments.set(account,'oso')
    reopened.refresh()
    if (count('tigre')!=='1 usuario' || count('oso')!=='1 usuario') throw Error('Cambio de modelo')
    auth.assignments.set(offline,'')
    reopened.refresh()
    if (count('tigre')!=='0 usuarios') throw Error('Asignación retirada')
    await Promise.all([...document.querySelectorAll('#model-options img')].map(img=>img.decode()))
    return [...characters.keys(),'']
  })
  assert.deepEqual(await page.locator('#model-options input').evaluateAll(list=>list.map(o=>o.value)),ids)
  assert.equal(ids.at(-2),'ensayo')
  assert.deepEqual(models,[],'reading metadata must not load GLBs')
  for(const [width,columns] of [[1120,6],[390,3],[320,2]]) {
    await page.setViewportSize({width,height:844})
    const layout=await page.locator('#model-options').evaluate(el=>[
      getComputedStyle(el).gridTemplateColumns.split(' ').length,el.scrollWidth<=el.clientWidth
    ])
    assert.deepEqual(layout,[columns,true])
  }
  if(process.argv.includes('--check')) {
    // Reload without the fixture and frame all fitting rooms at the same size.
    await page.setViewportSize({width:1440,height:280})
    await page.reload()
    await page.addStyleTag({content:'body{margin:0;display:flex;background:#242029}div{width:240px;height:280px}'})
    await page.evaluate(async()=>{
      const {characters}=await import('/src/multiplayer/characters.js')
      const {preview}=await import('/src/multiplayer/appearance-preview.js')
      document.body.replaceChildren()
      const controller=new AbortController()
      window.finish=()=>controller.abort()
      for(const animal of [...characters.values(),undefined]) {
        const stage=document.createElement('div')
        document.body.appendChild(stage)
        const draw=await preview(stage,animal,controller.signal,document.createElement('button'))
        draw('#439b8c','#ffe6bf')
      }
    })
    const png=await page.screenshot()
    await page.evaluate(()=>window.finish())
    assert(png.equals(await readFile('docs/avatars/previews.png')),'Preview PNG differs')
  }
  console.log('OK · selector, retratos, personaje adicional, carga diferida y anchos 1120/390/320')
} finally {
  await browser?.close()
  await server.close()
}
