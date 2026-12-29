import * as T from 'three'

// Drivers can defer native compilation until the first draw. Submit a tiny
// stand-in for the house while its geometry is in flight. Keep the program
// alive until Three has acquired it for the actual walls.
export function warmMaterials(renderer,camera,house){
  // Avoid a synchronous driver query on the first anisotropic map upload.
  renderer.capabilities.getMaxAnisotropy()
  const scene=new T.Scene()
  const target=new T.WebGLRenderTarget(2,2,{count:2,type:T.HalfFloatType})
  const wall=new T.BufferGeometry()
  const data=new T.InterleavedBuffer(new Uint16Array(30),10)
  for(const [name,size,offset,normalized] of [
    ['position',3,0,true],['materialId',1,3,false],['atlas',2,4,true],
    ['direction',2,6,false],['wood',2,8,false]
  ])wall.setAttribute(name,new T.InterleavedBufferAttribute(data,size,offset,normalized))
  wall.setIndex([0,1,2])
  const mesh=new T.Mesh(wall,new T.ShaderMaterial(house))
  mesh.frustumCulled=false
  scene.add(mesh)
  renderer.setRenderTarget(target)
  const ready=renderer.compileAsync(scene,camera).then(()=>{
    renderer.setRenderTarget(target)
    try{
      renderer.render(scene,camera)
      renderer.getContext().flush()
    }finally{renderer.setRenderTarget(null)}
  })
  renderer.getContext().flush()
  renderer.setRenderTarget(null)
  function dispose(){
    mesh.material.dispose()
    wall.dispose()
    target.dispose()
  }
  return {ready,dispose}
}
