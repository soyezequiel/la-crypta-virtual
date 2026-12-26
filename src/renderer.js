import * as T from 'three'
import {occlusion,fixtureRuns} from './visibility'
import {createMirrors} from './mirrors'
import {shadowRegions} from './shadow-regions.js'
import {profiles} from './quality'
import {prepareFixtures} from './motion-detail.js'
import meteor from './meteor.glsl?raw'
import finish from './finish.glsl?raw'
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
export function optics(renderer,scene,camera,{clusters,walls,sun,sky,night,setTextureQuality,loadOriginals,loadMotion,bottles,chairs},doors,quality){
 const props=[...bottles,...chairs]
 let profile=profiles[quality]
 const prime=depthPanels(scene,camera,walls.filter(w=>!w.nx))
 const mirrors=createMirrors(scene,camera,doors,night)
 const visibility=occlusion(walls),fixed=[]
 function addStatic(m,bounds=new T.Box3().setFromObject(m),item={}){
   Object.assign(item,{m,bounds,lo:bounds.min.toArray(),hi:bounds.max.toArray(),ranges:fixtureRuns(m),fast:m.geometry.userData.fast})
   fixed.push(item)
   regions.register(item)
 }
 for(const c of clusters){
   if(c.leaf){
     if(!c.m.geometry.boundingBox)c.m.geometry.computeBoundingBox()
     c.doorBox=new T.Box3()
   }
   if(!c.leaf&&!c.ranges&&!c.m.geometry.attributes.materialId)c.ranges=fixtureRuns(c.m)
   c.min=c.bounds.min.toArray()
   c.max=c.bounds.max.toArray()
   if(c.hi[1]>28&&c.lo[1]<32)c.min[2]=Math.min(c.min[2],1.347)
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
     for(const b of props)(b.root??b.group).visible=b.mode!=='stored'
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
   windowMatrix:{value:new T.Matrix4().multiplyMatrices(windowCam.projectionMatrix,windowCam.matrixWorldInverse)}}
 for(const {m} of clusters)Object.assign(m.material.uniforms,aperture)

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
 const u={night,...aperture,imageTex:{value:hdr.texture},attrs:{value:hdr.textures[1]},depth:{value:hdr.depthTexture},
   sky:{value:sky},sunDir:{value:sun},eye:{value:camera.position},lightDepth:{value:mask.depthTexture},
   lightMatrix:{value:new T.Matrix4().multiplyMatrices(shadow.projectionMatrix,shadow.matrixWorldInverse)},
   world:{value:camera.matrixWorld},size:{value:new T.Vector2()},lens:{value:new T.Vector2()},
   toneMappingExposure:{value:1},bias:{value:0},adapt:{value:1},meter:{value:null},previous:{value:null}}
 const post=quad(finish.replace('// meteor shader',meteor),u),meter=quad(metering,u)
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
 Object.assign(u,{historyTex:{value:null},frame:{value:0},finalTex:{value:null}})
 const present=quad(`varying vec2 st;uniform sampler2D finalTex;
 void main(){
   vec3 rgb=texture(finalTex,st).rgb;
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
   gl_FragColor=vec4(linearToOutputTexel(vec4(rgb,1.)).rgb+grain*.009,1.);
 }`,u)
 const frustum=new T.Frustum(),viewProjection=new T.Matrix4()
 const lastPos=new T.Vector3(), lastRot=new T.Quaternion()
 let frame=0,stats=0
 function resetView(){
   frame=0
   camera.updateProjectionMatrix()
   u.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
 }
 const resize=()=>{
   const w=innerWidth,h=innerHeight
   const ratio=Math.min(devicePixelRatio,profile.dpr,Math.sqrt(profile.pixels/(w*h)))
   renderer.setDrawingBufferSize(w,h,ratio)
   renderer.getDrawingBufferSize(u.size.value)
   hdr.setSize(u.size.value.x,u.size.value.y)
   for(const rt of accumulation)rt.setSize(u.size.value.x,u.size.value.y)
   // Never resize the canvas or allocate a new framebuffer during a gesture.
   const scale=profile.motionPixels?Math.min(1,Math.sqrt(profile.motionPixels/(w*h))):ratio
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
 async function setQuality(name){
   if(!Object.hasOwn(profiles,name))return
   requested=name
   if(name===quality)return
   let material
   try{
     let resources
     if(name==='performance')resources=prepareMotion()
     else if(quality==='performance'){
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
     const prepared=await Promise.all([prepareEffects(name),resources])
     material=prepared[0]
   }catch(e){
     if(requested!==name)return
     requested=quality
     throw e
   }
   if(requested!==name||name===quality)return
   quality=name
   profile=profiles[name]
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
 let index=0,doorRevision,slowFrames=0,submitMs=0
 function render(dt,cut=false,dynamic=false,plume=false,holdVideo=false){
   if(plume)frame=Math.min(frame,4)
   if(dynamic)u.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
   const moved=lastPos.distanceToSquared(camera.position)>1e-9||lastRot.angleTo(camera.quaternion)>.00001
   const travel=quality==='performance'&&!cut&&(moved||doorRevision!==doors.revision)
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
   if(!moved||cut||dt<.025)slowFrames=0
   else if(submitMs>dt*500)slowFrames=Math.max(0,slowFrames-1)
   else if(dt>=.04)slowFrames=Math.min(4,slowFrames+1)
   u.frame.value=frame
   if(!frame){
     chairShadows()
     for(let i=0;i<candles.length;i++){
       const {group}=candles[i]
       if(group.visible)group.position.toArray(candleCenters,3*i)
       else candleCenters[3*i+2]=0
     }
   }
   if(frame){
     const offsets=camera.projectionMatrix.elements
     offsets[8]=((frame*.754877666%1)-.5)*1.8/u.size.value.x
     offsets[9]=((frame*.569840296%1)-.5)*1.8/u.size.value.y
   }
   const {x,y,z}=camera.position
   const inside=y>.35&&y<12.95&&x>.28&&x<10.09
   // Use tight world-space boxes for fixed geometry. Doors move out of their rest boxes.
   camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   if(doorRevision!==doors.revision){
     doorRevision=doors.revision
     for(const c of clusters)if(c.leaf){
       c.doorBox.copy(c.m.geometry.boundingBox).applyMatrix4(c.m.matrix).expandByScalar(.002)
       c.doorBox.min.toArray(c.min)
       c.doorBox.max.toArray(c.max)
       c.occlusionRevision=-1
     }
   }
   if(!frame && mirrors.active)mirrors.render(renderer,quality,clusters,fixed)
   for(const {m,lo,hi,center,bounds,doorBox} of clusters){
     m.visible=!m.userData.stored&&!(inside && ((z<2.82&&lo[2]>6.12)||(z>6.35&&hi[2]<3.06))) &&
       center.distanceToSquared(camera.position)<(inside?38:68)**2 &&
       frustum.intersectsBox(doorBox||bounds)
   }
   visibility.prepare(camera,slowFrames>=3)
   for(const cluster of clusters){
     const {m,min,max,ranges}=cluster
     if(!m.visible)continue
     if(visibility.hidden(cluster,min,max))m.visible=false
     else if(ranges||travel&&cluster.fast)visibility.trim(cluster,frustum,travel)
   }
   for(const item of fixed){
     const {m,lo,hi,bounds,ranges}=item
     m.visible=!m.userData.stored&&frustum.intersectsBox(bounds)&&!visibility.hidden(item,lo,hi)
     if(m.visible&&(ranges||travel&&item.fast))visibility.trim(item,frustum,travel)
     const car=m.userData.car
     if(m.visible&&car){
       const distance=quality==='performance'?10:quality==='balanced'?18:28
       m.geometry=m.position.distanceToSquared(camera.position)>distance*distance?car.far:car.near
     }
   }
   prime()
   const source=downsample?travelHDR:hdr
   u.imageTex.value=source.texture
   u.attrs.value=source.textures[1]
   u.depth.value=source.depthTexture
   renderer.setRenderTarget(source)
   try{renderer.render(scene,camera)}finally{visibility.restore()}
   stats=renderer.info.render.triangles
   camera.projectionMatrix.elements[8]=camera.projectionMatrix.elements[9]=0
   u.historyTex.value=accumulation[index].texture
   u.previous.value=meterTargets[index].texture
   index=1-index
   u.adapt.value=cut?1:1-Math.exp(-dt*2.4-frame*.06)
   renderer.setRenderTarget(meterTargets[index]);renderer.render(meter,screen)
   u.meter.value=meterTargets[index].texture
   const output=downsample?travelColor:accumulation[index]
   renderer.setRenderTarget(output);renderer.render(post,screen)
   u.finalTex.value=output.texture
   renderer.setRenderTarget(null);renderer.render(present,screen)
   // The first still frame starts a new full-resolution history.
   if(!travel)frame++
   submitMs=performance.now()-start
   return stats
 }
 async function prepare(){
   // Submit the scene and the full-screen passes together before waiting for
   // any one shader. Use the same output color space as the actual pass.
   renderer.setRenderTarget(hdr)
   const compiling=[renderer.compileAsync(scene,camera),renderer.compileAsync(post,screen),
     renderer.compileAsync(meter,screen)]
   renderer.setRenderTarget(null)
   compiling.push(renderer.compileAsync(present,screen))
   // Decode the lighter fixtures while the driver prepares the shaders.
   if(quality==='performance')compiling.push(prepareMotion())
   compiling.push(prepareImages(renderer,scene))
   await Promise.all(compiling)
   // Do the first program queries before any draw has queued work that
   // would have to finish synchronously to return a shader info log.
   for(const program of renderer.info.programs)program.getUniforms()
   refreshShadows()
   renderer.setRenderTarget(null)
   prepareScene(renderer,scene,camera)
   await submitted(renderer.getContext())
 }
 return {render,u,mirrors,refreshShadows,resetView,addStatic,prepare,
   inView:bounds=>frustum.intersectsBox(bounds),
   setQuality,get quality(){return quality},get settled(){return frame>=profile.frames}}
}

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))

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

async function uploadImages(renderer,textures,needed=()=>true){
 // Decode one image ahead so a driver upload can overlap the next decode
 // without pinning every full-resolution map in memory at once.
 const list=Array.from(textures)
 const decode=i=>list[i]?.image.decode?.().catch(()=>{})
 let ready=decode(0)
 let last=performance.now()
 for(let i=0;i<list.length;i++){
   await ready
   if(!needed())break
   ready=decode(i+1)
   renderer.initTexture(list[i])
   if(performance.now()-last>20){
     await nextFrame()
     last=performance.now()
   }
 }
}

// First draws can trigger native pipeline compilation after linking. Wait
// without blocking input or the loading indicator on a synchronous GL query.
async function submitted(gl){
 const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 if(!sync)return
 try{
   gl.flush()
   do{await nextFrame()}while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)
 }finally{gl.deleteSync(sync)}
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
