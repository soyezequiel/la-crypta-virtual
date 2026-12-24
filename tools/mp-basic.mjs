import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Matrix4,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {basicRig} from '../src/multiplayer/basic-rig.js'

// The batch shader reads two weights and mutually exclusive UV tint masks.
const glb=await readFile(new URL('../src/multiplayer/basic.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'')
scene.updateMatrixWorld(true)
const mesh=scene.getObjectByName('Visitante')
assert(mesh.isSkinnedMesh && mesh.bindMatrix.equals(new Matrix4()) && mesh.matrixWorld.equals(new Matrix4()))
const {skinWeight,skinIndex,color,uv}=mesh.geometry.attributes
const masks=new Set()
assert.equal(color.count,skinWeight.count)
for (let i=0;i<color.count;i++) {
  masks.add([uv.getX(i),uv.getY(i)].join())
  assert(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-5)
  assert.equal(skinWeight.getZ(i)+skinWeight.getW(i),0)
  assert(Math.max(skinIndex.getX(i),skinIndex.getY(i))<mesh.skeleton.bones.length)
}
assert.deepEqual(masks,new Set(['0,0','1,0','0,1']))
const other=clone(scene)
assert.equal(other.getObjectByName('Visitante').geometry,mesh.geometry)
const animate=basicRig(other)
const jaw=other.getObjectByName('Jaw'),eye=other.getObjectByName('EyeL')
const rest=scene.getObjectByName('Jaw').position.clone()
for(let i=0;i<12;i++) animate(i/30,{walking:true,voice:1,blink:1,x:.5})
assert(jaw.position.y<rest.y-.025)
assert(eye.scale.y<.1 && eye.position.x>scene.getObjectByName('EyeL').position.x)
assert(Math.abs(other.getObjectByName('ThighL').rotation.x)>.1)
assert(scene.getObjectByName('Jaw').position.equals(rest))
for(let i=12;i<35;i++) animate(i/30,{blink:0})
assert(jaw.position.distanceTo(rest)<.0001 && eye.scale.y===1)
assert(Math.abs(other.getObjectByName('ThighL').rotation.x)<.001)
const point=name=>other.getObjectByName(name).getWorldPosition(new Vector3())
const ankle=point('FootL'),head=point('Head')
let now=2
for (const crouch of [.25,.5,1,.5,0]) {
  animate(now+=.05,{crouch})
  assert(point('FootL').distanceTo(ankle)<.002)
  assert(Math.abs(point('Head').y-head.y+.45*crouch)<.045)
}
console.log('OK · visitante, máscara de ropa, pesos, voz, ojos, marcha y reposo')
