import {build} from 'vite'
import {join} from 'node:path'
import {existsSync,writeFileSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createServer} from 'node:net'
import {base,openStore} from './store.mjs'
import {serve} from './server.mjs'

const site=join(base,'site')
const port=5196
const quest=process.argv.includes('--quest')
const win={windowsHide:true,encoding:'utf8'}
const stopFile=join(base,'cerrar-director')
if(process.argv.includes('--stop')){
  if(existsSync(base))writeFileSync(stopFile,'')
  process.exit(0)
}
// Check before Vite empties the private output used by a running session.
const probe=createServer()
await new Promise((resolve,reject)=>{
  probe.once('error',reject).listen(port,'127.0.0.1',()=>probe.close(resolve))
}).catch(error=>{
  if(error.code!=='EADDRINUSE')throw error
  console.error('El puerto 5196 está ocupado. Cerrá la sesión anterior con Ctrl+C antes de iniciar otra.')
  process.exit(1)
})
if(!process.argv.includes('--serve')){
  await build({mode:'director',base:'./',logLevel:'warn',build:{outDir:site,emptyOutDir:true}})
}
if(process.argv.includes('--build'))process.exit(0)
let version={built:new Date().toISOString()}
try{
  const git=(...args)=>execFileSync('git',args,win).trim()
  version.commit=git('rev-parse','HEAD')
  version.modified=!!git('status','--porcelain')
}catch{}
const store=openStore()
const {url,server}=await serve({site,store,version,port})
let unlinkQuest
function close(){
  try{unlinkQuest?.()}catch{}
  server.close(()=>process.exit())
  server.closeIdleConnections()
}
process.once('SIGINT',close)
process.once('SIGTERM',close)
rmSync(stopFile,{force:true})
const checkClose=setInterval(()=>{
  if(!existsSync(stopFile))return
  clearInterval(checkClose)
  rmSync(stopFile,{force:true})
  close()
},1000)
checkClose.unref()
console.log('\nModo Director · Abrí esta dirección privada en esta PC\n'+url+'\n\nDatos locales en '+store.root+'\nCtrl+C para cerrar')
if(process.argv.includes('--open'))execFileSync('rundll32.exe',['url.dll,FileProtocolHandler',url],win)
if(quest){
  const adb=process.env.DIRECTOR_ADB||[join(base,'platform-tools','adb.exe'),
    join(process.env.LOCALAPPDATA||'','Android','Sdk','platform-tools','adb.exe')].find(existsSync)||'adb'
  const run=(...args)=>execFileSync(adb,args,{...win,timeout:15000,stdio:['ignore','pipe','pipe']})
  const tcp='tcp:'+port
  try{
    // Only use a Quest already authorized in ADB. Never discover or pair devices.
    const devices=run('devices','-l').split(/\r?\n/).filter(row=>/^\S+\s+device\s/.test(row)&&/model:.*Quest/i.test(row))
    const wired=devices.filter(row=>!row.split(/\s/)[0].includes(':')&&!row.includes('_adb-tls-connect'))
    const candidates=wired.length?wired:devices
    if(candidates.length!==1)throw Error('Se necesita una sola Quest autorizada.')
    const serial=candidates[0].split(/\s/)[0]
    const visor=(...args)=>run('-s',serial,...args)
    const existing=visor('reverse','--list').split(/\r?\n/).some(row=>row.trim().endsWith(' '+tcp+' '+tcp))
    // ADB can retain a stale mapping after a wireless transport reconnects.
    if(existing)visor('reverse',tcp,tcp)
    else visor('reverse','--no-rebind',tcp,tcp)
    unlinkQuest=()=>visor('reverse','--remove',tcp)
    const result=visor('shell','am','start','-a','android.intent.action.VIEW','-d',url,'com.oculus.browser')
    if(result.includes('Error:'))throw Error('No se pudo abrir el navegador de Quest')
    console.log('Sesión enviada al visor por ADB. Elegí Entrar en VR · Director local y pulsá B.')
  }catch(e){console.warn('Revisá que haya una Quest autorizada por ADB (USB o inalámbrico). La PC sigue disponible.',e.code||'')}
}
