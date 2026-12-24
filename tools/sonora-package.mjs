// Exercise an extracted archive with its own launcher, bound to loopback.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const cwd=process.argv[2]||'work/sonora/extraido'
const child=spawn(process.execPath,['launch.mjs'],{cwd,env:{...process.env,CRYPTA_PRIVATE:'1',CRYPTA_PORT:'0'},windowsHide:true,stdio:['ignore','pipe','inherit']})
try {
 const [buf]=await once(child.stdout,'data',{signal:AbortSignal.timeout(5000)})
 const url=buf.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
 console.log(url)
 assert((await fetch(url)).ok)
 const files=readdirSync(cwd+'/dist/assets').filter(s=>s.endsWith('.mp3'))
 assert.equal(files.length,7)
 for(const file of files){
 const res=await fetch(url+'assets/'+file)
 assert.equal(res.headers.get('content-type'),'audio/mpeg')
 assert(readFileSync('src/audio/'+file.split('-')[0]+'.mp3').equals(Buffer.from(await res.arrayBuffer())))
 console.log(file,'OK')
 }
 const test=spawn(process.execPath,['tools/sonora.mjs'],{env:{...process.env,CRYPTA_TEST_URL:url},windowsHide:true,stdio:'inherit'})
 const [code]=await once(test,'exit')
 assert.equal(code,0)
} finally {child.kill()}
