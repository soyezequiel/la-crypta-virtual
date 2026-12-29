import {Quaternion,Vector3} from 'three'

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export const gestureDuration={wave:1840,five:1520}

// Bind in the unrotated GLB frame (Y up, +Z forward). The visitor has
// elbows instead of forearms and the palm is its last hand joint.
export function bindHands(model,skeleton){
  model.updateWorldMatrix(true,true)
  const bone=name=>skeleton.getBoneByName(name)
  function chain(side){
    const arm=bone('Arm'+side),lower=bone('Forearm'+side)??bone('Elbow'+side)
    const hand=bone('Hand'+side),tip=bone('Fingers'+side)
    const a=arm.getWorldPosition(new Vector3()),b=lower.getWorldPosition(new Vector3())
    const c=hand.getWorldPosition(new Vector3())
    const finger=tip?tip.getWorldPosition(new Vector3()):c.clone().add(new Vector3(0,-.1,0))
    return {arm,lower,hand,axis:hand.worldToLocal(finger),upper:a.distanceTo(b),fore:c.distanceTo(b),height:a.y,width:Math.abs(a.x)}
  }
  const right=chain('R'),left=chain('L')
  const q=new Quaternion(),parent=new Quaternion(),from=new Vector3(),to=new Vector3()
  const shoulder=new Vector3(),elbow=new Vector3(),wrist=new Vector3(),tip=new Vector3()
  const pole=new Vector3(),direction=new Vector3()
  // Work in world space after walking and speech. Restore the parent frame
  // before blending so the mesh's original bone axes need not be identical.
  function aim(joint,target,weight){
    joint.getWorldPosition(to)
    from.sub(to).normalize()
    to.subVectors(target,to).normalize()
    joint.parent.getWorldQuaternion(parent)
    q.setFromUnitVectors(from,to).multiply(parent).multiply(joint.quaternion)
    q.premultiply(parent.invert())
    joint.quaternion.slerp(q,weight)
    joint.updateWorldMatrix(false,false)
  }
  return (gesture,now,position,yaw,firstPerson=false)=>{
    const t=(now-gesture.start)/1000
    if(t<0)return
    const wave=gesture.kind==='wave'
    const sign=gesture.left?1:-1
    const {arm,lower,hand,axis,upper,fore,height,width}=sign>0?left:right
    const reach=upper+fore
    let weight
    if(wave){
      weight=ease(t/.41)*ease((1.84-t)/.46)
      const sway=Math.sin((t-.32)*11)*ease(t/.48)*ease((1.58-t)/.37)
      wrist.set(sign*(width+reach*(.46+.125*sway)),height+.39*reach,.32*reach)
      // Bring the wave inside the first-person field of view.
      if(firstPerson)wrist.set(sign*(.078+.052*sway),height+.29*reach,.79*reach)
      tip.set(sign*(.03+.099*sway),.18,.022)
    }else{
      weight=ease(t/.45)*ease((1.52-t)/.54)
      const hit=ease((t-.32)/.36)*ease((1.19-t)/.35)
      const dx=gesture.x-position.x,dy=gesture.y-position.y
      const c=Math.cos(yaw),s=Math.sin(yaw)
      const x=dy*s-dx*c,z=dx*s+dy*c
      const end=gesture.z-position.z
      wrist.set(sign*(width+.09),height-.13,.23)
      wrist.x+=(x-gesture.nx*c*.086+gesture.ny*s*.086-wrist.x)*hit
      wrist.y+=(end-wrist.y)*hit
      wrist.z+=(z+(gesture.nx*s+gesture.ny*c)*.086-wrist.z)*hit
      tip.set((gesture.nx*c-gesture.ny*s)*.067,.135,-(gesture.nx*s+gesture.ny*c)*.067)
    }
    if(weight<=0)return
    pole.set(sign*.48,-1,-.23)
    model.updateWorldMatrix(true,false)
    pole.transformDirection(model.matrixWorld)
    tip.add(wrist).applyMatrix4(model.matrixWorld)
    wrist.applyMatrix4(model.matrixWorld)
    arm.getWorldPosition(shoulder)
    direction.subVectors(wrist,shoulder)
    const d=Math.max(Math.abs(upper-fore)+.001,Math.min(reach-.001,direction.length()))
    direction.normalize()
    const along=(upper*upper-fore*fore+d*d)/(2*d)
    pole.addScaledVector(direction,-pole.dot(direction)).normalize()
    elbow.copy(shoulder).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))
    lower.getWorldPosition(from)
    aim(arm,elbow,weight)
    hand.getWorldPosition(from)
    aim(lower,wrist,weight)
    hand.localToWorld(from.copy(axis))
    aim(hand,tip,weight)
  }
}
