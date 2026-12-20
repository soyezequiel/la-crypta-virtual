import assert from 'node:assert/strict'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {decode,pages,slots,template,width,height,inaugural} from '../src/wall-event.js'
import {publicAddress} from '../cc-internet.mjs'
const line={name:'Ana',slot:0,lines:[[5,1,0,0,600,300]]}
const key=generateSecretKey()
const signed=(data,k=key)=>finalizeEvent(template(data),k)
const one=signed(line)
assert(decode(one))
assert(!decode(JSON.parse(JSON.stringify({...one,content:'malformed'}))))
for(const bad of [{lines:[[3,1,0,-1]]},{lines:[[6,1,0,20]]},{lines:[[5,0,300,301]]},
 {lines:[]},{slot:-1},{lines:Array(101).fill([1,1,0,0])},{hide:one.id}]){
 assert(!decode(signed({...line,...bad})))
}
const all=[decode(one),decode(signed({...line,slot:1}))]
for(let i=0;i<slots.length+1;i++)all.push(decode(signed(line,generateSecretKey())))
const layout=pages(all)
assert.deepEqual(layout,pages([...all].reverse()))
assert.equal(layout.length,2)
assert.equal(layout[1].filter(Boolean).length,2)
assert.equal(pages(all,[layout[0][0].event.id]).flat().length,slots.length+1)
for(const [i,[x,y]] of slots.entries()){
 assert(x>=0&&y>=0&&x+width<=2048&&y+height<=1200)
 for(const [u,v] of slots.slice(i+1))assert(Math.abs(x-u)>=width||Math.abs(y-v)>=height)
}
assert(inaugural(Date.parse('2026-12-15T03:00:00Z')/1000))
assert(!inaugural(Date.parse('2026-12-16T03:00:00Z')/1000))
assert.equal(publicAddress(' | https://demo-123.trycloudflare.com     |'),'https://demo-123.trycloudflare.com/')
assert(!publicAddress('https://demo.trycloudflare.com.fake'))
console.log('Signed events, moderation, pagination, inauguration, geometry and URL OK.')
