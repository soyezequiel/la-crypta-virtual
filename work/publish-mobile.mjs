import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

if(!process.env.CODEX_APP_RUNTIME_CLI_PATH){
 console.error('CODEX_APP_RUNTIME_CLI_PATH is missing. Run this file from the Codex account connected to Sites.')
 process.exit(1)
}

const root=process.cwd()
const app=spawn(process.env.CODEX_APP_RUNTIME_CLI_PATH,['app-server','--stdio','--enable','apps','--enable','plugins'],{windowsHide:true,stdio:['pipe','pipe','pipe']})
const waiting=new Map()
let seq=0
let transportError, initialized=false, startupStderr=''

function closeTransport(error){
 if(transportError)return
 transportError=error
 for(const complete of waiting.values())complete({error})
}

app.stderr.setEncoding('utf8')
app.stderr.on('data',data=>{
 if(!initialized)startupStderr=(startupStderr+data).slice(-8192)
})
app.on('error',error=>closeTransport(Error('No se pudo ejecutar el cliente de Sites: '+(error.code||error.name))))
app.on('close',(code,signal)=>{
 const reason=signal||code
 if(initialized){
  closeTransport(Error('La conexión con Sites se cerró ('+reason+').'))
  return
 }
 const diagnostics=startupStderr.split(/^Error:\s*/m).at(-1)
 let detail=''
 if(/SQLITE_CANTOPEN|unable to open database file/i.test(diagnostics)){
  detail=' Windows no permite abrir la base de datos de Codex para escritura.'
 }else if(/access is denied|acceso denegado|permission denied|read-only file system/i.test(diagnostics)){
  detail=' El proceso no tiene los permisos de escritura que Codex necesita al arrancar.'
 }
 closeTransport(Error('El cliente de Sites terminó antes de inicializarse ('+reason+').'+detail))
})
app.stdin.on('error',error=>{
 // EPIPE after a child exits is followed by close, which can report startup stderr.
 if(error.code!=='EPIPE'&&error.code!=='ERR_STREAM_DESTROYED')closeTransport(error)
})

function send(msg){app.stdin.write(JSON.stringify(msg)+'\n')}
function rpc(method,params={}){
 if(transportError)return Promise.reject(transportError)
 return new Promise((resolve,reject)=>{
  const id=++seq
  const complete=message=>{
   clearTimeout(deadline)
   waiting.delete(id)
   if(message.error)reject(Error(message.error.message))
   else resolve(message.result)
  }
  const deadline=setTimeout(()=>complete({error:Error('Sites no respondió a '+method+' en 120 segundos.')}),120000)
  waiting.set(id,complete)
  send({id,method,params})
 })
}
createInterface({input:app.stdout}).on('line',line=>{
 try{
  const m=JSON.parse(line)
  if(m.method&&m.id!=null){console.log('Client interaction required',m.method);return}
  if(m.id!=null)waiting.get(m.id)?.(m)
 }catch{}
})

function runNode(file){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[file],{cwd:root,windowsHide:true,stdio:'inherit'})
  child.on('error',reject)
  child.on('close',code=>code===0?resolve():reject(Error(path.basename(file)+' failed with exit code '+code)))
 })
}

