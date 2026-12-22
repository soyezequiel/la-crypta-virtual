import assert from 'node:assert/strict'
import {breeze,clothTexture,garment} from '../src/multiplayer/cloth.js'
import {characters} from '../src/multiplayer/characters.js'
import {visitor} from '../src/multiplayer/avatars/visitor.js'

const texture=clothTexture(2)
const {data,width,height}=texture.image
const stride=width*4,slot=height*stride/2
const neutral=bytes=>bytes.every(v=>v===128)

for (const {clothing} of [visitor,...characters.values()]) {
  for (const fps of [24,60,120]) {
    const cloth=garment(clothing)
    const pos={x:0,y:0,z:0}
    for(let i=0;i<fps;i++) {
      const t=i/fps
      pos.y=2*t
      cloth.motion.swing=Math.sin(10*t)
      cloth.motion.rise=.02*Math.abs(cloth.motion.swing)
      cloth.update(t,pos,t*.4)
    }
    cloth.write(texture,1)
    assert(neutral(data.subarray(0,slot)),'another instance was affected')
    for(const row of [0,6,10]) {
      const start=slot+row*stride
      assert(neutral(data.subarray(start,start+stride/2)),'a sewn edge moved')
      assert(!neutral(data.subarray(start+stride,start+4*stride)),'a panel stayed rigid')
      const n=row?8:12
      const edge=start+3*stride
      assert.deepEqual(data.slice(edge,edge+4),data.slice(edge+n*4,edge+n*4+4))
    }
    cloth.motion.swing=cloth.motion.rise=0
    for(let i=fps;i<4*fps;i++) cloth.update(i/fps,pos,.4)
    cloth.write(texture,1)
    assert(!cloth.moving && neutral(data),'did not settle')
    for(let i=0;i<fps/2;i++) cloth.update(4+i/fps,pos,.4,0,breeze(i/fps))
    assert(cloth.moving)
    pos.y+=3
    cloth.update(4.5,pos,.4)
    cloth.write(texture,1)
    assert(!cloth.moving && neutral(data),'teleport stretched garment')
    cloth.update(4.6,pos,.82)
    assert(cloth.moving)
    cloth.update(5,pos,.82)
    assert(!cloth.moving,'resuming a tab kept old velocity')
    for(let i=1;i<=fps*2;i++) {
      const down=Math.max(0,Math.min(1,i/fps*4,(2-i/fps)*2.4))
      cloth.update(5+i/fps,pos,.82,down)
      cloth.write(texture,1)
      assert(!data.subarray(slot).includes(0),'invalid or overflowing displacement')
    }
  }
}
texture.dispose()
console.log('OK · prendas del catálogo y visitante, 24/60/120 Hz, costuras, reposo, ráfaga, salto, giro y caída')
