import {verifyEvent} from 'nostr-tools/pure'
import {isKey,now,owner} from '../multiplayer/identity.js'

export const topic='la-crypta-ideas-v1'
export const kinds={idea:8750,comment:8751,vote:8752,status:8753,visibility:8754}
export const states=['Nueva','Considerando','Planificada','En desarrollo','Implementada','Descartada']
export const limits={title:100,text:2400,comment:800}
export const privateAction=kind=>kind===kinds.status||kind===kinds.visibility

export function request(kind,data,idea,previous){
  const tags=[['t',topic]]
  if(idea)tags.push(['e',idea.id],['p',idea.author])
  return {kind,tags,created_at:Math.max(now(),(previous?.created_at??0)+1),content:JSON.stringify(data)}
}

const validText=(value,max)=>typeof value==='string'&&value.trim()&&value.length<=max
export function decode(event){
  try{
    const {kind,id,tags,pubkey,created_at,content}=event
    if(!Object.values(kinds).includes(kind)||!isKey(id)||!isKey(pubkey)||
        !Number.isSafeInteger(created_at)||created_at<0||created_at>now()+30||
        content.length>16000||tags[0][0]!=='t'||tags[0][1]!==topic||
        (privateAction(kind)&&pubkey!==owner))return
    const data=JSON.parse(content)
    const root=kind===kinds.idea
    if(!root&&(tags[1][0]!=='e'||!isKey(tags[1][1])||tags[2][0]!=='p'||!isKey(tags[2][1])))return
    if(root&&!(validText(data.title,limits.title)&&validText(data.text,limits.text)))return
    if(kind===kinds.comment&&!validText(data.text,limits.comment))return
    if(kind===kinds.status&&(!states.includes(data.status)||!validText(data.title,limits.title)))return
    if(kind===kinds.visibility&&typeof data.hidden!=='boolean')return
    if(kind===kinds.vote&&typeof data.up!=='boolean')return
    if(!verifyEvent(event))return
    return {id,kind,author:pubkey,created_at,data,root:root?id:tags[1][1],recipient:root?pubkey:tags[2][1]}
  }catch{return}
}

export const chronological=(a,b)=>a.created_at-b.created_at||a.id.localeCompare(b.id)

// Rebuild independently of arrival order. A moderation event may arrive
// before its proposal, on a different relay or on an earlier history page.
export function collect(records){
  const ideas=new Map()
  for(const row of records){
    if(row.kind===kinds.idea)ideas.set(row.id,{...row,comments:[],votes:new Map(),score:0,status:states[0],hidden:false})
  }
  for(const row of records){
    const idea=ideas.get(row.root)
    if(!idea||row.recipient!==idea.author)continue
    if(row.kind===kinds.comment)idea.comments.push(row)
    if(row.kind===kinds.vote){
      const previous=idea.votes.get(row.author)
      if(!previous||chronological(previous,row)<0)idea.votes.set(row.author,row)
    }
    if(row.kind===kinds.status&&(!idea.change||chronological(idea.change,row)<0)){
      idea.change=row
      idea.status=row.data.status
    }
    if(row.kind===kinds.visibility&&(!idea.visibility||chronological(idea.visibility,row)<0)){
      idea.visibility=row
      idea.hidden=row.data.hidden
    }
  }
  for(const idea of ideas.values()){
    idea.comments.sort(chronological)
    for(const vote of idea.votes.values())if(vote.data.up)idea.score++
  }
  return [...ideas.values()]
}
