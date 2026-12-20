import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Compare the cached depth buffer with a full redraw of the same casters,
// including moving fittings. Run before adding the exterior and live media.
function compare(){
 const size=local.width,reference=shadowTarget(size)
 const result=new T.WebGLRenderTarget(size,size,{depthBuffer:false})
 const check=quad('uniform sampler2D a,b; void main(){ivec2 p=ivec2(gl_FragCoord.xy);float d=abs(texelFetch(a,p,0).r-texelFetch(b,p,0).r);gl_FragColor=vec4(d>0.0000002?1.:0.,d*1000.,0.,1.);}',{a:{value:local.depthTexture},b:{value:reference.depthTexture}})
 const pixels=new Uint8Array(size*size*4)
 const pos=new T.Vector3(-99,-99,0)
 check.frustumCulled=false
 const errors=[]
 for(let step=-1;step<9;step++){
   // Positive control: the static-only map must differ from the full one.
   check.material.uniforms.a.value=step<0?baked.depthTexture:local.depthTexture
   if(step===1||step===5)for(const d of doors.list)d.open=!d.open
   doors.step(.25,pos)
   refreshShadows()
   scene.overrideMaterial=depthOnly
   renderer.setRenderTarget(reference)
   renderer.render(scene,windowCam)
   scene.overrideMaterial=null
   renderer.setRenderTarget(result)
   renderer.render(check,windowCam)
   renderer.readRenderTargetPixels(result,0,0,size,size,pixels)
   let wrong=0
   for(let j=0;j<pixels.length;j+=4)if(pixels[j])wrong++
   errors.push(wrong)
 }
 window.shadowErrors=errors
 renderer.setRenderTarget(null)
 result.dispose();reference.dispose();check.geometry.dispose();check.material.dispose()
}
const server=await createServer({server:{host:'127.0.0.1',port:5194,strictPort:true},plugins:[{
 name:'verify-door-depth',enforce:'pre',transform(code,id){
  if(!id.endsWith('/src/renderer.js'))return
  return code.replace(' const aperture=',compare.toString()+'\n compare()\n const aperture=')
 }
}]})
await server.listen()
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 p.on('pageerror',console.error)
 p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE/.test(m.text()))console.log(m.text())})
 await p.goto(server.resolvedUrls.local[0])
 await p.waitForFunction(()=>window.shadowErrors,null,{timeout:90000})
 const results=await p.evaluate(()=>window.shadowErrors)
 console.log('Mismatched depth samples for static-only control and 9 states',results)
 assert(results[0]>100)
 assert.deepEqual(results.slice(1),Array(9).fill(0))
}finally{await b.close();await server.close()}
