import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
if(!process.env.CODEX_APP_RUNTIME_CLI_PATH){
 console.error('CODEX_APP_RUNTIME_CLI_PATH is missing. Run this file from the Codex account connected to Sites.')
 process.exit(1)
}
const app=spawn(process.env.CODEX_APP_RUNTIME_CLI_PATH,['app-server','--stdio','--enable','apps','--enable','plugins'],{windowsHide:true,stdio:['pipe','pipe','ignore']})
const waiting=new Map()
let seq=0
function send(msg){app.stdin.write(JSON.stringify(msg)+'\n')}
function rpc(method,params={}){
 return new Promise((resolve,reject)=>{
  const id=++seq
  const deadline=setTimeout(()=>reject(Error('Timeout: '+method)),120000)
  waiting.set(id,m=>{clearTimeout(deadline);waiting.delete(id);if(m.error)reject(Error(m.error.message));else resolve(m.result)})
  send({id,method,params})
 })
}
createInterface({input:app.stdout}).on('line',line=>{
 const m=JSON.parse(line)
 if(m.method&&m.id!=null){console.log('Client interaction required',m.method);return}
 if(m.id!=null)waiting.get(m.id)?.(m)
})
try{
 await rpc('initialize',{clientInfo:{name:'crypta_site',version:'1.0.0'},capabilities:{experimentalApi:true}})
 send({method:'initialized',params:{}})
const {thread}=await rpc('thread/start',{ephemeral:true,cwd:process.cwd()})
 const threadId=thread.id
 let srv, mcpStatus
 for(let attempt=0;attempt<8;attempt++){
  mcpStatus=await rpc('mcpServerStatus/list',{threadId})
  srv=mcpStatus.data.find(s=>s.name==='codex_apps')
  if(srv?.tools['sites.get_site']&&srv?.tools['sites.save_site_version']&&srv?.tools['sites.deploy_site_version'])break
  if(attempt<7)await new Promise(resolve=>setTimeout(resolve,5000))
 }
 if(!srv?.tools['sites.get_site'])throw Error('Sites is unavailable in this Codex account. Connect the account that owns the original Site, then run this file again from Codex.')
 if(!srv.tools['sites.create_source_repository_write_credential']||!srv.tools['sites.save_site_version']||!srv.tools['sites.deploy_site_version'])throw Error('The current Sites connection cannot save and deploy this project.')
 async function call(name,args={}){
   const r=await rpc('mcpServer/tool/call',{threadId,server:'codex_apps',tool:'sites.'+name,arguments:args})
   const txt=r.content?.find(c=>c.type==='text')?.text||''
   let body=r.structuredContent
   if(!body){try{body=JSON.parse(txt)}catch{}}
   if(r.isError||!body){
    console.log('Error details',body?.error_code,body?.error_data?.saved_version_id,Object.keys(body?.error_data||{}));console.log(name,'result',r.isError, Object.keys(body||{}),/credential|token|bearer/i.test(txt)?'Check response':txt.slice(0,750));throw Error('Failed '+name)
   }
   return body
 }
const fs=await import('node:fs'),path=await import('node:path'),cp=await import('node:child_process'),crypto=await import('node:crypto')
const plugin=process.env.CODEX_SITES_PLUGIN_SCRIPTS||'C:/Users/soyal/.codex/plugins/cache/openai-curated-remote/sites/1.1.7/scripts'
if(!fs.existsSync(path.join(plugin,'site-workflow.mjs')))throw Error('No encuentro las herramientas locales de Sites en '+plugin)
const directory=path.resolve('work/Sites-recorrido-upload')
const staging=path.resolve('work/cc-sites/dist')
const stateFile=path.resolve('work/published-cc.json')
const {project_id}=JSON.parse(fs.readFileSync(path.join(directory,'.openai','hosting.json')))
if(project_id!=='appgprj_6b1dd4584e3081919bc1e0716cfba9eb')throw Error('Unexpected Site ID')
const html=fs.readFileSync(path.join(staging,'index.html'),'utf8')
const bundle=html.match(/<script[^>]+src="\.\/([^"]+\.js)"/)?.[1]
const main=fs.readFileSync(path.join(staging,bundle),'utf8')
const fleet=fs.readFileSync(path.join(staging,'fleet.bin'))
if(!fs.existsSync(path.join(staging,'firma.html')) || !main.includes('meteorCount') || !main.includes('Cielo de zaps')||fleet.length!==5362076)throw Error('Staging is missing the latest changes')
let state=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile)):null
if(state&&state.bundle!==bundle)throw Error('Existing deployment state is for another build')
state??={bundle}
function store(){fs.writeFileSync(stateFile,JSON.stringify(state,null,2))}
const current=await call('get_site',{project_id})
const originalUrl='https://la-crypta-recorrido.nativegrackle128.chatgpt.site'
if(current.current_live_url?.replace(/\/$/,'')!==originalUrl)throw Error('The selected account points to a different site. Publishing stopped to protect La Crypta.')
if(current.access_mode!=='public'||!['owner','editor'].includes(current.current_user_role))throw Error('The selected account cannot publish to La Crypta\'s public site.')
console.log('Publishing',bundle,'over version',current.latest_version_number)
function helper(credential,options){
 return new Promise((resolve,reject)=>{
  const child=cp.spawn(process.execPath,[plugin+'/site-workflow.mjs','--project-id',project_id],{cwd:directory,windowsHide:true,stdio:['pipe','pipe','pipe']})
  let stdout='',stderr=''
  child.stdout.on('data',d=>stdout+=d)
  child.stderr.on('data',d=>stderr+=d)
  child.on('error',reject)
  child.stdin.on('error',reject)
  child.stdin.end(JSON.stringify({credential,...options})+'\n')
  child.on('close',code=>{
    if(code!==0){
      const cleaned=(credential.token?stderr.replaceAll(credential.token,'[redacted]'):stderr)
        .split(/\r?\n/).filter(line=>!line.includes('https://')).slice(-12).join('\n')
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
 console.log('Source opened',source.commit_sha)
 for(const entry of fs.readdirSync(staging,{recursive:true})){
   const from=path.join(staging,entry)
   if(!fs.statSync(from).isFile())continue
   const to=path.join(directory,'dist',entry)
   fs.mkdirSync(path.dirname(to),{recursive:true})
   // Identical large binaries already live in source. Rewrite only changed files.
   if(!fs.existsSync(to)||!fs.readFileSync(from).equals(fs.readFileSync(to)))fs.copyFileSync(from,to)
 }
 for(const entry of fs.readdirSync(path.join(directory,'dist','assets'))){
   if(/^index-[\w-]+\.(js|css)$/.test(entry)&&!fs.existsSync(path.join(staging,'assets',entry)))
      fs.unlinkSync(path.join(directory,'dist','assets',entry))
 }
 state.source=await helper(credential,{source,commands:[],archivePath:path.resolve('work/cc-deployment.tar.gz')})
 store()
 console.log('Source synchronized',state.source.commit_sha,fs.statSync(state.source.archive).size)
}
if(!state.versionId){
 const versionTool=srv.tools['sites.save_site_version']
 console.log('Save fields',Object.keys(versionTool.inputSchema?.properties||{}),versionTool.inputSchema?.required)
 const version=await call('save_site_version',{project_id,commit_sha:state.source.commit_sha})
 state.versionId=version.version_id||version.saved_version_id||version.id||version.version?.id
 if(!state.versionId)throw Error('No saved version ID returned')
 store()
 console.log('Version saved',state.versionId)
}
if(!state.deploymentId){
 const deployment=await call('deploy_site_version',{project_id,version_id:state.versionId})
 state.deploymentId=deployment.deployment_id||deployment.id||deployment.deployment?.id
 if(!state.deploymentId)throw Error('No deployment ID returned')
 store()
 console.log('Deployment requested',state.deploymentId)
}
const pending=new Set(['pending','building','publishing','queued','running'])
let status=await call('get_deployment_status',{project_id,deployment_id:state.deploymentId})
let last
for(let i=0;pending.has(status.status)&&i<90;i++){
 if(last!==status.status){last=status.status;console.log('Status',last)}
 await new Promise(resolve=>setTimeout(resolve,4000))
 status=await call('get_deployment_status',{project_id,deployment_id:state.deploymentId})
}
if(!['succeeded','success','deployed','live','completed'].includes(status.status))
 throw Error('Deployment '+status.status+' '+(status.failure_message||status.error_message||status.message||''))
const url=(status.live_url||current.current_live_url).replace(/\/$/,'')
if(url!==current.current_live_url.replace(/\/$/,''))throw Error('Deployment returned a different public URL')
for(let attempt=0;attempt<36;attempt++){
 const res=await fetch(url+'/?published='+state.versionId,{cache:'no-store'})
 const hosted=await res.text()
 if(res.ok&&hosted.includes(bundle))break
 if(attempt===35)throw Error('The public URL is still serving a different build')
 await new Promise(resolve=>setTimeout(resolve,2500))
}
for(const file of [bundle,'fleet.bin','mesh-0.bin','mesh-4.bin','intro-cc.mp4','firma.html']){
 const res=await fetch(url+'/'+file,{method:'HEAD'})
 if(!res.ok)throw Error('The public URL is missing '+file)
}
const publicFleet=await fetch(url+'/fleet.bin')
const hostedFleet=Buffer.from(await publicFleet.arrayBuffer())
if(!publicFleet.ok||!hostedFleet.equals(fleet))throw Error('The published vehicle data did not match')
const hostedMain=await fetch(url+'/'+bundle,{cache:'no-store'})
if(!hostedMain.ok||(await hostedMain.text())!==main)throw Error('The published JavaScript did not match the tested build')
state.url=url
state.verified=true
store()
console.log('Published and verified',url,bundle,crypto.createHash('sha256').update(hostedFleet).digest('hex').slice(0,12))
}catch(e){console.error(e.message.slice(0,1800));process.exitCode=1}finally{app.stdin.end();app.kill()}

