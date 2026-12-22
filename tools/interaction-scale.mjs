import assert from 'node:assert/strict'
import {registry} from '../src/interactions/registry.js'
import {resolver} from '../src/interactions/resolver.js'
import {context} from '../src/interactions/context.js'

const input=context('interact','keyboard',true,false)
for(const size of [10,50,100,500]){
 const list=registry(),actions=resolver(list)
 let chosen=-1
 for(let n=0;n<size;n++)list.register({
  id:'target-'+n,priority:n,detect:()=>n===chosen,execute(){}
 })
 for(chosen of [0,size-1,-1]){
  function bench(){
   const start=performance.now()
   let hits=0
   for(let n=0;n<50000;n++)if(actions.resolve(input).status==='available')hits++
   assert.equal(hits,chosen<0?0:50000)
   return (performance.now()-start)/50
  }
  bench()
  const us=Array.from({length:5},bench).sort((a,b)=>a-b)
  console.log({size,chosen,medianUs:+us[2].toFixed(4)})
 }
}
