import {Color,Float32BufferAttribute,Mesh} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {WorldMaterial} from '../world-material.js'

// Each rigid part needs one draw per eye, regardless of its paint colors.
export function paintedPart(shapes){
  const pieces=shapes.map(([geometry,color])=>{
    const rgb=new Color(color)
    const data=new Float32Array(geometry.attributes.position.count*3)
    for(let i=0;i<data.length;i+=3)rgb.toArray(data,i)
    geometry.setAttribute('color',new Float32BufferAttribute(data,3))
    return geometry
  })
  return new Mesh(mergeGeometries(pieces),new WorldMaterial({vertexColors:true}))
}
