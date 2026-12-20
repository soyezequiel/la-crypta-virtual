import * as T from 'three'
import {rings,waves,depthAt,wallRadius,pour,waterJet,coffeeJet,serving,interior} from './fluid-physics.js'
import fragmentShader from './liquid.glsl?raw'

const sides=64,clamp=T.MathUtils.clamp
const directions=Array.from({length:sides},(_,i)=>{
 const angle=i*2*Math.PI/sides
 return [Math.cos(angle),Math.sin(angle),Math.cos(2*angle)]
})

// Shared vertices keep the normal field continuous across the seam and pole.
function surface(){
 const g=new T.BufferGeometry(),count=1+rings*sides
 const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const uv=new T.BufferAttribute(new Float32Array(count*2),2),indices=[]
 for(let i=1;i<=rings;i++)for(let j=0;j<sides;j++){
  const a=1+(i-1)*sides+j,b=1+(i-1)*sides+(j+1)%sides
  uv.setXY(a,directions[j][0]*i/rings,directions[j][1]*i/rings)
  if(i===1)indices.push(0,a,b)
  else indices.push(a-sides,a,b,b,b-sides,a-sides)
 }
 g.setIndex(indices)
 g.setAttribute('uv',uv)
 g.setAttribute('position',position)
 g.boundingSphere=new T.Sphere(new T.Vector3(0,0,.045),.06)
 return g
}

const vertexShader=`
 varying vec3 world,N;
 varying vec2 disk;
 varying vec3 local,localEye,localN;
 void main(){
  disk=uv;
  local=position;
  localN=normal;
  N=mat3(modelMatrix)*normal;
  world=(modelMatrix*vec4(position,1.)).xyz;
  localEye=(cameraPosition-world)*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`

// A cross section travels ballistically after leaving the tap. The section
// contracts as it accelerates, keeping area times velocity equal to flow.
function jets(scene,uniforms){
 const flow={value:new T.Vector4()},valve={value:new T.Vector4()}
 const geometry=new T.CylinderGeometry(1,1,1,12,32,true).rotateX(Math.PI/2)
 geometry.boundingSphere=new T.Sphere(new T.Vector3(0,0,-.05),.065)
 const material=new T.ShaderMaterial({
  uniforms:{...uniforms,flow,valve},defines:{JET:1},fragmentShader,
  vertexShader:`
   varying vec3 world,N;
   varying vec2 disk;
   uniform vec4 flow,valve;
   void main(){
    float t=mix(flow.x,flow.y,1.-uv.y);
    float age=valve.x-t;
    float open=clamp(min(age,valve.y-age)/valve.z,0.,1.);
    float speed=flow.z+9.81*t;
    float radius=sqrt(open*flow.w/(3.141593*speed));
    float pulse=sin(age*73.+valve.w)*.045+sin(age*119.)*.026;
    vec2 p=position.xy*radius*(1.+pulse);
    p+=t*vec2(sin(43.*age+valve.w),cos(61.*age))*.006;
    float drop=t*(flow.z+4.905*t);
    N=normalize(vec3(normal.xy,.04+pulse));
    disk=uv;
    world=(modelMatrix*vec4(p,-drop,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`
 })
 const left=new T.Mesh(geometry,material),right=left.clone()
 left.name=right.name='Chorro'
 left.visible=right.visible=false
 scene.add(left,right)
 return (jet,parcel,source)=>{
  left.visible=right.visible=false
  if(!parcel)return
  const {t,rate,flight}=parcel
  // Continue a few millimetres into the impact depression.
  const start=Math.max(0,t-jet.duration),end=Math.min(t,flight+.004)
  if(end<=start)return
  flow.value.set(start,end,jet.speed,rate)
  valve.value.set(t,jet.duration,jet.ramp,jet.offset*100)
  left.visible=true
  left.position.copy(source).x-=jet.offset
  if(jet.offset){
   right.visible=true
   right.position.copy(source).x+=jet.offset
  }
 }
}

// Resolve gravity and changes of hand velocity in the moving cup frame.
// Reject teleports between photo views and limit sharp camera impulses.
function inertia(cup){
 const prev=new T.Vector3(),velocity=new T.Vector3(),v=new T.Vector3()
 const inverse=new T.Quaternion(),a=new T.Vector3(),up=new T.Vector3()
 let tracked=false
 function update(dt){
  inverse.copy(cup.quaternion).invert()
  up.set(0,0,1).applyQuaternion(inverse)
  v.subVectors(cup.position,prev)
  prev.copy(cup.position)
  a.setScalar(0)
  if(tracked&&dt>.001&&v.lengthSq()<.25){
   v.divideScalar(dt).clampLength(0,5)
   a.subVectors(v,velocity).applyQuaternion(inverse).clampLength(0,1.9)
   a.multiplyScalar(.105/Math.max(dt,.013))
   velocity.copy(v)
  }else velocity.setScalar(0)
  tracked=true
 }
 return {update,a,up,reset(){tracked=false}}
}

