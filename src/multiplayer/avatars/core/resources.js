import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {skin,surface} from '../../animal-surface.js'
import {bindCloth} from '../../cloth.js'
import {validateMesh,validateSkeleton} from './validator.js'

const resources=new Map()

// Compatible animals have one skinned mesh and embedded textures.
async function prepare(definition) {
  const {scene}=await new GLTFLoader().loadAsync(definition.asset)
  const mesh=scene.getObjectByName(definition.model)
  try {
    validateMesh(definition,mesh)
    scene.traverse(node=>{
      if(node.isMesh && node!==mesh) throw Error(definition.id+' · expected one mesh')
    })
    if(!mesh.material.map) throw Error(definition.id+' · atlas')
    bindCloth(mesh,definition.clothing)
    const maps=surface(mesh.material)
    if(definition.clothing.dye) maps.defines.SHIRT_CONTOUR=1
    const material=skin(maps)
    mesh.material.dispose()
    mesh.material=material
    mesh.frustumCulled=false
    return {scene,maps,mesh,dispose(){
      mesh.skeleton.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
      maps.dispose()
    }}
  } catch(error) {
    scene.traverse(node=>{
      if(!node.isMesh) return
      node.skeleton?.dispose()
      node.geometry.dispose()
      for(const material of [node.material].flat()) {
        surface(material).dispose()
        material.dispose()
      }
    })
    throw error
  }
}

// Reserve before awaiting. A concurrent last release cannot invalidate a waiter.
export async function acquireModel(definition) {
  const {asset,model:name,clothing}=definition
  const key=JSON.stringify([asset,name,clothing])
  let record=resources.get(key)
  if(!record) {
    record={ready:prepare(definition),users:0}
    resources.set(key,record)
  }
  record.users++
  let shared,mesh,released=false
  function release() {
    if(released) return
    released=true
    mesh?.skeleton.dispose()
    if(--record.users===0) {
      resources.delete(key)
      shared?.dispose()
    }
  }
  try {
    shared=await record.ready
    validateSkeleton(definition,shared.mesh.skeleton)
    const model=clone(shared.scene)
    mesh=model.getObjectByName(name)
    return {model,mesh,maps:shared.maps,release}
  } catch(error) {
    release()
    throw error
  }
}
