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
export function reflection(renderer,scene,target,clusters){
  const probe=new T.CubeCamera(.18,107,target)
  probe.position.set(5.65,-14.5,1.19)
  probe.layers.enable(1)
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

export function vehicles(models,scene,env,night,passing,shadow,treeShadows){
  const paints=[0x32597b,0x862532,0x848987,0x28333e,0x75828d,0xd6d7d4]
  const secondary=[0xe6e1d8,0x3f565a,0x293740,0x80776e,0x435658,0xbdbebc]
  const spin={value:0}
  function material(id,glazing=false,driving=false,palette=paints){
    const [front,rear]=models[id].axles
    return new T.ShaderMaterial({
      uniforms:{env:{value:env},treeShadows:{value:treeShadows},night,paint:{value:new T.Color(palette[id])},spin,
        hubs:{value:new T.Vector4(...front,...rear)}},
      defines:{...(glazing?{GLAZING:1}:{}),...(driving?{DRIVING:1}:{})},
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
  function park(x,y,id,angle=0,moving=false){
    const {name,near,far,glass,boundingBox}=models[id]
    const colors=(x>8&&id===0||Math.abs(x)>12&&Math.cos(x*4)<0)?variants:finishes
    const mesh=new T.Mesh(near,moving?material(id,false,true):colors[id])
    if(!moving)mesh.userData.car={near,far}
    mesh.userData.street=!moving
    mesh.name=name
    mesh.layers.set(1)
    const pane=new T.Mesh(glass,windows)
    pane.layers.set(1)
    mesh.add(pane)
    // The delivery van occupies the shorter parking bay in the original layout.
    const scale=id===5?.89:1
    mesh.scale.setScalar(scale)
    mesh.rotation.z=angle
    mesh.position.set(x,y,-.088)
    const parent=moving?passing:scene
    parent.add(mesh)
    if(!moving)shadow(x,y,(boundingBox.x[1]-boundingBox.x[0])*scale,
      (boundingBox.y[1]-boundingBox.y[0])*scale,angle)
  }
  // Keep the driveway clear. The red and dark hatchbacks sit by the opposite garden.
  const near=[[-64,4],[-57,1],[-51,0],[-43,3],[-37,5],[-32,2],[-26,4],[-20,0],[-13,3],
    [-5.6,2],[10.55,0],[16.3,3],[21.46,4],[26.9,2],[33.1,1],[38,0],[44,5],[51,4],[59,2],[65,0]]
  const far=[[-62,0],[-56,5],[-50,3],[-43,4],[-36,2],[-30,0],[-21,3],[-15,4],[-9,4],
    [.83,1],[5.19,0],[10.12,3],[15.6,5],[21,4],[26.25,2],[33,3],[38.4,0],[44.3,1],[51,3],[58,4]]
  for(const [i,row] of [near,far].entries())for(const [x,id] of row)
    park(x,(i?-17.77:-10.79)+Math.sin(x)*.056,id,.022*Math.cos(x*5))
  park(0,-14.2,4,0,true)
  return distance=>{spin.value=distance}
}
