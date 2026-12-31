import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {openStore,statuses} from './store.mjs'

const store=openStore()
const [cmd='list',raw,status,text,path]=process.argv.slice(2)
const id=raw?.padStart(3,'0')
console.log(store.root)
if(cmd==='list'){
  for(const n of await store.all()){
    const event=n.events[n.latest]
    console.log('#'+n.id,n.status,event.place,event.device,JSON.stringify(n.events.at(-1)))
  }
}else if(cmd==='show'){
  const n=await store.get(id)
  const detail=JSON.parse(await readFile(join(store.dir(id),n.latest+'.json')))
  const {frames,lines,...rest}=detail
  console.log(JSON.stringify({note:n,...rest,frames:frames.length,first:frames[0],last:frames.at(-1),
    traces:lines.map(l=>({length:l.length,start:l[0],end:l.at(-1)}))},null,2))
}else if(cmd==='retry'){
  const n=await store.get(id)
  for(const [i,e] of n.events.entries())if(e.audio&&!e.transcript)await store.retry(id,i)
  await store.idle()
}else if(cmd==='state'&&statuses.includes(status)&&text){
  console.log(await store.save({id,status,text,image:path?await readFile(path):null}))
}else{
  throw Error('Usá list, show ID, retry ID o state ID "Para revisar" "Descripción" [captura.jpg]')
}
