import {WorldMaterial} from './world-material.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fixture,crystal,fabric} from './pieces.js'
import {portable} from './loose-props.js'
import {fragileGlass,tumblerFactory} from './drinkware.js'
import {liquidPlane} from './bottle-physics.js'
import {control} from './plumbing.js'

function glass(scene,home,kit,position){
  const h=.108,r=.035
  kit.lathe([0,0,-h/2],[[0,0],[.029,0],[r,h],[.032,h],[.026,.007],[0,.007]],0xd5f0ff,crystal,24)
  const b=portable(scene,home,kit,'Vaso',position,0,h,r,.145,'glass',{glass:true})
  fragileGlass(scene,b)
  const liquid=liquidPlane([[0,0],[.026,0],[.032,.098],[0,.098]],.091,.032)
  const water=new T.Mesh(new T.CylinderGeometry(.032,.026,1,20).rotateX(Math.PI/2),
    new WorldMaterial({color:0x84cfea,transparent:true,opacity:.69,depthWrite:false}))
  b.group.add(water)
  const capacity=liquid.volume,vertices=water.geometry.attributes.position
  const original=vertices.array.slice()
  water.geometry.boundingSphere=new T.Sphere(new T.Vector3(),.076)
  function render(){
    water.visible=liquid.volume>capacity*.001
    if(!water.visible)return
    const {x:a,y:b,z:c,w}=liquid.plane
    for(let i=0;i<vertices.count;i++){
      const x=original[3*i],y=original[3*i+1],upper=original[3*i+2]>0
      if(!upper){vertices.setXYZ(i,x,y,-.047);continue}
      // Intersect the tilted free surface with the tapered inside wall.
      const k=(a*x+b*y)/.032
      const z=T.MathUtils.clamp((w-.026*k)/Math.max(.02,c+.006*k/.098),0,.098)
      const r=(.026+.006*z/.098)/.032
      vertices.setXYZ(i,x*r,y*r,z-.047)
    }
    vertices.needsUpdate=true
    water.geometry.computeVertexNormals()
  }
  b.liquid={capacity,plane:liquid.plane,motion:liquid.motion,
    get volume(){return liquid.volume},
    set volume(value){liquid.volume=value;water.visible=liquid.volume>0},
    update(dt,rotation,velocity){
      const active=liquid.update(dt,rotation,velocity)
      render()
      const normal=liquid.plane
      // Pour from the lowest point on the rim, including at rest on its side.
      if(liquid.volume>0&&normal.w>.098*normal.z-.032*Math.hypot(normal.x,normal.y)){
        this.volume-=dt*.00024
        return true
      }
      return active
    }}
  b.liquid.volume=0
  b.drink={get level(){return liquid.volume/capacity},reset(){b.liquid.volume=0}}
}

