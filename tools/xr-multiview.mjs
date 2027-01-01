import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {requestRate,configureFoveation,frameBudget} from '../src/xr/performance.js'
import {viewSource,multiview,rangeBatch} from '../src/xr/multiview.js'
import {eyeHistory,eyeBuffers} from '../src/xr/edge-history.js'
import {eyeFrusta,movableVisibility,stereoProxies} from '../src/xr/visibility.js'
import {streetVisibility} from '../src/xr/street.js'
import {firstHit,blocks} from '../src/interaction-geometry.js'

test('72 Hz by default, with the negotiated rate retained on refusal',async()=>{
  const seen=[]
  const session={frameRate:72,supportedFrameRates:new Float32Array([72,90]),
    updateTargetFrameRate:async hz=>{seen.push(hz);throw Error('low power')}}
  await requestRate({...session,frameRate:90})
  await requestRate(session,90)
  assert.equal(frameBudget(session).report().hz,72)
  await requestRate(session)
  await requestRate({...session,frameRate:90,supportedFrameRates:[90]})
  await requestRate({})
  assert.deepEqual(seen,[72,90])
})

test('Optional foveation hint keeps the existing quality and tolerates unavailable layers',()=>{
  assert.equal(configureFoveation({fixedFoveation:0}),.28)
  for(const layer of [{},{fixedFoveation:null},Object.freeze({fixedFoveation:0})])
    assert.equal(configureFoveation(layer),null)
})

test('Multi draw keeps disjoint ranges in order, converting index offsets to bytes only',()=>{
  const cache=new WeakMap(),m=new T.Mesh(),g=m.geometry
  for(const bytes of [2,4,1]){
    const Type=bytes===2?Uint16Array:Uint32Array
    g.setIndex(bytes===1?null:new T.BufferAttribute(new Type(256),1))
    g.clearGroups()
    for(let i=0;i<20;i++)g.addGroup(i*12,6)
    const batch=rangeBatch(m,g,cache)
    assert.equal(batch.matrixWorld,m.matrixWorld)
    assert.equal(batch._multiDrawCount,20)
    assert.equal(batch._multiDrawStarts[19],19*12*bytes)
    assert.equal(batch._multiDrawCounts[19],6)
    g.groups.splice(0,5)
    assert.equal(rangeBatch(m,g,cache),batch)
    assert.equal(batch._multiDrawCount,15)
    assert.equal(batch._multiDrawStarts[0],60*bytes)
    assert.equal(m.isBatchedMesh,undefined)
  }
})

test('The multiview extension precedes precision and only changes tagged programs',()=>{
  const plain='#version 300 es\nprecision highp float;\n'
  const fragment=plain+'layout(std140) uniform CryptaViews { mat4 xrViews[2]; };\n'
  const vertex=fragment+'#define projectionMatrix xrProjections[gl_ViewID_OVR]\n'+T.ShaderChunk.common
  assert.equal(viewSource(plain),plain)
  const draw=vertex.replace('#version 300 es\n','#version 300 es\n#extension GL_ANGLE_multi_draw : require\n')
  assert.ok(viewSource(draw).startsWith('#version 300 es\n#extension GL_OVR_multiview2 : require\n#extension GL_ANGLE_multi_draw : require\n'))
  assert.ok(viewSource(vertex).includes('layout(num_views=2) in;\nlayout(std140)'))
  assert.ok(!viewSource(vertex).includes('in mat4 viewMatrix'))
  assert.ok(!viewSource(fragment).includes('num_views'))
  assert.equal(multiview({getContext:()=>({getExtension:()=>null})},100,100,true),undefined)
})

test('XR history uses the previous asymmetric lens per eye and resets on cuts, scale or lighting changes',()=>{
  const views=[-1,1].map(sign=>{
    const eye=new T.PerspectiveCamera(96,1,.03,120)
    eye.viewport=new T.Vector4(0,0,1209,1267)
    eye.position.x=sign*.032
    eye.projectionMatrix.elements[8]=sign*.1
    eye.updateMatrixWorld()
    const update=eyeHistory()
    assert.ok(update(eye,0).elements.every(n=>n===0))
    const point=new T.Vector3(.05,.38,-3)
    return {eye,update,point,expected:point.clone().project(eye)}
  })
  for(const {eye,update,point,expected} of views){
    eye.position.z+=.04
    eye.rotateY(.05)
    eye.projectionMatrix.elements[8]=0
    eye.updateMatrixWorld()
    const actual=point.applyMatrix4(eye.matrixWorldInverse).applyMatrix4(update(eye,0))
    assert.ok(actual.distanceTo(expected)<1e-6)
    for(const change of [()=>eye.viewport.z++,()=>eye.position.x++,()=>eye.rotateY(1)]){
      change()
      eye.updateMatrixWorld()
      assert.ok(update(eye,0).elements.every(n=>n===0))
      assert.ok(update(eye,0).elements.some(n=>n!==0))
    }
    assert.ok(update(eye,1).elements.every(n=>n===0))
  }
})

