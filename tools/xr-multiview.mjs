import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {prefer90Hz,frameBudget} from '../src/xr/performance.js'
import {viewSource,multiview} from '../src/xr/multiview.js'
import {eyeFrusta,movableVisibility} from '../src/xr/visibility.js'
import {firstHit,blocks} from '../src/interaction-geometry.js'

test('90 Hz is a request, never the measured application rate',async()=>{
  const seen=[]
  const session={frameRate:72,supportedFrameRates:new Float32Array([72,90]),
    updateTargetFrameRate:async hz=>{seen.push(hz);throw Error('low power')}}
  await prefer90Hz(session)
  assert.equal(frameBudget(session).report().hz,72)
  await prefer90Hz({...session,frameRate:90})
  await prefer90Hz({...session,supportedFrameRates:[72]})
  await prefer90Hz({})
  assert.deepEqual(seen,[90])
})

test('The multiview extension precedes precision and only changes tagged programs',()=>{
  const plain='#version 300 es\nprecision highp float;\n'
  const fragment=plain+'layout(std140) uniform CryptaViews { mat4 xrViews[2]; };\n'
  const vertex=fragment+'#define projectionMatrix xrProjections[gl_ViewID_OVR]\n'+T.ShaderChunk.common
  assert.equal(viewSource(plain),plain)
  assert.ok(viewSource(vertex).startsWith('#version 300 es\n#extension GL_OVR_multiview2 : require\nlayout(num_views=2) in;'))
  assert.ok(!viewSource(vertex).includes('in mat4 viewMatrix'))
  assert.ok(!viewSource(fragment).includes('num_views'))
  assert.equal(multiview({getContext:()=>({getExtension:()=>null})},100,100,true),undefined)
})

test('Bounds needed by either eye survive the XR visibility pass',()=>{
  const eyes=[-.035,.035].map(x=>{
    const eye=new T.PerspectiveCamera(90,1,.03,120)
    eye.position.x=x
    eye.updateMatrixWorld()
    return eye
  })
  const view=eyeFrusta(T.Frustum).set(eyes)
  for(const x of [-.12,.12,0,.15]){
    const box=new T.Box3().setFromCenterAndSize(new T.Vector3(x,0,-.1),new T.Vector3(.001,.001,.001))
    assert.equal(view.intersectsBox(box),x!==.15)
  }
})

test('Occlusion of loose objects is temporary, respects hidden objects and follows movement',()=>{
  const group=new T.Mesh(new T.BoxGeometry(.1,.2,.3)),hidden=group.clone(),scene=new T.Scene()
  scene.add(group,hidden)
  hidden.visible=false
  const view={inView:()=>true,visibility:{hidden:(_,lo)=>lo[0]<1}}
  const pass=movableVisibility([{group,mode:'home'},{group:hidden,mode:'home'}],view)
  pass.select()
  assert.equal(group.visible,false)
  pass.restore()
  assert.equal(group.visible,true)
  assert.equal(hidden.visible,false)
  group.position.x=2
  pass.select()
  assert.equal(group.visible,true)
  pass.restore()
})

test('Finite contact rays skip distant geometry without changing face IDs or ranges',()=>{
  const geometry=new T.PlaneGeometry(4,4,160,160)
  const m=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
  m.scale.set(2,.4,.75)
  m.rotateZ(.2)
  const bounds=new T.Box3().setFromObject(m)
  assert.ok(blocks(geometry).pages)
  const range={...geometry.drawRange}
  for(const [y,far] of [[-.58,1],[.03,.99],[.52,1.01],[0,10],[-.47,Infinity]]){
    const test=new T.Raycaster(new T.Vector3(.127,y,1),new T.Vector3(0,0,-1),0,far)
    const ref=test.intersectObject(m)[0]
    const actual=firstHit(test,[{m,bounds}])
    assert.equal(actual?.faceIndex,ref?.faceIndex)
    assert.equal(actual?.distance,ref?.distance)
    assert.deepEqual(geometry.drawRange,range)
    assert.equal(test.far,far)
  }
})
