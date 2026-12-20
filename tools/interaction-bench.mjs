import {preview} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const server=await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 await p.routeWebSocket('wss://**/*',()=>{})
 const url=server.resolvedUrls.local[0]
 await p.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/wall/')?r.continue():r.fulfill({json:{}}))
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
 await p.goto(url+'#frasco')
 await p.waitForSelector('#enter',{timeout:90000})
 await p.waitForFunction(()=>crypta.viewer.settled)
 await p.click('#enter')
 await p.waitForFunction(()=>crypta.state.active)
 const stats=await p.evaluate(()=>{
   const {bottles:b,walker:w,viewer:v,renderer:r,camera:c,go}=crypta
   const gl=r.getContext(),pixel=new Uint8Array(4)
   const out={quality:v.quality,ready:Math.round(performance.now())}
   const sample=(name,fn)=>{
     const t=performance.now()
     const result=fn()
     ;(out[name]??=[]).push(performance.now()-t)
     return result
   }
   const jar=b.items.find(x=>x.name==='Frasco')
   for(let i=0;i<12;i++){
     w.place(['test',null,[7.814+(i%2)*.08,15.59,4.96],jar.home.toArray()])
     sample('aim',()=>b.update(1/60,true,false))
     if(!b.use()||b.held!==jar)throw Error('Jar not picked up '+i+' '+b.held?.name+' '+jar.mode)
     for(let j=0;j<36;j++)sample('hold',()=>b.update(1/60,true,false))
     if(i%3===0){
       w.place(['test',null,[8.76,16.4,4.96],[8.63,15.81,4.402]])
       sample('place',()=>b.release('place'))
       b.release('return')
     }else{
       sample('release',()=>b.release(i%3===1?'drop':'throw'))
       jar.mode='home'
       jar.group.position.copy(jar.home)
       jar.group.quaternion.copy(jar.rotation)
       jar.velocity.setScalar(0);jar.spin.setScalar(0)
     }
   }
   let uploads=0
   const upload=gl.texSubImage2D.bind(gl)
   gl.texSubImage2D=(...args)=>{uploads++;return upload(...args)}
   for(const pass of ['first','repeat']){
     for(const id of [88,32,4,40,49,47,82]){
       go(id)
       for(let i=0;i<24;i++){
         c.rotateY(Math.PI/12)
         sample(pass,()=>v.render(1/60,false,true))
         gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
       }
     }
     out[pass+'Uploads']=uploads
     uploads=0
   }
   for(const [k,l] of Object.entries(out))if(Array.isArray(l)){
     l.sort((a,b)=>a-b)
     out[k]={n:l.length,median:l[l.length>>1],p95:l[Math.floor(l.length*.95)],max:l.at(-1),over33:l.filter(t=>t>33).length}
   }
   return out
 })
 console.log(JSON.stringify(stats,(k,v)=>typeof v==='number'?+v.toFixed(2):v,2))
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}