test('Temporal buffers isolate eyes and never sample the current draw target',()=>{
  const buffers=eyeBuffers(2,1000,1100)
  const uniforms={previousColor:{},previousEye:{},stableScale:{value:new T.Vector2()}}
  const held=[],allocated=new Set(),disposed=[]
  for(let frame=0;frame<7;frame++)for(let i=0;i<2;i++){
    const eye=new T.PerspectiveCamera(90,1,.03,120)
    const w=frame<3?720:1000,h=frame<3?792:1100
    eye.viewport=new T.Vector4(i*w,0,w,h)
    eye.position.set(i*.064,0,frame<6?0:1)
    eye.updateMatrixWorld()
    const next=buffers.next(i,eye,Number(frame>=5),uniforms)
    if(!allocated.has(next))next.addEventListener('dispose',()=>disposed.push(next))
    allocated.add(next)
    assert.deepEqual(next.viewport.toArray(),[0,0,w,h])
    assert.deepEqual(uniforms.stableScale.value.toArray(),[w/1000,h/1100])
    assert.ok(!held.includes(next.texture))
    assert.equal(uniforms.previousColor.value,[0,3,5,6].includes(frame)?null:held[i])
    held[i]=next.texture
    for(let j=0;j<=i;j++)assert.equal(buffers.current(j),held[j])
  }
  assert.equal(allocated.size,3)
  buffers.dispose()
  assert.equal(disposed.length,3)
  assert.deepEqual(new Set(disposed),allocated)
})

test('XR street subsets preserve matrix, surface ID, color, detail and original geometry on re-entry',()=>{
  const g=new T.BoxGeometry(),n=96,scene=new T.Scene()
  const m=new T.InstancedMesh(g,new T.MeshBasicMaterial(),n)
  g.setAttribute('surface',new T.InstancedBufferAttribute(Float32Array.from({length:n},(_,i)=>i+500),1))
  m.userData.street=true
  for(let i=0;i<n;i++){
    m.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0))
    m.setColorAt(i,new T.Color(i/128,0,0))
  }
  m.computeBoundingSphere()
  scene.add(m)
  let right=96,blocked=16
  const pass=streetVisibility([{m}],{inView:box=>box.min.x<right-1,
    visibility:{hidden:p=>p.start===blocked}})
  for(const [end,omit] of [[64,16],[48,0],[96,-1],[0,-1],[64,32],[64,32],[96,64]]){
    right=end;blocked=omit
    g.setDrawRange(0,end===48?12:36)
    pass.select()
    const list=scene.children.filter(o=>o.visible)
    assert.equal(list.length,end?1:0)
    if(end){
      const [draw]=list
      const ids=Array.from({length:end},(_,i)=>i).filter(i=>omit<0||i<omit||i>=omit+16)
      assert.equal(draw.count,ids.length)
      assert.equal(draw.geometry.drawRange.count,g.drawRange.count)
      for(const [j,id] of ids.entries()){
        assert.equal(draw.instanceMatrix.array[16*j+12],id)
        assert.equal(draw.instanceColor.getX(j),id/128)
        assert.equal(draw.geometry.attributes.surface.getX(j),id+500)
      }
    }
    pass.restore()
    assert.deepEqual(scene.children.filter(o=>o.visible),[m])
    assert.equal(m.count,n)
  }
  pass.dispose()
  assert.deepEqual(scene.children,[m])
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

test('Clipping child cells against remaining planes matches both asymmetric eye tests',()=>{
  const eyes=[-1,1].map(sign=>{
    const eye=new T.PerspectiveCamera(87,.94,.03,45)
    eye.projectionMatrix.elements[8]=sign*.12
    eye.position.set(sign*.035,.2,1)
    eye.rotation.set(.1,.32,-.07)
    eye.updateMatrixWorld()
    return eye
  })
  const view=eyeFrusta(T.Frustum).set(eyes)
  const parent=new T.Box3(),child=new T.Box3()
  const seen=new Set()
  for(let i=0;i<900;i++){
    const center=new T.Vector3(Math.sin(i)*7,Math.cos(i*5)*6,1-(i%31)*.4)
    parent.setFromCenterAndSize(center,new T.Vector3(2,2,2))
    const mask=view.regionMask(parent)
    seen.add(Math.sign(mask))
    for(let j=0;j<8;j++){
      child.min.set(j&1?.1:-1,j&2?.1:-1,j&4?.1:-1).add(center)
      child.max.copy(child.min).addScalar(.88)
      assert.equal(mask>=0&&(!mask||view.intersectsCell(child,mask)),view.intersectsBox(child))
    }
  }
  assert.equal(seen.size,3)
})

test('Only the eye pass substitutes visible ironwork and restores it for reflections and shadows',()=>{
  const bars={visible:true,xrProxy:{visible:false}},post={visible:true}
  const pass=stereoProxies([{m:bars},{m:post}])
  for(const shown of [true,false,true]){
    bars.visible=shown
    pass.select()
    assert.deepEqual([bars.visible,bars.xrProxy.visible,post.visible],[false,shown,true])
    pass.restore()
    assert.deepEqual([bars.visible,bars.xrProxy.visible,post.visible],[shown,false,true])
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
