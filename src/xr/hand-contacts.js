import {Vector3} from 'three'
import {studioFloor,studioMonitors} from '../monitor-layout.js'

const monitors=studioMonitors.map(([x,y,angle])=>{
  const cos=Math.cos(angle),sin=Math.sin(angle)
  const left=new Vector3(-sin,cos,0)
  const corner=new Vector3(x+.033*cos,y+.033*sin,studioFloor+1.139+.158).addScaledVector(left,-.529/2)
  return {corner,left}
})

// The laptop has its tilt baked into the plane vertices. The two POS
// displays rotate with their mount. Derive a common frame from the actual
// corners instead of maintaining a second set of transforms.
export function handContacts(game){
  const origin=new Vector3(),across=new Vector3(),up=new Vector3(),normal=new Vector3()
  const offset=new Vector3(),at=new Vector3(),delta=new Vector3(),closest=new Vector3()
  const hit={point:new Vector3(),normal:new Vector3(),object:null,depth:0}
  const glass={name:'Pantalla',userData:{surface:'glass'}}
  const visitor={name:'Visitante',userData:{surface:'cloth'}}
  function keep(p,object){
    const depth=at.distanceTo(p)
    if(depth<=hit.depth)return
    hit.depth=depth
    hit.point.copy(at)
    hit.normal.copy(normal)
    hit.object=object
  }
  function plane(screen,p,r,from,eye){
    if(!screen?.visible||screen.position.distanceToSquared(p)>1.44)return
    screen.updateWorldMatrix(true,false)
    const m=screen.matrixWorld,a=screen.geometry.attributes.position
    origin.fromBufferAttribute(a,0).applyMatrix4(m)
    across.fromBufferAttribute(a,1).applyMatrix4(m).sub(origin)
    up.fromBufferAttribute(a,2).applyMatrix4(m).sub(origin)
    const width=across.length(),height=up.length()
    across.normalize();up.normalize()
    face(width,height,p,r,from,eye)
  }
  function face(width,height,p,r,from,eye){
    normal.crossVectors(up,across).normalize()
    const sign=offset.subVectors(eye,origin).dot(normal)<0?-1:1
    normal.multiplyScalar(sign)
    const z=offset.subVectors(p,origin).dot(normal)
    if(z>=r)return
    const initial=offset.subVectors(from,origin).dot(normal)
    if(initial<r-.001)from=eye
    const start=offset.subVectors(from,origin).dot(normal)
    if(start<=z)return
    at.lerpVectors(from,p,Math.max(0,(start-r)/(start-z)))
    offset.subVectors(at,origin)
    const x=offset.dot(across),y=offset.dot(up)
    if(x< -r||x>width+r||y< -r||y>height+r)return
    // Slide on the finite face. Sliding off a bezel releases the hand.
    at.copy(p).addScaledVector(normal,r-z)
    offset.subVectors(at,origin)
    if(Math.abs(offset.dot(across)-width/2)>width/2+r||Math.abs(offset.dot(up)-height/2)>height/2+r)return
    keep(p,glass)
  }
  // Swept sphere against a vertical capsule in house coordinates. Clamp
  // to both caps, including a seated or crouched visitor's head.
  function capsule(p,r,from,base,bottom,top,width){
    const radius=r+width
    delta.subVectors(p,from)
    let t=0
    for(let i=0;i<5;i++){
      at.lerpVectors(from,p,t)
      closest.copy(base)
      closest.z+=Math.min(top,Math.max(bottom,at.z-base.z))
      normal.subVectors(at,closest)
      const distance=normal.length()
      if(distance<1e-6)return
      normal.divideScalar(distance)
      const inward=-normal.dot(delta)
      if(distance<=radius+.0001){
        if(inward<=0&&distance>=radius)return
        const depth=radius-offset.subVectors(p,closest).dot(normal)
        if(depth<=0)return
        at.copy(p).addScaledVector(normal,depth)
        keep(p,visitor)
        return
      }
      if(inward<=0)return
      t+=(distance-radius)/inward
      if(t>1)return
    }
  }
  return (p,r,previous)=>{
    hit.depth=0
    const eye=game.camera.position,from=previous??eye
    for(const {corner,left} of monitors)if(corner.distanceToSquared(p)<1.44){
      origin.copy(corner)
      across.copy(left)
      up.set(0,0,-1)
      face(.529,.316,p,r,from,eye)
    }
    plane(game.pc?.screen,p,r,from,eye)
    plane(game.ideas?.screenXR,p,r,from,eye)
    if(game.pay?.screens)for(const screen of game.pay.screens)plane(screen,p,r,from,eye)
    const avatars=game.multiplayer?.avatars
    if(avatars?.size)for(const {root} of avatars.values()){
      if(!root.visible||root.position.distanceToSquared(p)>5||Math.abs(root.rotation.x)>.4)continue
      const head=1.56-.62*(root.crouch||0)
      capsule(p,r,from,root.position,Math.max(.38,head-.79),head-.27,.185)
      capsule(p,r,from,root.position,head-.074,head+.034,.119)
    }
    return hit.depth>0?hit:null
  }
}
