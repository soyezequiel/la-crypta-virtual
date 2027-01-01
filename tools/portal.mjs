import assert from 'node:assert/strict'
import test from 'node:test'
import {readArrival,skyDestination,sameAccount} from '../src/portals/route.js'

test('paired local ports take priority over public destinations',()=>{
  assert.equal(skyDestination(new URL('http://127.0.0.1:35187/')),'http://127.0.0.1:35175/app/')
  assert.equal(skyDestination(new URL('http://localhost:5187/')),'http://localhost:5174/app/')
  assert.equal(skyDestination(new URL('http://elsewhere.invalid:35187/')),null)
  assert.equal(skyDestination(new URL('http://localhost:5187/'),'https://other.example/'),'http://localhost:5174/app/')
})

test('the local PC can leave without forwarding a Director link or selecting a target from it',()=>{
  const here=new URL('http://127.0.0.1:5196/?return=https://example.org#director='+'c'.repeat(48))
  assert.equal(skyDestination(here),'https://sky.obelisk.ar/app')
  for(const port of [5174,35175]){
    const local='http://127.0.0.1:'+port+'/app/'
    assert.equal(skyDestination(here,local),local)
    assert.equal(skyDestination(here,local+here.hash),null)
    assert.equal(skyDestination(here,local+here.search),null)
  }
  for(const bad of ['http://127.0.0.1:5196/notes','http://127.0.0.1:5197/','http://example.org:5196/'])
    assert.equal(skyDestination(new URL(bad)),null)
})

test('La Crypta opens Sky by default and accepts an optional HTTPS override',()=>{
  const site=new URL('https://lacrypta.vercel.app/?return=foo#native')
  for(const value of [undefined,'','  '])assert.equal(skyDestination(site,value),'https://sky.obelisk.ar/app')
  assert.equal(skyDestination(site,' https://island.example/world/ '),'https://island.example/world/')
  const home='https://home.example/world/'
  assert.equal(skyDestination(new URL(home+'?return=foo'),undefined,home),'https://sky.obelisk.ar/app')
  assert.equal(skyDestination(new URL('https://home.example/'),undefined,home),null)
  assert.equal(skyDestination(new URL('https://preview.example/')),null)
  for(const bad of ['invalid','http://x.org/','javascript:foo','https://user@x.org/','https://x.org/?url=x','https://x.org/#here','https://lacrypta.vercel.app/app'])
    assert.equal(skyDestination(site,bad),null)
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
