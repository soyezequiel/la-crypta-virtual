import {treeProjection} from './street-shade.js'
import {parking,passingModels} from './street-layout.js'
import * as T from 'three'
import {MeshoptDecoder} from 'meshoptimizer'
import {get} from './house'
import fragmentShader from './vehicles.glsl?raw'

export async function fleet(){
  const [bytes]=await Promise.all([get('fleet.bin').then(r=>r.arrayBuffer()),MeshoptDecoder.ready])
  const length=new DataView(bytes).getUint32(0,true)
  const records=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)))
  let offset=length+4
  return records.map(record=>{
    const {count,parts,indices}=record
    const [vertices,...buffers]=parts.map(n=>{
      const chunk=new Uint8Array(bytes,offset,n)
      offset+=n
      return chunk
    })
    const raw=new Uint8Array(count*16)
    MeshoptDecoder.decodeVertexBuffer(raw,count,16,vertices)
    const words=new Int16Array(raw.buffer)
    const positions=new Float32Array(count*3),normals=new Int16Array(count*3),finish=new Uint8Array(count*4)
    for(let i=0;i<count;i++){
      for(let j=0;j<3;j++){
        positions[i*3+j]=words[i*8+j]/8192
        normals[i*3+j]=words[i*8+j+3]
      }
      finish.set(raw.subarray(i*16+12,i*16+16),i*4)
    }
    const base=new T.BufferGeometry()
    base.setAttribute('position',new T.BufferAttribute(positions,3))
    base.setAttribute('normal',new T.BufferAttribute(normals,3,true))
    base.setAttribute('finish',new T.BufferAttribute(finish,4))
    base.computeBoundingBox()
    const [near,far,glass]=buffers.map((chunk,i)=>{
      const g=new T.BufferGeometry(),a=count>65535?new Uint32Array(indices[i]):new Uint16Array(indices[i])
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(a.buffer),a.length,a.BYTES_PER_ELEMENT,chunk)
      g.setIndex(new T.BufferAttribute(a,1))
      g.attributes={...base.attributes}
      g.boundingBox=base.boundingBox
      return g
    })
    return {...record,near,far,glass}
  })
}

// A one-time street reflection capture. The sky occupies the uncovered texels.
export function reflection(renderer,scene,target,clusters,daylight){
  const probe=new T.CubeCamera(.18,107,target)
  probe.position.set(5.65,-14.5,1.19)
  probe.layers.enable(1)
  daylight.update(probe.position,0)
  const previous=scene.background
  scene.background=new T.Color(1.48,1.67,1.92)
  // The camera is on Villanueva. The front rooms hide the rear court and
  // garden completely, so don't submit them six times to the cubemap.
  const skip=scene.children.filter(m=>m.visible&&m.material?.uniforms?.env?.value===target.texture)
  for(const {m,lo} of clusters)if(m.visible&&lo[1]>8.12)skip.push(m)
  for(const m of skip)m.visible=false
  try{probe.update(renderer,scene)}
  finally{
    scene.background=previous
    for(const m of skip)m.visible=true
  }
}

