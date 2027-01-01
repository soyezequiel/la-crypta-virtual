import {Vector3,Quaternion,Vector2,Mesh,RingGeometry,ShaderMaterial,DoubleSide} from 'three'

// A small free surface for the extra cups. Acceleration excites the first
// slosh mode. Gravity is in cup coordinates so rolling the wrist leaves
// the surface level in the world. Tilt past the lip drains the reservoir.
export function mugFluid(b,night={value:0}){
 const capacity=.000246,initial=.00018,r=.035,base=-.036,depth=.078
 const slope=new Vector2(),rate=new Vector2(),target=new Vector2()
 const last=new Vector3(),up=new Vector3(),inverse=new Quaternion()
 const geometry=new RingGeometry(0,1,28,5)
 const material=new ShaderMaterial({
   side:DoubleSide,uniforms:{night},
   vertexShader:`
     varying vec3 wp,n;
     varying vec2 radial;
     void main(){
       radial=uv*2.-1.;
       wp=(modelMatrix*vec4(position,1.)).xyz;
       n=mat3(modelMatrix)*normal;
       gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
     }`,
   fragmentShader:`
     uniform float night;
     layout(location=1) out vec4 props;
     varying vec3 wp,n;
     varying vec2 radial;
     void main(){
       vec3 v=normalize(cameraPosition-wp),N=normalize(n);
       float rim=smoothstep(.84,.98,length(radial));
       float grazing=1.-abs(dot(v,N));
       float glint=pow(max(0.,dot(reflect(-v,N),normalize(vec3(-.58,.29,.9)))),32.);
       vec3 coffee=mix(vec3(.245,.112,.055),vec3(.63,.4,.21),rim);
       props=vec4(mat3(viewMatrix)*N,.18);
       gl_FragColor=vec4((coffee+.52*glint+.36*grazing*grazing)*(1.-.44*night),1.);
     }`
 })
 const surface=new Mesh(geometry,material)
 surface.name='Café líquido'
 b.group.add(surface)
 const vertices=geometry.attributes.position
 const rest=vertices.array.slice()
 let volume=initial,time=0,volumeDrawn=-1,noise=0
 function update(dt,q,velocity){
   dt=Math.max(.001,Math.min(dt,.04))
   inverse.copy(q).invert()
   up.subVectors(velocity,last).multiplyScalar(1/dt).clampLength(0,12)
   last.copy(velocity)
   up.z+=9.81
   up.applyQuaternion(inverse)
   target.set(-up.x,-up.y).multiplyScalar(1/Math.max(1,up.z)).clampLength(0,2.6)
   // Integrate with a bounded step even if the renderer missed a frame.
   const steps=Math.ceil(dt/.008),step=dt/steps
   for(let i=0;i<steps;i++){
     rate.x+=(410*(target.x-slope.x)-9*rate.x)*step
     rate.y+=(410*(target.y-slope.y)-9*rate.y)*step
     slope.addScaledVector(rate,step)
   }
   const moving=rate.lengthSq()>.00008||slope.distanceToSquared(target)>.000001
   if(!moving){slope.copy(target);rate.setScalar(0)}
   const limit=up.z<0?0:capacity*Math.max(0,1-slope.length()*r/depth)
   const old=volume
   if(volume>limit)volume=Math.max(limit,volume-capacity*dt*(.15+2.55*(volume-limit)/capacity))
   if(volume<.000001)volume=0
   if(old>volume)b.spill?.(old-volume)
   b.mass=.19+volume*1000
   const changed=volumeDrawn!==volume
   volumeDrawn=volume
   surface.visible=volume>0
   if(!volume)return false
   const energy=Math.min(1,rate.length()*.115)
   time+=dt
   noise-=dt
   if(energy>.39&&noise<=0){
     b.sound?.slosh?.(b.group.position,.009*energy*volume/capacity)
     noise=.26
   }
   for(let i=0;i<vertices.count;i++){
     const x=rest[i*3],y=rest[i*3+1],radius=Math.hypot(x,y)
     const wave=energy*.0022*Math.sin(12*radius-time*22)*(1-radius)
     const height=depth*volume/capacity+r*(slope.x*x+slope.y*y)+wave+.00135*radius**9
     const z=Math.min(depth+.0009,Math.max(0,height))
     const width=.0313+z*.05
     vertices.setXYZ(i,x*width,y*width,z+base)
   }
   vertices.needsUpdate=true
   geometry.computeVertexNormals()
   return moving||changed||volume!==old
 }
 function reset(){
   last.setScalar(0);rate.setScalar(0);slope.setScalar(0)
   volume=initial;noise=0
   update(0,b.group.quaternion,b.velocity)
 }
 reset()
 return {capacity,surface,reset,update,get level(){return volume/capacity},
   get volume(){return volume},
   set volume(v){volume=Number.isFinite(v)?Math.max(0,Math.min(capacity,v)):initial}}
}
