import {spawn} from 'node:child_process'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

// Use a pinned official Windows x64 release. Never execute an unverified download.
const version='2026.12.0'
const digest='d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba'
const hash=b=>createHash('sha256').update(b).digest('hex')
export async function binary(){
 const dir=fileURLToPath(new URL('./work/cc/',import.meta.url))
 const path=join(dir,'cloudflared-'+version+'.exe')
 const previous=await readFile(path).catch(()=>null)
 if(previous&&hash(previous)===digest)return path
 console.log('Descargando cloudflared verificado de Cloudflare…')
 const res=await fetch('https://github.com/cloudflare/cloudflared/releases/download/'+version+'/cloudflared-windows-amd64.exe',{signal:AbortSignal.timeout(90000)})
 if(!res.ok)throw Error('No se pudo obtener cloudflared.')
 const data=new Uint8Array(await res.arrayBuffer())
 if(hash(data)!==digest)throw Error('No se pudo verificar cloudflared.')
 await mkdir(dir,{recursive:true})
 await writeFile(path,data)
 return path
}
export function publicAddress(log){
 const hostname=/https:\/\/[a-z0-9-]+\.trycloudflare\.com(?=\s|\/|$)/i.exec(log)?.[0]
 return hostname?hostname+'/':null
}
export async function broadcast(url,onReady){
 const path=await binary()
 const tunnel=spawn(path,['tunnel','--no-autoupdate','--url',url],{windowsHide:true,stdio:['ignore','pipe','pipe']})
 let log='',active=false
 const timeout=setTimeout(()=>{console.error('No se pudo abrir el enlace temporal.');tunnel.kill()},60000)
 function read(chunk){
  log=(log+chunk.toString()).slice(-8000)
  const address=publicAddress(log)
  if(!active&&address){
   active=true
   clearTimeout(timeout)
   onReady(address)
  }
 }
 tunnel.stdout.on('data',read)
 tunnel.stderr.on('data',read)
 tunnel.once('error',err=>console.error(err.message))
 tunnel.once('close',()=>{
  clearTimeout(timeout)
  if(!active)console.error(log)
  console.log('Se cerró el enlace de la CC.')
  process.exit(active?0:1)
 })
 process.once('exit',()=>tunnel.kill())
 process.once('SIGINT',()=>process.exit(0))
 process.once('SIGTERM',()=>process.exit(0))
}
