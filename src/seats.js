import {aimRay} from './interactions/ray.js'
import {Object3D,Raycaster,Box3} from 'three'
import {firstHit} from './interaction-geometry.js'

// Facing is the rotation of a chair whose back points towards +Y.
// Height, facing, lateral offsets and forward shift from the furniture pivot.
const half=Math.PI/2
const profiles={
  depotDoor:[.42,0],depotWall:[.43,0],
  bench:[.44,Math.PI,[-1.06,-.35,.35,1.06],0],
  divan:[.50,0,[-.32,.37],.03],
  wing:[.43,half],arm1:[.49,-half],arm2:[.49,-half],arm3:[.49,0],arm4:[.49,0],
  patio1:[.42,Math.PI],patio2:[.42,Math.PI],
  pouf:[.41,half],pouf0:[.41,Math.PI*.75],pouf1:[.41,-half],pouf2:[.41,-half],
  rattan1:[.42,half,[-.36,.36]],rattan2:[.42,-half,[-.38,.38]],rattan3:[.42,-.28],
  garden1:[.38,0],garden2:[.38,0],garden3:[.38,-half],
  garden4:[.38,-half],garden5:[.38,-half],garden6:[.38,Math.PI]
}

export function furnitureSeats(items){
  const all=new Map(),groups=new Map()
  const ray=new Raycaster(undefined,undefined,0,2.25)
  for(const [id,[seat,angle,offsets=[0],shift=.075]] of Object.entries(profiles)){
    const piece=items.get(id)
    if(!piece)continue
    const places=offsets.map((offset,i)=>{
      const body={place:'seat/'+id+'/'+i,piece,seat,h:0,group:new Object3D(),offset,
        get mode(){return piece.hidden||piece.stored?'stored':'home'}}
      all.set(body.place,body)
      return body
    })
    groups.set(id,{piece,places,angle,shift,bounds:new Box3()})
  }
  // The studio chairs are baked into two larger meshes. Only accept hits
  // on the actual seats or backs, never through a desk in front of them.
  const studio=[
    ['interview','mesa de entrevistas',.675,11.177,.496,half,.245,.242,.98],
    ['operator','puesto de operación',3.524,11.90,.509,-half,.26,.294,1.055]
  ].map(([id,name,x,y,seat,angle,w,d,top])=>{
    const floor=6.084
    const piece={floor,pose:[x,y,0,floor],radius:.46}
    const body={place:'seat/stream-'+id+'/0',piece,seat,h:0,mode:'home',group:new Object3D()}
    body.group.position.set(x,y,floor)
    body.group.rotation.z=angle
    all.set(body.place,body)
    const bounds=new Box3()
    bounds.min.set(x-w,y-d,floor+.36)
    bounds.max.set(x+w,y+d,floor+top)
    return {name:'Streaming · '+name,body,bounds}
  })
  function update(){
    for(const group of groups.values()){
      const {piece,places,angle,shift}=group
      if(group.pose===piece.pose)continue
      group.pose=piece.pose
      const [x,y,a,z]=piece.pose,c=Math.cos(a+angle),s=Math.sin(a+angle)
      const r=piece.radius
      group.bounds.min.set(x-r,y-r,z-.08)
      group.bounds.max.set(x+r,y+r,z+1.24)
      for(const place of places){
        place.group.position.set(x+c*place.offset+s*shift,y+s*place.offset-c*shift,z)
        place.group.rotation.z=a+angle
      }
    }
  }
  function aim(camera,objects,floor,pointer){
    const eye=camera.position
    let ready=false
    for(const {body,name,bounds} of studio){
      if(Math.abs(body.piece.floor-floor)>.13||bounds.distanceToPoint(eye)>ray.far)continue
      if(!ready){camera.updateMatrixWorld();aimRay(ray,camera,pointer);ready=true}
      if(!ray.ray.intersectsBox(bounds))continue
      const hit=firstHit(ray,objects)
      if(hit?.object.name===name&&bounds.containsPoint(hit.point)&&eye.distanceToSquared(body.group.position)<2.65**2)return body
    }
    for(const {piece,bounds} of groups.values()){
      if(piece.hidden||piece.stored||Math.abs(piece.floor-floor)>.13||bounds.distanceToPoint(eye)>ray.far)continue
      if(!ready){
        camera.updateMatrixWorld()
        aimRay(ray,camera,pointer)
        ready=true
      }
      if(!ray.ray.intersectsBox(bounds))continue
      const hit=firstHit(ray,objects)
      const group=groups.get(hit?.object.userData.furniture)
      if(!group||Math.abs(group.piece.floor-floor)>.13)return
      let best,score=Infinity
      for(const place of group.places){
        const p=place.group.position
        const distance=p.distanceToSquared(hit.point)
        if(distance<score&&p.distanceToSquared(eye)<2.65**2){score=distance;best=place}
      }
      return best
    }
  }
  update()
  return {all,aim,update}
}
