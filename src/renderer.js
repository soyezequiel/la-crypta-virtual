import {readableDisplays} from './readable-displays.js'
import {drawBatches} from './draw-batches.js'
import {surfaceOrder} from './surface-order.js'
import * as T from 'three'
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js'
import {sceneVisibility} from './scene-visibility.js'
import {frameBudget,turnScale,multisamples,gpuTimer} from './xr/performance.js'
import {multiview} from './xr/multiview.js'
import {eyeBuffers} from './xr/edge-history.js'
import temporal from './xr/temporal.glsl?raw'
import {movableVisibility,stereoProxies} from './xr/visibility.js'
import {streetVisibility} from './xr/street.js'
import {windowTaps} from './xr/static-light.js'
import {visibilityBudget} from './visibility-budget.js'
import {createMirrors} from './mirrors'
import {shadowRegions} from './shadow-regions.js'
import {profiles,renderRatio} from './quality'
import {prepareFixtures} from './motion-detail.js'
import {uploadImages} from './texture-upload.js'
import {submitted,buildIndices} from './warm-materials.js'
import meteor from './meteor.glsl?raw'
import finish from './finish.glsl?raw'
import skyShader from './sky.glsl?raw'
const vs=`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const metering=`varying vec2 st;
uniform sampler2D imageTex, previous;
uniform float adapt;
void main(){
 float avg=0.;
 for(int x=0;x<8;x++)for(int y=0;y<6;y++){
   vec2 uv=vec2(float(x)+.5,float(y)+.5)/vec2(8,6);
   vec3 c=textureLod(imageTex,uv,5.).rgb;
   avg+=log(clamp(dot(c,vec3(.22,.7,.08)),.025,1.5));
 }
 float desired=clamp(.138/exp(avg/48.),.34,1.82);
 float last=texelFetch(previous,ivec2(0),0).r;
 gl_FragColor=vec4(mix(last,desired,adapt),0.,0.,1.);
}`
const target=(w,h,opts={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,...opts})
const quad=(frag,uniforms)=>new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 vertexShader:vs,fragmentShader:frag,uniforms,depthWrite:false,depthTest:false
}))
// Fill only the clear samples of each eye before filtering the HDR image.
// Replacing sky pixels from nearest depth after upscaling cuts jagged holes
// around wires and branches. Keep depth untouched for the Director and stars.
function stereoSky({sky,skyTint,night}){
 const mesh=quad(`
   uniform sampler2D sky;
   uniform vec4 skyTint;
   uniform float night;
   varying vec3 direction;
   ${skyShader}
   void main(){gl_FragColor=vec4(sampleSky(normalize(direction),cameraPosition.y),1.);}
 `,{sky,skyTint,night})
 mesh.material.vertexShader=`
   varying vec3 direction;
   void main(){
     vec2 lens=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
     vec2 ray=(position.xy+projectionMatrix[2].xy)/lens;
     direction=vec3(ray,-1.)*mat3(viewMatrix);
     gl_Position=vec4(position.xy,1.,1.);
   }`
 mesh.material.depthTest=true
 mesh.material.depthFunc=T.EqualDepth
 mesh.renderOrder=10000
 mesh.frustumCulled=false
 mesh.raycast=()=>{}
 mesh.visible=false
 return mesh
}
export function optics(renderer,scene,camera,{clusters,walls,sun,sky,night,daylight,surfaceView,setTextureQuality,loadOriginals,loadMotion,bottles,chairs,bakedSamples=0},doors,quality,automatic=false){
 renderer.setOpaqueSort(surfaceOrder)
 const props=[...bottles,...chairs]
 let profile=profiles[quality]
 const prime=depthPanels(scene,camera,walls.filter(w=>!w.nx))
 const mirrors=createMirrors(scene,camera,doors,night)
 const view=sceneVisibility(camera,clusters,walls,doors)
 const {visibility,fixed}=view
 function addStatic(m,bounds=new T.Box3().setFromObject(m),item={}){
   view.addStatic(m,bounds,item)
   regions.register(item)
 }
 const shadow=new T.OrthographicCamera(-16,16,24,-24,.1,78)
 const pivot=new T.Vector3(5,11,3)
 shadow.up.set(0,0,1)
 shadow.position.copy(pivot).addScaledVector(sun,40);shadow.lookAt(pivot)
 // Only depth is sampled. Use a single channel for the unused color attachment.
 const shadowTarget=size=>new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthTexture:new T.DepthTexture(size,size)})
 const mask=shadowTarget(profile.shadow||1)
 const depthOnly=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 // Resolve the tracery separately so sub-centimeter mullions survive the shadow map.
 const windowCam=new T.OrthographicCamera(-4,4,3.8,-3.8,5.85,20)
 const windowCenter=new T.Vector3(5.9,0,5.4)
 windowCam.up.set(0,0,1)
 windowCam.position.copy(windowCenter).addScaledVector(sun,8)
 windowCam.lookAt(windowCenter)
 const local=shadowTarget(profile.window)
 const regions=shadowRegions(renderer,scene,[{target:mask,camera:shadow},{target:local,camera:windowCam}],visibility)
 for(const cluster of clusters)regions.register(cluster)
 renderer.domElement.addEventListener('webglcontextrestored',regions.reset)
 const moving=new T.Scene()
 const lightFrustum=new T.Frustum(),lightBox=new T.Box3()
 windowCam.updateMatrixWorld()
 lightFrustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(windowCam.projectionMatrix,windowCam.matrixWorldInverse))
 const leaves=[]
 for(const door of doors.list)for(const part of door.parts)for(const {m} of part.meshes){
   if(m.material.transparent)continue
   const proxy=new T.Mesh(m.geometry,depthOnly)
   proxy.matrixAutoUpdate=false
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
   moving.add(proxy)
   leaves.push({m,proxy})
 }
 let baked=null
 // In Performance the local shadow is the only one sampled. Cache its
 // immutable depth, then draw just the door leaves and attached fittings.
 function drawDoors(force=false){
   let dirty=force
   for(const {m,proxy} of leaves){
     if(!force&&proxy.matrix.equals(m.matrix))continue
     const wasVisible=proxy.visible
     lightBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrix)
     proxy.visible=lightFrustum.intersectsBox(lightBox)
     if(wasVisible||proxy.visible)dirty=true
     proxy.matrix.copy(m.matrix)
     proxy.matrixWorldNeedsUpdate=true
   }
   if(!dirty)return
   renderer.setRenderTarget(null)
   renderer.initRenderTarget(local)
   renderer.copyTextureToTexture(baked.depthTexture,local.depthTexture)
   const clear=renderer.autoClear
   renderer.autoClear=false
   try{
     renderer.setRenderTarget(local)
     renderer.render(moving,windowCam)
   }finally{
     renderer.autoClear=clear
   }
 }
 function refreshShadows(rebuild=false){
   if(rebuild){baked?.dispose();baked=null;regions.reset()}
   if(baked){drawDoors();return}
   for(const {m} of fixed)m.visible=!m.userData.stored
   for(const {m} of clusters)m.visible=!m.userData.stored&&!m.material.transparent
   // Movable props must not leave a permanent silhouette in the baked map.
   for(const b of props)(b.root??b.group).visible=false
   scene.overrideMaterial=depthOnly
   try{
     if(profile.shadow){
       regions.update()
     }else{
       baked=shadowTarget(profile.window)
       for(const {m} of leaves)m.visible=false
       renderer.setRenderTarget(baked);renderer.render(scene,windowCam)
       drawDoors(true)
     }
   }finally{
     scene.overrideMaterial=null
     for(const b of props)(b.root??b.group).visible=b.mode!=='stored'&&!(b.mode==='home'&&b.stowed)&&(!!b.root||b.mode!=='broken')
     for(const {m} of leaves)m.visible=true
   }
 }
 shadow.updateMatrixWorld()
 const candles=bottles.filter(b=>b.candle),candleCenters=new Float32Array(5*3)
 const chairFeet=new Float32Array(6*4),nearSeats=[],axis=new T.Vector3(),inverse=new T.Quaternion()
 function chairShadows(){
   nearSeats.length=0
   for(const b of chairs){
     if(!b.group.visible||b.mode==='home'&&b.tier)continue
     b.distance=b.group.position.distanceToSquared(camera.position)
     if(b.distance<49)nearSeats.push(b)
   }
   nearSeats.sort((a,b)=>a.distance-b.distance)
   chairFeet.fill(0)
   for(let i=0;i<Math.min(6,nearSeats.length);i++){
     const {group,shape,r}=nearSeats[i]
     axis.set(0,0,1).applyQuaternion(inverse.copy(group.quaternion).invert())
     let bottom=0
     for(const [z,size,y,x] of shape)bottom=Math.min(bottom,axis.x*x+axis.y*y+axis.z*z-size)
     group.position.toArray(chairFeet,i*4)
     chairFeet[i*4+2]+=bottom
     chairFeet[i*4+3]=r+.18
   }
 }
 const aperture={windowDepth:{value:local.depthTexture},candleCenters:{value:candleCenters},chairFeet:{value:chairFeet},
   windowTaps:{value:windowTaps()},
   smoothGrille:{value:quality==='balanced'},
   visitorFeet:{value:new Float32Array(8*4)},
   windowMatrix:{value:new T.Matrix4().multiplyMatrices(windowCam.projectionMatrix,windowCam.matrixWorldInverse)}}
 for(const {m} of clusters)Object.assign(m.material.uniforms,aperture)
 const batches=drawBatches(scene,clusters)

 function sceneTarget(samples){
   const rt=target(1,1,{count:2,samples,depthTexture:new T.DepthTexture(1,1)})
   rt.texture.generateMipmaps=true
   rt.texture.minFilter=T.LinearMipmapLinearFilter
   return rt
 }
 const hdr=sceneTarget(profile.samples),travelHDR=sceneTarget(0)
 const travelColor=target(1,1,{depthBuffer:false})
 const meterTargets=[target(1,1),target(1,1)]
 const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const u={...daylight.post,night,farPlane:{value:camera.far},...aperture,imageTex:{value:hdr.texture},attrs:{value:hdr.textures[1]},depth:{value:hdr.depthTexture},
   sky:{value:sky},sunDir:{value:sun},eye:{value:camera.position},lightDepth:{value:mask.depthTexture},
   lightMatrix:{value:new T.Matrix4().multiplyMatrices(shadow.projectionMatrix,shadow.matrixWorldInverse)},
   world:{value:camera.matrixWorld},size:{value:new T.Vector2()},lens:{value:new T.Vector2()},
   toneMappingExposure:{value:1},bias:{value:0},adapt:{value:1},meter:{value:null},previous:{value:null}}
 const post=quad(finish.replace('// meteor shader',meteor).replace('// sky shader',skyShader),u),meter=quad(metering,u)
 const effects=p=>({CONTACT_SAMPLES:p.contact,SCATTER_SAMPLES:p.rays,REFLECTION_STEPS:p.reflection})
 setTextureQuality(quality)
 post.material.defines=effects(profile)
 const passes=new Map([[quality,Promise.resolve(post.material)]])
 function prepareEffects(name){
   if(passes.has(name))return passes.get(name)
   // Compile the next profile while loading its maps. The current profile
   // can keep rendering with its own program until both are ready.
   const {vertexShader,fragmentShader}=post.material
   const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,
     depthWrite:false,depthTest:false,defines:effects(profiles[name])})
   const previous=renderer.getRenderTarget()
   try{
     renderer.setRenderTarget(accumulation[0])
     const ready=renderer.compileAsync(new T.Mesh(post.geometry,material),screen).then(()=>material,error=>{
       passes.delete(name)
       material.dispose()
       throw error
     })
     passes.set(name,ready)
     return ready
   }finally{renderer.setRenderTarget(previous)}
 }
 // Integrate subpixel samples only for a stationary camera, with no ghosting when moving.
 const accumulation=[target(1,1,{depthBuffer:false}),target(1,1,{depthBuffer:false})]
 Object.assign(u,{historyTex:{value:null},frame:{value:0},finalTex:{value:null},useFXAA:{value:!!profile.fxaa}})
 // Reuse Three's FXAA functions in the existing display pass, before grain
 // and output conversion. No extra full-size render target or draw call.
 // FXAA searches stop at different pixels. Sample the single-level display
 // buffer explicitly so the driver never differentiates across a divergent loop.
 const fxaa=FXAAShader.fragmentShader.replace('texture( tex2D, uv )','textureLod( tex2D, uv, 0. )')
 const present=quad(`varying vec2 st;uniform sampler2D finalTex;uniform bool useFXAA;
 ${fxaa.slice(fxaa.indexOf('#define EDGE_STEP_COUNT'),fxaa.indexOf('vec4 ApplyFXAA('))}
 void main(){
   // Compute the optional offset first and always take one final sample.
   // This avoids an early return in ApplyFXAA on the ANGLE/D3D path.
   vec2 uv=st;
   if(useFXAA){
     vec2 pixel=1./vec2(textureSize(finalTex,0));
     LuminanceData l=SampleLuminanceNeighborhood(finalTex,pixel,st);
     if(!ShouldSkipPixel(l)){
       EdgeData edge=DetermineEdge(pixel,l);
       float blend=max(DeterminePixelBlendFactor(l),DetermineEdgeBlendFactor(finalTex,pixel,l,edge,st));
       uv+=edge.pixelStep*blend*(edge.isHorizontal?vec2(0.,1.):vec2(1.,0.));
     }
   }
   vec3 rgb=textureLod(finalTex,uv,0.).rgb;
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
   gl_FragColor=vec4(linearToOutputTexel(vec4(rgb,1.)).rgb+grain*.009,1.);
 }`,u)
 const displays=readableDisplays(renderer,scene,camera,u.attrs)
 const lastPos=new T.Vector3(), lastRot=new T.Quaternion()
 let frame=0,stats=0
 function resetView(){
   frame=0
   camera.updateProjectionMatrix()
   u.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
 }
 // Only the diagnostic replay requests a lower resolution.
 let testScale=1,immersive=false
 const resize=()=>{
   if(immersive)return
   const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
   const ratio=renderRatio(profile,w,h,testScale,renderer.capabilities.maxTextureSize,automatic)
   renderer.setDrawingBufferSize(w,h,ratio)
   displays.resize(ratio,renderRatio(profiles.high,w,h,testScale,renderer.capabilities.maxTextureSize))
   renderer.getDrawingBufferSize(u.size.value)
   hdr.setSize(u.size.value.x,u.size.value.y)
   for(const rt of accumulation)rt.setSize(u.size.value.x,u.size.value.y)
   // Never resize the canvas or allocate a new framebuffer during a gesture.
   const scale=!automatic&&profile.motionPixels?testScale*Math.min(1,Math.sqrt(profile.motionPixels/(w*h))):ratio
   const reduced=scale<ratio
   for(const rt of [travelHDR,travelColor]){
     rt.setSize(reduced?Math.max(1,Math.floor(w*scale)):1,reduced?Math.max(1,Math.floor(h*scale)):1)
     if(reduced)renderer.initRenderTarget(rt)
   }
   camera.aspect=w/h
   resetView()
 }
 resize();window.addEventListener('resize',resize)
 let requested=quality,motionReady,upgrading
 function prepareMotion(){
   return motionReady??=Promise.all([loadMotion(),prepareFixtures(clusters,fixed)])
 }
 async function setQuality(name,auto=false){
   if(!Object.hasOwn(profiles,name))return
   requested=name
   if(name===quality){
     if(automatic!==auto){automatic=auto;resize()}
     return
   }
   let material
   try{
     let resources
     if(name!=='performance'&&quality==='performance'){
       // Keep the compact textures bound while the full maps upload. Both
       // desktop profiles share this work, even on rapid selection changes.
       upgrading??=loadOriginals().then(async textures=>{
         try{
           await uploadImages(renderer,textures,()=>requested!=='performance')
         }finally{
           if(requested==='performance')for(const texture of textures)texture.dispose()
         }
       }).finally(()=>{upgrading=null})
       resources=upgrading
     }
     const prepared=await Promise.all([prepareEffects(name),resources,profiles[name].motion&&prepareMotion()])
     material=prepared[0]
   }catch(e){
     if(requested!==name)return
     requested=quality
     throw e
   }
   if(requested!==name||name===quality)return
   quality=name
   automatic=auto
   profile=profiles[name]
   u.useFXAA.value=!!profile.fxaa
   u.smoothGrille.value=quality==='balanced'
   renderer.setRenderTarget(null)
   baked?.dispose()
   baked=null
   regions.reset()
   // Sample count can change even when both profiles fit at native size.
   if(hdr.samples!==profile.samples){
     hdr.dispose()
     hdr.samples=profile.samples
   }
   const size=profile.shadow||1
   mask.setSize(size,size)
   local.setSize(profile.window,profile.window)
   setTextureQuality(quality)
   post.material=material
   resize()
   refreshShadows()
   renderer.setRenderTarget(null)
 }
 const budget=visibilityBudget()
 let index=0,submitMs=0
 let cameraMoving=false
 function updateLighting(){
   daylight.update(camera.position,night.value)
   chairShadows()
   for(let i=0;i<candles.length;i++){
     const {group}=candles[i]
     if(group.visible)group.position.toArray(candleCenters,3*i)
     else candleCenters[3*i+2]=0
   }
 }
 function render(dt,cut=false,dynamic=false,plume=false,holdVideo=false,probe){
   const far=camera.position.y< -5.7?265:120
   if(camera.far!==far){
     camera.far=u.farPlane.value=far
     camera.updateProjectionMatrix()
     cut=true
   }
   if(plume)frame=Math.min(frame,4)
   if(dynamic)u.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
   const moved=lastPos.distanceToSquared(camera.position)>1e-9||lastRot.angleTo(camera.quaternion)>.00001
   cameraMoving=moved&&!cut
   const travel=profile.motion&&!cut&&(moved||view.doorsChanged())
   const downsample=travel&&travelHDR.width>1
   if(dynamic||cut||moved||travel){
     frame=0
     lastPos.copy(camera.position);lastRot.copy(camera.quaternion)
   }
   // While watching video, the next decoded frame replaces the history entirely.
   if(frame>=profile.frames||(holdVideo&&frame>0))return stats
   // Spend extra CPU on culling only during sustained low frame rates
   // with time left after draw submission. Ignore idle frames and cuts.
   const start=performance.now()
   const level=budget(dt,moved,cut,submitMs)
   u.frame.value=frame
   if(!frame)updateLighting()
   if(frame){
     const offsets=camera.projectionMatrix.elements
     offsets[8]=((frame*.754877666%1)-.5)*1.8/u.size.value.x
     offsets[9]=((frame*.569840296%1)-.5)*1.8/u.size.value.y
   }
   view.update()
   if(!frame && mirrors.active){
     probe?.mark('visibility')
     // Reflections bypass the finish pass, so keep the original ironwork there.
     const smooth=u.smoothGrille.value
     u.smoothGrille.value=false
     try{mirrors.render(renderer,quality,clusters,fixed)}
     finally{u.smoothGrille.value=smooth}
     probe?.mark('mirrors')
   }
   const source=downsample?travelHDR:hdr
   try{
     view.select(quality,travel,level)
     prime()
     if(camera.layers.isEnabled(2))batches.select(view.viewProjection,view.candidates)
     u.imageTex.value=source.texture
     u.attrs.value=source.textures[1]
     u.depth.value=source.depthTexture
     probe?.mark('visibility')
     probe?.beginGPU('scene')
     renderer.setRenderTarget(source)
     renderer.render(scene,camera)
     stats=renderer.info.render.triangles
     if(import.meta.env.MODE==='director')renderer.userDataDirector?.(scene,camera,renderer.info.render)
     probe?.endGPU()
     probe?.scene(renderer.info.render.calls,stats)
   }finally{
     batches.restore()
     visibility.restore()
     camera.projectionMatrix.elements[8]=camera.projectionMatrix.elements[9]=0
   }
   probe?.mark('visibility')
   probe?.beginGPU('post')
   u.historyTex.value=accumulation[index].texture
   u.previous.value=meterTargets[index].texture
   index=1-index
   u.adapt.value=cut?1:1-Math.exp(-dt*2.4-frame*.06)
   renderer.setRenderTarget(meterTargets[index]);renderer.render(meter,screen)
   u.meter.value=meterTargets[index].texture
   if(probe?.skipPost){
     u.finalTex.value=source.texture
   }else{
     const output=downsample?travelColor:accumulation[index]
     renderer.setRenderTarget(output);renderer.render(post,screen)
     u.finalTex.value=output.texture
   }
   renderer.setRenderTarget(null)
   const reading=profile.motion&&!probe&&displays.select(!travel)
   renderer.render(present,screen)
   if(reading)displays.draw()
   probe?.endGPU()
   // The first still frame starts a new full-resolution history.
   if(!travel)frame++
   submitMs=performance.now()-start
   return stats
 }
 async function prepare(indexJobs=[]){
   // Submit the scene and the full-screen passes together before waiting for
   // any one shader. Use the same output color space as the actual pass.
   renderer.setRenderTarget(hdr)
   const compiling=[renderer.compileAsync(scene,camera),renderer.compileAsync(post,screen),
     renderer.compileAsync(meter,screen)]
   renderer.setRenderTarget(null)
   compiling.push(renderer.compileAsync(present,screen))
   // Decode the lighter fixtures while the driver prepares the shaders.
   if(profile.motion)compiling.push(prepareMotion())
   compiling.push(prepareImages(renderer,scene))
   await Promise.all(compiling)
   // Do the first program queries before any draw has queued work that
   // would have to finish synchronously to return a shader info log.
   for(const program of renderer.info.programs)program.getUniforms()
   refreshShadows()
   renderer.setRenderTarget(null)
   prepareScene(renderer,scene,camera)
   // Overlap CPU indexing with native pipeline creation. Finish both before
   // enabling input so even the first interaction has its acceleration data.
   await Promise.all([submitted(renderer.getContext()),buildIndices(indexJobs)])
 }
 // The headset pass only needs radiance and depth. Keep the desktop normal
 // buffer out of tile memory and use packed HDR on GPUs that support it.
 function stereo(display,session){
   const gl=renderer.getContext()
   const metrics=frameBudget(session)
   metrics.foveation=display.foveation
   metrics.bakedSamples=bakedSamples
   immersive=true
   // Release the desktop HDR and history buffers for the life of the
   // session. They are recreated lazily when the flat view resumes.
   for(const buffer of [hdr,travelHDR,travelColor,...accumulation])buffer.setSize(1,1)
   const packed=renderer.extensions.has('EXT_color_buffer_float')
   const params=new URLSearchParams(location.search)
   const request=Number(params.get('xrMSAA'))
   if(import.meta.env.MODE==='director'||params.get('xrGPU')==='1')metrics.gpu=gpuTimer(gl)
   metrics.enableGPU=()=>{metrics.gpu??=gpuTimer(gl)}
   metrics.samples=multisamples(gl,packed,request)
   const source=target(1,1,{samples:metrics.samples,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
     ...(packed?{format:T.RGBFormat,type:T.UnsignedInt101111Type}:{})})
   const smooth=u.smoothGrille.value
   u.smoothGrille.value=false
   const output=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
   output.isXRRenderTarget=true
   output.texture.colorSpace=T.SRGBColorSpace
   output.scissorTest=true
   const offset=new T.Vector2(),region=new T.Vector4()
   const rig=new T.ArrayCamera()
   const background=stereoSky(u)
   scene.add(background)
   const movable=movableVisibility(props,view)
   const proxies=stereoProxies(fixed)
   const street=streetVisibility(fixed,view)
   rig.perCameraFrustumCulled=true
   rig.layers.mask=camera.layers.mask
   const resolve=quad(post.material.fragmentShader,{...u,projectionOffset:{value:offset},eyeRegion:{value:region},
     previousEye:{value:null},previousColor:{value:null},
     stableColor:{value:null},stableScale:{value:new T.Vector2()},
     world:{value:null},eye:{value:null},viewLayer:{value:0},
     imageTex:{value:source.texture},depth:{value:source.depthTexture}})
   resolve.material.defines={...effects(profiles.performance),IMMERSIVE:1}
   // Keep each eye's history before tone mapping, UI and Director capture.
   // Filter at source resolution so the five reads run before upscaling.
   const filter=quad(finish.replace('// temporal shader',temporal),resolve.material.uniforms)
   const discardColor=[gl.COLOR_ATTACHMENT0]
   let checked=false,multi,history
   // During daylight the final full-resolution pass only needs the
   // filtered colour. Keep the depth input for the temporal pass and night.
   function selectLighting(){
     const m=resolve.material,day=u.night.value===0
     if(day===!!m.defines.XR_DAY_RESOLVE)return
     if(day)m.defines.XR_DAY_RESOLVE=1
     else delete m.defines.XR_DAY_RESOLVE
     m.needsUpdate=true
   }
   function setViews(next){
     multi?.dispose()
     multi=next
     metrics.multiview=!!multi
     const m=resolve.material
     m.uniforms.imageTex.value=multi?.color??source.texture
     m.uniforms.depth.value=multi?.depth??source.depthTexture
     if(multi)m.defines.XR_ARRAY=1
     else delete m.defines.XR_ARRAY
     filter.material.defines={...m.defines,XR_FILTER:1}
     delete filter.material.defines.XR_DAY_RESOLVE
     filter.material.needsUpdate=true
     m.needsUpdate=true
     checked=false
   }
   function prepareEyes(views,origin,viewport){
     // Limit shaded pixels independently of the headset's native resolution.
     // One shared atlas avoids reallocation when the eye widths differ.
     if(rig.cameras.length!==views.length){
       const ratio=Math.min(1,Math.sqrt(3250000/(viewport.width*viewport.height)))
       const w=Math.max(1,Math.floor(viewport.width*ratio))
       const h=Math.max(1,Math.floor(viewport.height*ratio))
       source.setSize(w*views.length,h)
       history?.dispose()
       history=eyeBuffers(views.length,w,h)
       setViews(views.length===2&&!metrics.samples&&params.get('xrMV')!=='0'?
         multiview(renderer,w,h,packed,params.get('xrMultiDraw')!=='0'):null)
       rig.cameras=views.map(()=>{
         const eye=new T.PerspectiveCamera()
         eye.layers.mask=camera.layers.mask
         eye.viewport=new T.Vector4()
         return eye
       })
     }
     const scale=turnScale(metrics,rig.quaternion.angleTo(camera.quaternion))
     metrics.drawScale=scale
     const width=Math.floor(source.width/views.length*scale)
     const height=Math.floor(source.height*scale)
     metrics.eyeWidth=width
     metrics.eyeHeight=height
     rig.position.copy(camera.position)
     rig.quaternion.copy(camera.quaternion)
     let horizontal=0,vertical=0
     for(let i=0;i<views.length;i++){
       const eye=rig.cameras[i]
       eye.viewport.set(i*width,0,width,height)
       eye.matrix.fromArray(views[i].transform.matrix).premultiply(origin)
       eye.matrix.decompose(eye.position,eye.quaternion,eye.scale)
       eye.updateMatrixWorld()
       eye.projectionMatrix.fromArray(views[i].projectionMatrix)
       eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
       const p=eye.projectionMatrix.elements
       horizontal=Math.max(horizontal,(1+Math.abs(p[8]))/p[0])
       vertical=Math.max(vertical,(1+Math.abs(p[9]))/p[5])
     }
     // Bound the union of the asymmetric eye projections, allowing for
     // head motion and eye separation near walls and handheld props.
     camera.fov=2*Math.atan(vertical+.12)*180/Math.PI
     camera.aspect=(horizontal+.16)/(vertical+.12)
     camera.updateProjectionMatrix()
     rig.projectionMatrix.copy(camera.projectionMatrix)
     metrics.focal=.5*Math.max(width*rig.cameras[0].projectionMatrix.elements[0],height*rig.cameras[0].projectionMatrix.elements[5])
   }
   function selectEye(i){
     const eye=rig.cameras[i],p=eye.projectionMatrix.elements
     resolve.material.uniforms.world.value=eye.matrixWorld
     resolve.material.uniforms.eye.value=eye.position
     resolve.material.uniforms.viewLayer.value=i
     region.set(multi?0:eye.viewport.x/source.width,0,eye.viewport.z*(multi?2:1)/source.width,eye.viewport.w/source.height)
     u.lens.value.set(1/p[0],1/p[5])
     offset.set(p[8],p[9])
     return eye
   }
   return {
     metrics,
     draw(pose,origin,overlay){
       const views=pose.views
       const first=display.view(views[0])
       prepareEyes(views,origin,first.viewport)
       updateLighting()
       selectLighting()
       // Test each bounding box against the two asymmetric eye projections.
       view.update(rig.cameras)
       u.frame.value=0
       u.farPlane.value=camera.far
       const clear=renderer.autoClear
       try{
         // Reflect each eye independently to preserve depth in the glass.
         metrics.mark('visibility')
         // WebGL forbids TIME_ELAPSED queries while drawing multiple views.
         // Keep CPU and frame timings in multiview and time the GPU only on the atlas.
         if(!multi)metrics.gpu?.begin()
         if(mirrors.active)mirrors.render(renderer,'balanced',clusters,fixed,rig.cameras,metrics)
         else for(const r of metrics.reflections)r.calls=r.triangles=r.pixels=0
         metrics.mark('reflections')
         view.select('balanced',false,2,true,metrics)
         movable.select()
         street.select()
         prime()
         batches.select(view.viewProjection,view.candidates)
         metrics.mark('selection')
         proxies.select()
         // Use the same head position and pixel footprint for both eyes.
         surfaceView.value.set(camera.position.x,camera.position.y,camera.position.z,1/metrics.focal)
         background.visible=true
         if(multi&&!multi.render(scene,camera,rig.cameras))setViews(null)
         metrics.combined=multi?.combined??0
         if(!multi){
           renderer.setRenderTarget(source)
           if(!checked&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
             if(!source.samples)throw Error('No se pudo preparar la imagen estéreo')
             source.dispose()
             source.samples=metrics.samples=0
             renderer.setRenderTarget(null)
             renderer.setRenderTarget(source)
             if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Destino estéreo incompleto')
           }
           renderer.render(scene,rig)
         }
         const triangles=renderer.info.render.triangles
         metrics.worldTriangles=triangles
         metrics.worldCalls=renderer.info.render.calls
         if(import.meta.env.MODE==='director')renderer.userDataDirector?.(scene,camera,renderer.info.render)
         metrics.mark('world')
         renderer.autoClear=false
         // Finish both histories before binding the swapchain. Switching
         // back to an offscreen target between eyes breaks tile continuity.
         for(let i=0;i<views.length;i++){
           const eye=selectEye(i)
           const stable=history.next(i,eye,u.night.value,resolve.material.uniforms)
           renderer.setRenderTarget(stable)
           // Only the spare target is overwritten. Each eye still reads
           // its own history, and the swapchain belongs to the browser.
           gl.invalidateFramebuffer(gl.FRAMEBUFFER,discardColor)
           renderer.render(filter,screen)
         }
         renderer.setRenderTargetFramebuffer(output,display.framebuffer)
         let attached
         for(let i=0;i<views.length;i++){
           const image=i===0?first:display.view(views[i])
           const {x,y,width,height}=image.viewport
           const eye=selectEye(i)
           resolve.material.uniforms.stableColor.value=history.current(i)
           output.viewport.set(x,y,width,height)
           output.scissor.copy(output.viewport)
           renderer.setRenderTarget(output)
           if(image.colorTexture&&image.colorTexture!==attached){
             gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,image.colorTexture,0)
             attached=image.colorTexture
           }
           if(!checked&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
             throw Error('La superficie de imagen del visor está incompleta')
           }
           renderer.render(resolve,screen)
           if(import.meta.env.MODE==='director'&&!i)overlay.userData.clean?.(gl,x,y,width,height,eye)
           renderer.render(overlay,eye)
           if(import.meta.env.MODE==='director'&&!i)
             overlay.userData.capture?.(gl,x,y,width,height,resolve.material.uniforms.depth.value,region,!!multi)
         }
         checked=true
         return triangles
       }finally{
         background.visible=false
         surfaceView.value.w=0
         proxies.restore()
         street.restore()
         metrics.gpu?.end()
         movable.restore()
         renderer.autoClear=clear
         batches.restore()
         visibility.restore()
         renderer.setRenderTarget(null)
       }
     },
     dispose(){
       immersive=false
       metrics.gpu?.dispose()
       u.smoothGrille.value=smooth
       renderer.properties.remove(output)
       output.dispose()
       multi?.dispose()
       scene.remove(background)
       background.geometry.dispose()
       background.material.dispose()
       source.dispose()
       history?.dispose()
       street.dispose()
       filter.geometry.dispose()
       filter.material.dispose()
       resolve.geometry.dispose()
       resolve.material.dispose()
       resize()
     }
   }
 }
 return {render,stereo,u,mirrors,refreshShadows,resetView,addStatic,prepare,
   get automatic(){return automatic},get cameraMoving(){return cameraMoving},
   setTestScale(scale){testScale=scale;resize()},
   inView:view.inView,
   setQuality,get quality(){return quality},get settled(){return frame>=profile.frames}}
}

function prepareImages(renderer,scene){
 const textures=new Set()
 scene.traverse(({material})=>{
   if(!material?.uniforms)return
   for(const uniform of Object.values(material.uniforms)){
     const value=uniform?.value
     if(value?.isTexture&&value.image instanceof HTMLImageElement)textures.add(value)
   }
 })
 return uploadImages(renderer,textures)
}

// Some drivers finish building pipelines on the first actual draw. Stage a
// single primitive per mesh in a tiny HDR target, including off-camera rooms.
function prepareScene(renderer,scene,camera){
 const staging=target(8,8,{count:2})
 const objects=[],ranges=new Map()
 renderer.setRenderTarget(staging)
 try{
   scene.traverse(o=>{
     objects.push([o,o.visible,o.frustumCulled])
     o.visible=true
     o.frustumCulled=false
     const g=o.geometry
     if(g&&!ranges.has(g)){
       ranges.set(g,g.drawRange.count)
       g.drawRange.count=Math.min(3,g.drawRange.count)
     }
   })
   renderer.render(scene,camera)
 }finally{
   for(const [o,visible,culled] of objects){o.visible=visible;o.frustumCulled=culled}
   for(const [g,count] of ranges)g.drawRange.count=count
   renderer.setRenderTarget(null)
   staging.dispose()
 }
}
// Prime early depth using the interiors of large opaque surfaces. The inset
// and positive depth bias let the original surface win at every sample.
function depthPanels(scene,camera,walls){
 const geometry=new T.BufferGeometry()
 // The panel vertices never change. Only upload indices when the set
 // of visible walls changes, and only the part used by this frame.
 const data=new Float32Array(walls.length*12)
 const Type=walls.length*4>65535?Uint32Array:Uint16Array
 const indices=new Type(walls.length*6)
 const index=new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',new T.BufferAttribute(data,3))
 geometry.setIndex(index)
 let offset=0
 for(const {k,u,v,plane,x,X,y,Y} of walls){
   for(let corner=0;corner<4;corner++){
     data[offset+k]=plane
     data[offset+u]=corner&1?X-.01:x+.01
     data[offset+v]=corner&2?Y-.01:y+.01
     offset+=3
   }
 }
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
   colorWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:4,polygonOffsetUnits:8
 }))
 mesh.frustumCulled=false
 mesh.renderOrder=-100
 mesh.layers.set(2)
 camera.layers.enable(2)
 scene.add(mesh)
 indices.fill(Type===Uint16Array?65535:4294967295)
 return ()=>{
   let count=0,first=-1
   for(let i=0;i<walls.length;i++){
     if(!walls[i].mesh.visible)continue
     const a=i*4
     if(indices[count]!==a){
       if(first<0)first=count
       indices[count]=a;indices[count+1]=a+1;indices[count+2]=a+2
       indices[count+3]=a+2;indices[count+4]=a+1;indices[count+5]=a+3
     }
     count+=6
   }
   if(first>=0){
     index.addUpdateRange(first,count-first)
     index.needsUpdate=true
   }
   geometry.setDrawRange(0,count)
 }
}
