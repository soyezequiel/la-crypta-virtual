import * as T from 'three'
import {fixture,steel} from './pieces.js'
import {rim} from './jar-physics.js'

// One merged mesh per plant variety. A copy keeps its own pose, physics
// and pickup highlight while sharing the geometry, shader and texture slots.
function model(scene,home,kind){
  const kit=fixture(scene,home,'Maceta',[0,0,0],0,kind==='office'||kind==='cactus'?2:16,
    [.95,.91,.85],[.52,.42,.31])
  const {add,rod,lathe}=kit,x=0,y=0,z=-.075
  const terracotta=0xb76442
  lathe([0,0,z],[[0,0],[.061,0],[.068,.002],[.068,.009],[.072,.012],[.089,.117],
    [.097,.118],[.1,.125],[.1,.144],[.097,.15],[.088,.15],[.086,.146],[.085,.132],[0,.132]],terracotta,0,28)
  lathe([0,0,z],[[.1,.135],[.101,.136],[.101,.139],[.1,.14]],0xd69269,0,28)
  rod([0,0,.055],[0,0,.061],.085,0x342521,0,28)
  for(let i=0;i<18;i++){
    const a=i*2.4,d=.025+.05*(i%7)/6
    kit.oval([d*Math.cos(a),d*Math.sin(a),.061],[.006,.005,.003],i%2?0x533b27:0x755742,0,0,6)
  }
  if(kind==='cactus'){
    const floor=z-.735
    for(const [dx,dy,z,r] of [[-.02,0,.918,.058],[.04,.01,.901,.042],[-.026,-.02,.977,.033],[-.046,.015,1.01,.032]]){
      const c=[x+dx,y+dy,floor+z]
      add(new T.SphereGeometry(r,12,8),c,0x53633c)
      for(let i=0;i<31;i++){
        const a=i*2.4,t=Math.acos(1-i/16),b=(r)=>[x+dx+r*Math.cos(a)*Math.sin(t),y+dy+r*Math.sin(a)*Math.sin(t),floor+z+r*Math.cos(t)]
        rod(b(r*.865),b(r+.009),.0017,0xd1b579,0,4)
      }
    }
  }else{
    const dark=kind==='fern'?0x355d35:0x496b39
    for(let j=0;j<24;j++){
      const angle=j*2.4,reach=.03+.13*j/24, height=.192-.142*j/24+.025*Math.sin(j*5)
      const leaf=new T.PlaneGeometry(1,1,2,6),p=leaf.attributes.position
      for(let i=0;i<p.count;i++){
        const t=p.getY(i)+.5,side=p.getX(i)
        const w=(kind==='fern'?.04:.057)*Math.sin(t*Math.PI)**.68
        p.setXYZ(i,reach*t,side*w,height*t+reach*.62*Math.sin(Math.PI*t)-Math.abs(side)*w*.44)
      }
      leaf.computeVertexNormals()
      add(leaf.rotateZ(angle),[0,0,.058],j%3?dark:j%2?0x70953a:0x839c50)
    }
  }
  const group=new T.Group()
  kit.build(group)
  return group.children[0]
}

export function potPlants(scene,home,portable){
  const variants=new Map()
  function plant([x,y,z],r,kind='leaf',table,originalHeight){
    if(!variants.has(kind))variants.set(kind,model(scene,home,kind))
    const h=1.5*r
    const shape=[...rim(.009-h/2,r*.68,.009),...rim(h/2-.009,r,.009),[0,h/2]]
    const kit={build(group){
      const m=variants.get(kind).clone()
      m.userData.sharedPlanter=true
      m.scale.setScalar(r/.1)
      m.updateMatrix()
      group.add(m)
    }}
    const slot=originalHeight?new T.Vector3(x,y,z+originalHeight/2):undefined
    portable(scene,home,kit,'Maceta',[x,y,z+h/2],0,h,r,Math.max(.43,Math.PI*r*r*h*300),'ceramic',
      {shape,table,slot,bounce:.05,friction:.62,stable:true,throwSpeed:r>.1?3.2:4.4})
  }
  // Keep the old network slots after lowering the scaled-down models.
  plant([9.425,11.471,7.574],.086,'office',null,.137)
  plant([7.001,13.849,6.819],.06,'office','office1',.082)
  plant([9.14,13.05,6.819],.067,'office','office2',.094)
  plant([7.7,16.935,6.839],.088,'cactus','balcony',.142)
  const sizes=[.105,.133,.118,.126,.137,.084,.068,.113]
  for(const [i,y] of [21.62,22.01,22.51,23.18,23.68,24.27,24.62,25.04].entries())
    plant([.3,y,1.4425],i%2?.089:.078,i%2?'fern':'leaf',null,sizes[i]*1.64)
  for(const [i,xy] of [[.51,18.04],[.77,26.788],[5.518,15.4],[5.77,16.02],[5.495,17.968],[6.032,17.979]].entries())
    plant([...xy,i===1?1.35:1.372],.116,i%2?'fern':'leaf')

  // Bolted brackets support the pots above the glazing on the gallery rail.
  const rack=fixture(scene,home,'Galería · ménsulas de las macetas',[0,0,0],0,2,[.91,.88,.82],[.43,.35,.26])
  for(const x of [.733,1.242]){
    rack.box([x,2.344,6.325],[.248,.253,.026],0x79513a,.004,9)
    for(const sign of [-1,1]){
      const u=x+sign*.087
      rack.box([u,2.46,6.248],[.028,.022,.177],0x302c2a,.003,steel)
      rack.rod([u,2.457,6.178],[u,2.247,6.315],.009,0x393334,steel)
      rack.rod([u,2.431,6.291],[u,2.48,6.291],.013,0x675648,steel)
    }
    plant([x,2.344,6.338],.11,'leaf')
  }
  rack.build()
}
