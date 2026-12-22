import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Run the real panel in an isolated document without logging in or opening relays.
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},
  optimizeDeps:{entries:['src/multiplayer/appearance-preview.js','src/multiplayer/model-panel.js','tools/avatar-fixture.js']}})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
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
    const lab={dialog,relays:[],mesh:{peers:new Map()},owner:'0'.repeat(64)}
    modelPanel(lab,{modelFor:()=>'',assignments:new Map()})
    dialog.showModal()
    document.querySelector('#open-models').click()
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
