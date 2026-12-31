import {BufferGeometry,BufferAttribute} from 'three'

// Extract the two sleeves and hands once. The full skeleton and textures
// stay shared with the avatar; the index and compact attributes are local.
export function armView(mesh,skeleton,sleevesOnly=false){
  const original=mesh.geometry
  const {skinIndex}=original.attributes
  const joints=sleevesOnly?/^(Arm|Elbow|Forearm)[LR]$/:/^(Arm|Elbow|Forearm|Hand|Fingers)[LR]$/
  const arms=skeleton.bones.map(b=>joints.test(b.name)?
    (b.name.endsWith('L')?1:0):-1)
  const source=original.index
  const indices=[[],[]],vertices=[],remap=new Map()
  for(let i=0;i<(source?.count??skinIndex.count);i+=3){
    const a=source?source.getX(i):i
    const side=arms[skinIndex.getX(a)]
    if(side<0)continue
    for(let j=i;j<i+3;j++){
      const k=source?source.getX(j):j
      if(!remap.has(k)){remap.set(k,vertices.length);vertices.push(k)}
      indices[side].push(remap.get(k))
    }
  }
  const geometry=new BufferGeometry()
  for(const [name,attr] of Object.entries(original.attributes)){
    const size=attr.itemSize,data=attr.isInterleavedBufferAttribute?attr.data:attr
    const array=new data.array.constructor(vertices.length*size)
    for(let n=0;n<vertices.length;n++){
      const k=vertices[n]*(data.stride??size)+(attr.offset??0)
      for(let i=0;i<size;i++)array[n*size+i]=data.array[k+i]
    }
    geometry.setAttribute(name,new BufferAttribute(array,size,attr.normalized))
  }
  geometry.setIndex(indices[0].concat(indices[1]))
  mesh.geometry=geometry
  mesh.layers.set(3)
  return (left,both=false)=>{
    if(both)geometry.setDrawRange(0,geometry.index.count)
    else geometry.setDrawRange(left?indices[0].length:0,indices[left?1:0].length)
  }
}
