import assert from 'node:assert/strict'
import test from 'node:test'
import {readArrival,skyDestination,sameAccount} from '../src/portals/route.js'

test('only a paired loopback port or the configured HTTPS home can send to Sky',()=>{
  assert.equal(skyDestination(new URL('http://127.0.0.1:35187/')),'http://127.0.0.1:35175/app/')
  assert.equal(skyDestination(new URL('http://localhost:5187/')),'http://localhost:5174/app/')
  assert.equal(skyDestination(new URL('http://elsewhere.invalid:35187/')),null)
  const home='https://home.example/world/'
  assert.equal(skyDestination(new URL(home+'?return=foo'),home),'https://sky.obelisk.ar/app')
  assert.equal(skyDestination(new URL('https://home.example/'),home),null)
})

test('consume only a v1 home route, leaving native anchors and history state intact',()=>{
  const ok='portal=1&from=obelisk-sky&spawn=obelisco'
  const url=new URL('https://home.example/?lang=es')
  const history={state:{id:5},replaceState(s,t,path){assert.equal(s,this.state);url.href=new URL(path,url).href}}
  for (const hash of [ok,ok+'&spawn=obelisco',ok+'&return=https://invalid.example',ok.replace('1','2'),ok.replace('sky','other'),ok.replace('obelisco','plaza')]) {
    url.hash=hash
    assert.equal(readArrival(url,history),hash===ok)
    assert.equal(url.href,'https://home.example/?lang=es')
    assert.equal(readArrival(url,history),false)
  }
  url.hash='cocina'
  assert.equal(readArrival(url,history),false)
  assert.equal(url.hash,'#cocina')
})

test('extension reauthorization does not accept a different, missing or stalled signer',async()=>{
  assert.equal(await sameAccount({getPublicKey:()=> 'alice'},'alice'),true)
  for (const getPublicKey of [()=> 'bob',()=>{throw Error()},()=>new Promise(()=>{})]) {
    assert.equal(await sameAccount({getPublicKey},'alice',10),false)
  }
  assert.equal(await sameAccount(null,'alice'),false)
})
