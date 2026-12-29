import {owner} from '../multiplayer/identity.js'
import {decode,kinds,topic} from './events.js'

export function ideaNotifications(lab){
  if(!lab.ideaMode||lab.ideaMode==='guest')return
  const {account}=lab.identity
  const storage=topic+':seen:'+account
  const seen=new Set()
  try{
    for(const id of JSON.parse(localStorage.getItem(storage)??'[]'))seen.add(id)
  }catch{}
  const notice=document.createElement('div')
  notice.id='idea-notice'
  notice.setAttribute('role','status')
  notice.hidden=true
  document.body.append(notice)
  const queue=[]
  let timer
  function next(){
    timer=null
    if(queue.length&&(document.hidden||document.querySelector('dialog[open]'))){
      timer=setTimeout(next,500)
      return
    }
    notice.hidden=!queue.length
    if(notice.hidden)return
    const row=queue.shift()
    notice.textContent='¡Implementamos tu idea «'+row.data.title+'»!'
    seen.add(row.id)
    try{localStorage.setItem(storage,JSON.stringify([...seen].slice(-500)))}catch{}
    timer=setTimeout(next,9000)
  }
  lab.ideaInbox={
    filter:{kinds:[kinds.status],authors:[owner],'#t':[topic],'#p':[account]},
    receive(event){
      const row=decode(event)
      if(row?.kind!==kinds.status||row.recipient!==account||row.data.status!=='Implementada'||
          seen.has(row.id)||queue.some(item=>item.id===row.id))return
      queue.push(row)
      if(!timer)next()
    }
  }
  lab.lifecycle.add(()=>{
    clearTimeout(timer)
    notice.remove()
    delete lab.ideaInbox
  })
}
