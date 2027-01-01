import * as T from 'three'
import {fixture,walnut,alloy,fabric} from './pieces.js'

export const cupboardDepth=.36
const consoleOffset=.42
export const consoleCenter=2.085+consoleOffset
export function archHeight(x){
  const q=(x-.73)/.73
  return 1.701+.544*Math.sqrt(Math.max(0,1-q*q))
}

// Refit the packed oak boards without changing their UVs or the little grille.
// The old shallow shelves and brass knob share buffers with the original room.
export function refitEntrance(c,hi,v){
  const {lo,size,leaf}=c
  if(leaf==='main'){
    for(let i=0;i<v.length;i+=10){
      const z=v[i+2]*size[2]/65535
      if(z<1.69)continue
      const y=lo[1]-.299+v[i+1]*size[1]/65535
      v[i+2]=Math.round(archHeight(y)*65535/size[2])
    }
    return
  }
  if(leaf!=='cupboard'&&(leaf||lo[0]>9.99||hi[0]<9.05||lo[1]>.53||hi[1]<.35||lo[2]>5.48||hi[2]<3.39))return
  const remove=new Uint8Array(v.length/10)
  let changed=false
  for(let i=0;i<v.length;i+=10){
    const mat=v[i+3]
    const x=lo[0]+v[i]*size[0]/65535,y=lo[1]+v[i+1]*size[1]/65535,z=lo[2]+v[i+2]*size[2]/65535
    // Leave the parquet in place and slide the console, including its
    // carved base, beyond the swept corner of the wardrobe door.
    if(!leaf&&(mat===9||mat===135||mat===167)&&x>9.55&&x<10.04&&
      y>1.26&&y<2.91&&z>3.393&&z<4.61)
      v[i+1]+=Math.round(consoleOffset*65535/size[1])
    if(leaf==='cupboard'?mat===76:
      (mat===17||mat===94)&&x>9.05&&x<9.99&&y>.35&&y<.52&&z>3.39&&z<5.48){
      remove[i/10]=1
      changed=true
    }
  }
  if(changed)return indices=>{
    let n=0
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if(remove[a]&&remove[b]&&remove[c])continue
      indices[n++]=a;indices[n++]=b;indices[n++]=c
    }
    return indices.subarray(0,n)
  }
}

export function coatCloset(scene,home,doors){
  const center=[9.522,cupboardDepth+.13,3.392],wood=0x643728,brass=0xcfa660
  const {box,rod,tube,build}=fixture(scene,home,'Guardarropa del zaguán',center,0,3,[1,.91,.8],[.62,.49,.39])
  for(const s of [-1,1]){
    box([s*.445,0,1.04],[.034,.79,2.08],wood,.003,walnut)
    // Plaster returns run floor to ceiling, right up to the portal and console.
    const plaster=0xf0e2cc
    box([s*.492,.127,1.26],[.075,.618,2.52],plaster)
    box([s*.489,.444,1.244],[.071,.028,2.488],plaster,.003)
    box([s*.478,.13,.069],[.125,.624,.138],wood,.002,walnut)
    doors.addBarrier([center[0]+s*.481,.36,3.4],[center[0]+s*.481,center[1]+.424,5.45],.05)
  }
  box([0,.128,2.298],[.926,.617,.439],0xf0e2cc)
  box([0,.415,2.105],[.925,.063,.068],0xf4e9d4,.004)
  box([0,.427,2.451],[1.05,.091,.089],0xf4e9d4,.004)
  box([0,-.255,.005],[.855,.268,.012],wood,.002,walnut)
  doors.addBarrier([9.562,consoleCenter-.82,4.56],[9.562,consoleCenter+.82,4.56],.006)
  box([0,-.378,1.04],[.856,.025,2.08],0x50291b,0,walnut)
  box([0,0,1.91],[.86,.78,.033],wood,.005,walnut)
  box([0,0,2.075],[.92,.79,.03],wood,.003,walnut)
  rod([-.439,-.087,1.81],[.439,-.087,1.81],.014,brass,alloy)
  for(const x of [-.24,.19,.265]){
    tube([[x,-.12,1.8],[x,-.099,1.838],[x,-.06,1.807],[x,-.087,1.72]],.005,brass,alloy)
    for(const s of [-1,1])rod([x,-.087,1.72],[x,-.087+s*.222,1.623],.015,0xd09d65,walnut)
    rod([x,-.309,1.623],[x,.135,1.623],.007,brass,alloy)
  }
  build()
  const coat=fixture(scene,home,'Campera',center,0,3,[1,.93,.82],[.58,.44,.35])
  const navy=0x29374a
  coat.box([-.24,-.087,1.31],[.133,.445,.688],navy,.064,fabric)
  for(const s of [-1,1]){
    coat.rod([-.24,-.087+s*.193,1.59],[-.213,-.087+s*.259,1.04],.068,navy,fabric)
    coat.box([-.24,-.087+s*.06,1.672],[.11,.12,.09],0x384960,.016,fabric,s*.29)
  }
  coat.rod([-.171,-.087,.993],[-.171,-.087,1.63],.004,brass,alloy)
  const group=new T.Group()
  coat.build(group)
  group.visible=false
  scene.add(group)
  home.coat={group,hook:new T.Vector3(9.282,center[1]-.087,5.07),door:doors.list.find(d=>d.parts[0].id==='cupboard')}
}
