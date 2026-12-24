import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const dir=process.argv[3]||'work/world-series'
assert(process.argv[2],'Uso: node tools/world-series.mjs ruta/al/launch.mjs/anterior [directorio]')
mkdirSync(dir,{recursive:true})
const samples={base:[],current:[]}
for(let i=0;i<3;i++){
  // Alternate order. Measurements share a GPU, never a browser or HTTP cache.
  for(const name of i%2?['current','base']:['base','current']){
    const file=`${dir}/${name}-${i}.json`
    execFileSync(process.execPath,['tools/world-bench.mjs',file,name==='base'?process.argv[2]:'launch.mjs'],{stdio:['ignore','ignore','inherit']})
    samples[name].push(JSON.parse(readFileSync(file)))
  }
}
function median(rows){
  const first=rows[0]
  if(typeof first==='number')return rows.toSorted((a,b)=>a-b)[1]
  if(!first||typeof first!=='object'||Array.isArray(first))return
  return Object.fromEntries(Object.keys(first).map(k=>[k,median(rows.map(r=>r[k]))]).filter(([,v])=>v!==undefined))
}
const reference=samples.base[0]
for(const run of [...samples.base,...samples.current]){
  assert.equal(run.browser,reference.browser)
  assert.equal(run.frames.gpu,reference.frames.gpu)
  assert.equal(run.frames.quality,'high')
  assert.equal(run.frames.views,reference.frames.views)
}
// PNG hashes are smoke checks. Use world-compare for controlled clocks,
// canvas rasterization and a per-channel diff across the whole tour.
const result={browser:reference.browser,gpu:reference.frames.gpu,quality:reference.frames.quality}
for(const [name,runs] of Object.entries(samples)){
  const {cold,reload,frames}=median(runs)
  const changedViews=runs.map(run=>Object.keys(reference.images).filter(id=>run.images[id]!==reference.images[id]))
  result[name]={cold,reload,frames,changedViews}
}
const json=JSON.stringify(result,null,2)
writeFileSync(`${dir}/summary.json`,json+'\n')
console.log(json)
