import * as T from 'three'

// Read only the small diagnostic map, from the same frame as the screenshots.
// Layer zero is the captured eye. In atlas mode region excludes the second eye
// and the unused area reserved for dynamic resolution.
export function depthReader(renderer){
  const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const uniforms={source:{value:null},region:{value:new T.Vector4()},inverseProjection:{value:new T.Matrix4()}}
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){
        st=vec2(uv.x,1.-uv.y);
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`varying vec2 st;
      uniform mat4 inverseProjection;
      uniform vec4 region;
      #ifdef XR_ARRAY
      uniform highp sampler2DArray source;
      #else
      uniform highp sampler2D source;
      #endif
      void main(){
        vec2 coord=region.xy+st*region.zw;
        #ifdef XR_ARRAY
        float z=texture(source,vec3(coord,0.)).r;
        #else
        float z=texture(source,coord).r;
        #endif
        vec4 p=inverseProjection*vec4(st*2.-1.,z*2.-1.,1.);
        float distanceToEye=min(length(p.xyz)/max(p.w,1e-6),70.);
        gl_FragColor=vec4(vec3(1./(1.+distanceToEye*.36)),1.);
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  return async function read(eye,w,h,depth,region,array=false){
    if(!depth)return
    const width=128,height=Math.max(1,Math.round(width*h/w))
    target.setSize(width,height)
    const pixels=new Uint8Array(width*height*4)
    uniforms.source.value=depth
    uniforms.inverseProjection.value.copy(eye.projectionMatrixInverse)
    if(region)uniforms.region.value.copy(region)
    else uniforms.region.value.set(0,0,1,1)
    if(!!material.defines.XR_ARRAY!==array){
      material.defines=array?{XR_ARRAY:1}:{}
      material.needsUpdate=true
    }
    const previous=renderer.getRenderTarget()
    let pending
    try{
      renderer.setRenderTarget(target)
      renderer.render(quad,screen)
      pending=renderer.readRenderTargetPixelsAsync(target,0,0,width,height,pixels)
    }finally{
      renderer.setRenderTarget(previous)
      uniforms.source.value=null
    }
    await pending
    if(!pixels[3])return
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),width,height),0,0)
    return canvas
  }
}
