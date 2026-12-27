import {createServer} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'

// Compare the cached depth buffer with a full redraw of the same casters,
// including moving fittings. Run before adding the exterior and live media.
function compare(target,cam){
 const size=target.width,reference=shadowTarget(size)
 const result=new T.WebGLRenderTarget(size,size,{depthBuffer:false})
 const check=quad('uniform sampler2D a,b; void main(){ivec2 p=ivec2(gl_FragCoord.xy);float d=abs(texelFetch(a,p,0).r-texelFetch(b,p,0).r);gl_FragColor=vec4(d>0.0000002?1.:0.,d*1000.,0.,1.);}',{a:{value:local.depthTexture},b:{value:reference.depthTexture}})
 const pixels=new Uint8Array(size*size*4)
 const pos=new T.Vector3(-99,-99,0)
 check.frustumCulled=false
 const errors=[]
 for(let step=-1;step<13;step++){
   // Positive control: the static-only map must differ from the full one.
   if(step===1||step===5)for(const d of doors.list){
     if(!profile.shadow||d.parts[0].id==='main')d.open=!d.open
   }
   if(profile.shadow){
     if(step===9||step===10)for(const {m} of clusters){
       if(m.userData.garden==='event')m.userData.stored=step===9
     }
     if(step===11||step===12)for(const d of doors.list)d.open=!d.open
   }
   doors.step(.25,pos)
   refreshShadows()
   check.material.uniforms.a.value=step<0&&baked?baked.depthTexture:target.depthTexture
   for(const b of props)(b.root??b.group).visible=false
   if(step<0&&!baked)for(const {m} of leaves)m.visible=false
   scene.overrideMaterial=depthOnly
   renderer.setRenderTarget(reference)
   renderer.render(scene,cam)
   for(const {m} of leaves)m.visible=true
   for(const b of props)(b.root??b.group).visible=b.mode!=='stored'
   scene.overrideMaterial=null
   renderer.setRenderTarget(result)
   renderer.render(check,cam)
   renderer.readRenderTargetPixels(result,0,0,size,size,pixels)
   let wrong=0
   for(let j=0;j<pixels.length;j+=4)if(pixels[j])wrong++
   errors.push(wrong)
 }
 renderer.setRenderTarget(null)
 result.dispose();reference.dispose();check.geometry.dispose();check.material.dispose()
 return errors
}
const server=await createServer({server:{host:'127.0.0.1',port:5194,strictPort:true},plugins:[{
 name:'verify-door-depth',enforce:'pre',transform(code,id){
  if(!id.endsWith('/src/renderer.js'))return
  return code.replace(' const aperture=',compare.toString()+`
    window.shadowErrors=[compare(local,windowCam)]
    if(profile.shadow)window.shadowErrors.push(compare(mask,shadow))
    const aperture=`)
 }
}]})
await server.listen()
const b=await launchTestBrowser()
try{
 for(const quality of ['performance','balanced','high']){
   const mobile=quality==='performance'
   const p=await b.newPage({viewport:{width:844,height:390},isMobile:mobile,hasTouch:mobile})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE/.test(m.text()))errors.push(m.text())})
   await p.addInitScript(q=>localStorage.setItem('crypta.graphics.'+(q==='performance'?'mobile':'desktop'),q),quality)
   await p.goto(server.resolvedUrls.local[0])
   await p.waitForFunction(n=>window.shadowErrors?.length===n,mobile?1:2,{timeout:90000})
   for(const results of await p.evaluate(()=>window.shadowErrors)){
     console.log(quality,'Mismatched depth samples for static-only control and 13 states',results)
     assert(results[0]>100)
     assert.deepEqual(results.slice(1),Array(13).fill(0))
   }
   assert.deepEqual(errors,[])
   await p.close()
 }
}finally{await b.close();await server.close()}
