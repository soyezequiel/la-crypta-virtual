import test from 'node:test'
import assert from 'node:assert/strict'
import {createDaylight,exteriorWeight,sunDirection} from '../src/daylight.js'

test('daylight follows the street, garden and balconies, not the rooms behind them',()=>{
  for(const [x,y,z] of [[9.32,-9.18,1.56],[4.42,26.57,2.97],[8.29,16.94,7.66],
    [.93,14.77,4.52],[1.8,2,7.64],[7.23,18.28,1.59]]){
    assert.equal(exteriorWeight({x,y,z}),1)
  }
  for(const [x,y,z] of [[6.52,7.39,4.68],[8.48,14.22,7.61],[7.65,13.36,4.96],
    [8.67,16.78,1.57],[3.16,13.84,4.96],[1.46,8.28,1.57],[5.56,2.03,1.59]]){
    assert.equal(exteriorWeight({x,y,z}),0)
  }
})

test('crossing each doorway fades in continuously from the indoor side',()=>{
  for(const [x,z,start,end] of [[8,4.96,.31,-.7],[1.6,1.56,3.4,2.5],
    [.9,4.96,12.89,13.8],[8.4,1.56,17.29,18.2],[8.4,7.64,14.76,15.6]]){
    let previous=0
    for(let i=0;i<=100;i++){
      const weight=exteriorWeight({x,y:start+(end-start)*i/100,z})
      assert(weight>=previous&&weight-previous<.025)
      previous=weight
    }
    assert.equal(previous,1)
  }
})

test('the same uniforms restore indoor and night settings after an outdoor view',()=>{
  const light=createDaylight(),outside={x:4,y:-9,z:1.56}
  const original=JSON.stringify([light.post,light.street,light.fittings])
  const settings=light.post.finishSettings.value
  for(const night of [1,0]){
    light.update(outside,0)
    assert.deepEqual(settings.toArray(),[.221,.009,1.025,1.13])
    assert.equal(light.vehicleDir.value,sunDirection)
    for(const {value} of Object.values(light.fittings))assert(value.distanceTo(sunDirection)<1e-12)
    light.update(night?outside:{x:6,y:8,z:4.96},night)
    assert.equal(JSON.stringify([light.post,light.street,light.fittings]),original)
    assert.equal(light.post.finishSettings.value,settings)
  }
})
