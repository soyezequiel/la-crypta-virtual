import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--disable-background-timer-throttling']})
try{
const p=await b.newPage({viewport:{width:1360,height:800}})
p.on('pageerror',e=>console.error(e))
p.on('console',m=>{if(!['debug','info'].includes(m.type()))console.log(m.text().slice(0,1800))})
await p.goto(process.env.URL||'http://127.0.0.1:5188/')
await p.waitForFunction(()=>window.crypta?.frames>=4,undefined,{timeout:45000})
console.log(await p.evaluate(()=>{const gl=crypta.renderer.getContext();return [performance.now(),gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),crypta.tris]}))
await p.waitForTimeout(600)
await p.screenshot({path:'review/start.jpg',quality:95})
await p.addStyleTag({content:'body>*:not(canvas){display:none!important}'})
for(let v of (process.argv.slice(2).length?process.argv.slice(2):[5,3,8,9,12,23,46])){
 await p.evaluate(v=>crypta.go(+v),v)
 await p.waitForFunction(()=>crypta.viewer.u.frame.value===15,undefined,{timeout:8000})
 await p.screenshot({path:'review/view'+v+'.jpg',quality:95})
 console.log(v,await p.evaluate(()=>[crypta.tris,crypta.frames,performance.now()]))
}
}finally{await b.close()}

