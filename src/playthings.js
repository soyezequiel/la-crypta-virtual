import {aimRay} from './interactions/ray.js'
import {Raycaster,Vector3,Ray} from 'three'
import {nearTable} from './billiards.js'

export function playthings(camera,table,smoke,home,layout,sound,viewer,wake,cafe,futbol){
  const ray=new Raycaster(),point=new Vector3()
  const local=new Ray(),eye=new Vector3()
  const coals=smoke.target??new Vector3(2.56,26.57,2.07),sign=new Vector3(9.85,28.92,2.73)
  const socket=new Vector3(9.92,28.136,3.045)
  const shot={pool:true,precise:false},fire={label:'Avivar las brasas'},light={}
  const power={pool:true,label:'Elegir fuerza'}
  const aimPoint=new Vector3()
  let pinned=false
  const washer=new Vector3(7.047,13.64,.57)
  const wash={},kick={label:'Patear en el metegol'}
  function target(event){
    const sky=controls.sky?.target(event)
    if(sky)return sky
    const p=camera.position
    eye.copy(p)
    if(table.inverse)eye.applyMatrix4(table.inverse)
    const pool=!table.hidden&&nearTable(eye)
    const nearFire=layout.active&&!smoke.hidden&&p.distanceToSquared(coals)<5.3
    const nearSign=p.distanceToSquared(sign)<8.6
    const nearWash=p.distanceToSquared(washer)<4.4&&p.x>6.5&&p.y>12.46
    const nearGame=futbol&&!futbol.hidden&&!futbol.active&&p.distanceToSquared(futbol.center)<5.1
    if(!(pool||nearFire||nearSign||nearWash||nearGame))return
    camera.updateMatrixWorld()
    aimRay(ray,camera,event)
    const d=ray.ray.direction
    if(nearWash&&ray.ray.distanceSqToPoint(washer)<.166){
      wash.label=sound.washing?'Detener lavarropas':'Iniciar lavarropas'
      return wash
    }
    if(nearGame){
      kick.slope=futbol.aim(ray.ray,!!event)
      if(kick.slope!==undefined)return kick
    }
    if(nearFire&&ray.ray.distanceSqToPoint(coals)<.19)return fire
    if(nearSign&&(event?.ray?ray.ray.distanceSqToPoint(socket)<.005:
        ray.ray.distanceSqToPoint(socket)<.042||ray.ray.distanceSqToPoint(sign)<.46)){
      light.label=home.neon.value?'Apagar el neón':'Encender el neón'
      return light
    }
    if(!pool||table.moving||table.match?.blocked||!['empty','rest'].includes(cafe.state))return
    if(event?.source?.gamepad&&!event.source.hand&&!table.reset)return
    local.copy(ray.ray)
    if(table.inverse)local.applyMatrix4(table.inverse)
    if(event&&!table.reset){
      power.level=table.aim?.pick(local)
      if(power.level!==undefined)return power
    }
    shot.label=table.reset?'Rearmar la mesa':'Tirar con la blanca'
    // Accept a look across the table as well as a precise point on the felt.
    // Taps always have to hit the actual playing surface.
    if(d.z<-.01){
      const distance=(3.885-local.origin.z)/local.direction.z
      if(distance<0)return
      local.at(distance,point)
      if(Math.abs(point.x-3.418)<1.16&&Math.abs(point.y-5.638)<.61){
        if(event?.ray)event.distance=distance
        shot.precise=!table.reset
        return shot
      }
    }
    if(event||d.z>.12||d.z<-.66||eye.y<4.74||eye.y>7.55)return
    point.set(3.565,5.336,3.885)
    if(local.distanceSqToPoint(point)>.98)return
    shot.precise=false
    let best=Infinity
    for(let i=1;i<table.balls.length;i++){
      const b=table.balls[i]
      if(b.fall)continue
      const distance=local.distanceSqToPoint(b)
      if(distance<best){best=distance;point.copy(b)}
    }
    return shot
  }
  function use(event){
    return execute(target(event))
  }
  function guide(item){
    if(!table.aim)return
    if(item!==shot||table.reset){
      pinned=false
      table.aim.update(null)
      return
    }
    table.aim.update(pinned?aimPoint:point,eye)
  }
  function pin(){
    aimPoint.copy(point)
    pinned=true
    viewer.resetView()
    wake()
  }
  function setPower(level){
    table.aim.power=level
    viewer.resetView()
    wake()
  }
  function execute(item,ctx){
    if(!item)return false
    if(item===power){
      setPower(item.level)
      return true
    }
    if(item===shot&&item.precise&&table.aim&&ctx?.pointer&&ctx.inputType==='touch'){
      pin()
      return true
    }
    sound.enable()
    if(item===controls.sky)controls.sky.use()
    if(item===shot){
      const targetPoint=pinned&&!ctx?.pointer?aimPoint:point
      if(table.shoot(targetPoint,table.aim?.power))table.aim?.strike()
      pinned=false
    }
    if(item===wash)sound.laundry()
    if(item===kick)futbol.kick(sound,item.slope)
    if(item===fire){smoke.stoke();sound.stoke();controls.onFire?.()}
    if(item===light){
      home.neon.value=1-home.neon.value
      controls.onLight?.()
      sound.contact('switch',socket,.9)
      if(home.neon.value)sound.contact('neon',sign,.47)
    }
    viewer.resetView()
    wake()
    return true
  }
  // The washing machine's Inicio key is on the sloped rear fascia.
  const startKey=new Vector3(7.047-.197,13.64-.015,.92)
  function touch(tip,margin=0){
    if(camera.position.distanceToSquared(tip)>1.25)return
    if(controls.sky?.plate&&tip.distanceToSquared(controls.sky.plate.position)<(.115+margin)**2)return controls.sky
    if(tip.distanceToSquared(startKey)<(.033+margin)**2)return wash
    if(tip.distanceToSquared(socket)<(.052+margin)**2)return light
  }
  const controls={target,use,execute,guide,touch,
    get power(){return table.aim?.power},
    resetAim(){pinned=false},
    hover(pointer){
      if(table.aim&&target(pointer)===shot&&shot.precise)pin()
    },
    adjustPower(change,pointer){
      if(!table.aim||target(pointer)!==shot||table.reset)return false
      setPower(table.aim.power+change)
      return true
    }}
  return controls
}
