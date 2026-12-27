import assert from 'node:assert/strict'
import {test} from 'node:test'
import {diagnose,frameProbe,meetsTarget,summarize,worstRoute} from '../src/frame-metrics.js'
import {makeReport} from '../src/frame-report.js'

const run=(interval,overrides={})=>summarize('Hall','800×450',Array.from({length:100},(_,i)=>({
  interval:typeof interval==='function'?interval(i):interval,cpu:4,scene:3,visibility:1,
  calls:150,triangles:400000,gpu:{},...overrides
})))
test('Separate high average FPS and stutter. Use nearest-rank p95',()=>{
  const fast=run(1000/60)
  const spiky=run(i=>i<6?53:10)
  assert(meetsTarget(fast))
  assert(!meetsTarget(spiky))
  assert.equal(spiky.p95,53)
  assert.equal(spiky.stalls,6)
  assert.equal(worstRoute([fast,spiky]),spiky)
  assert.match(diagnose(spiky),/tirones/)
})
test('Distinguish a busy main thread, measured GPU passes and an unknown limit',()=>{
  assert.match(diagnose(run(50,{cpu:35,visibility:32})),/visibilidad/)
  assert.match(diagnose(run(50,{cpu:42,scene:40})),/espera gráfica/)
  assert.match(diagnose(run(50,{gpu:{scene:18,post:5}})),/escena 3D/)
  assert.match(diagnose(run(50,{gpu:{scene:3,post:26}})),/efectos finales/)
  const slow=run(50)
  assert.match(diagnose(slow),/sin aislar/)
  assert.match(diagnose(slow,{baseline:20}),/en pausa/)
  assert.match(diagnose(slow,{raw:run(25)}),/efectos finales/)
  assert.match(diagnose(slow,{replay:run(20)}),/resolución/)
  assert.equal(slow.gpu,null)
})
test('Comparison frames never enter the overall FPS or change the worst zone',()=>{
  const slow=run(50),fast=run(1000/60)
  const report=makeReport([slow,fast],{replay:fast,baseline:60},{gpu:'Apple GPU'},'high',false)
  assert.equal(report.worst,slow)
  assert(Math.abs(report.mean-30)<1e-8)
  assert.match(report.gap,/33[.,]3/)
  assert(!/NaN|Infinity/.test(report.text))
})
test('Ignore disjoint queries and release outstanding GPU resources',()=>{
  let released=0,available=false
  const probe=frameProbe({
    getExtension:()=>({}),createQuery:()=>({}),deleteQuery:()=>released++,
    beginQuery(){},endQuery(){},getQueryParameter:()=>available,getParameter:()=>true
  })
  probe.start(0)
  probe.beginGPU('scene')
  probe.endGPU()
  const sample=probe.take()
  probe.poll()
  assert.equal(released,0)
  available=true
  probe.poll()
  assert.deepEqual(sample.gpu,{})
  assert.equal(released,1)
  probe.start(5)
  probe.beginGPU('post')
  probe.endGPU()
  probe.clear()
  assert.equal(released,2)
})
