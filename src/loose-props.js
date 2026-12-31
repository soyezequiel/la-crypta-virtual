import {mugFluid} from './mug-fluid.js'
import * as T from 'three'
import {fixture} from './pieces.js'
import {canvas} from './fittings.js'
import {emblem} from './entrance.js'
import {rim} from './jar-physics.js'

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
   b.slot=b.home.clone()
   b.initialRotation=b.rotation.clone()
 }
 return {move(matrix,angle,hidden){
   for(const b of items){
     b.home.copy(b.slot).applyMatrix4(matrix)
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

export function coffeeProps(scene,home){
 const make=(name,z)=>fixture(scene,home,name,[0,0,0],0,z<3?12:2,[.92,.85,.76],[.52,.42,.31])
 const label=canvas(128,144,g=>emblem(g,7,9,114,'#302320'))
 for(const [i,x] of [3.926,4.119,4.301].entries()){
   const h=[.224,.254,.203][i],color=[0x965934,0x24282b,0x386354][i]
   const bag=make('Paquete de café',4.526)
   bag.box([0,0,0],[.146,.089,h],color,.014)
   bag.box([0,0,h/2+.007],[.15,.038,.026],color)
   bag.box([0,-.05,.12-h/2],[.097,.012,.09],0xf4ecda)
   bag.add(new T.PlaneGeometry(.065,.072).rotateX(Math.PI/2),[0,-.058,.119-h/2],0xffffff,0,label)
   const shape=[-.03,.03].flatMap(offset=>[-1,0,1].map(k=>[k*(h/2-.044),.044,0,offset]))
   portable(scene,home,bag,'Paquete de café',[x,14.111,4.526+h/2],0,h,.063,.26,'fabric',{table:'shelf',shape,rattle:'coffeeBeans'})
 }
 for(const [x,y,z,angle] of [[3.478,13.913,4.485,.47],[2.744,29.64,1.768,3.8],
    [2.835,29.571,1.768,-.51],[2.855,29.713,1.768,1.56]]){
   const cup=make('Taza de café',z),color=z>3?0x4c726a:0xfff1d4
   cup.lathe([0,0,-.044],[[0,0],[.034,0],[.04,.087],[.039,.089],[.035,.087],[.031,.008],[0,.008]],color)
   cup.tube([[.036,0,.028],[.062,0,.028],[.062,0,-.002],[.035,0,-.019]],.005,color)

   const b=portable(scene,home,cup,'Café',[x,y,z+.044],angle,.088,.04,.29,'ceramic',{mug:true,bounce:.055,friction:.58,table:z<3?'rattanTable':'pos'})
   b.liquid=b.drink=mugFluid(b,home.night)
   b.shape.push([.02,.009,0,.059],[0,.009,0,.059])
 }
 for(const [x,y] of [[3.20,30.13],[3.25,30.24]]){
   const u=make('Vela del patio',1.8)
   u.lathe([0,0,-.049],[[0,0],[.035,0],[.037,.003],[.037,.096],[.034,.098],[.022,.093],[0,.093]],0xfbdc9a)
   u.rod([0,0,.043],[.002,0,.055],.0016,0x443222)
   portable(scene,home,u,'Vela del patio',[x,y,1.817],0,.098,.037,.18,'wax',{table:'rattanTable'})
 }
 potPlants(scene,home)
}

function potPlants(scene,home){
  const pi=Math.PI
  function plant(position,r,h,color,table,foliage,cactus=false){
    const kit=fixture(scene,home,'Maceta',[0,0,0],0,position[2]<3?12:2,[.95,.91,.85],[.52,.42,.31])
    const {add,rod}=kit,x=0,y=0,z=-h/2
    if(cactus){
      const floor=z-.747
      kit.lathe([x,y,z],[[0,0],[.064,0],[.087,.115],[.091,.116],[.092,.142],[.08,.142],[.08,.125],[0,.125]],0x884a33)
      rod([x,y,floor+.867],[x,y,floor+.879],.078,0x342821,0,20)
      for(const [dx,dy,z,r] of [[-.02,0,.918,.058],[.04,.01,.901,.042],[-.026,-.02,.977,.033],[-.046,.015,1.01,.032]]){
        const c=[x+dx,y+dy,floor+z]
        add(new T.SphereGeometry(r,12,8),c,0x53633c)
        for(let i=0;i<31;i++){
          const a=i*2.4,t=Math.acos(1-i/16),b=(r)=>[x+dx+r*Math.cos(a)*Math.sin(t),y+dy+r*Math.sin(a)*Math.sin(t),floor+z+r*Math.cos(t)]
          rod(b(r*.865),b(r+.009),.0017,0xd1b579,0,4)
        }
      }
    }else{
      kit.lathe([x,y,z],[[0,0],[r*.74,0],[r*.95,h*.82],[r,h*.83],[r,h],[r*.9,h],[r*.9,h*.9],[0,h*.9]],color)
      rod([x,y,z+h*.88],[x,y,z+h*.925],r*.9,0x35251d,0,24)
      add(new T.TorusGeometry(r*.955,r*.052,6,24),[x,y,z+h],color)
      for(let j=0;j<26;j++){
        const angle=j*2.4, reach=r*(.3+1.38*j/26)
        const height=r*(1.92-1.42*j/26+.25*Math.sin(j*5))
        // A folded blade arches away from the centre and droops over the pot.
        const leaf=new T.PlaneGeometry(1,1,2,6)
        const pos=leaf.attributes.position
        for(let i=0;i<pos.count;i++){
          const t=pos.getY(i)+.5, side=pos.getX(i)
          const w=r*.57*Math.sin(t*pi)**.68
          pos.setXYZ(i,reach*t,side*w,height*t+reach*.62*Math.sin(pi*t)-Math.abs(side)*w*.44)
        }
        leaf.computeVertexNormals()
        add(leaf.rotateZ(angle),[x,y,z+h*.91],foliage&&j%3?foliage:[0x597638,0x345b35,0x82994d,0x496b39][j%4])
      }
    }
    const shape=[...rim(z+.009,r*.74,.009),...rim(z+h-.009,r,.009),[0,Math.min(r*.84,h*.5)]]
    position[2]+=h/2
    portable(scene,home,kit,'Maceta',position,0,h,r,Math.max(.43,pi*r*r*h*410),'ceramic',
      {shape,table,bounce:.08,friction:.58,throwSpeed:r>.1?3.2:4.4})
  }
  plant([9.425,11.471,7.574],.091,.137,0xc38763)
  plant([7.001,13.849,6.819],.065,.082,0xb0714a,'office1')
  plant([9.14,13.05,6.819],.074,.094,0xe1bd99,'office2')
  plant([7.7,16.935,6.839],.092,.142,0x884a33,'balcony',null,true)
  const planters=[
    [21.62,.105,0xa34631,0x668736],[22.01,.133,0x252526,0x355521],
    [22.51,.118,0x3c3e41,0x849887],[23.18,.126,0x25282a,0x598839],
    [23.68,.137,0x8b462d,0x58385f],[24.27,.084,0xab6041,0x7b9639],
    [24.62,.068,0x443332,0x455f2d],[25.04,.113,0xb56644,0x678339]
  ]
  for(const [y,r,color,leaf] of planters)plant([.3,y,1.4425],r,1.64*r,color,null,leaf)
}
