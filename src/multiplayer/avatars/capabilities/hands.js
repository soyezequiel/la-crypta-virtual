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
  const chest=bone('Chest'),head=bone('Head')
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
  function reachHand(gesture,now,position,yaw,firstPerson,sign,tracked){
    const t=tracked?0:(now-gesture.start)/1000
    if(t<0)return
    const wave=gesture.kind==='wave'
    const chain=sign>0?left:right
    const {arm,lower,hand,axis,height,width}=chain
    const upper=tracked&&lower.name.startsWith('Elbow')?lower.position.length():chain.upper
    const fore=tracked&&lower.name.startsWith('Elbow')?hand.position.length():chain.fore
    const reach=upper+fore
    let weight
    if(tracked){
      weight=1
      wrist.fromArray(tracked)
      tip.fromArray(tracked,3).normalize().multiplyScalar(.13)
    }else if(gesture.kind==='coin'){
      weight=ease(t/.26)
      const release=gesture.throwing?ease((t-.05)/.24):0
      const catchPull=gesture.catching?ease((t-.74)/.25):0
      if(gesture.throwing||gesture.catching)weight*=ease((1.25-t)/.38)
      chest.rotateY(-sign*.13*weight)
      wrist.set(sign*.15,1.30+.14*release-.055*catchPull,.32+.12*release-.06*catchPull)
      tip.set(-sign*.06,.09+.06*release,.07)
      if(firstPerson&&gesture.grip){
        const dx=gesture.grip.x-position.x,dy=gesture.grip.y-position.y
        wrist.set(dy*Math.sin(yaw)-dx*Math.cos(yaw),gesture.grip.z-position.z,dx*Math.sin(yaw)+dy*Math.cos(yaw))
        tip.set(.075,.095,.045)
      }
    }else if(wave){
      weight=ease(t/.41)*ease((1.84-t)/.46)
      const envelope=ease(t/.48)*ease((1.58-t)/.37)
      const beat=(t-.32)*10.8
      const sway=Math.sin(beat)*envelope
      const nod=ease((t-.17)/.27)*ease((.88-t)/.44)
      chest.rotateY(-sign*.095*weight)
      head?.rotateX(.105*nod)
      wrist.set(sign*(width+reach*(.46+.125*sway)),height+(.39-.04*sway*sway)*reach,.32*reach)
      // Bring the wave inside the first-person field of view.
      if(firstPerson)wrist.set(sign*(.078+.052*sway),height+.29*reach,.79*reach)
      tip.set(sign*(.03+.099*Math.sin(beat-.38)*envelope),.18,.022)
    }else{
      weight=ease(t/.4)*ease((1.52-t)/.52)
      const lift=ease(t/.46)*ease((1.4-t)/.5)
      const hit=ease((t-.39)/.31)*ease((1.15-t)/.35)
      const lean=ease((t-.25)/.45)*ease((1.32-t)/.52)
      // Turn the reaching shoulder forward, then absorb the contact.
      chest.rotateY(-sign*.16*lean)
      chest.rotateX(.115*lean-.045*lift)
      head?.rotateX(-.06*lean)
      const dx=gesture.x-position.x,dy=gesture.y-position.y
      const c=Math.cos(yaw),s=Math.sin(yaw)
      const x=dy*s-dx*c,z=dx*s+dy*c
      const end=gesture.z-position.z
      wrist.set(sign*(width+.09),height-.13+.24*lift,.23-.07*lift)
      wrist.x+=(x-gesture.nx*c*.086+gesture.ny*s*.086-wrist.x)*hit
      wrist.y+=(end-wrist.y)*hit
      wrist.z+=(z+(gesture.nx*s+gesture.ny*c)*.086-wrist.z)*hit
      wrist.y+=.04*Math.sin(Math.PI*hit)
      tip.set((gesture.nx*c-gesture.ny*s)*.067,.135,-(gesture.nx*s+gesture.ny*c)*.067)
    }
    if(weight<=0)return
    if(tracked){
      // When reaching across the chest the elbow stays outside. Raising
      // the wrist swings it out, while a lowered wrist trails the torso.
      const lift=Math.max(0,Math.min(1,(wrist.y-height+.32)/.64))
      const inward=Math.max(0,-sign*tracked[3])
      pole.set(sign*(.42+.53*lift+.44*inward),-.88+.46*lift,-.66+.38*lift)
      pole.addScaledVector(tip,-2.7)
      const roll=sign>0?gesture.leftUp:gesture.rightUp
      if(roll)pole.addScaledVector(roll,-.42)
      // Bring the elbow forward during a cross-body reach. Both the mirror
      // and the first person rig receive the constrained wrist position.
      const cross=Math.max(0,Math.min(1,(.17-sign*wrist.x)/.2))
      pole.z+=1.26*cross
      pole.x+=sign*.23*cross
    }else pole.set(sign*.48,-1,-.23)
    model.updateWorldMatrix(true,false)
    pole.transformDirection(model.matrixWorld)
    tip.add(wrist).applyMatrix4(model.matrixWorld)
    wrist.applyMatrix4(model.matrixWorld)
    arm.getWorldPosition(shoulder)
    direction.subVectors(wrist,shoulder)
    const d=Math.max(Math.abs(upper-fore)+.001,Math.min(reach-.001,direction.length()))
    if(direction.lengthSq()<1e-8)direction.set(0,0,1)
    direction.normalize()
    const along=(upper*upper-fore*fore+d*d)/(2*d)
    pole.addScaledVector(direction,-pole.dot(direction))
    if(pole.lengthSq()<.0001){
      pole.set(sign,0,0)
      pole.addScaledVector(direction,-pole.dot(direction))
    }
    pole.normalize()
    elbow.copy(shoulder).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))
    lower.getWorldPosition(from)
    aim(arm,elbow,weight)
    hand.getWorldPosition(from)
    aim(lower,wrist,weight)
    hand.localToWorld(from.copy(axis))
    aim(hand,tip,weight)
  }
  return (gesture,now,position,yaw,firstPerson=false)=>{
    if(gesture.kind==='xr'){
      head?.rotateX(-gesture.pitch)
      head?.rotateZ(-gesture.roll)
      if(gesture.left)reachHand(gesture,now,position,yaw,false,1,gesture.left)
      if(gesture.right)reachHand(gesture,now,position,yaw,false,-1,gesture.right)
    }else reachHand(gesture,now,position,yaw,firstPerson,gesture.left?1:-1)
  }
}
