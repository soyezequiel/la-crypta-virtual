import * as T from 'three'
import {fixture,steel,crystal} from './pieces.js'
import {control,faucet} from './plumbing.js'
import {WorldMaterial} from './world-material.js'

const white=0xf8f7f0,dark=0x242832,chrome=0xbec2c4
const origin=[7.047,13.64,0],pi=Math.PI
const make=(scene,home,name,p=[0,0,0],angle=0)=>fixture(scene,home,name,p,angle,12,[.65,.64,.67],[.37,.33,.32])
const boolean=value=>typeof value==='boolean'

// Fraction of a sealed container's volume that must displace water.
// Approximate its vertical extent from the tilted cylindrical envelope.
function buoyancy(drains){
  const axis=new T.Vector3()
  return (b,step)=>{
    const {position:p,quaternion:q}=b.group
    if(p.x<6.813||p.x>7.303||p.z<.584||p.z>1.15)return false
    const basin=drains.find(d=>Math.abs(p.y-d.y)<.4035)
    if(!basin||basin.level<=.584)return false
    const vertical=Math.abs(axis.set(0,0,1).applyQuaternion(q).z)
    const height=(b.floatHeight??b.h)*vertical+2*b.r*Math.sqrt(Math.max(0,1-vertical*vertical))
    const wet=T.MathUtils.clamp(.5+(basin.level-p.z)/height,0,1)
    if(!wet)return false
    const lift=wet/b.floatRatio
    b.velocity.z+=9.81*lift*step
    b.velocity.multiplyScalar(Math.exp(-9*wet*step))
    b.spin.multiplyScalar(Math.exp(-6*wet*step))
    return Math.abs(lift-1)<.012&&b.velocity.lengthSq()<.0001
  }
}

function basin(scene,home,y,i){
  const tap=faucet(scene,home,'lavadero-'+i,[[6.806,y,1.148]],[7.003,y,1.02],.584)
  const neck=make(scene,home,'Lavadero · vástago')
  neck.rod([6.806,y,1.085],[6.806,y,1.149],.013,dark,steel)
  neck.build()
  const surface=new T.Mesh(new T.PlaneGeometry(.49,.807),new WorldMaterial({
    color:0x8cdaea,transparent:true,opacity:.53,depthWrite:false}))
  surface.name='Agua de la pileta '+i
  surface.visible=false
  surface.position.set(7.058,y,tap.bottom)
  const stopper=new T.Mesh(new T.CylinderGeometry(.04,.039,.013,24).rotateX(pi/2),
    new WorldMaterial({color:0x35353b}))
  stopper.position.set(7.006,y,.598)
  scene.add(surface,stopper)
  const lever=new T.Mesh(new T.CylinderGeometry(.026,.024,.023,16).rotateX(pi/2),
    new WorldMaterial({color:0xbfc5bf}))
  lever.position.set(7.337,y-.271,.883)
  scene.add(lever)
  let open=false
  const drain=control(home,'drain-laundry-'+i,false,boolean,value=>{
    open=value
    stopper.position.x=open?7.112:7.006
    lever.position.z=open?.911:.883
  })
  const plug=new T.Vector3(7.006,y,.598)
  tap.basin={
    y,
    get level(){return surface.position.z},
    preview(level){
      surface.position.z=T.MathUtils.clamp(level,tap.bottom,.851)
      surface.visible=surface.position.z>tap.bottom+.0001
    },
    get label(){return open?'Tapar desagüe':'Abrir desagüe'},
    activate(sound){
      if(!drain.set(!open))return false
      sound.contact('switch',lever.position,.48)
      if(open&&surface.visible)sound.coffee('water',plug)
      return true
    },
    hit(near){return near(lever.position,.045)||near(plug,.06)||near(stopper.position,.047)},
    update(flow,dt){
      const last=surface.position.z
      // Open drain passes a full stream. A closed one fills to just below
      // the rim and the stream always terminates at the current surface.
      const next=T.MathUtils.clamp(last+dt*(flow*.029-(open?.042:0)),tap.bottom,.851)
      if(next===last)return false
      surface.position.z=next
      surface.visible=next>tap.bottom+.0001
      for(const b of home.laundry.floaters){
        if(b.mode!=='rest'||b.carrier)continue
        const p=b.group.position
        if(p.x<6.813||p.x>7.303||Math.abs(p.y-y)>.4035||p.z<tap.bottom||p.z>Math.max(last,next)+b.h/2+b.r)continue
        b.mode='free'
        b.quiet=0
      }
      return true
    }
  }
  return tap.basin
}

