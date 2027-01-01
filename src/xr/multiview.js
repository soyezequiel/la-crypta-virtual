import {ExternalTexture,Material,Matrix4,WebGLRenderTarget} from 'three'

// Three supplies the standard uniforms for the center camera. Use a single
// view block for all materials, including skinned meshes and instanced props.
// The delta rotates a center-view normal into eye space without losing the
// inverse-transpose for nonuniformly scaled models.
const shared=`
layout(std140) uniform CryptaViews {
  highp mat4 xrViews[2];
  highp mat4 xrProjections[2];
  highp mat4 xrDeltas[2];
  highp mat4 xrViewProjection[2];
  highp vec4 xrPositions[2];
};
#define viewMatrix xrViews[gl_ViewID_OVR]
#define cameraPosition xrPositions[gl_ViewID_OVR].xyz
`
const vertex=shared+`
#define XR_STEREO_VIEWS 1
#define projectionMatrix xrProjections[gl_ViewID_OVR]
#define modelViewMatrix (viewMatrix*modelMatrix)
#define normalMatrix (mat3(xrDeltas[gl_ViewID_OVR])*normalMatrix)
`

// WebGLProgram puts its version and precision before onBeforeCompile's
// source. Keep all extension directives ahead of any declarations. Leave
// normal materials, the two mirror passes and the resolve untouched.
export function viewSource(source){
  if(!source.includes('uniform CryptaViews {'))return source
  const layout=source.includes('#define projectionMatrix xrProjections')?'layout(num_views=2) in;\n':''
  // Three's common chunk also uses viewMatrix as a local parameter.
  return source.replace(/in mat4 viewMatrix\s*\)\s*\{[^}]*\}/g,
    fn=>fn.replaceAll('viewMatrix','inputView'))
    .replace('#version 300 es\n','#version 300 es\n#extension GL_OVR_multiview2 : require\n')
    .replace('layout(std140) uniform CryptaViews',layout+'layout(std140) uniform CryptaViews')
}

// Visibility groups are consecutive ranges from the same mesh, material and
// transform. Supply Three's multi-draw renderer with byte offsets, without
// changing the mesh used for interactions, shadow maps or the atlas fallback.
export function rangeBatch(object,geometry,cache){
  const groups=geometry.groups,n=groups.length
  let batch=cache.get(object)
  if(!batch||batch._multiDrawStarts.length<n){
    const size=Math.max(n,16)
    batch=Object.assign(Object.create(object),{isBatchedMesh:true,_colorsTexture:null,
      _multiDrawStarts:new Int32Array(size),_multiDrawCounts:new Int32Array(size)})
    cache.set(object,batch)
  }
  const bytes=geometry.index?.array.BYTES_PER_ELEMENT??1
  for(let i=0;i<n;i++){
    batch._multiDrawStarts[i]=groups[i].start*bytes
    batch._multiDrawCounts[i]=groups[i].count
  }
  batch._multiDrawCount=n
  return batch
}