export function vehicles(models,scene,env,night,passing,shadow,treeShadows,sun,actions){
  const paints=[0x212529,0x92343c,0x989a9d,0x3f5062,0x697076,0xd6d7d4]
  const secondary=[0xe6e6dd,0x323436,0xb4b8b8,0x888787,0x40484d,0xbdbebc]
  const spin={value:0}
  function material(id,glazing=false,driving=false,palette=paints){
    const [front,rear]=models[id].axles
    return new T.ShaderMaterial({
      uniforms:{sun,env:{value:env},treeShadows:{value:treeShadows},night,paint:{value:new T.Color(palette[id])},spin,
        hubs:{value:new T.Vector4(...front,...rear)}},
      defines:{...treeProjection,...(glazing?{GLAZING:1}:{}),...(driving?{DRIVING:1}:{})},
      transparent:glazing,depthWrite:!glazing,
      vertexShader:`
        attribute vec4 finish;
        uniform float spin;
        uniform vec4 hubs;
        varying vec3 wp,n,tint;
        flat varying float surface;
        void main(){
          vec3 p=position,normalLocal=normal;
          surface=mod(finish.w,16.);
          tint=pow(finish.rgb/255.,vec3(2.2));
          #ifdef DRIVING
            if(finish.w>=16.){
              vec2 hub=p.x>0.?hubs.xy:hubs.zw;
              float a=spin/hub.y;
              mat2 wheel=mat2(cos(a),-sin(a),sin(a),cos(a));
              p.xz=hub+wheel*(p.xz-hub);
              normalLocal.xz=wheel*normalLocal.xz;
            }
          #endif
          wp=(modelMatrix*vec4(p,1.)).xyz;
          n=mat3(modelMatrix)*normalLocal;
          gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
        }`,fragmentShader
    })
  }
  const finishes=models.map((_,i)=>material(i))
  const variants=models.map((_,i)=>material(i,false,false,secondary))
  const windows=material(0,true)
  const polarized=material(0,true)
  polarized.defines.POLARIZED=1
  polarized.transparent=false
  polarized.depthWrite=true
  const entranceWindows=material(0,true)
  const olive=material(0,false,false,[0x485146])
  const charcoal=material(3,false,false,[0,0,0,0x272931])
  function park(x,y,id,angle=0,moving=false){
    const {name,near,far,glass,boundingBox}=models[id]
    // Reference hues at the four camera stations, then vary the background.
    const alternate=([140.5,18.4,-46.41,115,120.96,-34.8,22.6,77.01].includes(x)||
      id===0&&x>8&&x!==87.01||id!==3&&Math.cos(x*4)<0)&&
      ![-41.4,126.97,6.6,87.01,11.74].includes(x)
    const colors=alternate?variants:finishes
    const finish=x===17.33?olive:x===21.99?charcoal:colors[id]
    const mesh=new T.Mesh(near,moving?material(id,false,true):finish)
    if(!moving)mesh.userData.car={near,far}
    mesh.userData.street=!moving
    mesh.name=name
    mesh.layers.set(1)
    const pane=new T.Mesh(glass,moving?polarized:finish===olive||finish===charcoal?entranceWindows:windows)
    pane.layers.set(1)
    mesh.add(pane)
    // The delivery van occupies the shorter parking bay in the original layout.
    const scale=id===5?.89:1
    mesh.scale.setScalar(scale)
    mesh.rotation.z=angle
    mesh.position.set(x,y,-.088)
    const parent=moving?passing:scene
    parent.add(mesh)
    if(!moving&&x<148)actions?.car(mesh,pane,models[id])
    if(!moving&&x<148)shadow(x,y,(boundingBox.x[1]-boundingBox.x[0])*scale,
      (boundingBox.y[1]-boundingBox.y[0])*scale,angle)
    return mesh
  }
  for(const vehicle of parking)park(...vehicle)
  // Silhouettes beyond the walkable curbs. No entries in the collision grid.
  for(let i=0;i<8;i++){
    const x=162+i*6.28,y=-14.65+(x-148.06)*.222
    park(x,y+3.89,i%5,.22)
    park(x+3,y-3.21,(i+3)%5,.22)
  }
  park(149.79,-1.33,1,1.91)
  park(143.02,7.23,4,1.91)
  park(164.17,-44.85,2,1.91)
  const traffic=passingModels.map(id=>park(0,-14.2,id,0,true))
  function roll(distance,model){
    spin.value=distance
    for(let i=0;i<traffic.length;i++)traffic[i].visible=passingModels[i]===model
  }
  // The shared probe faces the red house. These two parked cars instead
  // reflect the winter tree directly overhead and the recessed 1365 lobby.
  roll.capture=renderer=>{
    const rt=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    const probe=new T.CubeCamera(.18,40,rt)
    probe.position.set(21.46,-11.14,1.49)
    probe.layers.set(1)
    const hidden=scene.children.filter(m=>m.visible&&m.userData.car)
    const bg=scene.background
    scene.background=new T.Color(1.31,1.42,1.48)
    for(const m of hidden)m.visible=false
    try{probe.update(renderer,scene)}
    finally{
      for(const m of hidden)m.visible=true
      scene.background=bg
    }
    for(const m of [olive,charcoal,entranceWindows])m.uniforms.env.value=rt.texture
  }
  return roll
}
