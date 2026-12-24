import {networkInterfaces} from 'node:os'
import {wallServer} from './wall-bundle.mjs'
import {createServer} from 'node:http'
import {createReadStream, readdirSync, statSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
const base=join(dirname(fileURLToPath(import.meta.url)),'dist')
const files=new Map()
const types={mp3:'audio/mpeg',mp4:'video/mp4',html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',jpg:'image/jpeg',png:'image/png',webp:'image/webp',json:'application/json',svg:'image/svg+xml'}
for(const key of readdirSync(base,{recursive:true})){
  const path=join(base,key)
  const info=statSync(path)
  if(info.isFile())files.set('/'+key.replaceAll('\\','/'),{path,size:info.size,type:types[key.split('.').pop()]||'application/octet-stream'})
}
const lan=()=>process.env.CRYPTA_LAN_IP||Object.entries(networkInterfaces())
 .filter(([name])=>!/virtual|vEthernet|VMware|loopback/i.test(name))
 .flatMap(([,addresses])=>addresses).find(a=>!a.internal&&a.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(a.address))?.address
const internet=process.argv.includes('--internet')
let publicURL=''
const host=internet||process.env.CRYPTA_PRIVATE?'127.0.0.1':'0.0.0.0'
const share=()=>publicURL||process.env.CRYPTA_PUBLIC_URL||(host==='0.0.0.0'&&lan()?'http://'+lan()+':'+(server.address()?.port||port)+'/':'')
const wall=wallServer(dirname(base),share)
const server=createServer((req,res)=>{
  let key=req.url.split('?')[0]
  if(key.startsWith('/wall/'))return wall(req,res,key)
  const file=files.get(key==='/'?'/index.html':key)
  if(!file||!['HEAD','GET'].includes(req.method)){res.writeHead(404);res.end();return}
  const headers={'Content-Type':file.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}
  let start=0,end=file.size-1,status=200
  if(file.type==='video/mp4'){
    headers['Accept-Ranges']='bytes'
    const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
    if(range){
      if(range[1])start=Number(range[1])
      else start=Math.max(0,file.size-Number(range[2]))
      if(range[1]&&range[2])end=Math.min(end,Number(range[2]))
      if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+file.size});res.end();return}
      status=206
      headers['Content-Range']='bytes '+start+'-'+end+'/'+file.size
    }
  }
  res.writeHead(status,{...headers,'Content-Length':end-start+1})
  if(req.method==='HEAD')res.end()
  else {
    const source=createReadStream(file.path,{start,end})
    res.on('close',()=>source.destroy())
    source.on('error',()=>res.destroy()).pipe(res)
  }
})
const port=internet?0:Number(process.env.CRYPTA_PORT||5188)
let url='http://127.0.0.1:'+port+'/'
function open(){
  const view=['sillas','velas','frasco','cocina','chimenea'].find(name=>process.argv.includes('--'+name))
  const startURL=url+(view?'#'+view:'')
  console.log('La Crypta · '+startURL)
  if(host==='0.0.0.0'&&lan())console.log('Prueba en celular · http://'+lan()+':'+server.address().port+'/?fps=1')
  if(share())console.log('Muro · '+share()+'firma.html')
  if(process.argv.includes('--open'))spawn('explorer.exe',[startURL],{windowsHide:true,detached:true,stdio:'ignore'}).unref()
}
server.on('error',async err=>{
  if(err.code==='EADDRINUSE'){
    const res=await fetch(url).catch(()=>null)
    if(res?.ok&&(await res.text()).includes('La Crypta · Buenos Aires')){
      // A launcher left open during a rebuild may have the previous asset list.
      const bundle=[...files.keys()].find(key=>key.startsWith('/assets/index-')&&key.endsWith('.js'))
      const check=bundle&&await fetch(new URL(bundle,url),{method:'HEAD'}).catch(()=>null)
      if(check?.ok)return open()
      if(!process.env.CRYPTA_PORT){
        server.removeListener('listening',open)
        return server.listen(0,host,()=>{
          url='http://127.0.0.1:'+server.address().port+'/'
          open()
        })
      }
    }
  }
  console.error(err);process.exitCode=1
})
server.listen(port,host,async()=>{
 url='http://127.0.0.1:'+server.address().port+'/'
 if(!internet)return open()
 try{
  const {broadcast}=await import('./cc-internet.mjs')
  await broadcast(url,address=>{publicURL=address;open()})
 }catch(e){
  console.error('No se pudo iniciar la CC por internet.',e.message)
  server.close()
  process.exitCode=1
 }
})
