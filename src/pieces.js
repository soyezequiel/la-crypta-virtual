import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import finish from './pieces.glsl?raw'

// One switch per object, shared by its opaque, glass and decal materials.
export function pickupLight(group){
 const focus={value:0}
 const thermal=group.userData.thermal=new T.Vector3()
 if(group.userData.sharedPickup){group.userData.focus=focus;return focus}
 for(const child of group.children){
   const {material}=child
   if(material?.fragmentShader!==finish)continue
   if(child.userData.sharedPlanter){
     child.onBeforeRender=()=>{
       child.material.uniforms.pickupFocus=focus
       child.material.uniforms.thermal.value=thermal
       child.material.uniformsNeedUpdate=true
     }
   }else{
     material.uniforms.pickupFocus=focus
     material.uniforms.thermal.value=thermal
   }
 }
 return focus
}

// A fixture has its own local metre grid (+Z up, -Y front), probe and culling bounds.
// Bake transforms once, so handles, buttons and individual feathers cost no extra draws.
export const steel=1,water=2,wicker=3,fabric=4,alloy=5,led=6,smoked=7,crystal=8,walnut=9
export function fixture(scene,home,name,position,angle,probe,day,evening,shader=finish,bedroom=false){
 const groups=new Map()
 const rounded=new Map()
 function add(g,p,c,kind=0,map=null){
   if(p[0]||p[1]||p[2])g.translate(...p)
   const n=g.attributes.position.count, tint=new T.Color(c)
   if(!g.index){
     const index=n>65535?new Uint32Array(n):new Uint16Array(n)
     for(let i=0;i<n;i++)index[i]=i
     g.setIndex(new T.BufferAttribute(index,1))
   }
   const paint=new Float32Array(n*4)
   for(let i=0;i<n;i++){
     tint.toArray(paint,i*4)
     paint[4*i+3]=kind
   }
   g.setAttribute('paint',new T.BufferAttribute(paint,4))
   const batch=kind===crystal?'glass':map
   if(!groups.has(batch))groups.set(batch,[])
   groups.get(batch).push(g)
 }
 function box(p,d,c,r=0,kind=0,tilt=0){
   let g
   if(r){
     // Slats, keys and handles repeat within one fixture. Copy the unplaced
     // attributes so each part can still be transformed independently.
     const key=[...d,r].join()
     if(!rounded.has(key))rounded.set(key,new RoundedBoxGeometry(...d,1,r))
     g=new T.BufferGeometry().copy(rounded.get(key))
   }else g=new T.BoxGeometry(...d)
   if(tilt)g.rotateX(tilt)
   add(g,p,c,kind)
 }
 function rod(a,b,r,c,kind=0,segments=12){
   const u=new T.Vector3(...a),v=new T.Vector3(...b),axis=v.clone().sub(u)
   const g=new T.CylinderGeometry(r,r,axis.length(),segments)
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()))
   add(g,u.lerp(v,.5).toArray(),c,kind)
 }
 function oval(p,d,c,kind=0,tilt=0,res=12){
   add(new T.SphereGeometry(1,res,Math.max(6,res/2)).scale(...d).rotateX(tilt),p,c,kind)
 }
 function tube(points,r,c,kind=0,n=20,sides=6,closed=false){
   const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
   add(new T.TubeGeometry(curve,n,r,sides,closed),[0,0,0],c,kind)
 }
 function lathe(p,profile,c,kind=0,n=48){
   add(new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),n).rotateX(Math.PI/2),p,c,kind)
 }
 function build(movingGroup,leaf,furniture){
   for(const [batch,geos] of groups){
     const clear=batch==='glass',map=clear?null:batch
     const material=new T.ShaderMaterial({
       transparent:clear,depthWrite:!clear,side:T.DoubleSide,
       uniforms:{art:{value:map},hasDecal:{value:!!map},pickupFocus:{value:0},jarGlass:{value:0},
         thermal:{value:new T.Vector3()},
         bedroom:{value:bedroom},mural:{value:false},wideArt:{value:null},toWide:{value:new T.Matrix3()},
         dimensions:{value:new T.Vector2()},surface:{value:new T.Vector4()},agitation:{value:new T.Vector3()},
         day:{value:new T.Vector3(...day)},evening:{value:new T.Vector3(...evening)},
         probe:{value:new T.Vector2(probe%4,Math.floor(probe/4))},night:home.night,
         atlas:home.panoramas,grain:home.weathering},
       vertexShader:`attribute vec4 paint;
         #ifdef ROAST
         uniform vec3 cutOrigin,down;
         uniform float droop;
         #endif
         varying vec4 tint;varying vec3 wp,N,local;varying vec2 st;
         void main(){
           tint=paint; st=uv;local=position;N=mat3(modelMatrix)*normal;
           vec3 p=position;
           #ifdef ROAST
           local+=cutOrigin;
           p+=down*(.014*droop*smoothstep(.012,.108,abs(local.y)));
           #endif
           wp=(modelMatrix*vec4(p,1.)).xyz;
           gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
         }`,
       fragmentShader:shader
     })
     if(map?.userData?.screenId){
       material.defines={READABLE_DISPLAY:1}
       material.uniforms.screenId={value:map.userData.screenId}
     }
     const mesh=new T.Mesh(mergeGeometries(geos),material)
     mesh.name=name
     if(furniture)mesh.userData.furniture=furniture
     mesh.position.fromArray(position)
     // Doors.step owns the rotation from the first frame of a swing. Keep
     // the authored rest angle in the geometry so it survives that update.
     if(leaf&&angle)mesh.geometry.rotateZ(angle)
     else mesh.rotation.z=angle
     mesh.updateMatrix()
     mesh.matrixAutoUpdate=false
     if(movingGroup){
       movingGroup.add(mesh)
       continue
     }
     // Reuse the house's floor, frustum and shadow visibility passes.
     const bounds=new T.Box3().setFromObject(mesh)
     home.clusters.push({m:mesh,bounds,center:bounds.getCenter(new T.Vector3()),leaf,
       lo:leaf?mesh.position.toArray():bounds.min.toArray(),hi:bounds.max.toArray()})
     scene.add(mesh)
   }
   groups.clear()
   rounded.clear()
 }
 return {add,box,rod,oval,tube,lathe,build}
}
