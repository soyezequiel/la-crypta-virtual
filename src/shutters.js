import * as T from 'three'
import {WorldMaterial} from './world-material.js'

export function shutters(scene,doors){
  const items=[]
  for(const sign of [-1,1]){
    const leaf=doors.list.find(d=>d.parts[0].id===(sign<0?'left':'right')).parts[0]
    const hinge=new T.Group()
    hinge.name='Mirilla del portón'
    const lo=[1.618+.663*sign,3.435,1.637]
    hinge.position.fromArray(lo)
    scene.add(hinge)
    leaf.meshes.push({m:hinge,lo})
    const flap=new T.Group()
    hinge.add(flap)
    function part(x,y,z,w,d,h,color){
      const m=new T.Mesh(new T.BoxGeometry(w,d,h),new WorldMaterial({color}))
      m.position.set(-sign*x,y,z)
      flap.add(m)
      return m
    }
    part(.199,0,0,.39,.022,.326,0xc4c1b8)
    part(.199,.012,0,.343,.005,.278,0xe2e2dc)
    part(.355,.027,0,.02,.034,.02,0x433831)
    const latch=part(.355,.047,0,.086,.014,.018,0x675446)
    const local=new T.Vector3()
    const item={open:false,angle:0,target:0,point:new T.Vector3(),flap,latch,
      grab(hand){
        // Follow the latch relative to the moving gate, preserving the initial offset.
        const read=()=>{
          local.copy(hand.controllerPosition??hand.position??hand.indexTip)
          hinge.worldToLocal(local)
          return Math.atan2(local.y,-sign*local.x)
        }
        let previous=read()
        this.target=this.angle
        return {move:()=>{
          const next=read(),step=next-previous
          previous=next
          this.angle=this.target=T.MathUtils.clamp(this.angle+Math.atan2(Math.sin(step),Math.cos(step))/1.48,0,1)
          this.open=this.angle>.5
          flap.rotation.z=-sign*1.48*this.angle
          latch.getWorldPosition(this.point)
        },release(){}}
      },
      get label(){return this.open?'Cerrar mirilla':'Abrir mirilla'},
      activate(){this.open=!this.open;this.target=Number(this.open);return true}}
    items.push(item)
    latch.getWorldPosition(item.point)
  }
  return {items,update(dt){
    let changed=false
    for(const item of items){
      const target=item.target
      if(item.angle!==target){
        item.angle+=T.MathUtils.clamp(target-item.angle,-dt*3.3,dt*3.3)
        item.flap.rotation.z=(item===items[0]?1:-1)*1.48*item.angle
        changed=true
      }
      item.latch.getWorldPosition(item.point)
    }
    return changed
  }}
}