function paper(scene,home,kit){
  const roll=0xfffaf1
  kit.lathe([0,0,-.055],[[.014,0],[.051,0],[.051,.11],[.014,.11],[.014,0]],roll,fabric,32)
  kit.lathe([0,0,-.055],[[.012,0],[.014,0],[.014,.11],[.012,.11],[.012,0]],0x95744e)
  const b=portable(scene,home,kit,'Papel higiénico',[4.462,.66,6.718],0,.11,.051,.094,'paper')
  b.group.rotation.y=Math.PI/2
  b.rotation.copy(b.group.quaternion)
  // Perforations and the upper edge of each sheet move with the roll. Only
  // the loose end and torn sheets need local secondary motion.
  const tab=new T.Group(),white=new WorldMaterial({color:roll,side:T.DoubleSide})
  const sheet=new T.PlaneGeometry(.103,.104),seam=new WorldMaterial({color:0xc7c2b4,side:T.DoubleSide})
  const line=mergeGeometries(Array.from({length:16},(_,i)=>new T.PlaneGeometry(.004,.001).translate((i-7.5)*.006,0,0)))
  tab.position.y=.052
  tab.rotation.y=-Math.PI/2
  b.group.add(tab)
  const leaves=[]
  for(let i=0;i<3;i++){
    const mesh=new T.Mesh(sheet,white)
    mesh.rotation.x=Math.PI/2
    mesh.position.z=-.052-.104*i
    const perforation=new T.Mesh(line,seam)
    perforation.position.set(0,-.049,-.001)
    mesh.add(perforation)
    tab.add(mesh)
    leaves.push(mesh)
  }
  const tip=new T.Vector3(),start=new T.Vector3(),end=new T.Vector3()
  const scraps=[]
  let length=1,cuts=0,pull
  function display(n){
    length=n
    for(let i=0;i<3;i++)leaves[i].visible=i<n
  }
  const state=control(home,'paper',0,n=>Number.isInteger(n)&&n>=0&&n<=98,n=>{
    const torn=Math.floor(n/3)
    if(torn>cuts){
      let m=scraps.find(x=>!x.visible)
      if(!m&&scraps.length<5){
        m=new T.Mesh(sheet,white)
        scene.add(m)
        scraps.push(m)
      }
      if(m){
        tab.localToWorld(m.position.set(0,0,-.1))
        m.rotation.set(.7,0,torn*.5)
        m.age=0
        m.visible=true
      }
    }
    if(n===0){for(const m of scraps)m.visible=false;pull=null}
    cuts=torn
    display(1+n%3)
  })
  function point(){return tab.localToWorld(tip.set(0,0,-.104*length))}
  function tear(){
    if(cuts===32)return state.set(0)
    return state.set(3*(cuts+1))
  }
  return {body:b,point,tear,
    touch(hand,sound){
      if(pull&&pull!==hand)return false
      if(!pull){
        if(hand.indexTip.distanceToSquared(point())>.0025)return false
        pull=hand
        start.copy(hand.indexTip)
        return true
      }
      const extension=end.subVectors(hand.indexTip,start)
      if(extension.z>.045||!hand.visible){
        pull=null
        return false
      }
      if(extension.length()>.24){
        tear()
        sound.contact('rub-cloth',point(),.6)
        hand.pulse?.(.36,22)
        pull=null
      }else{
        const n=1+Math.floor(extension.length()/.081)
        if(n>length&&n<=3)state.set(cuts*3+n-1)
      }
      return true
    },
    update(dt){
      if(pull&&!pull.visible)pull=null
      let moving=false
      const flex=T.MathUtils.clamp(b.velocity.y*.13,-.52,.52)
      if(Math.abs(tab.rotation.z-flex)>.002){
        tab.rotation.z=T.MathUtils.damp(tab.rotation.z,flex,7,dt)
        moving=true
      }
      for(const m of scraps)if(m.visible){
        m.age+=dt
        m.position.z-=dt*.38
        m.position.y+=dt*.09
        m.rotation.y=Math.sin(m.age*7)*.53
        m.rotation.x+=dt*1.7
        if(m.age>1.2||m.position.z<6.105)m.visible=false
        moving=true
      }
      return moving
    }}
}

function soap(scene,home,kit){
  kit.lathe([0,0,-.091],[[0,0],[.033,0],[.038,.059],[.035,.119],[.02,.142],[.016,.147],[.016,.165],[0,.165]],0xf3f6f3)
  kit.oval([.037,0,-.013],[.001,.018,.008],0x346362)
  const b=portable(scene,home,kit,'Jabón líquido',[4.21,10.909,7.282],0,.182,.038,.216,'plastic')
  b.floatRatio=.81
  const cap=new T.Group(),head=new WorldMaterial({color:0xc2d9da})
  const stem=new T.Mesh(new T.CylinderGeometry(.006,.006,.029,10).rotateX(Math.PI/2),head)
  const nozzle=new T.Mesh(new T.BoxGeometry(.072,.021,.011),head)
  stem.position.z=-.014
  nozzle.position.x=.024
  cap.add(stem,nozzle)
  cap.position.z=.097
  b.group.add(cap)
  const drop=new T.Mesh(new T.SphereGeometry(.008,10,6),new WorldMaterial({color:0x8bdbd2}))
  drop.visible=false
  scene.add(drop)
  let time=0,doses=0
  const state=control(home,'soap',0,n=>Number.isInteger(n)&&n>=0&&n<=30,n=>{
    if(n>doses){
      time=.48
      cap.localToWorld(drop.position.set(.059,0,-.008))
      drop.visible=true
    }
    if(n===0){time=0;drop.visible=false;cap.position.z=.097}
    doses=n
  })
  const point=new T.Vector3()
  return {body:b,point:()=>cap.localToWorld(point.set(.018,0,.005)),
    push(){
      if(time>0)return false
      return state.set(doses===30?0:doses+1)
    },
    update(dt){
      if(time<=0)return false
      time=Math.max(0,time-dt)
      cap.position.z=.097-.016*Math.sin(Math.PI*(1-time/.48))
      drop.scale.z=1+time*1.4
      drop.position.z-=dt*(.48-time)*2
      drop.visible=time>0
      return true
    }}
}

export function bathProps(scene,home){
  const make=(name,probe)=>fixture(scene,home,name,[0,0,0],0,probe,[.96,.95,.94],[.76,.65,.55])
  home.soap=soap(scene,home,make('Jabón líquido',10))
  home.paper=paper(scene,home,make('Papel higiénico',9))
  for(const p of [[7.16,13.621,4.331],[7.08,16.62,4.33]])glass(scene,home,make('Vaso',5),p)
  const tumbler=tumblerFactory(scene,home,.105,.036,2)
  for(const [x,y] of [[.754,8.827],[.832,8.813],[.886,8.756]])tumbler(x,y,4.484,'obelisk')
}
