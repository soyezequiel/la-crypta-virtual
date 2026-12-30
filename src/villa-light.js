import * as T from 'three'

// Four oblique depth views estimate access to the overcast sky. Keep them
// out of the moving house shadows. Only the static street instances cast.
export function streetLight(renderer,scene,compact){
  const width=compact ? 1024 : 2048,height=width/2
  const depth=new T.DepthTexture(2*width,2*height)
  depth.compareFunction=T.LessEqualCompare
  depth.minFilter=depth.magFilter=T.LinearFilter
  const atlas=new T.WebGLRenderTarget(2*width,2*height,{format:T.RedFormat,depthTexture:depth})
  const rig=new T.OrthographicCamera(-139,139,63,-63,.1,330)
  rig.layers.set(1)
  rig.up.set(0,1,0)
  const pivot=new T.Vector3(43,-14,15)
  const depthOnly=new T.ShaderMaterial({
    colorWrite:false,side:T.DoubleSide,
    vertexShader:`attribute float surface;
      void main(){
        // Billboards, rail cutouts and fine foliage have separate masks.
        if(surface==3.||surface==6.||surface==20.||surface==21.||surface>=30.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
  })
  const directions=[[.41,-.68,1],[-.21,.76,1],[-.93,-.22,1],[.91,.32,1]]
  const matrices=directions.map(()=>new T.Matrix4())
  function bake(){
    const previous=renderer.getRenderTarget()
    const auto=renderer.autoClear
    try{
      renderer.autoClear=false
      renderer.setRenderTarget(atlas)
      renderer.clear()
      directions.forEach(([x,y,z],i)=>{
        rig.position.set(x,y,z).normalize().multiplyScalar(176).add(pivot)
        rig.lookAt(pivot)
        rig.updateMatrixWorld()
        matrices[i].multiplyMatrices(rig.projectionMatrix,rig.matrixWorldInverse)
        atlas.viewport.set((i%2)*width,(i>>1)*height,width,height)
        renderer.setRenderTarget(atlas)
        renderer.render(street,rig)
      })
    }finally{
      renderer.autoClear=auto
      renderer.setRenderTarget(previous)
    }
  }
  // Use a separate scene of instance proxies so a restoring context never
  // renders the players, the traffic or the house into the atlas.
  const street=new T.Scene()
  for(const m of scene.children){
    if(!m.userData.street||!m.isInstancedMesh||m.userData.streetRange||m.material.transparent)continue
    const copy=new T.InstancedMesh(m.geometry,depthOnly,0)
    copy.instanceMatrix=m.instanceMatrix
    copy.count=m.count
    copy.layers.set(1)
    copy.boundingSphere=m.boundingSphere
    street.add(copy)
  }
  bake()
  renderer.domElement.addEventListener('webglcontextrestored',bake)
  return {streetDepth:{value:depth},streetMatrices:{value:matrices}}
}
