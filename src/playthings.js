import {Raycaster,Vector3} from 'three'

export function playthings(camera,table,smoke,home,layout,sound,viewer,wake,cafe,futbol){
  const ray=new Raycaster(),point=new Vector3(),ndc={x:0,y:0}
  const coals=new Vector3(2.56,26.57,2.07),sign=new Vector3(9.85,28.92,2.73)
  const socket=new Vector3(9.92,28.136,3.045)
  const shot={pool:true,precise:false},fire={label:'Avivar las brasas'},light={}
  const washer=new Vector3(7.047,13.64,.57),game=new Vector3(9.721,19.129,.77)
  const wash={},kick={label:'Patear en el metegol'}
  function target(event){
    const sky=controls.sky?.target(event)
    if(sky)return sky
    const p=camera.position
    const pool=p.z>4.35&&p.z<5.48&&p.x>1.19&&p.x<5.79&&p.y>3.91&&p.y<8.1
    const nearFire=layout.active&&p.distanceToSquared(coals)<5.3
    const nearSign=p.distanceToSquared(sign)<8.6
    const nearWash=p.distanceToSquared(washer)<4.4&&p.x>6.5&&p.y>12.46
    const nearGame=p.distanceToSquared(game)<5.1&&p.y>17.31
    if(!(pool||nearFire||nearSign||nearWash||nearGame))return
    camera.updateMatrixWorld()
    ndc.x=event?2*event.clientX/innerWidth-1:0
    ndc.y=event?1-2*event.clientY/innerHeight:0
    ray.setFromCamera(ndc,camera)
    const d=ray.ray.direction
    if(nearWash&&ray.ray.distanceSqToPoint(washer)<.166){
      wash.label=sound.washing?'Detener lavarropas':'Iniciar lavarropas'
      return wash
    }
    if(nearGame&&!futbol.active&&ray.ray.distanceSqToPoint(game)<.38)return kick
    if(nearFire&&ray.ray.distanceSqToPoint(coals)<.19)return fire
    if(nearSign&&(ray.ray.distanceSqToPoint(socket)<.042||ray.ray.distanceSqToPoint(sign)<.46)){
      light.label=home.neon.value?'Apagar el neón':'Encender el neón'
      return light
    }
    if(!pool||table.moving||!['empty','rest'].includes(cafe.state))return
    shot.label=table.reset?'Rearmar la mesa':'Tirar con la blanca'
    // Accept a look across the table as well as a precise point on the felt.
    // Taps always have to hit the actual playing surface.
    if(d.z<-.01){
      ray.ray.at((3.885-p.z)/d.z,point)
      if(Math.abs(point.x-3.418)<1.16&&Math.abs(point.y-5.638)<.61){
        shot.precise=!table.reset
        return shot
      }
    }
    if(event||d.z>.12||d.z<-.66||p.y<4.74||p.y>7.55)return
    point.set(3.565,5.336,3.885)
    if(ray.ray.distanceSqToPoint(point)>.98)return
    shot.precise=false
    let best=Infinity
    for(let i=1;i<table.balls.length;i++){
      const b=table.balls[i]
      if(b.fall)continue
      const distance=ray.ray.distanceSqToPoint(b)
      if(distance<best){best=distance;point.copy(b)}
    }
    return shot
  }
  function use(event){
    return execute(target(event))
  }
  function execute(item){
    if(!item)return false
    sound.enable()
    if(item===controls.sky)controls.sky.use()
    if(item===shot)table.shoot(point)
    if(item===wash)sound.laundry()
    if(item===kick)futbol.kick(sound)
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
  const controls={target,use,execute}
  return controls
}
