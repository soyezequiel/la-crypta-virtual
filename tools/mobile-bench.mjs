import {preview} from 'vite'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
const [dir='dist',...views]=process.argv.slice(2)
const server=await preview({build:{outDir:dir},preview:{host:'127.0.0.1',port:5197,strictPort:true}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true})
 p.on('pageerror',console.error)
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))console.log(m.text())})
 await p.goto(server.resolvedUrls.local[0])
 await p.waitForSelector('#enter',{timeout:90000})
 if(process.env.QUALITY){
   await p.tap('#settings')
   await p.selectOption('#quality',process.env.QUALITY)
   await p.tap('#settings')
 }
 await p.waitForFunction(()=>crypta.viewer.settled)
 console.log(await p.evaluate(()=>{const {renderer:r,viewer:v}=crypta,gl=r.getContext();return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),v.quality,v.u.size.value,performance.now()]}))
 for(const id of (views.length?views.map(Number):[4,3,40,49,47,57,71,82])){
  const {url,...data}=await p.evaluate(id=>{
   const {renderer:r,viewer:v,camera:c}=crypta,gl=r.getContext(),draw=r.render
   crypta.go(id)
   const q=c.quaternion.clone(),times=[]
   let tris=0,calls=0
   r.render=function(s,cam){
     draw.call(this,s,cam)
     if(cam===c){tris+=r.info.render.triangles;calls+=r.info.render.calls}
   }
   const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
   for(let run=0;run<4;run++){
    tris=calls=0
    sync()
    const t=performance.now()
    for(let i=0;i<18;i++){
     c.quaternion.copy(q);c.rotateY(Math.sin(i*Math.PI/9)*.31)
     v.render(1/60,false,true)
    }
    sync()
    times.push((performance.now()-t)/18)
   }
   r.render=draw
   c.quaternion.copy(q)
   v.render(1/60,true)
   return {id,tris:Math.round(tris/18),calls:Math.round(calls/18),ms:+times.slice(1).sort((a,b)=>a-b)[1].toFixed(2),url:r.domElement.toDataURL()}
  },id)
  console.log(data,createHash('sha256').update(url).digest('hex').slice(0,12))
 }
} finally{await browser.close();await server.close()}
