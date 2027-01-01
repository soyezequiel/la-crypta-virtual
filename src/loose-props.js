import {mugFluid} from './mug-fluid.js'
import * as T from 'three'
import {fixture} from './pieces.js'
import {canvas} from './fittings.js'
import {emblem} from './entrance.js'
import {rim} from './jar-physics.js'
import {potPlants} from './planters.js'

export function portable(scene,home,kit,name,position,angle,h,r,mass,surface,extra={}){
 const group=new T.Group()
 group.position.fromArray(position)
 group.rotation.z=angle
 group.name=name
 kit.build(group)
 scene.add(group)
 const shape=[...rim(.009-h/2,r,.009),...rim(h/2-.009,r,.009)]
 const count=Math.max(1,Math.ceil((h-2*r)/r))
 for(let i=0;i<=count;i++)shape.push([(i/count-.5)*(h-2*r),Math.min(h/2,r)])
 const item={name,group,h,r,mass,surface,shape,mode:'home',velocity:new T.Vector3(),spin:new T.Vector3(),
   home:group.position.clone(),rotation:group.quaternion.clone(),...extra}
 home.portables??=[]
 home.portables.push(item)
 return item
}

// Track the authored tabletop until an object is picked up. The source slot
// remains constant even if a visitor joins after the table was moved.
export function onTable(home,id){
 const items=home.portables.filter(b=>b.table===id)
 for(const b of items){
   b.slot??=b.home.clone()
   b.tableSpot=b.home.clone()
   b.initialRotation=b.rotation.clone()
 }
 return {move(matrix,angle,hidden){
   for(const b of items){
     b.home.copy(b.tableSpot).applyMatrix4(matrix)
     b.rotation.setFromRotationMatrix(matrix).multiply(b.initialRotation)
     b.stowed=hidden
     if(b.mode!=='home')continue
     b.group.visible=!hidden
     b.group.position.copy(b.home)
     b.group.quaternion.copy(b.rotation)
     b.area=null
   }
 }}
}

function coffeeBag(bag,h,color,label){
 // Offset the gussets near the seal, but keep a broad, flat base. Sample the
 // very same curved front for the printed label so it follows the folds.
 function face(u,t,side,extra=0){
   const pinch=T.MathUtils.smoothstep(t,.69,.95)
   const x=u*(.067+.007*Math.sin(Math.PI*t)+.008*pinch)
   const ripple=.0015*Math.sin(u*13+side*t*7)+.001*Math.sin(u*18-t*11)
   const depth=(.044-.014*u**4+ripple)*(1-pinch)+.004*pinch
   return [x,side*(depth+extra),h*(t-.5)]
 }
 function sheet(u0,u1,t0,t1,side,ink){
   const geo=new T.PlaneGeometry(1,1,20,18),{position:p,uv}=geo.attributes
   for(let i=0;i<p.count;i++){
     const u=u0+(u1-u0)*uv.getX(i),t=t0+(t1-t0)*uv.getY(i)
     p.setXYZ(i,...face(u,t,side,ink?.0004:0))
   }
   geo.computeVertexNormals()
   bag.add(geo,[0,0,0],ink?0xffffff:color,0,ink)
 }
 for(const side of [-1,1]){
   sheet(-1,1,0,1,side,null)
   const edge=new T.PlaneGeometry(1,1,4,18),{position:p,uv}=edge.attributes
   for(let i=0;i<p.count;i++){
     const t=uv.getY(i),f=uv.getX(i)
     const [x,y,z]=face(side,t,-1)
     p.setXYZ(i,x-side*.011*Math.sin(f*Math.PI)*(1-t),y*(1-f)+face(side,t,1)[1]*f,z)
   }
   edge.computeVertexNormals()
   bag.add(edge,[0,0,0],color)
 }
 bag.box([0,0,.475*h],[.151,.009,.05*h],color,.002)
 bag.box([0,0,.002-h/2],[.136,.074,.005],color,.002)
 sheet(-.65,.65,.275,.705,-1,label)
}

export function coffeeProps(scene,home){
 const make=(name,z)=>fixture(scene,home,name,[0,0,0],0,z<3?12:2,[.92,.85,.76],[.52,.42,.31])
 const label=canvas(128,144,g=>{
   g.fillStyle='#f4ecda';g.fillRect(0,0,128,144)
   emblem(g,7,9,114,'#302320')
 })
 for(const [i,x] of [3.926,4.119,4.301].entries()){
   const h=[.224,.254,.203][i],color=[0x965934,0x24282b,0x386354][i]
   const bag=make('Paquete de café',4.526)
   coffeeBag(bag,h,color,label)
   const shape=[-.03,.03].flatMap(offset=>[-1,0,1].map(k=>[k*(h/2-.044),.044,0,offset]))
   const b=portable(scene,home,bag,'Paquete de café',[x,14.111,4.526+h/2],0,h,.063,.26,'fabric',
     {table:'shelf',shape,rattle:'coffeeBeans',stable:true,bounce:.036,handheld:true})
   let squeeze=0,rest=true
   b.onMotion=(dt,body,walker)=>{
     const held=body.mode==='held'
     if(held===rest){
       b.sound?.contact('bagRustle',body.group.position,held?.65:.32)
       rest=!held
     }
     if(!held&&!squeeze)return false
     const goal=held?.72+.28*(walker.xrGrip?.source?.gamepad?.buttons?.[1]?.value??1):0
     squeeze+=Math.min(1,dt*14)*(goal-squeeze)
     if(Math.abs(goal-squeeze)<.001)squeeze=goal
     b.group.scale.set(1+.035*squeeze,1-.175*squeeze,1+.017*squeeze)
     return squeeze!==goal
   }
   b.onHit=(speed,surface)=>{
     if(speed<.22||b.delay>0)return
     b.sound?.contact('bagSet',b.group.position,Math.min(1,.2+speed*.33))
     b.delay=.15
   }
 }
 for(const [x,y,z,angle] of [[3.478,13.913,4.485,.47],[2.744,29.64,1.768,3.8],
    [2.835,29.571,1.768,-.51],[2.855,29.713,1.768,1.56]]){
   const cup=make('Taza de café',z),color=z>3?0x4c726a:0xfff1d4
   cup.lathe([0,0,-.044],[[0,0],[.034,0],[.04,.087],[.039,.089],[.035,.087],[.031,.008],[0,.008]],color)
   cup.tube([[.036,0,.028],[.062,0,.028],[.062,0,-.002],[.035,0,-.019]],.005,color)

   const b=portable(scene,home,cup,'Café',[x,y,z+.044],angle,.088,.04,.29,'ceramic',{mug:true,bounce:.055,friction:.58,stable:true,handheld:true,table:z<3?'rattanTable':'pos'})
   b.liquid=b.drink=mugFluid(b,home.night)
   b.shape.push([.02,.009,0,.059],[0,.009,0,.059])
 }
 for(const [x,y] of [[3.20,30.13],[3.25,30.24]]){
   const u=make('Vela del patio',1.8)
   u.lathe([0,0,-.049],[[0,0],[.035,0],[.037,.003],[.037,.096],[.034,.098],[.022,.093],[0,.093]],0xfbdc9a)
   u.rod([0,0,.043],[.002,0,.055],.0016,0x443222)
   portable(scene,home,u,'Vela del patio',[x,y,1.817],0,.098,.037,.18,'wax',{table:'rattanTable'})
 }
 potPlants(scene,home,portable)
}
