import {Group,Vector3,Mesh,BoxGeometry,Box3} from 'three'
import {collider,surroundings} from '../src/bottle-collisions.js'
import {flights} from '../src/multiplayer/flights.js'
import {candleBody} from '../src/jar-physics.js'
export function floor(lab,clock){
  const chair=lab.chair
  Object.assign(chair,{mass:4,h:.82,r:.15,shape:[[0,.15]]})
  collider(chair)
  const m=new Mesh(new BoxGeometry(60,60,.02))
  m.position.z=-.01
  const nearby=surroundings([{m,bounds:new Box3().setFromObject(m)}],{revision:0})
  Object.assign(lab.game.bottles,{nearby,impact(){},containers:[chair]})
  flights(lab,clock)
  lab.pair=()=>{
    const other={chair:true,mode:'home',group:new Group(),velocity:new Vector3(),spin:new Vector3(),
      mass:chair.mass,h:chair.h,r:chair.r,shape:chair.shape}
    chair.group.position.set(-6,0,.15)
    other.group.position.set(6,0,.15)
    collider(other)
    lab.ids.set(other,'right')
    lab.objects.set('right',other)
    lab.game.bottles.containers.push(other)
    lab.shared.addBody(other)
  }
  lab.fire=(id,p,v)=>{
    if(!lab.shared.begin(id))throw Error('No pudo reservar '+id)
    const b=lab.objects.get(id)
    b.group.position.fromArray(p)
    b.group.quaternion.identity()
    b.mode='free'
    b.velocity.fromArray(v)
    b.spin.setScalar(0)
    if(!lab.game.bottles.released(b,true))throw Error('No pudo soltar '+id)
  }
  lab.chain=()=>{
    const bottle={mass:1,mode:'rest',group:new Group(),h:.24,r:.075,shape:[[0,.075]],
      velocity:new Vector3(),spin:new Vector3()}
    collider(bottle)
    const candle=candleBody(new Group(),[{group:new Group(),offset:new Vector3(),mass:.09,h:.06,r:.02,shape:[[0,.02]]}])
    collider(candle)
    candle.play=()=>{}
    bottle.group.position.set(1,0,1.76)
    candle.group.position.set(1.26,0,1.76)
    for(const [id,b] of [['vessel/bottle',bottle],['vessel/candle',candle]]){
      lab.ids.set(b,id)
      lab.objects.set(id,b)
      lab.game.bottles.containers.push(b)
      lab.shared.addBody(b)
    }
  }
  lab.throwChair=(speed=3)=>{
    if(!lab.shared.begin('chair'))throw Error('Reserva de silla')
    chair.group.position.set(0,0,1.7)
    chair.mode='free'
    chair.velocity.set(speed,0,1.1)
    chair.spin.set(0,2,0)
    if(!lab.game.bottles.released(chair,true))throw Error('Lanzamiento')
  }
}
