import {WorldMaterial} from './world-material.js'
import * as T from 'three'
import {control} from './plumbing.js'

// Each panel owns just the glazing. Mullions, sills, exterior walls and the
// navigation grid survive a break and are never removed from collision tests.
export function pane(scene,home,fixture,id,center,side,width,height,probe){
  const kit=fixture(scene,home,'Vidrio · '+id,center,0,probe,[.94,.95,.97],[.61,.56,.55])
  kit.box([0,0,0],side?[.007,width,height]:[width,.007,height],0xc4dfed,0,8)
  kit.build()
  const {m,bounds}=home.clusters.at(-1)
  const piece={m,bounds,side,broken:false}
  const intact=m.geometry.drawRange.count
  piece.control=control(home,'pane-'+id,false,v=>typeof v==='boolean',broken=>{
    if(piece.broken===broken)return
    piece.broken=broken
    m.userData.stored=broken
    m.geometry.setDrawRange(0,broken?0:intact)
    m.visible=!broken
    home.paneChange?.(piece)
  })
  ;(home.panes??=[]).push(piece)
  return piece
}

export function windows(scene,home,walker,sound){
  const debris=[]
  const geometry=new T.TetrahedronGeometry(.031).scale(1,.15,1.25)
  const material=new WorldMaterial({color:0xb6dce4,transparent:true,opacity:.65,depthWrite:false})
  let active=0
  home.paneChange=pane=>{
    walker.doors.revision++
    if(!pane.broken){
      for(const piece of debris)if(piece.owner===pane)piece.mesh.visible=false
      return
    }
    const {position}=pane.m
    sound.contact('shatter',position,.85)
    for(let i=0;i<12;i++){
      let part=debris.find(p=>!p.mesh.visible)
      if(!part){
        if(debris.length===24)break
        part={mesh:new T.Mesh(geometry,material),speed:new T.Vector3()}
        debris.push(part)
        scene.add(part.mesh)
      }
      const {mesh,speed}=part
      mesh.visible=true
      part.owner=pane
      part.life=.34+.035*(i%4)
      mesh.position.copy(position)
      mesh.position.z+=(i%5-2)*.071
      mesh.rotation.set(i*.84,i*.17,i*.57)
      speed.set(Math.sin(i*2.4),Math.cos(i*2.7),.2+(i%4)*.15)
      active=.51
    }
  }
  home.strikeProp=(b,speed,point,normal)=>{
    if(b.mode!=='free'||b.fragment||speed<1.4||!(b.mass*speed*speed>=4))return false
    for(const pane of home.panes??[]){
      if(pane.broken||Math.abs(pane.side?normal.x:normal.y)<.74)continue
      if(pane.bounds.distanceToPoint(point)>.006)continue
      return pane.control.set(true)
    }
    return false
  }
  return dt=>{
    if(active<=0)return false
    active-=dt
    for(const p of debris)if(p.mesh.visible){
      p.speed.z-=9.81*dt
      p.mesh.position.addScaledVector(p.speed,dt)
      p.mesh.rotation.x+=8*dt
      p.mesh.rotation.z+=5*dt
      p.life-=dt
      if(p.life<=0)p.mesh.visible=false
    }
    return true
  }
}
