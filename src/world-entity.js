import {Box3,Group,Matrix4,Vector3} from 'three'
import {contains} from './footprint.js'

// Poses are absolute [x, y, yaw, floor, hidden]. The transform maps authored
// world coordinates to the current pose, never from one edit to the next.
// move() also runs during a synchronous builder preview. commit() is reserved
// for persistent effects such as collision bounds, sound and tour destinations.
export function worldEntity(scene,id,name,records,{footprint,walkable=false,groundCover=false,components=[]}={}){
  const box=new Box3(),root=new Group()
  root.matrixAutoUpdate=false
  scene.add(root)
  for(const r of records){
    r.rest=r.bounds.clone()
    box.union(r.rest)
    root.add(r.m)
  }
  const center=box.getCenter(new Vector3()),size=box.getSize(new Vector3())
  const [cx,cy,angle,floor,w,h]=footprint??[center.x,center.y,0,box.min.z,size.x,size.y]
  const origin=Object.freeze([cx,cy,angle,floor,false])
  const pivot=new Matrix4().makeTranslation(-cx,-cy,0)
  let pose=origin
  function display([x,y,a,z,hidden]){
    root.visible=!hidden
    const matrix=root.matrix.makeRotationZ(a-angle).setPosition(x,y,z-floor).multiply(pivot)
    root.matrixWorldNeedsUpdate=true
    root.updateMatrixWorld(true)
    for(const part of components)part.move?.(matrix,a,hidden)
    return matrix
  }
  function set(input){
    const next=input.length===3?[...input,floor,false]:input
    if(next.every((n,i)=>n===pose[i]))return false
    pose=next.every((n,i)=>n===origin[i])?origin:Object.freeze([...next])
    const matrix=display(pose)
    for(const r of records){
      r.m.userData.concealed=pose[4]
      // Re-evaluate cached occlusion even if the camera did not move.
      r.occlusionRevision=-1
      r.bounds.copy(r.rest).applyMatrix4(matrix)
      if(r.center)r.bounds.getCenter(r.center)
      for(const key of ['lo','min'])if(r[key])r.bounds.min.toArray(r[key])
      for(const key of ['hi','max'])if(r[key])r.bounds.max.toArray(r[key])
    }
    for(const part of components)part.commit?.(matrix,pose[2],pose[4],pose===origin)
    return true
  }
  const event=records.some(r=>r.m.userData.garden==='event')
  return {id,name,origin,event,w,h,groundCover,radius:Math.hypot(w,h)/2,display,set,
    get pose(){return pose},get floor(){return pose[3]},get hidden(){return pose[4]},
    get stored(){return !!records[0].m.userData.stored},
    blocks(x,y,level,from){
      if(walkable||groundCover||Math.abs(level-pose[3])>.36||pose[4]||this.stored)return false
      return contains(this,pose,x,y,.18)&&!(from&&contains(this,pose,from.x,from.y,.18))
    }}
}

// Keep the authored camera/target pair together, including its off-centre
// framing. The menu and nearest-stop lookup read the same updated views.
export function tourView(views,id){
  const original=views[id-1]
  const transform=(point,matrix)=>new Vector3(...point).applyMatrix4(matrix).toArray()
  return {commit(matrix,angle,hidden,atOrigin){
    const [name,time,eye,look,...rest]=original
    views[id-1]=atOrigin?original:[name,time,transform(eye,matrix),transform(look,matrix),...rest]
  }}
}

// A saved pose can put the original viewpoint in a wall or another piece.
// Look for a free approach on this floor and aim from the actual standing spot.
export function visitEntity(walker,piece,[name,,eye,look]){
  const [x,y]=piece.pose,level=Math.round((piece.floor+.4)*25)
  const angle=Math.atan2(eye[1]-y,eye[0]-x)
  const distance=Math.min(3.7,Math.hypot(eye[0]-x,eye[1]-y))
  for(const radius of [distance,piece.radius+.35,piece.radius+.7]){
    for(const step of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8]){
      const a=angle+step*Math.PI/8
      const u=x+radius*Math.cos(a),v=y+radius*Math.sin(a)
      const floor=walker.height(u,v,level)
      if(floor===null||!walker.doors.visible(piece,u,v,look[0]-u,look[1]-v))continue
      walker.place([name,null,[u,v,floor/25+1.16],look])
      return true
    }
  }
  return false
}