function washer(scene,home){
  const housing=make(scene,home,'Lavarropas · cuba',origin,pi/2)
  const p=[0,-.054,0]
  housing.lathe(p,[[0,.483],[.182,.483],[.19,.494],[.19,.817],[.183,.833],[.189,.853],
    [.206,.861],[.214,.855],[.214,.48],[0,.48]],chrome,steel)
  housing.add(new T.TorusGeometry(.191,.009,8,48),[0,-.054,.85],dark)
  const top=new T.Shape()
  top.moveTo(-.224,-.266).lineTo(.224,-.266).lineTo(.224,.15).lineTo(-.224,.15).closePath()
  const aperture=new T.Path()
  aperture.absarc(0,-.054,.199,0,2*pi,true)
  top.holes.push(aperture)
  housing.add(new T.ExtrudeGeometry(top,{depth:.012,bevelEnabled:false,curveSegments:24}),[0,0,.839],white)
  housing.build()
  const drum=new T.Group()
  drum.position.set(7.101,13.64,.484)
  const basket=make(scene,home,'Lavarropas · tambor')
  basket.rod([0,0,0],[0,0,.008],.186,chrome,steel,40)
  for(let i=0;i<12;i++){
    const a=i*pi/6,x=Math.cos(a),y=Math.sin(a)
    if(i%4===0)basket.rod([0,0,.006],[.169*x,.169*y,.006],.015,white)
    for(let j=0;j<8;j++)basket.oval([x*.188,y*.188,.035+j*.037],[.005,.005,.005],dark,0,0,6)
  }
  basket.build(drum)
  const lid=new T.Group()
  lid.position.set(6.886,13.64,.865)
  lid.rotation.order='ZXY'
  lid.rotation.z=pi/2
  const cover=make(scene,home,'Lavarropas · tapa')
  for(const sign of [-1,1]){
    cover.box([sign*.211,-.215,.005],[.051,.428,.022],white,.005)
    cover.box([0,-.215+sign*.191,.005],[.386,.046,.022],white,.005)
  }
  cover.box([0,-.216,.005],[.381,.342,.009],0x758c91,.002,crystal)
  cover.box([0,-.415,.019],[.22,.028,.009],dark,.003)
  cover.box([0,-.429,.022],[.219,.012,.008],chrome,.003,steel)
  cover.build(lid)
  scene.add(drum,lid)
  const guard=[]
  for(const m of lid.children){
    const bounds=new T.Box3().setFromObject(m)
    const part={m,bounds,center:bounds.getCenter(new T.Vector3()),lo:bounds.min.toArray(),hi:bounds.max.toArray()}
    home.clusters.push(part)
    guard.push(part)
  }
  const grip=new T.Vector3(),center=new T.Vector3(),key=new T.Vector3(6.85,13.625,.92)
  const down=new T.Vector3(0,0,1)
  let progress=0,open=false,running=false,seconds=19
  function pose(){
    lid.rotation.x=-1.45*progress
    lid.updateMatrixWorld(true)
    lid.localToWorld(grip.set(0,-.423,.02))
    lid.localToWorld(center.set(0,-.215,.005))
    for(const part of guard){
      part.bounds.setFromObject(part.m)
      part.bounds.getCenter(part.center)
      part.bounds.min.toArray(part.lo)
      part.bounds.max.toArray(part.hi)
      part.occlusionRevision=-1
    }
  }
  pose()
  function atMouth(){
    for(const b of home.bottles){
      const p=b.group.position,r=b.contactRadius??b.r+b.h/2
      if(!b.group.visible||Math.abs(p.z-.87)>r+.025||Math.hypot(p.x-7.101,p.y-13.64)>r+.204)continue
      for(const [z,s,y=0,x=0] of b.shape){
        probe.set(x,y,z).applyQuaternion(b.group.quaternion).add(p)
        if(Math.abs(probe.z-.872)<s+.016&&Math.hypot(probe.x-7.101,probe.y-13.64)<s+.2)return true
      }
    }
    return false
  }
  const probe=new T.Vector3()
  const lidControl=control(home,'washer-lid',false,boolean,value=>{open=value})
  const toggle={
    get label(){return open?'Cerrar tapa del lavarropas':'Abrir tapa del lavarropas'},
    activate(sound){
      if(sound.washing||open&&atMouth()||!lidControl.set(!open))return false
      sound.contact('switch',grip,.53)
      return true
    }
  }
  const start={
    get label(){return running?'Detener lavarropas':'Iniciar lavarropas'},
    activate(sound){
      if(open||progress>0)return false
      sound.laundry()
      running=sound.washing
      return true
    }
  }
  return {
    covered(p){return progress<.72&&p.z>.48&&p.z<.859&&Math.hypot(p.x-7.101,p.y-13.64)<.194},
    hit(near,touch){
      if(near(key,touch?.033:.067))return start
      if(near(grip,.061)||!touch&&near(center,.188))return toggle
    },
    update(dt,sound,doors){
      const remaining=sound.washing?Math.max(0,Math.ceil(19-sound.washTime)):19
      if(remaining!==seconds){
        seconds=remaining
        home.laundry.display?.(seconds)
      }
      if(progress!==Number(open)&&!sound.washing){
        if(!open&&atMouth())return false
        progress=T.MathUtils.clamp(progress+(open?1:-1)*dt*2.65,0,1)
        pose()
        doors.revision++
        return true
      }
      if(!sound.washing){running=false;return false}
      const t=sound.washTime
      const speed=t<.63?0:t<7.44?3.2*Math.sin((t-.63)*3.7):
        15*Math.min(1,(t-7.44)/1.8,Math.max(0,(19-t)/5.3))
      const angle=speed*dt
      drum.rotation.z+=angle
      for(const b of home.bottles){
        const p=b.group.position
        if(b.mode!=='rest'||p.z<.48||p.z>.85||Math.hypot(p.x-7.101,p.y-13.64)>.184)continue
        p.sub(drum.position).applyAxisAngle(down,angle).add(drum.position)
        b.group.rotateOnWorldAxis(down,angle)
        b.area=null
      }
      return true
    }
  }
}

export function laundry(scene,home){
  const drains=[basin(scene,home,14.519,1),basin(scene,home,15.625,2)]
  const machine=washer(scene,home)
  home.laundry={
    floaters:[],buoyancy:buoyancy(drains),
    covered:machine.covered,
    hit(near,touch=false){return machine.hit(near,touch)??drains.find(item=>item.hit(near))},
    update:machine.update
  }
}
