import {Box3,Matrix4} from 'three'

// A conservative head frustum can be much wider than the actual eye views,
// particularly at the corners. Keep a box if either projection needs it.
export function eyeFrusta(Frustum){
  const matrix=new Matrix4(),left=new Frustum(),right=new Frustum()
  function update(frustum,eye){
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  }
  return {
    set(eyes){update(left,eyes[0]);update(right,eyes[1]);return this},
    intersectsBox(box){return left.intersectsBox(box)||right.intersectsBox(box)}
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
