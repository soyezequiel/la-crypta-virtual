import * as T from 'three'
import {seed} from './artwork'

// The fine sprays use four silhouettes grown from the same point as the 3D
// branches. Draw the bark and last few dry leaves separately in the atlas.
export function winterSprays(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')
  ctx.lineCap='round'
  for(let i=0;i<4;i++){
    const random=seed(93471+i*49)
    ctx.save()
    ctx.translate(512*(i%2),512*(i>>1))
    ctx.beginPath()
    ctx.rect(2,2,508,508)
    ctx.clip()
    function fork(x,y,a,len,w,depth){
      const b=a+(random()-.5)*.37
      const u=x+Math.sin(b)*len,v=y-Math.cos(b)*len
      ctx.strokeStyle='#a29893'
      ctx.lineWidth=w*.67
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.quadraticCurveTo(x+Math.sin(a)*len*.53,y-Math.cos(a)*len*.53,u,v)
      ctx.stroke()
      if(depth){
        fork(u,v,b,len*.775,w*.79,depth-1)
        for(const sign of [-1,1]){
          if(random()<.21)continue
          fork(u,v,b+sign*(.35+.6*random()),len*(.53+random()*.27),w*.59,depth-1)
        }
      }else if(random()<(i===3?.45:i===2?.086:.008)){
        ctx.fillStyle=random()>.5?'#e6aa65':'#b17d46'
        ctx.beginPath()
        ctx.ellipse(u,v,3.1,6.8,a,.01,Math.PI*2)
        ctx.fill()
      }
    }
    fork(256,510,0,103,6,6)
    ctx.restore()
  }
  const result=new T.CanvasTexture(canvas)
  result.anisotropy=4
  return result
}

// Irregular leaning trunks, secondary forks and lateral pruned branches.
// Unlike the evergreen garden, the June street canopy is nearly bare.
export function deciduous({add,wood,bed,shade,flush,trunk},x,y,h,r,z){
  const random=seed(28117+Math.round(79*x+687*y))
  const barkRadius=Math.min(.31,.014*h+.052)
  const base=new T.Vector3(x,y,z)
  const main=x===5.94
  const lean=main?.083:(random()-.5)*.73
  const stem=new T.Vector3(x+lean,y+(y< -15?.29:-.22),z+Math.min(3.22,h*.32))
  wood(base,stem,barkRadius,trunk)
  bed(base,barkRadius,random)
  const towards=y> -15?-1:1
  shade(x,y+towards*.7,z+h*.75,r*.94,base,stem,barkRadius,.35)
  const slender=new T.CylinderGeometry(.58,1,1,5,1,true)
  const twigs=new T.PlaneGeometry(1,1)
  const sprays=[]
  function limb(start,vec,rad,level){
    const end=start.clone().add(vec)
    const bend=start.clone().lerp(end,.44+random()*.22)
    bend.x+=(random()-.5)*vec.length()*.24
    bend.y+=(random()-.5)*vec.length()*.23
    bend.z+=(random()-.5)*vec.length()*.22
    wood(start,bend,rad,level>1?slender:undefined)
    wood(bend,end,rad*.76,slender)
    if(level<3){
      const theta=random()*Math.PI*2
      for(let k=0;k<2;k++){
        const a=theta+Math.PI*k
        const side=(.16+random()*.23)*r*(level===2?.67:1)
        const v=new T.Vector3(vec.x*.54+Math.cos(a)*side,vec.y*.55+Math.sin(a)*side,
          Math.max(.11,vec.z*(.44+.27*random())+h*(random()-.5)*.12))
        // Stay clear of windows at the heights of the cables.
        if((end.y+v.y> -6.45||end.y+v.y< -23.8)&&end.z<9)v.y*=.18
        limb(k&&random()<.48?bend:end,v,rad*(k?.48:.65),level+1)
      }
    }else{
      for(let j=0;j<2;j++){
        const tangent=vec.clone().normalize()
        tangent.x+=random()-.5
        tangent.y+=random()-.5
        tangent.z+=.31
        tangent.normalize()
        const size=(1.26+random()*1.76)*Math.min(h/8,1.49)
        const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),tangent)
        q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),random()*Math.PI))
        const centre=(j?bend:end).clone().addScaledVector(tangent,size*.5)
        sprays.push([centre.toArray(),[size*1.07,size,1],0x81766e,30+Math.floor(random()*(x>100?4:3)),q])
      }
    }
  }
  if(x===86.39){
    const fork=new T.Vector3(x-.57,y+.02,3.76)
    wood(base,fork,barkRadius*.69,trunk)
    for(let i=0;i<3;i++)limb(fork,new T.Vector3(-1.5-i,-1.83+1.61*i,3.8),barkRadius*.43,0)
  }
  const count=h<8?5:6
  for(let i=0;i<count;i++){
    const a=2.4*i+random()*.83,extent=r*(.43+random()*.31)
    const origin=base.clone().lerp(stem,i===0?1:.68+random()*.3)
    const v=new T.Vector3(Math.cos(a)*extent,(Math.sin(a)*.71+.38*towards)*extent,
      (h-stem.z)*(.3+random()*.23))
    if(!i)v.set(lean*.78,.21*towards,(h-stem.z)*.53)
    limb(origin,v,barkRadius*(!i?.71:.39+.19*random()),0)
  }
  flush('Villanueva · ramas de invierno')
  for(const args of sprays)add(twigs,...args)
  flush('Villanueva · ramillas',undefined,66)
}
