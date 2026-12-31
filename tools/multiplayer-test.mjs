import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'
import {launchTestBrowser} from './test-browser.mjs'
import {preview} from 'vite'
import {generateSecretKey, getPublicKey, finalizeEvent, verifyEvent} from 'nostr-tools/pure'

const server = await preview({
  build: {outDir: 'work/multiplayer/site'},
  preview: {host:'127.0.0.1', port:0}
})
const base = server.resolvedUrls.local[0]
const errors = []
const relays = new Map()

function relay(socket) {
  const host = new URL(socket.url()).pathname.split('/').at(-1)
  if (!relays.has(host)) relays.set(host,new Map())
  const events = relays.get(host)
  socket.onMessage(raw => {
    const [type, data] = JSON.parse(raw)
    if (type === 'REQ') socket.send(JSON.stringify(['EOSE', data]))
    if (type !== 'EVENT') return
    const valid = verifyEvent(data)
    if (valid) events.set(data.id, data)
    socket.send(JSON.stringify(['OK', data.id, valid, '']))
  })
}

async function profile(browser, touch) {
  const key = generateSecretKey()
  const page = await browser.newPage({
    viewport: touch ? {width:844,height:390} : {width:960,height:540},
    isMobile: touch, hasTouch: touch
  })
  page.on('pageerror', e => errors.push(e.message))
  await page.routeWebSocket(/.*/, relay)
  await page.route('**/*', route => {
    const url = route.request().url()
    if (url.startsWith(base) && !url.startsWith(base+'wall/')) return route.continue()
    return route.fulfill({json:{}})
  })
  await page.exposeFunction('signFixture', event => finalizeEvent(event, key))
  await page.addInitScript(pubkey => {
    window.nostr = {getPublicKey: async () => pubkey, signEvent: event => window.signFixture(event)}
  }, getPublicKey(key))
  await page.goto(base+'?multijugador=prueba')
  await page.waitForSelector('#enter',{timeout:120000})
  return page
}

async function inventory(page) {
  return page.evaluate(async () => {
    const {multiplayer: lab, bottles, doors} = window.crypta
    const actor = await window.nostr.getPublicKey()
    const entries = [...lab.objects.keys()].sort()
    const previous = localStorage.getItem(lab.storageKey)
    const chair = bottles.chairs[0]
    const object = lab.ids.get(chair)
    const signed = await window.nostr.signEvent({
      kind: 9998, created_at: Math.floor(Date.now()/1000), tags:[],
      content: JSON.stringify({world:lab.world, object, previous:null})
    })
    const action = {id:signed.id, author:actor, object, previous:null, content:signed.content}
    localStorage.setItem(lab.storageKey, actor)
    lab.trace('applied',action)
    await Promise.all(lab.relays.map(url => new Promise((resolve,reject) => {
      const socket = new WebSocket(url)
      const timeout = setTimeout(() => {
        socket.close()
        reject(Error('El relé de ensayo no respondió'))
      }, 5000)
      socket.onopen = () => {
        lab.trace('sent',action)
        socket.send(JSON.stringify(['EVENT', signed]))
      }
      socket.onmessage = ({data}) => {
        clearTimeout(timeout)
        socket.close()
        const [type, id, ok] = JSON.parse(data)
        if (type === 'OK' && id === signed.id && ok) resolve()
        else reject(Error('Evento rechazado'))
      }
      socket.onerror = () => reject(Error('Relé de ensayo inaccesible'))
    })))
    lab.trace('saved',action)
    return {actor, entries, previous, trace:lab.actions.get(signed.id),
      chairs:bottles.chairs.length, doors:doors.list.length, vessels:bottles.items.length}
  })
}

let browser
try {
  browser = await launchTestBrowser()
  const desktop = await profile(browser, false)
  const a = await inventory(desktop)
  const touch = await profile(browser, true)
  const b = await inventory(touch)
  assert.equal(a.previous, null)
  assert.equal(b.previous, null)
  assert.notEqual(a.actor,b.actor)
  assert.deepEqual(a.entries,b.entries)
  assert.equal(relays.get('first').size,2)
  assert.equal(relays.get('second').size,2)
  assert.equal(a.chairs,40)
  assert.equal(a.doors,34)
  assert.equal(a.vessels,52+12+1+2+2)
  assert.equal(a.entries.filter(id => id.startsWith('vessel/')).length,a.vessels)
  assert.equal(a.entries.filter(id => id.startsWith('tap/')).length,2)
  const fixtures=a.entries.filter(id=>id.startsWith('fixture/'))
  assert(fixtures.length>0)
  assert.equal(a.entries.length,a.doors+a.chairs+a.vessels+2+10+fixtures.length)
  for (const {trace} of [a,b]) {
    assert(trace.applied <= trace.sent && trace.sent <= trace.saved)
    assert(relays.get('first').has(trace.id))
    assert(relays.get('second').has(trace.id))
    assert(!('content' in trace))
  }
  await touch.tap('#enter')
  await touch.waitForFunction(() => crypta.state.active)
  await touch.evaluate(() => crypta.go(59))
  await touch.waitForFunction(() => document.querySelector('#use span').textContent === 'Apagar el neón')
  await touch.tap('#use')
  assert.equal(await touch.evaluate(() => crypta.doors.neon.value),0)
  assert.equal(await desktop.evaluate(() => crypta.doors.neon.value),1)
  assert.equal(await desktop.evaluate(() => localStorage.getItem(crypta.multiplayer.storageKey)), a.actor)
  await touch.close()
  await desktop.goto(base)
  await desktop.waitForSelector('#enter',{timeout:120000})
  assert.equal(await desktop.evaluate(() => 'multiplayer' in crypta),false)
  assert.deepEqual(errors,[])
  await mkdir('work/multiplayer',{recursive:true})
  await writeFile('work/multiplayer/inventory.json',JSON.stringify(a.entries,null,2)+'\n')
  console.log('Aislamiento, claves, traza, dos relés simulados y modo individual OK', a.entries.length)
} finally {
  await browser?.close()
  await server.close()
}