export function multiview(renderer,w,h,packed,allowMultiDraw=true){
  const gl=renderer.getContext(),ext=gl.getExtension('OVR_multiview2')
  if(!ext||gl.getParameter(ext.MAX_VIEWS_OVR)<2)return
  let batches=allowMultiDraw&&gl.getExtension('WEBGL_multi_draw')?new WeakMap():null
  const previous=gl.getParameter(gl.FRAMEBUFFER_BINDING)
  const texture=gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY)
  const binding=gl.getIndexedParameter(gl.UNIFORM_BUFFER_BINDING,0)
  const buffer=gl.getParameter(gl.UNIFORM_BUFFER_BINDING)
  const framebuffer=gl.createFramebuffer(),ubo=gl.createBuffer()
  const target=new WebGLRenderTarget(w,h,{depthBuffer:false})
  const matrices=new Float32Array(16*8+8),delta=new Matrix4()
  const variants=new Map(),daylight=new Map()
  const depth=new ExternalTexture()
  const color=new ExternalTexture()
  function attach(tex,format,slot,filter){
    tex.sourceTexture=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex.sourceTexture)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,format,w,h,2)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,filter)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,filter)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    ext.framebufferTextureMultiviewOVR(gl.FRAMEBUFFER,slot,tex.sourceTexture,0,0,2)
  }
  try{
    if(!framebuffer||!ubo)throw Error('Recursos estéreo insuficientes')
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer)
    attach(color,packed?gl.R11F_G11F_B10F:gl.RGBA16F,gl.COLOR_ATTACHMENT0,gl.LINEAR)
    attach(depth,gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT,gl.NEAREST)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer multiview incompleto')
    renderer.setRenderTargetFramebuffer(target,framebuffer)
    gl.bindBuffer(gl.UNIFORM_BUFFER,ubo)
    gl.bufferData(gl.UNIFORM_BUFFER,matrices.byteLength,gl.DYNAMIC_DRAW)
  }catch(e){
    dispose()
    console.warn(e.message)
    return
  }finally{
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture)
    gl.bindFramebuffer(gl.FRAMEBUFFER,previous)
    gl.bindBuffer(gl.UNIFORM_BUFFER,buffer)
  }
  function variant(base){
    const day=base.uniforms?.night?.value===0&&base.uniforms?.rowCut&&base.uniforms?.windowTaps
    const cache=day?daylight:variants
    let cached=cache.get(base)
    if(cached)return cached
    // Inherit live textures, object uniforms, render state and version.
    // Separate identities keep program selection isolated from flat passes.
    const {id,uuid}=new Material()
    cached=Object.create(base,{id:{value:id},uuid:{value:uuid},_listeners:{writable:true,value:undefined}})
    cached.customProgramCacheKey=()=>base.customProgramCacheKey()+(day?'|crypta-day':'|crypta-stereo')
    cached.onBeforeCompile=(shader,r)=>{
      base.onBeforeCompile(shader,r)
      shader.vertexShader=vertex+shader.vertexShader
      shader.fragmentShader=shared+'#define XR_WORLD_COLOR_ONLY 1\n'+(day?'#define XR_DAYLIGHT 1\n':'')+shader.fragmentShader
    }
    cache.set(base,cached)
    base.addEventListener('dispose',release)
    return cached
  }
  function release({target:base}){
    base.removeEventListener('dispose',release)
    variants.get(base)?.dispose()
    variants.delete(base)
    daylight.get(base)?.dispose()
    daylight.delete(base)
  }
  let combined=0
  function render(scene,center,eyes){
    combined=0
    for(let i=0;i<2;i++){
      const eye=eyes[i]
      eye.matrixWorldInverse.toArray(matrices,i*16)
      eye.projectionMatrix.toArray(matrices,32+i*16)
      delta.multiplyMatrices(eye.matrixWorldInverse,center.matrixWorld).toArray(matrices,64+i*16)
      delta.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).toArray(matrices,96+i*16)
      eye.position.toArray(matrices,128+i*4)
    }
    const vp=eyes[0].viewport
    target.viewport.set(0,0,vp.z,vp.w)
    renderer.setRenderTarget(target)
    const direct=renderer.renderBufferDirect,source=gl.shaderSource,onError=renderer.debug.onShaderError
    let failed=false,failedBatch=false,drawingBatch=false
    try{
      gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ubo)
      gl.bufferSubData(gl.UNIFORM_BUFFER,0,matrices)
      gl.shaderSource=(shader,code)=>source.call(gl,shader,viewSource(code))
      renderer.debug.onShaderError=(gl,p,v,f)=>{
        if(drawingBatch)failedBatch=true
        else failed=true
        console.warn('Multiview',gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f))
      }
      renderer.renderBufferDirect=function(camera,scene,geometry,material,object,group){
        // Custom house shaders use a single transform and no batching
        // textures. Other materials can require a distinct transform per draw.
        if(batches&&group?.visibilityRun&&geometry.attributes.materialId&&
           material.isShaderMaterial&&!material.wireframe&&!material.transparent&&!object.isInstancedMesh){
          if(group!==geometry.groups[0])return
          combined+=geometry.groups.length-1
          object=rangeBatch(object,geometry,batches)
          drawingBatch=true
          group=null
        }
        direct.call(this,camera,scene,geometry,variant(material),object,group)
        drawingBatch=false
      }
      renderer.render(scene,center)
      if(failedBatch&&!failed){
        batches=null
        combined=0
        renderer.clear()
        renderer.render(scene,center)
      }
      return !failed
    }finally{
      renderer.renderBufferDirect=direct
      renderer.debug.onShaderError=onError
      gl.shaderSource=source
      gl.bindBufferBase(gl.UNIFORM_BUFFER,0,binding)
      gl.bindBuffer(gl.UNIFORM_BUFFER,buffer)
    }
  }
  function dispose(){
    for(const base of variants.keys())release({target:base})
    for(const base of daylight.keys())release({target:base})
    for(const tex of [color,depth]){
      renderer.properties.remove(tex)
      gl.deleteTexture(tex.sourceTexture)
    }
    renderer.properties.remove(target)
    target.dispose()
    gl.deleteBuffer(ubo)
    gl.deleteFramebuffer(framebuffer)
  }
  return {color,depth,render,dispose,get combined(){return combined}}
}