try{
 await rpc('initialize',{clientInfo:{name:'crypta_mobile_site',version:'1.0.0'},capabilities:{experimentalApi:true}})
 initialized=true
 startupStderr=''
 send({method:'initialized',params:{}})
 const staging=path.resolve('work/mobile-sites/dist')
 const directory=path.resolve('work/Sites-recorrido-upload')
 const stateFile=path.resolve('work/published-mobile.json')
 const originalUrl='https://la-crypta-recorrido.nativegrackle128.chatgpt.site'
 const {project_id}=JSON.parse(fs.readFileSync(path.join(directory,'.openai','hosting.json')))
 if(project_id!=='appgprj_6b1dd4584e3081919bc1e0716cfba9eb')throw Error('Unexpected Site ID')

 console.log('Preparando la compilación móvil optimizada...')
 await runNode(path.resolve('work/prepare-mobile-hosting.mjs'))
 const html=fs.readFileSync(path.join(staging,'index.html'),'utf8')
 const bundle=html.match(/<script[^>]+src="\.\/([^\"]+\.js)"/)?.[1]
 if(!bundle||!fs.existsSync(path.join(staging,bundle)))throw Error('No se encontró el JavaScript principal en la compilación móvil')
 const house=fs.readFileSync('public/house.bin')
 const parts=Array.from({length:5},(_,i)=>fs.readFileSync(path.join(staging,'mesh-'+i+'.bin')))
 if(!Buffer.concat(parts).equals(house))throw Error('La geometría segmentada no coincide con el archivo original')
 for(const file of ['firma.html','fleet.bin','intro-cc.mp4','house.json','views.json']){
  if(!fs.existsSync(path.join(staging,file)))throw Error('Falta el archivo requerido '+file)
 }
 const manifest=fs.readdirSync(staging,{recursive:true}).filter(entry=>fs.statSync(path.join(staging,entry)).isFile()).sort()
 const signature=crypto.createHash('sha256').update(bundle).update(html)
 for(const entry of manifest){
  const stat=fs.statSync(path.join(staging,entry))
  signature.update(entry).update(String(stat.size)).update(fs.readFileSync(path.join(staging,entry)))
 }
 const buildSignature=signature.digest('hex')

 const threadResult=await rpc('thread/start',{ephemeral:true,cwd:root})
 const threadId=threadResult.thread.id
 let srv
 for(let attempt=0;attempt<8;attempt++){
  const status=await rpc('mcpServerStatus/list',{threadId})
  srv=status.data.find(s=>s.name==='codex_apps')
  if(srv?.tools['sites.get_site']&&srv?.tools['sites.save_site_version']&&srv?.tools['sites.deploy_site_version'])break
  if(attempt<7)await new Promise(resolve=>setTimeout(resolve,5000))
 }
 if(!srv?.tools['sites.get_site'])throw Error('Sites is unavailable. Connect the Codex account that owns this site and try again.')
 if(!srv.tools['sites.create_source_repository_write_credential']||!srv.tools['sites.save_site_version']||!srv.tools['sites.deploy_site_version'])throw Error('The current Sites connection cannot save and deploy this project.')
 async function call(name,args={}){
  const result=await rpc('mcpServer/tool/call',{threadId,server:'codex_apps',tool:'sites.'+name,arguments:args})
  const text=result.content?.find(c=>c.type==='text')?.text||''
  let body=result.structuredContent
  if(!body){try{body=JSON.parse(text)}catch{}}
  if(result.isError||!body)throw Error('Sites call failed: '+name+' '+text.slice(0,500))
  return body
 }
 const plugin=process.env.CODEX_SITES_PLUGIN_SCRIPTS||'C:/Users/soyal/.codex/plugins/cache/openai-curated-remote/sites/1.1.7/scripts'
 if(!fs.existsSync(path.join(plugin,'site-workflow.mjs')))throw Error('No encuentro las herramientas locales de Sites en '+plugin)
 let state=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):null
 if(state?.buildSignature!==buildSignature)state=null
 state??={buildSignature,bundle}
 function store(){fs.writeFileSync(stateFile,JSON.stringify(state,null,2))}
 const current=await call('get_site',{project_id})
 if(current.current_live_url?.replace(/\/$/,'')!==originalUrl)throw Error('La cuenta seleccionada apunta a otro sitio. Se detuvo la publicación para proteger La Crypta.')
 if(current.access_mode!=='public'||!['owner','editor'].includes(current.current_user_role))throw Error('La cuenta seleccionada no puede publicar en el sitio público de La Crypta.')
 console.log('Destino confirmado:',originalUrl)

 function helper(credential,options){
  return new Promise((resolve,reject)=>{
   const child=spawn(process.execPath,[path.join(plugin,'site-workflow.mjs'),'--project-id',project_id],{cwd:directory,windowsHide:true,stdio:['pipe','pipe','pipe']})
   let stdout='',stderr=''
   child.stdout.on('data',data=>stdout+=data)
   child.stderr.on('data',data=>stderr+=data)
   child.on('error',reject)
   child.stdin.on('error',reject)
   child.stdin.end(JSON.stringify({credential,...options})+'\n')
   child.on('close',code=>{
    if(code!==0){
     const cleaned=(credential.token?stderr.replaceAll(credential.token,'[redacted]'):stderr).split(/\r?\n/).filter(line=>!line.includes('https://')).slice(-12).join('\n')
     return reject(Error('Sites source step failed ('+code+') '+cleaned))
    }
    try{resolve(JSON.parse(stdout.trim().split('\n').at(-1)))}catch{reject(Error('Sites did not return a source result'))}
   })
  })
 }
 if(!state.source){
  const result=await call('create_source_repository_write_credential',{project_id})
  const credential=result.source_repository_credential||result.credential||result
  const source=await helper(credential,{})
  console.log('Repositorio de publicación abierto',source.commit_sha)
  const target=path.join(directory,'dist')
  fs.mkdirSync(target,{recursive:true})
  const wanted=new Set(manifest.map(entry=>entry.replaceAll('\\','/')))
  for(const entry of fs.readdirSync(target,{recursive:true})){
   const absolute=path.join(target,entry)
   if(fs.statSync(absolute).isFile()&&!wanted.has(entry.replaceAll('\\','/')))fs.unlinkSync(absolute)
  }
  for(const entry of manifest){
   const from=path.join(staging,entry),to=path.join(target,entry)
   fs.mkdirSync(path.dirname(to),{recursive:true})
   if(!fs.existsSync(to)||!fs.readFileSync(from).equals(fs.readFileSync(to)))fs.copyFileSync(from,to)
  }
  state.source=await helper(credential,{source,commands:[],archivePath:path.resolve('work/mobile-deployment.tar.gz')})
  store()
  console.log('Versión optimizada preparada',state.source.commit_sha)
 }
 if(!state.versionId){
  const version=await call('save_site_version',{project_id,commit_sha:state.source.commit_sha})
  state.versionId=version.version_id||version.saved_version_id||version.id||version.version?.id
  if(!state.versionId)throw Error('Sites no devolvió el ID de la versión')
  store()
  console.log('Versión guardada',state.versionId)
 }
 if(!state.deploymentId){
  const deployment=await call('deploy_site_version',{project_id,version_id:state.versionId})
  state.deploymentId=deployment.deployment_id||deployment.id||deployment.deployment?.id
  if(!state.deploymentId)throw Error('Sites no devolvió el ID de la publicación')
  store()
  console.log('Publicación solicitada',state.deploymentId)
 }
 const pending=new Set(['pending','building','publishing','queued','running'])
 let status=await call('get_deployment_status',{project_id,deployment_id:state.deploymentId})
 let last
 for(let i=0;pending.has(status.status)&&i<90;i++){
  if(last!==status.status){last=status.status;console.log('Estado:',last)}
  await new Promise(resolve=>setTimeout(resolve,4000))
  status=await call('get_deployment_status',{project_id,deployment_id:state.deploymentId})
 }
 if(!['succeeded','success','deployed','live','completed'].includes(status.status))throw Error('Publicación '+status.status+' '+(status.failure_message||status.error_message||status.message||''))
 const url=(status.live_url||current.current_live_url).replace(/\/$/,'')
 if(url!==originalUrl)throw Error('Sites devolvió una URL pública diferente a la esperada')
 for(let attempt=0;attempt<36;attempt++){
  const response=await fetch(url+'/?published='+state.versionId,{cache:'no-store'})
  const hosted=await response.text()
  if(response.ok&&hosted.includes(bundle))break
  if(attempt===35)throw Error('La URL pública todavía sirve una compilación diferente')
  await new Promise(resolve=>setTimeout(resolve,2500))
 }
 for(const file of [bundle,'fleet.bin','mesh-0.bin','mesh-4.bin','intro-cc.mp4','firma.html']){
  const response=await fetch(url+'/'+file,{method:'HEAD'})
  if(!response.ok)throw Error('Falta en el sitio publicado: '+file)
 }
 const hostedMain=await fetch(url+'/'+bundle,{cache:'no-store'})
 if(!hostedMain.ok||await hostedMain.text()!==fs.readFileSync(path.join(staging,bundle),'utf8'))throw Error('El JavaScript publicado no coincide con la compilación local')
 state.url=url
 state.verified=true
 store()
 console.log('Publicado y verificado:',url)
 console.log('Compilación:',bundle)
}catch(error){
 console.error(error.message.slice(0,1800))
 process.exitCode=1
}finally{
 app.stdin.end()
 app.kill()
}
