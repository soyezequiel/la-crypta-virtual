import {beginSession} from '../src/multiplayer/session.js'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Group} from 'three'
import {falls,fallAt} from '../src/multiplayer/falls.js'
let t=0,drops=0
const camera=new PerspectiveCamera()
camera.position.z=1.56
const chair={chair:true,group:new Group()}
const walker={stop(){},aim(){camera.rotation.set(0,0,0)},tick(){camera.position.z=1.56;this.aim()}}
const bottles={held:chair,release(){drops++}}
const lab={objects:new Map([['chair',chair]]),game:{camera,walker,bottles,cafe:{},wake(){}}}
globalThis.performance={now:()=>t}
beginSession(lab)
falls(lab)
const peer={pose:{x:2,y:0,z:1.56}}
const hit={id:'chair',from:[1,0,1],value:{p:[-.2,0,1]},speed:1,throwId:'one'}
lab.impact(peer,hit)
assert.equal(drops,0)
hit.speed=6
lab.impact(peer,hit)
t=300
walker.tick()
assert.equal(lab.fall,1)
assert.equal(fallAt(300),1)
assert.equal(fallAt(2200),0)
assert.equal(fallAt(NaN),0)
assert(camera.position.z<.6)
t=2001
walker.tick()
assert.equal(camera.position.z,1.56)
lab.impact(peer,{...hit,throwId:'two'})
assert.equal(drops,1)
t=4400
lab.impact(peer,hit)
assert.equal(drops,1)
lab.impact(peer,{...hit,throwId:'three'})
assert.equal(drops,2)
lab.disconnect()
console.log('Roce, golpe, caída, recuperación, repetición y protección OK')
