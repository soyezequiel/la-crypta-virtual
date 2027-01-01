import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {readdir,stat} from 'node:fs/promises'
import {join,extname,relative,sep} from 'node:path'
import {randomBytes} from 'node:crypto'
import {attachments} from './store.mjs'
import {pipeline} from 'node:stream/promises'

const types={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html',
  '.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.webm':'audio/webm',
  '.mp4':'video/mp4','.wasm':'application/wasm','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.m4a':'audio/mp4'}
async function send(req,res,path){
  const {size}=await stat(path)
  res.setHeader('Content-Type',/\.(video|before)\.webm$/.test(path)?'video/webm':types[extname(path).toLowerCase()]||'application/octet-stream')
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
  const start=range?+range[1]:0,end=range?.[2]?Math.min(size-1,+range[2]):size-1
  if(start>end){res.writeHead(416);res.end();return}
  if(range){
    res.statusCode=206
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
  }
  res.setHeader('Accept-Ranges','bytes')
  res.setHeader('Content-Length',end-start+1)
  if(req.method==='HEAD')return res.end()
  await pipeline(createReadStream(path,{start,end}),res)
}
async function parse(req){
  const headers=req.headers
  if(!/^multipart\/form-data;/.test(headers['content-type'])||!(Number(headers['content-length'])<=112e6))
    throw Object.assign(Error('Tamaño o formato inválido'),{status:413})
  const form=await new Request('http://localhost/',{method:'POST',headers,body:req,duplex:'half'}).formData()
  const file=async name=>form.has(name)?Buffer.from(await form.get(name).arrayBuffer()):undefined
  const data=form.get('data')
  const extras={}
  for(const key of Object.keys(attachments))if(form.has(key))extras[key]=await file(key)
  return {extras,id:form.get('id'),status:form.get('status'),text:form.get('text')||'',
    data:data?JSON.parse(data):null,image:await file('image'),audio:await file('audio'),video:await file('video'),
    audioFromVideo:form.get('audioFromVideo')==='1'}
}

export async function serve({site,store,version,port=5196}){
  const files=new Map()
  for(const d of await readdir(site,{recursive:true,withFileTypes:true})){
    if(!d.isFile()||d.name.endsWith('.html')&&d.name!=='index.html')continue
    const path=join(d.parentPath,d.name)
    files.set('/'+relative(site,path).split(sep).join('/'),path)
  }
  const key=randomBytes(24).toString('hex')
  let host
  await store.resume()
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' data: blob:; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'")
    const fail=code=>{res.writeHead(code);res.end()}
    const json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))}
    try{
      const origin='http://'+host
      if(req.headers.host!==host||req.headers.origin&&req.headers.origin!==origin||
        !['same-origin','none',undefined].includes(req.headers['sec-fetch-site']))return fail(403)
      const path=decodeURIComponent(req.url.split('?')[0])
      const read=['GET','HEAD'].includes(req.method)
      if(!path.startsWith('/notes')){
        const file=files.get(path==='/'?'/index.html':path)
        if(!read||!file)return fail(404)
        return await send(req,res,file)
      }
      if(req.headers.authorization!=='Bearer '+key||(!read&&req.headers.origin!==origin))return fail(403)
      if(path==='/notes'){
        if(req.method==='HEAD'){res.setHeader('Content-Type','application/json');return res.end()}
        if(read)return json(await store.all())
        if(req.method==='POST')return json(await store.save({...await parse(req),version}))
      }
      const match=/^\/notes\/(\d{3,10})\/(\d{1,6})\.(json|jpg|webm|(?:video|before|game|mix)\.webm|(?:clean|objects|depth|collision)\.jpg|retry)$/.exec(path)
      if(match){
        const [,id,index,ext]=match
        if(ext==='retry'&&req.method==='POST'){await store.retry(id,+index);return json(true)}
        if(read&&ext!=='retry')return await send(req,res,join(store.dir(id),index+'.'+ext))
      }
      fail(404)
    }catch(e){
      if(res.headersSent)return res.destroy()
      if(e.code==='ENOENT')return fail(404)
      if(e instanceof SyntaxError||e instanceof URIError||e instanceof TypeError)return fail(400)
      if(!e.status)console.error(e)
      fail(e.status||500)
    }
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  host='127.0.0.1:'+server.address().port
  return {server,key,url:'http://'+host+'/#director='+key}
}
