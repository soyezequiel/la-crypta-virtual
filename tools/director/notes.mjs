import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {related,reviewTake} from '../../src/director/related.js'
import {openStore,statuses} from './store.mjs'

const store=openStore(process.env.DIRECTOR_TEST_ROOT||undefined)
const [cmd='list',raw,status,text,path]=process.argv.slice(2)
const id=raw?.padStart(3,'0')
console.log(store.root)
if(cmd==='list'){
  for(const n of await store.all()){
    const event=n.events[reviewTake(n)]
    console.log('#'+n.id,n.status,event.place,event.device,JSON.stringify(n.events.at(-1)))
  }
}else if(cmd==='show'){
  const n=await store.get(id)
  const detail=JSON.parse(await readFile(join(store.dir(id),reviewTake(n)+'.json')))
  const nearby=(await store.all()).filter(x=>related(n,x)).map(x=>x.id)
  const {frames,lines,world,...rest}=detail
  console.log(JSON.stringify({note:n,nearby,...rest,world:world&&{samples:world.timeline.length,errors:world.errors,xr:world.xr},frames:frames.length,first:frames[0],last:frames.at(-1),
    traces:lines.map(l=>({length:l.length,start:l[0],end:l.at(-1)}))},null,2))
}else if(cmd==='retry'){
  const n=await store.get(id)
  for(const [i,e] of n.events.entries())if(e.audio&&!e.transcript)await store.retry(id,i)
  await store.idle()
}else if(cmd==='state'&&statuses.includes(status)&&text){
  const tests=process.argv[7]
  let change
  if(tests){
    const git=(...args)=>execFileSync('git',args,{encoding:'utf8',windowsHide:true}).trim()
    const commit=git('rev-parse','--verify','--end-of-options',(process.argv[8]||'HEAD')+'^{commit}')
    const files=git('show','--format=','--name-only','-z',commit).split('\0').filter(Boolean)
    change={commit,files,tests}
  }
  console.log(await store.save({id,status,text,change,image:path&&path!=='-'?await readFile(path):null}))
}else{
  throw Error('Usá list, show ID, retry ID o state ID "Para revisar" "Descripción" [captura.jpg o -] [pruebas] [commit]')
}
