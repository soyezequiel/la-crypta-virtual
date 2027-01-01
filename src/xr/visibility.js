import {Box3,Matrix4} from 'three'

// A plane containing the entire parent box cannot cut a child cell.
// Keep separate masks for asymmetric lenses. Bit 6 rejects a whole eye.
const outside=64
function clipMask(planes,{min,max}){
  let mask=0
  for(let i=0;i<6;i++){
    const p=planes[i],{x,y,z}=p.normal
    if(x*(x>0?max.x:min.x)+y*(y>0?max.y:min.y)+z*(z>0?max.z:min.z)+p.constant<0)return outside
    if(x*(x>0?min.x:max.x)+y*(y>0?min.y:max.y)+z*(z>0?min.z:max.z)+p.constant<0)mask|=1<<i
  }
  return mask
}
function intersects(planes,{min,max},mask){
  if(mask===outside)return false
  while(mask){
    const i=31-Math.clz32(mask),p=planes[i],{x,y,z}=p.normal
    if(x*(x>0?max.x:min.x)+y*(y>0?max.y:min.y)+z*(z>0?max.z:min.z)+p.constant<0)return false
    mask^=1<<i
  }
  return true
}

// A conservative head frustum can be much wider than the actual eye views,
// particularly at the corners. Keep a box if either projection needs it.
export function eyeFrusta(Frustum){
  const matrix=new Matrix4(),left=new Frustum(),right=new Frustum()
  function update(frustum,eye){
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  }
  return {
    set(eyes){update(left,eyes[0]);update(right,eyes[1]);return this},
    intersectsBox(box){return left.intersectsBox(box)||right.intersectsBox(box)},
    regionMask(box){
      const a=clipMask(left.planes,box)
      if(!a)return 0
      const b=clipMask(right.planes,box)
      if(!b)return 0
      return a===outside&&b===outside?-1:a|(b<<7)
    },
    intersectsCell(box,mask){
      return intersects(left.planes,box,mask&127)||intersects(right.planes,box,mask>>>7)
    }
  }
}

// Reuse the real geometry's culling result for both eyes. Mirrors, shadows
// and non-XR cameras must see only the original meshes.
export function stereoProxies(fixed){
  const variants=fixed.filter(({m})=>m.xrProxy)
  return {
    select(){
      for(const {m} of variants){
        m.xrProxy.visible=m.visible
        m.visible=false
      }
    },
    restore(){
      for(const {m} of variants)if(m.xrProxy.visible){
        m.visible=true
        m.xrProxy.visible=false
      }
    }
  }
}

// Loose objects live outside the static visibility tree. Only change their
// visibility between the two shadow/reflection passes and the XR world pass.
// An expanded box leaves clearance for the eyes near an edge of a panel.
export function movableVisibility(props,view){
  const hidden=[],cache=new Map()
  const temp=new Box3(),lo=[],hi=[]
  function select(){
    for(const b of props){
      const root=b.root??b.group
      if(!root?.visible||!root.parent)continue
      let item=cache.get(root)
      if(!item){
        item={bounds:new Box3(),transform:new Matrix4()}
        cache.set(root,item)
      }
      root.updateWorldMatrix(true,false)
      if(!item.ready||!item.transform.equals(root.matrixWorld)||b.mode!=='home'){
        item.bounds.setFromObject(root)
        item.transform.copy(root.matrixWorld)
        item.ready=b.mode==='home'
      }
      const box=item.bounds
      if(box.isEmpty())continue
      if(view.inView(box)){
        temp.copy(box).expandByScalar(.055)
        item.occlusionRevision=-1
        if(!view.visibility.hidden(item,temp.min.toArray(lo),temp.max.toArray(hi),true))continue
      }
      root.visible=false
      hidden.push(root)
    }
  }
  function restore(){
    for(const root of hidden)root.visible=true
    hidden.length=0
  }
  return {select,restore}
}
