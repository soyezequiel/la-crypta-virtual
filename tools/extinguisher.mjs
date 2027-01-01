import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {extinguisher,fireSource} from '../src/extinguisher.js'

for(const mode of ['high','performance','xr'])test('115 · '+mode+' · chorro, alcance, obstáculos y dispersión',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const group=new T.Group()
  group.position.set(0,-.07,-.22)
  const direction=new T.Vector3(0,0,-1)
  const ray=mode==='xr'?new T.Ray(new T.Vector3(),direction):true
  const solids=[]
  let off=false
  const home={bottles:[{hanger:true,group}],hearthTarget:new T.Vector3(0,0,-2)}
  fireSource(home,'hearth',home.hearthTarget,[-.19,-.37,-.11],[.2,.37,.36],lit=>{off=!lit})
  const {update,mesh}=extinguisher(scene,home,camera,solids)
  const step=pressed=>update(1/90,mode==='high'?'high':'performance',pressed&&ray)
  assert(!step(false))
  const wall=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial())
  wall.position.z=-1
  solids.push({m:wall,bounds:new T.Box3().setFromObject(wall)})
  for(let i=0;i<90;i++)step(true)
  assert(mesh.visible&&!off)
  assert.equal(mesh.material.uniforms.simple.value,mode!=='high')
  assert.equal(mesh.geometry.instanceCount>46,mode==='high')
  for(let i=0;i<mesh.geometry.instanceCount;i++)assert(mesh.geometry.attributes.puff.getZ(i)>=-1.001)
  solids.length=0
  home.hearthTarget.x=1.5
  for(let i=0;i<50;i++)step(true)
  assert(!off)
  home.hearthTarget.x=0
  for(let i=0;i<30;i++)step(true)
  assert(off)
  for(let i=0;i<110;i++)step(false)
  assert(!mesh.visible&&!step(false))
})

test('only sustained spray on the closest reachable lit source counts',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),group=new T.Group()
  group.position.set(0,-.07,-.22)
  const home={bottles:[{hanger:true,group}]}
  let open=false
  const register=(id,z,accessible)=>fireSource(home,id,new T.Vector3(0,0,z),
    [-.2,-.2,-.2],[.2,.2,.2],()=>{},accessible)
  const far=register('far',-3)
  const near=register('near',-2,()=>open)
  const {update}=extinguisher(scene,home,camera,[])
  const spray=n=>{for(let i=0;i<n;i++)update(.01,'high',true)}
  spray(16)
  open=true
  spray(16)
  assert(near.lit&&far.lit)
  update(.01,'high',false)
  spray(16)
  assert(near.lit&&far.lit)
  spray(9)
  assert(!near.lit&&far.lit)
  spray(25)
  assert(!far.lit)
  near.point.z=-4
  assert(near.set(true))
  spray(30)
  assert(near.lit)
  near.point.z=-1
  spray(25)
  assert(!near.lit)
})

test('the nozzle converges on a close target and cannot shoot through a rotating cover',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),group=new T.Group()
  group.position.set(.25,-.07,-.22)
  const home={bottles:[{hanger:true,group}]}
  const fire=fireSource(home,'grill',new T.Vector3(0,0,-.8),
    [-.08,-.1,-.1],[.08,.1,.1],()=>{})
  const lid=new T.Mesh(new T.PlaneGeometry(.6,.6).translate(0,-.3,0),new T.MeshBasicMaterial({side:T.DoubleSide}))
  lid.position.set(0,.3,-.45)
  const {update}=extinguisher(scene,home,camera,[{m:lid,leaf:true}])
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,0,-1))
  for(let i=0;i<30;i++)update(.01,'performance',ray)
  assert(fire.lit)
  lid.rotation.x=Math.PI/2
  for(let i=0;i<30;i++)update(.01,'performance',ray)
  assert(!fire.lit)
})
