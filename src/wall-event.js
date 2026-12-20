import {verifyEvent} from 'nostr-tools/pure'
import {contacts} from './contacts.js'
export const topic='la-crypta-villanueva-muro-v1'
export const kind=7876
export const colors=['#251f20','#bf3028','#207050','#26589e','#df620e','#853995']
export const widths=[6,11,18]
// Free rectangles in original 2048 x 1200 artwork, outside the tube, wire and table.
export const slots=[
 [44,46],[278,46],[512,46],[746,46],[980,98],[1300,40],[1534,40],[1768,40],
 [32,182],[741,183],[1510,180],[1746,180],[26,622],[1768,621],
 [1814,341],[733,1027],[1462,961],[1775,1034]
]
export const width=212,height=106
export const now=()=>Math.floor(Date.now()/1000)
export const inaugural=t=>t>=Date.parse('2026-12-15T00:00:00-03:00')/1000&&t<Date.parse('2026-12-16T00:00:00-03:00')/1000
export const year=t=>new Date(t*1000-10800000).getUTCFullYear()
export const moderator=key=>contacts.some(c=>c.key===key)
export function template(data){
 return {kind,created_at:now(),tags:[['t',topic]],content:JSON.stringify(data)}
}
const int=(v,n)=>Number.isInteger(v)&&v>=0&&v<n
export function validDrawing({slot,lines,name}){
 if(!int(slot,slots.length)||typeof name!=='string'||name.length>32||!Array.isArray(lines)||!lines.length||lines.length>100)return false
 let points=0
 for(const line of lines){
  if(!Array.isArray(line)||line.length<4||line.length%2||!int(line[0],colors.length)||!int(line[1],widths.length))return false
  for(let i=2;i<line.length;i++)if(!int(line[i],i%2?301:601))return false
  points+=line.length/2-1
 }
 return points<=2400
}
export function decode(e){
 try{
  if(e.kind!==kind||!Number.isSafeInteger(e.created_at)||e.created_at<Date.parse('2026-12-01T00:00:00Z')/1000||e.created_at>now()+120||
     typeof e.content!=='string'||e.content.length>24000||e.tags?.length!==1||
     e.tags[0][0]!=='t'||e.tags[0][1]!==topic||JSON.stringify(e).length>26000)return
  const data=JSON.parse(e.content)
  if(data.hide){
   if(!moderator(e.pubkey)||typeof data.hide!=='string'||!(/^[a-f0-9]{64}$/).test(data.hide))return
  }else if(!validDrawing(data))return
  if(verifyEvent(e))return {event:e,...(data.hide?{hide:data.hide}:{slot:data.slot,lines:data.lines,name:data.name})}
 }catch{/* Invalid data from a relay. */}
}
// Same allocation on every device, even if a pair of drawings arrived out of order.
export function pages(records,hidden=[]){
 const ids=new Set(hidden),people=new Set(),result=[[]]
 for(const r of records)if(r.hide)ids.add(r.hide)
 for(const r of records.filter(r=>!r.hide).sort((a,b)=>a.event.created_at-b.event.created_at||a.event.id.localeCompare(b.event.id))){
  if(people.has(r.event.pubkey))continue
  people.add(r.event.pubkey)
  if(ids.has(r.event.id))continue
  let page=result.at(-1)
  if(page.filter(Boolean).length===slots.length)result.push(page=[])
  let i=r.slot
  while(page[i])i=(i+1)%slots.length
  page[i]=r
 }
 return result
}
