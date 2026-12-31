import * as T from 'three'

// Width and depth of the seat, seat height, total height and mass in kg.
const profiles={
 dining:[.468,.454,.473,.87,5.6,'Silla de comedor'],
 kitchen:[.37,.358,.486,.95,4.8,'Silla de cocina'],
 office:[.39,.434,.499,1.173,10.2,'Silla con ruedas'],
 ash:[.427,.393,.465,.852,4.1,'Silla de madera'],
 plastic:[.43,.416,.472,.896,3.2,'Silla apilable'],
 terrace:[.76,.644,.35,1.132,5.2,'Silla de cordón'],
 garden:[.862,.776,.294,.747,4.3,'Silla de jardín']
}
const point=new T.Vector3()
// Each frame in a stack flares a little further out than the one below.
export const stackFrame=tier=>({side:.206+.015*tier,back:.292+.043*tier})
export function chairBody(group,type,stack=0,tier=0){
 const [width,depth,seat,h,mass,name]=profiles[type]
 const wheels=type==='office',cord=type==='terrace'||type==='garden'
 const r=Math.hypot(width,depth)/2,half=h/2
 // Keep the body origin at its centre, even for stacked seats.
 group.position.z+=half
 for(const m of group.children){m.position.z-=half;m.updateMatrix()}
 const shape=[]
 const add=(x,y,z,radius)=>shape.push([z-half,radius,y,x])
 if(cord){
   const terrace=type==='terrace'
   for(let i=0;i<20;i++){
     const a=i*Math.PI/10,c=Math.cos(a)
     const x=width*.5*Math.sin(a)*(terrace?1-.271*c:1),y=depth*.5*c
     const z=terrace?.708+.411*c:.514+.219*c
     add(x,y,z,.036)
     if(i%2===0)add(x*.55,y*.55,(z+seat)*.5,.085)
   }
   add(0,0,seat,.118)
 }else{
   // Tiles of rounded contacts leave the space below the seat open.
   for(const x of [-1,0,1])for(const y of [-1,0,1])
     add(x*(width/2-.064),y*(depth/2-.064),seat-.063,.064)
   if(type==='plastic'){
     const {side,back}=stackFrame(tier)
     for(const x of [-side,side])for(const k of [0,.25,.5,.75,1])
       add(x,.161+(back-.161)*k,.456+.368*k,.032)
     for(const x of [-.17,-.085,0,.085,.17])for(const z of [.779,.854])add(x,back,z,.043)
   }else for(const x of [-1,0,1])for(let j=0;j<5;j++)
     add(x*(width/2-.046),depth/2-.027,seat+(h-seat-.044)*j/4,.044)
 }
 if(wheels){
   for(let i=0;i<5;i++){
     const a=i*2*Math.PI/5
     add(.22*Math.sin(a),.22*Math.cos(a),.037,.037)
   }
   for(const z of [.123,.234,.345])add(0,0,z,.067)
 }else if(type==='plastic'){
   const {side}=stackFrame(tier)
   for(const s of [-1,1])for(const t of [-1,1])for(const k of [0,.25,.5,.75,1])
     add(s*(side+.036*(1-k)),t*(.211-.05*k),.025+.4*k,.025)
 }else for(const s of [-1,1])for(const t of [-1,1]){
   const x=s*(type==='terrace'?(t<0?.34:.21):type==='garden'?.27:width/2-.035)
   const y=t*(type==='terrace'?.282:type==='garden'?.254:depth/2-.035)
   add(x,y,.026,.026)
   for(const k of [.26,.51,.76]){
     const f=cord?1-k*.86:1-k*.12
     add(x*f,y*f,seat*k,.038)
   }
 }
 return {group,type,chair:true,balance:wheels?.09:cord?.075:.055,seat,name,stack,tier,h,r,mass,shape,mode:'home',
   surface:cord||wheels?'metal':type==='plastic'?'plastic':'wood',
   home:group.position.clone(),rotation:group.quaternion.clone(),spin:new T.Vector3(),velocity:new T.Vector3(),
   bounce:.065,drag:wheels?.65:5.8,spinDrag:7,friction:wheels?.033:.43,throwSpeed:4.6/Math.sqrt(mass),
   stepLimit:.022,footprint:shape.map(()=>new T.Vector3()),lastPose:new T.Vector3(Infinity,0,0),lastTurn:new T.Quaternion()}
}

export function overlapsChair(b,x,y,floor,height,radius){
 if(b.mode==='stored')return false
 const {position,quaternion}=b.group,limit=b.contactRadius+radius
 if(Math.abs(position.x-x)>limit||Math.abs(position.y-y)>limit||position.z+limit<floor||position.z-limit>floor+height)return false
 if(!position.equals(b.lastPose)||!quaternion.equals(b.lastTurn)){
   b.lastPose.copy(position);b.lastTurn.copy(quaternion)
   for(let i=0;i<b.shape.length;i++){
     const [z,,v,u]=b.shape[i]
     b.footprint[i].set(u,v,z).applyQuaternion(quaternion).add(position)
   }
 }
 for(let i=0;i<b.shape.length;i++){
   const p=b.footprint[i],r=b.shape[i][1]
   if(p.z+r>floor&&p.z-r<floor+height&&(p.x-x)**2+(p.y-y)**2<(radius+r)**2)return true
 }
 return false
}

// A stack is a support until the top chair is pulled clear. Returning an
// individual chair fills the next slot, even if lower ones have been moved.
export function topChair(chairs,b){
 if(!b.stack||b.mode!=='home')return b
 for(const o of chairs)if(o.stack===b.stack&&o.mode==='home'&&o.tier>b.tier)b=o
 return b
}
export function stackSlot(chairs,b){
 const stack=chairs.filter(o=>o.stack===b.stack)
 const slot=stack.filter(o=>o!==b&&o.mode==='home').length
 const other=stack.find(o=>o.tier===slot)
 if(other===b)return
 ;[b.home,other.home]=[other.home,b.home]
 ;[b.tier,other.tier]=[other.tier,b.tier]
}

export function chairAim(ray,b,extra){
 let nearest=Infinity
 for(const [z,r,y,x] of b.shape){
   point.set(x,y,z).applyQuaternion(b.group.quaternion).add(b.group.position)
   const d=ray.distanceSqToPoint(point)
   if(d>(r+extra)**2)continue
   const t=point.sub(ray.origin).dot(ray.direction)-Math.sqrt(Math.max(0,r*r-d))
   if(t>.06&&t<nearest)nearest=t
 }
 return nearest
}
