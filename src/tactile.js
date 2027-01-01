import {Vector3} from 'three'

// Use the authored paint channel where available. House batches have names
// and material metadata instead. A helper must never become an audible wall.
const taps={1:'metal',4:'cloth',5:'metal',7:'glass',8:'glass',9:'wood',12:'ceramic',13:'ceramic',15:'metal'}
const names=[[/madera|mesas?|marco|nogal|roble|mueble|silla|puerta|wood/i,'wood'],
 [/vidrio|cristal|espejo|monitor|pantalla|glass/i,'glass'],[/metal|crom|acero|canilla|parrilla|hierro|bronce/i,'metal'],
 [/tela|sofá|sillón|alfombra|telas|cortina|fabric/i,'cloth'],[/baño|pileta|lavabo|inodoro|azulejo|taza/i,'ceramic']]
export function touchMaterial(hit){
 const {object,face}=hit
 const paint=object?.geometry?.attributes?.paint
 const id=paint&&face?taps[paint.getW(face.a)]:null
 if(id)return id
 const tag=object?.userData?.surface
 if(tag)return tag==='fabric'?'cloth':tag
 const title=object?.name||object?.material?.name||''
 return names.find(([re])=>re.test(title))?.[1]||'stone'
}
const contacts=new WeakMap(),normal=new Vector3()
export function handTouch(sound,hand,hit,now=performance.now()){
 if(!sound||!hand)return
 let state=contacts.get(hand)
 if(!state){state={last:-Infinity,release:-Infinity};contacts.set(hand,state)}
 if(!hit||hit.object?.userData?.silentContact){
   if(state.active)state.release=now
   state.active=false
   return
 }
 const v=hand.velocity
 if(!v||!hit.point)return
 if(hit.face?.normal&&hit.object?.matrixWorld)normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld)
 else if(hit.normal)normal.copy(hit.normal)
 else normal.copy(hand.forward).negate()
 const speed=Math.abs(normal.dot(v))
 const onEntry=!state.active&&now-state.release>65
 state.active=true
 if(onEntry&&speed>.035&&now-state.last>85){
   sound.contact('touch-'+touchMaterial(hit),hit.point,Math.min(.87,.22+speed*.42))
   state.last=now
 }else if(!onEntry&&v.lengthSq()-speed*speed>.14**2&&now-state.last>195){
   sound.contact('rub-'+touchMaterial(hit),hit.point,Math.min(.38,.08+v.length()*.18))
   state.last=now
 }
}

export function propFeedback(sound){
 const sample=new Vector3(),tip=new Vector3(),mouth=new Vector3(),last=new Vector3(),swing=new Vector3()
 let body,source,sipping=false,close=0,quiet=0,age=0
 return (b,walker,dt)=>{
   const hand=walker.xrGrip??(b?.rattle?b:null)
   const jumped=hand?.position&&sample.distanceToSquared(hand.position)>.55**2
   if(hand?.position)sample.copy(hand.position)
   if(!b||!hand?.velocity||jumped||b!==body||source!==hand||dt>.11||dt<=0||hand.velocity.lengthSq()>49){
     body=b;source=hand;sipping=false;age=quiet=close=0
     last.setScalar(0);swing.setScalar(0)
     return
   }
   age+=dt
   if(b.straw){
     const {camera}=walker
     mouth.set(0,-.088,-.047).applyQuaternion(camera.quaternion).add(camera.position)
     tip.copy(b.straw).applyQuaternion(b.group.quaternion).add(b.group.position)
     const distance=mouth.distanceTo(tip)
     if(distance>.126)sipping=false
     close=distance<.058&&hand.velocity.lengthSq()<.32**2&&tip.z>b.group.position.z+.03?close+dt:0
     if(!sipping&&close>.115){
       sipping=true;sound.contact('mateSip',tip,.86);hand.pulse?.(.15,32)
       if(b.fill&&b.water){
         b.fill=Math.max(0,b.fill-.4)
         b.water.visible=b.fill>0
         b.water.position.z=.029+.012*b.fill
       }
     }
   }
   if(!b.rattle&&!b.drink)return
   // Require two opposing strokes. A tracking jump, a single swing or
   // taking the object into the other hand must not sound like shaking it.
   const v=hand.velocity
   quiet-=dt
   if(v.lengthSq()>(b.rattle==='coffeeBeans'?.18:.38)**2&&age>.16){
     const reverse=swing.dot(v)<-.25*swing.length()*v.length()
     if(reverse&&quiet<0){
       const intensity=Math.min(1,.2+.34*(swing.length()+v.length()))
       if(b.drink&&b.drink.level>0)sound.slosh?.(b.group.position,.009*intensity*b.drink.level)
       else if(b.rattle)sound.contact(b.rattle,b.group.position,intensity)
       quiet=.16
     }
     swing.copy(v)
   }else if(last.lengthSq()<.05&&v.lengthSq()<.05)swing.multiplyScalar(Math.exp(-dt*15))
   if(swing.lengthSq()<.016)swing.setScalar(0)
   last.copy(v)
 }
}
