import {appendFileSync,existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {decode} from './src/wall-event.js'
export function wallServer(root,share){
 const path=process.env.CRYPTA_ARCHIVE||join(root,'muro.ndjson')
 const records=new Map(),clients=new Set(),people=new Set(),rates=new Map()
 function accept(event,save){
  if(records.has(event?.id))return true
  const entry=decode(event)
  if(!entry||records.size>=4096||(!entry.hide&&people.has(event.pubkey)))return false
  if(save)appendFileSync(path,JSON.stringify(event)+'\n')
  records.set(event.id,event)
  if(!entry.hide)people.add(event.pubkey)
  return true
 }
 if(existsSync(path))for(const line of readFileSync(path,'utf8').split('\n')){
  if(line.trim())try{accept(JSON.parse(line),false)}catch{}
 }
 setInterval(()=>{rates.clear();for(const c of clients)c.write(': ping\n\n')},15000).unref()
 const stream=e=>'id: '+e.id+'\ndata: '+JSON.stringify(e)+'\n\n'
 return (req,res,key)=>{
  res.setHeader('Cache-Control','no-store')
  const end=(n,data)=>{res.writeHead(n,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
  if(key==='/wall/info'&&req.method==='GET')return end(200,{share:share()})
  if(req.method==='GET'&&/^\/wall\/since\/\d+$/.test(key)){
   const cursor=Number(key.split('/').pop())
   return end(200,Array.from(records.values()).slice(cursor,cursor+128))
  }
  if(key==='/wall/live'&&req.method==='GET'){
   if(clients.size>=300)return end(503)
   res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'})
   res.write(': connected\n\n')
   let skip=records.has(req.headers['last-event-id'])
   for(const e of records.values()){
    if(!skip)res.write(stream(e))
    if(e.id===req.headers['last-event-id'])skip=false
   }
   clients.add(res)
   res.on('close',()=>clients.delete(res))
   return
  }
  if(key!=='/wall/sign'||req.method!=='POST'||req.headers['content-type']!=='application/json')return end(404)
  const address=req.socket.remoteAddress==='127.0.0.1'&&req.headers['cf-connecting-ip']||req.socket.remoteAddress
  rates.set(address,(rates.get(address)||0)+1)
  if(rates.get(address)>64)return end(429)
  let body=''
  req.setEncoding('utf8')
  req.on('data',s=>{if(body.length<=26000)body+=s})
  req.on('end',()=>{
   if(body.length>26000)return end(413)
   try{
    const e=JSON.parse(body)
    if(records.has(e.id))return end(200,{id:e.id})
    if(!accept(e,true))return end(409)
    for(const client of clients)client.write(stream(e))
    end(201,{id:e.id})
   }catch{return end(400)}
  })
 }
}