// Integrate vertical columns between the bowl and the free surface. Shift
// the surface until it encloses the requested volume, even when a sip
// exposes part of the bottom. The outer ring is embedded in the porcelain.
function columns(){
 const count=rings*sides+1,base=new Float32Array(count),area=new Float32Array(count)
 for(let i=0;i<count;i++){
  const ring=Math.ceil(i/sides),r=.04*ring/rings
  const lo=.04*Math.max(0,ring-.5)/rings,hi=.04*Math.min(rings,ring+.5)/rings
  area[i]=Math.PI*(hi*hi-lo*lo)/(ring?sides:1)
  base[i]=.012
  for(let j=1;j<interior.length;j++){
   const [a,b]=interior[j-1],[c,d]=interior[j]
   if(r>a)base[i]=b+(d-b)*(r-a)/(c-a)
  }
 }
 return (position,volume)=>{
  const data=position.array
  let offset=0
  for(let pass=0;pass<6;pass++){
   let sum=0,wet=0
   for(let i=0;i<count;i++){
    const h=data[3*i+2]+offset
    if(h<=base[i])continue
    sum+=area[i]*(Math.min(.077,h)-base[i])
    if(h<.077)wet+=area[i]
   }
   if(!wet||Math.abs(volume-sum)<1e-9)break
   offset+=(volume-sum)/wet
  }
  for(let i=2;i<data.length;i+=3)data[i]=clamp(data[i]+offset,.011,.077)
 }
}

export function physicalLiquid(scene,cup,liquid,stream,flow){
 const uniforms={...liquid.material.uniforms,force:{value:0}}
 const geometry=surface(),material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader})
 const animateJets=jets(scene,uniforms)
 const body=inertia(cup),field=waves(),balance=columns()
 let lastDepth=0,dirty=true
 const wave=uniforms.wave.value
 function deform(depth,level){
  const {up}=body,position=geometry.attributes.position
  const slopeX=-up.x/Math.max(.2,up.z),slopeY=-up.y/Math.max(.2,up.z)
  let index=0
  for(let i=0;i<=rings;i++){
   let h=0,dx=0,dy=0,pair=0
   for(const m of field.modes){
    const z=m.radial[i]*m.z
    if(m.m===0)h+=z
    else if(m.m===2)pair+=z
    else if(m.axis==='x')dx+=z
    else dy+=z
   }
   const r=i/rings
   // A wetting meniscus with a small mean correction for displaced volume.
   const meniscus=(uniforms.cold.value?.00135:.00085)*Math.min(1,.04*r/wallRadius(depth))**18
   for(let j=0;j<(i?sides:1);j++){
    const [x,y,cos2]=directions[j]
    const tilt=(slopeX*x+slopeY*y)*.04*r
    const rise=h+pair*cos2+dx*x+dy*y
    position.setXYZ(index++,x*.04*r,y*.04*r,depth+tilt+rise+meniscus)
   }
   if(i===rings)wave.set(dx,dy,h).clampLength(0,.0085)
  }
  balance(position,serving*level)
  position.needsUpdate=true
  geometry.computeVertexNormals()
 }
 function update(dt,state,time,level,cold){
  const jet=cold?waterJet:coffeeJet
  const parcel=state==='fill'||state==='brew'?pour(time,jet):null
  animateJets(jet,parcel,cold?stream.position:flow.position)
  if(parcel)level=parcel.level
  liquid.visible=level>0
  if(!level){
   field.reset();wave.setScalar(0);body.reset();dirty=true
   return false
  }
  liquid.geometry=geometry;liquid.material=material
  liquid.position.z=0;liquid.scale.setScalar(1)
  const depth=depthAt(level)
  body.update(dt)
  const {a}=body
  const impact=parcel?.impact||0
  uniforms.force.value=clamp(impact/(cold?.00017:.00005),0,1)
  const moving=field.step(dt,depth,cold,a.x,a.y,a.z,impact)
  if(dirty||moving||depth!==lastDepth||state!=='rest')deform(depth,level)
  dirty=moving;lastDepth=depth
  return moving
 }
 function stop(){
  animateJets(null,null)
  field.reset();body.reset();wave.setScalar(0);dirty=true
 }
 return {update,stop}
}
