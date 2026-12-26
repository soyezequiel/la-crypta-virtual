import {Box3,Matrix4} from 'three'

// Both orthographic cameras are fixed. Depth outside the old and new
// silhouettes stays valid. Repaint every overlapping caster inside the
// scissor, including previously hidden surfaces behind an opening door.
export function shadowRegions(renderer,scene,passes,visibility){
  const casters=new Map(),hidden=[]
  const clip=new Box3(),dirty=new Box3()
  let generation=0,valid=false,animated=false
  const staticMeshes=new WeakMap()
  // Snapshot the transform at the time the ranges are built. A first
  // switch from Performance can happen halfway through a foosball kick.
  function register({m,bounds,ranges,leaf}){
    if(m.userData.furniture||leaf||!m.layers.isEnabled(0))return
    m.updateWorldMatrix(true,false)
    staticMeshes.set(m,{m,bounds,ranges,matrix:m.matrixWorld.clone(),geometry:m.geometry,
      version:m.geometry.attributes.position.version})
  }
  for(const pass of passes){
    const {camera}=pass
    camera.updateMatrixWorld()
    const projection=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const projected=new WeakMap()
    pass.projection=projection
    pass.intersectsBox=box=>{
      let bounds=projected.get(box)
      if(!bounds){
        bounds=box.clone().applyMatrix4(projection)
        projected.set(box,bounds)
      }
      return bounds.intersectsBox(clip)
    }
  }

  function visit(m){
    if(!m.isMesh||!m.layers.isEnabled(0)||m.isInstancedMesh&&!m.count)return
    const g=m.geometry
    if(m.isSkinnedMesh||m.isInstancedMesh||m.morphTargetInfluences){
      // Their silhouettes can change without any change to matrixWorld.
      animated=true
      return
    }
    let saved=casters.get(m)
    if(!saved){
      saved={matrix:new Matrix4(),bounds:new Box3()}
      casters.set(m,saved)
    }
    saved.generation=generation
    const version=g.attributes.position.version
    const {start,count}=g.drawRange
    if(saved.geometry===g&&saved.version===version&&saved.start===start&&saved.count===count&&saved.matrix.equals(m.matrixWorld))return
    dirty.union(saved.bounds)
    const item=staticMeshes.get(m)
    if(item?.geometry===g&&item.version===version&&item.matrix.equals(m.matrixWorld)){
      saved.bounds=item.bounds
      saved.item=item
    }else{
      if(!g.boundingBox||saved.geometry===g&&saved.version!==version)g.computeBoundingBox()
      saved.bounds=g.boundingBox.clone().applyMatrix4(m.matrixWorld)
      saved.item=null
    }
    saved.matrix.copy(m.matrixWorld)
    saved.geometry=g
    saved.version=version
    saved.start=start
    saved.count=count
    dirty.union(saved.bounds)
  }

  function draw(pass){
    const {target,camera,projection}=pass
    const size=target.width
    if(valid){
      if(dirty.isEmpty())return
      clip.copy(dirty).applyMatrix4(projection)
      const scale=size/2
      const x=Math.max(0,Math.floor((clip.min.x+1)*scale)-2)
      const y=Math.max(0,Math.floor((clip.min.y+1)*scale)-2)
      const right=Math.min(size,Math.ceil((clip.max.x+1)*scale)+2)
      const top=Math.min(size,Math.ceil((clip.max.y+1)*scale)+2)
      if(right<=x||top<=y||clip.max.z < -1||clip.min.z>1)return
      target.scissor.set(x,y,right-x,top-y)
      target.scissorTest=true
      clip.min.set(x/scale-1,y/scale-1,-1)
      clip.max.set(right/scale-1,top/scale-1,1)
      clip.expandByScalar(.00001)
    }
    try{
      if(valid)for(const [m,{bounds,item}] of casters){
        // A parent's children may intersect even when its own mesh does not.
        if(!m.children.length&&!pass.intersectsBox(bounds)){
          hidden.push(m)
          m.visible=false
        }else if(item?.ranges)visibility.trim(item,pass,false,true)
      }
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
    }finally{
      visibility.restore()
      for(const m of hidden)m.visible=true
      hidden.length=0
      target.scissorTest=false
      target.scissor.set(0,0,size,size)
    }
  }

  return {
    register,
    reset(){valid=false;casters.clear()},
    update(){
      try{
        generation++
        scene.updateMatrixWorld()
        animated=false
        dirty.makeEmpty()
        scene.traverseVisible(visit)
        for(const [m,saved] of casters)if(saved.generation!==generation){
          dirty.union(saved.bounds)
          casters.delete(m)
        }
        if(animated)valid=false
        for(const pass of passes)draw(pass)
        valid=!animated
      }catch(error){
        valid=false
        throw error
      }
    }
  }
}
