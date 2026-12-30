import * as T from 'three'
import data from './chair-data.json'
import {fixture,steel,walnut} from './pieces'
import {chairBody,stackFrame} from './chairs.js'
import {hiddenChairTypes,hiddenChairStacks} from './furniture-defaults.js'

// Detach the original meshes while the house is decoded. Keep both index
// buffers free of stationary copies, including during reduced-detail travel.
export function chairModels(meta){
 if((meta.sourceBytes??meta.bytes)!==data.bytes)throw Error('Regenerá las sillas con node tools/chair-data.mjs')
 const models=data.list.map(()=>new Map())
 function detach(id,c,v,index){
   const runs=data.chunks[id]
   if(!runs)return
   const removed=new Uint8Array(c.n)
   for(const [chair,start,length] of runs){
     const parts=models[chair]
     for(let j=start;j<start+length;j++){
       const i=index[j],k=10*i,material=v[k+3]
       removed[i]=1
       if(!parts.has(material))parts.set(material,{pos:[],norm:[]})
       const {pos,norm}=parts.get(material)
       for(let a=0;a<3;a++)pos.push(c.lo[a]+v[k+a]*c.size[a]/65535)
       norm.push((v[k+6]&255)/127.5-1,(v[k+6]>>8)/127.5-1,(v[k+7]&255)/127.5-1)
     }
   }
   return indices=>{
     let end=0
     for(let j=0;j<indices.length;j+=3){
       if(removed[indices[j]]||removed[indices[j+1]]||removed[indices[j+2]])continue
       indices[end++]=indices[j];indices[end++]=indices[j+1];indices[end++]=indices[j+2]
     }
     return indices.subarray(0,end)
   }
 }
 function build(scene,home){
   for(const [i,{type,x,y,z,angle,stack,tier}] of data.list.entries()){
     const u=fixture(scene,home,'Silla',[0,0,0],0,z>6?6:z>3?3:12,[.91,.83,.74],[.61,.45,.33])
     for(const [id,{pos,norm}] of models[i]){
       const g=new T.BufferGeometry()
       g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
       g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
       if(type==='plastic')g.setAttribute('uv',new T.BufferAttribute(new Float32Array(pos.length/3*2),2))
       g.translate(-x,-y,-z).rotateZ(-angle)
       const material=meta.materials[id]
       const tint=stack===4&&id===39?0x284188:new T.Color(...material.base)
       u.add(g,[0,0,0],tint,id===16?walnut:material.met>.3?steel:0)
     }
     if(type==='plastic'){
       // The stacked meshes omit the brackets between the tubes and the shell.
       const {side,back}=stackFrame(tier),metal=new T.Color(...meta.materials[104].base)
       for(const y of [-.161,.161])u.rod([-side,y,.424],[side,y,.424],.014,metal,steel)
       for(const x of [-side,side])u.rod([x,.161,.417],[x,.161,.465],.014,metal,steel)
       u.rod([-side,back,.823],[side,back,.823],.014,metal,steel)
     }
     // The blue chairs stand beyond the short return, outside the pantry.
     if(stack===4)movableChair(scene,home,u,type,[7.978,2.631,z],-Math.PI/2,stack,tier)
     else movableChair(scene,home,u,type,[x,y,z],angle,stack,tier)
   }
 }
 return {detach,build}
}

export function movableChair(scene,home,unit,type,base,angle,stack=0,tier=0){
 const group=new T.Group()
 group.position.fromArray(base)
 group.rotation.z=angle
 unit.build(group)
 const body=chairBody(group,type,stack,tier)
 body.hiddenAtHome=hiddenChairTypes.has(type)||hiddenChairStacks.has(stack)
 if(body.hiddenAtHome){
   body.concealed=true
   body.mode='stored'
   group.visible=false
 }
 group.name=body.name
 scene.add(group)
 home.chairs.push(body)
}
