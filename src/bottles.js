import {propFeedback} from './tactile.js'
import {aimRay} from './interactions/ray.js'
import * as T from 'three'
import {surroundings,collider,advance} from './bottle-collisions.js'
import {serving} from './fluid-physics.js'
import {grip,throwSpeed} from './grip.js'
import {firstHit} from './interaction-geometry.js'
import {pickupLight} from './pieces.js'
import {chairAim,topChair,stackSlot} from './chairs.js'

export function bottleControls(home,walker,sound,wake,cafe,objects){
 const items=home.bottles,{camera,doors}=walker,nearby=surroundings(objects,doors)
 home.pourSurfaces=objects
 const chairs=home.chairs,props=[...items,...chairs],cup=cafe.body,containers=[...props,cup]
 doors.chairs=chairs
 const fragile=items.filter(b=>b.parts)
 const withDebris=containers.concat(...fragile.map(b=>b.parts))
 const bodies=()=>fragile.some(b=>b.mode==='broken')?withDebris:containers
 let wrist=grip(walker,nearby,impact),secondary
 const feedback=propFeedback(sound)
 const movingProps=items.filter(b=>b.onMotion)
 const foods=items.filter(b=>b.food||b.drink||b.rattle)
 for(const b of foods)b.sound=sound
 collider(cup)
 cup.strike=(body,speed,p,n)=>home.strikeProp?.(body,speed,p,n)
 cup.begin=()=>{cancel();wrist.begin(cup,false)}
 cup.follow=dt=>{
   const wasPlacing=wrist.placing
   const moving=wrist.move(cup,dt,bodies(),power())
   if(wasPlacing&&cup.mode==='free'){
     cup.toss()
     controls.released?.(cup,false)
   }else if(wasPlacing&&cup.mode==='rest'){
     sound.coffee('put',cup.group.position,'solid',cafe.sips/3)
     cup.sync()
   }
   return moving
 }
 for(const b of fragile)b.play=sound.contact
 const ray=new T.Raycaster(),point=new T.Vector3(),hit=new T.Vector3()
 const direction=new T.Vector3()
 const lights=new Map(props.map(b=>[b,pickupLight(b.group)]))
 const hud=document.querySelector('#interaction'),reticle=document.querySelector('#grip-aim')
 const ui=document.createElement('div')
 ui.id='bottles';ui.hidden=true
 ui.innerHTML=`<button data-action="pickup"><b>E</b><span></span></button>
   <button data-action="throw"><b>F</b> Tirar</button>
   <button data-action="place"><b>E</b> Apoyar</button>
   <button data-action="drop"><b>G</b> Soltar</button>
   <button data-action="inspect" aria-pressed="false"><b>Clic der.</b> Girar</button>
   <div class="grip-help" role="status"></div>
   <label class="reach">Cerca <input type="range" aria-label="Distancia del objeto" min="-30" max="105" value="0"> Lejos</label>
   <button data-action="return"><b>R</b> Devolver</button>`
 const sit=document.createElement('button')
 sit.dataset.action='sit'
 sit.hidden=true
 sit.innerHTML='<b>Q</b><span>Sentarme</span>'
 hud.append(ui,sit)
 const [pick,toss,place,drop,inspect,help,reach,restore]=ui.children
 let held,target,lit,shardDelay=0,charge,warning='',until=0
 const carrying=()=>held||(cafe.state==='held'?cup:null)
 const power=()=>charge&&!charge.spray?T.MathUtils.clamp((performance.now()-charge.start)/950,0,1):0
 function cancel(){
   charge=null;warning='';wrist.cancel();wake()
 }
 function beginCharge(source){
   const b=carrying()
   if(!b||wrist.placing)return false
   if(!charge)charge={source,b,spray:b.hanger&&source==='mouse',start:performance.now()}
   wake()
   return true
 }
 function finishCharge(source){
   if(charge?.source!==source)return false
   const {b,spray}=charge,force=power()
   charge=null
   if(!spray&&b===carrying())release('throw',force)
   return true
 }
 function setInspection(on){
   if(!carrying()||wrist.placing)return false
   wrist.inspecting=on;wake()
   return true
 }
 function rotate(dx,dy){
   if(!carrying()||!wrist.inspecting)return false
   wrist.rotate(dx,dy);wake()
   return true
 }
 function zoom(change){
   if(!carrying()||wrist.placing)return false
   wrist.extension+=change;wake()
   return true
 }
 function warn(text){
   warning=text;until=performance.now()+1900;wake()
 }
 for(const b of props){
   collider(b)
   b.strike=(body,speed,p,n)=>home.strikeProp?.(body,speed,p,n)
   b.surface??=b.name==='Termo'?'metal':b.r>.1?'plastic':'glass'
   b.mounted=home.taps.some(s=>s.tank===b)
 }
 for(const b of withDebris)if(b.floatRatio&&home.laundry){
   b.buoyancy=home.laundry.buoyancy
   home.laundry.floaters.push(b)
 }
 function freeHand(){
   const state=cafe.state
   return state==='empty'||state==='rest'||state==='brew'||state==='loose'||state==='remote'
 }
 // Avoid prompting through a closed door or an upper shelf. Reuse the
 // result while the eye and the object remain close to the tested segment.
 const eye=new T.Vector3(),lastPoint=new T.Vector3()
 let tested,revision,clear
 function visible(b){
   const p=b.group.position
   if(tested===b&&revision===doors.revision&&eye.distanceToSquared(camera.position)<.0036&&
      lastPoint.distanceToSquared(p)<.0036)return clear
   tested=b;revision=doors.revision
   eye.copy(camera.position);lastPoint.copy(p)
   ray.ray.origin.copy(eye)
   ray.ray.direction.subVectors(p,eye).normalize()
   ray.far=eye.distanceTo(p)-b.r
   clear=!firstHit(ray,objects,true)
   return clear
 }
 function seatTarget(b){
   if(walker.seated)return walker.seated
   if(walker.lift||walker.vz||carrying())return
   if(!b)b=controls.seats?.aim(camera,objects,walker.level/25-.4,walker.xrPointer)
   if(!(b?.chair||b?.place)||!['home','rest'].includes(b.mode))return
   if(b.stack&&b.mode==='home'&&chairs.some(o=>o!==b&&o.stack===b.stack&&o.mode==='home'))return
   const {position,quaternion:q}=b.group
   if(Math.abs(position.z-b.h/2-(walker.level/25-.4))>.13||q.x*q.x+q.y*q.y>.004)return
   if(!controls.occupied?.(b))return b
 }
 function toggleSeat(b){
   if(walker.seated)return walker.stand()
   if(!seatTarget(b))return false
   walker.sit(b,b.place??chairs.indexOf(b))
   return true
 }
 function aim(event,contactOnly=false,trace,offHand=false){
   if(held&&!offHand||!freeHand()){
     if(trace)trace.reason='hand-busy'
     return
   }
   // Most frames have no reachable containers. Build the picking ray only
   // when a bottle or dispenser is actually within arm's reach.
   let best,score=Infinity,ready=false
   function prepare(){
     if(ready)return
     camera.updateMatrixWorld()
     aimRay(ray,camera,event)
     ready=true
   }
   for(const b of items){
     if(b.mode==='broken'||b.mode==='held'||!b.group.visible||b.covered?.()||
        home.laundry?.covered(b.group.position)||offHand&&!b.handheld)continue
     const p=b.group.position,d2=p.distanceToSquared(camera.position)
     if(d2>(event?.ray?4.2:2.25)**2||d2<.08**2)continue
     // The contact solver keeps the palm outside glass. Preserve the
     // object it actually touched, including the usual visibility checks.
     if(event?.vessel===b){best=b;score=-2;break}
     prepare()
     const dist=Math.sqrt(d2)
     // A small amount of aim assistance on the neck and the cap, without
     // selecting a neighbouring bottle through the one under the cursor.
     const extra=event?.016:.032
     for(const [z,r,y=0,x=0] of b.shape){
       point.set(x,y,z).applyQuaternion(b.group.quaternion).add(p)
       // Prefer direct palm contact over a distant candidate on the ray.
       // The same visibility and reservation checks apply to both.
       if(event?.ray&&event.position){
         const gap=point.distanceTo(event.position)-r
         if(gap<.035&&gap-1<score){best=b;score=gap-1}
       }
       if(contactOnly)continue
       const d=ray.ray.distanceToPoint(point)
       if(d>r+extra)continue
       // Rows of tumblers and bottles are often closer than the aim assist
       // margin. Prefer a centre hit to grazing the neighbour's rim.
       const row=b.carrier||b.crate||b.neck&&p.z<1.5
       const value=dist-r+Math.max(0,d-r)*6+(row?.19*d/r:d*.35)
       if(value<score){best=b;score=value}
     }
   }
   let seat
   for(const b of offHand?[]:chairs){
     if(b.mode==='stored'||walker.seated?.body===b||b.group.position.distanceToSquared(camera.position)>2.65**2||controls.occupied?.(b))continue
     prepare()
     if(event?.position){
       for(const [z,r,y=0,x=0] of b.shape){
         point.set(x,y,z).applyQuaternion(b.group.quaternion).add(b.group.position)
         const gap=point.distanceTo(event.position)-r
         if(gap<.055&&gap-1<score&&visible(b)){score=gap-1;seat=b}
       }
     }
     if(contactOnly||event?.position)continue
     const distance=chairAim(ray.ray,b,event?.018:.025)
     if(distance<score&&distance<2.25){score=distance;seat=b}
   }
   if(seat){
     if(score<0)return event?.position&&topChair(chairs,seat)!==seat?undefined:seat
     ray.far=score
     if(!firstHit(ray,objects,true))return topChair(chairs,seat)
   }
   if(best?.mug&&score>=0&&cafe.atCup(event,true))return
   if(best){
     const clear=visible(best)
     if(trace)Object.assign(trace,{candidate:best.name,obstructed:!clear,reason:clear?'available':'occluded'})
     return clear?best:undefined
   }
   if(contactOnly||offHand)return
   for(const s of home.taps){
     if(s.tank.mode==='home'&&s.tank.liquid.volume>=serving)continue
     if(camera.position.distanceToSquared(s.tap)>=1.9**2)continue
     prepare()
     if(ray.ray.intersectsBox(s.bounds))return s
   }
 }
 function reset(b){
   if(b===held){cancel();held=null}
   if(b===secondary?.body)secondary=null
   b.carrier?.removeItem(b)
   if(b.stack){stackSlot(chairs,b);b.unstacking=false}
   b.reassemble?.()
   b.group.position.copy(b.home);b.group.quaternion.copy(b.rotation)
   if(b.table)b.group.visible=!b.stowed
   b.mode='home';b.velocity.setScalar(0);b.spin.setScalar(0)
   b.drink?.reset()
   b.roast?.reset()
   b.onReset?.()
   if(b.type==='garden'&&home.party.value){b.mode='stored';b.group.visible=false}
   b.moving=true;b.area=null
   wake()
 }
 function nearestBroken(local){
   let best,score=Infinity
   for(const b of fragile){
     if(b.mode!=='broken')continue
     const impact=camera.position.distanceTo(b.group.position),home=camera.position.distanceTo(b.home)
     if(local&&impact>=3&&home>=2.25)continue
     const distance=Math.min(impact,home)
     if(distance<score){score=distance;best=b}
   }
   return best
 }
 function use(event){
   return !!pickTarget(aim(event))
 }
 function pickTarget(b){
   if(b?.chair&&(walker.seated||controls.occupied?.(b)))return false
   if(!b)return false
   if(b.tank){
     if(controls.reserve&&!controls.reserve(b.tank))return 'consumed'
     if(b.tank.liquid.volume<serving)b.tank.liquid.refill()
     reset(b.tank)
     return true
   }
   return acquire(b)
 }
 function take(b){return !!acquire(b)}
 function acquire(b){
   if(carrying()||!freeHand())return false
   if(controls.reserve && !controls.reserve(b)){
     warn('Objeto ocupado o sincronizando')
     return 'consumed'
   }
   held=b;cancel()
   b.onPick?.()
   b.dragDistance=0
   sound.enable()
   if(b.hanger&&b.mode==='home')sound.contact('pinRattle',b.group.position,.86)
   if(b.chair)sound.contact(b.surface==='metal'?'chairMetal':'chairWood',b.group.position,.18)
   if(b.parts)sound.contact(b.candle?'candleGlass':'jarGlass',b.group.position,.16)
   wrist.begin(b)
   wake()
   return true
 }
 // Independent wrists keep their own grip offsets, even when the first
 // hand lets go before the second. Use the normal release/throw path for both.
 function takeSecond(hand,contactOnly,trace){
   if(!held?.handheld||secondary||wrist.placing||hand===walker.xrGrip)return
   const body=aim(hand,contactOnly,trace,true)
   if(!body||controls.reserve&&!controls.reserve(body))return
   const view=Object.create(walker)
   view.xrGrip=hand
   secondary={body,hand,wrist:grip(view,nearby,impact),feedback:propFeedback(sound),view}
   body.onPick?.()
   secondary.wrist.begin(body)
   wake()
   return body
 }
 function releaseHand(second,moving){
   const keep=secondary
   if(!keep)return
   const primary={body:held,hand:walker.xrGrip,wrist}
   const drop=second?keep:primary,stay=second?primary:keep
   secondary=null
   held=drop.body;wrist=drop.wrist;walker.xrGrip=drop.hand
   release('release',0,moving?drop.hand:null)
   // setDown can take several frames, but retaining the idle wrist would
   // reserve a third object. Finish a gentle drop under gravity instead.
   if(held){held.mode='free';held.quiet=0;controls.released?.(held,false)}
   held=stay.body;walker.xrGrip=stay.hand
   if(second)wrist=stay.wrist
   else{
     wrist=grip(walker,nearby,impact)
     wrist.begin(held,false,true)
   }
 }
 function release(action,force=0,motion){
   const b=carrying()
   if(action==='return'&&!b){
     const broken=nearestBroken(false)
     if(broken&&controls.repair)return controls.repair(broken)
     if(broken){reset(broken);return true}
   }
   if(!b)return false
   if(b===cup&&action==='drop')return false
   if(wrist.placing&&action==='interact')return true
   cancel()
   if(b===cup&&action==='return')return cafe.act('return')
   if(['interact','place','release','drop'].includes(action)&&(!motion||motion.velocity.length()<1.65)){
     const cursor=action==='interact'||action==='place'
     if(cursor)aimRay(ray,camera,walker.xrPointer)
     const aim=cursor?ray.ray:null
     const distance=r=>aim?aim.distanceSqToPoint(r.group.position):r.group.position.distanceToSquared(b.group.position)
     if(home.putAway?.(b,aim,camera.position)||b.handheld&&home.racks
       ?.filter(r=>!r.covered?.()&&r.group.position.distanceToSquared(camera.position)<3.8)
       .sort((a,c)=>distance(a)-distance(c)).some(r=>r.store(b,aim))){
       held=null
       sound.contact('switch',b.group.position,.26)
       wake()
       return true
     }
   }
   if((b.hanger||b.mounted)&&['interact','place','release','drop'].includes(action)){
     const radius=b.hanger?.29:.34
     const near=b.group.position.distanceTo(b.home)<radius
     const aim=action==='interact'||action==='place'
     if(aim)aimRay(ray,camera,walker.xrPointer)
     const distance=camera.position.distanceTo(b.home)
     if((near||aim&&ray.ray.distanceToPoint(b.home)<.19)&&distance<1.85&&(!motion||motion.velocity.length()<1.65)){
       // The floor mask includes the dispenser itself. Check the slot in 3D.
       ray.set(camera.position,direction.subVectors(b.home,camera.position).normalize())
       ray.far=Math.max(0,distance-b.r)
       if(!firstHit(ray,objects,true)){
         reset(b)
         sound.contact(b.hanger?'pinRattle':'chairWood',b.home,.54)
         walker.xrGrip?.pulse?.(.41,32)
         return true
       }
     }
   }
   if(b===cup&&action==='interact'){
     if(cafe.act('fill',walker.xrPointer)||cafe.act('interact'))return true
   }else if(!b.chair&&(action==='place'||action==='interact')){
     const placed=wrist.place(b,bodies(),objects)
     if(placed)return true
     if(placed===false||action==='place'){
       warn('Apuntá a una superficie plana y libre')
       return true
     }
   }
   if(action==='return'||b.unstacking){reset(b);return true}
   if(action==='release'&&motion&&wrist.setDown(b,bodies(),motion)){
     // The same wrist solver settles cup and contents over the last few cm.
     return true
   }
   // Keep the launch on this side of thin walls, even when standing flush
   // against a door, and aim slightly inward toward the centre of the view.
   const p=b.group.position
   direction.subVectors(p,camera.position)
   ray.far=direction.length()+b.r
   ray.set(camera.position,direction.normalize())
   const first=firstHit(ray,objects)
   if(!b.chair&&first&&first.distance<ray.far)
     ray.ray.at(Math.max(.05,first.distance-b.r-.01),p)
   b.mode='free';b.quiet=0
   if(b.chair&&!(action==='release'&&motion)){
     b.velocity.z=0
     b.velocity.clampLength(0,action==='drop'?1.7:.38)
     b.spin.clampLength(0,.45)
   }else if(!b.chair){b.velocity.setScalar(0);b.spin.setScalar(0)}
   if(action==='release'&&motion){
     const max=b.chair?1.9:Math.min(10,throwSpeed(b,1))
     // A chair's centre of mass does not travel at the hand's speed.
     if(!b.chair)b.velocity.copy(motion.velocity)
     if(!b.chair&&motion.position){
       direction.subVectors(p,motion.position).clampLength(0,.16)
       b.velocity.add(hit.crossVectors(motion.spin,direction))
     }
     b.velocity.clampLength(0,max)
     if(b.chair)b.spin.clampLength(0,1.4)
     else b.spin.copy(motion.spin).clampLength(0,22)
     if(b.velocity.lengthSq()<.13**2)b.velocity.setScalar(0)
     if(b.spin.lengthSq()<.55**2)b.spin.setScalar(0)
   }else if(action==='throw'){
     if(walker.xrPointer)walker.xrPointer.ray.at(2.6,hit)
     else hit.copy(camera.position).addScaledVector(camera.getWorldDirection(direction),2.6)
     b.velocity.subVectors(hit,p).setLength(throwSpeed(b,force))
     b.velocity.z+=.8+.76*force
     b.spin.set(-1,.24,.27).applyQuaternion(camera.quaternion).multiplyScalar((b.chair?1.55:b.r>.1?4.7:9)*(.75+force))
   }
   if(b===cup)cup.toss()
   held=null
   controls.released?.(b,action==='throw'||action==='release'&&b.velocity.lengthSq()>1)
   wake()
   return true
 }
 reach.firstElementChild.oninput=e=>{wrist.extension=+e.target.value/100;wake()}
 function impact(b,speed){
   if(import.meta.env?.MODE==='director')walker.onDirectorImpact?.(b,speed)
   if(b.chair){
     sound.contact(b.surface==='metal'?'chairMetal':'chairWood',b.group.position,Math.min(1,speed*.27))
     return
   }
   if(b.fragment){
     if(shardDelay<=0&&b.surface!=='fabric'){
       const tone=b.surface==='metal'?'jarMetal':b.surface==='wood'?'candleLid':b.surface==='wax'?'wax':'shard'
       sound.contact(tone,b.group.position,Math.min(.38,speed*.09))
       shardDelay=.06
     }
   }else sound.coffee('impact',b.group.position,b.surface,b===cup?cafe.sips/3:b.drink?.level??0,speed,b===cup||b.mug)
 }
 function update(dt,active,modal,sample){
   let changing=controls.flights?.update()||false
   shardDelay-=dt
   if(modal&&charge)cancel()
   const list=bodies()
   feedback(carrying(),walker,dt)
   if(secondary){
     secondary.feedback(secondary.body,secondary.view,dt)
     changing=secondary.wrist.move(secondary.body,dt,list)||changing
   }
   for(const b of movingProps)if(!b.crate&&b.onMotion(dt,b,b===secondary?.body?secondary.view:walker))changing=true
   if(held){
     const placing=wrist.placing
     changing=wrist.move(held,dt,list,power())||changing
     if(held.chair&&held.group.position.z-held.h/2<walker.level*.04-.33){
       const speed=Math.hypot(held.velocity.x,held.velocity.y)
       held.dragDistance+=dt*speed
       if(held.dragDistance>.24){
         const tone=held.type==='office'?'caster':held.surface==='metal'?'chairScrape':'chairSlide'
         sound.contact(tone,held.group.position,Math.min(.35,speed*.16))
         held.dragDistance=0
       }
     }
     if(held.mode==='free'){
       const falling=held
       held=null;cancel()
       controls.released?.(falling,false)
     }else if(held.mode==='rest'){
       if(held.candle)sound.contact('candleGlass',held.group.position,.13)
       else if(held.rattle==='coffeeBeans')sound.contact('bagSet',held.group.position,.43)
       else if(held.mug)sound.coffee('put',held.group.position,'solid',held.drink.level)
       else sound.coffee('impact',held.group.position,held.surface)
       held.moving=true;held=null;cancel()
     }else if(placing&&!wrist.placing)warn('No hay paso libre para apoyarlo')
   }
   for(const rack of home.racks??[])rack.onMotion()
   let budget=2-Number(!!held?.liquid?.settle)-Number(!!secondary?.body.liquid?.settle)
   for(const b of list){
     const flying=b.mode==='free'&&!controls.flights?.active(b)
     if(flying){
       // Debris is local decoration and cannot move a shared prop twice.
       advance(b,dt,nearby,b.fragment&&controls.flights?[]:list,impact)
       if(b===cup)cup.sync()
       else if(b.group.position.z< -2){
         if(b.fragment){b.group.visible=false;b.mode='stored'}
         else reset(b)
       }
     }
     const moving=(b===held||b===secondary?.body)&&changing
     if(flying||moving||b.moving||b.draw||b.pump){
       if(b.liquid?.settle&&b!==held&&b!==secondary?.body&&budget--<=0){
         b.liquid.settle(b.group.quaternion,b.draw,b.mode!=='free'&&!b.carrier)
         b.moving=false
       }else b.moving=b.liquid?.update(dt,b.group.quaternion,b.velocity,b.pump,b.draw)
       b.draw=0
       changing=true
     }
   }
   if(walker.seated){
     const {body,origin,turn}=walker.seated
     if(!['home','rest'].includes(body.mode)||!body.group.position.equals(origin)||
         !body.group.quaternion.equals(turn)||controls.occupied?.(body,true))walker.stand()
   }
   target=modal?null:aim(walker.xrPointer)
   sit.hidden=modal||!active||!seatTarget(target)
   if(!sit.hidden){
     const label=walker.seated?'Levantarme':'Sentarme'
     if(sit.lastChild.textContent!==label)sit.lastChild.textContent=label
   }
   if(sample)sample.pickup=target
   const next=active&&!modal&&!held?(target?lights.get(target):cafe.pickup):null
   if(lit!==next){
     if(lit)lit.value=0
     lit=next
     if(lit)lit.value=1
     hud.classList.toggle('pickup',!!lit)
     changing=true
   }
   const repair=!modal&&!held&&!target&&freeHand()&&(!controls.canRepair||controls.canRepair())&&nearestBroken(true)
   const current=carrying()
   if(charge&&charge.b!==current)cancel()
   if(warning&&performance.now()>until)warning=''
   ui.toggleAttribute('hidden',modal||!current&&!target&&!repair)
   reticle.toggleAttribute('hidden',modal||!active)
   reticle.classList.toggle('charging',!!charge&&!charge.spray)
   hud.classList.toggle('charging',active&&!!charge&&!charge.spray)
   const amount=power()
   reticle.classList.toggle('full',amount===1)
   if(charge)reticle.style.setProperty('--power',amount*360+'deg')
   changing=changing||!!charge||!!warning
   if(!ui.hidden){
     ui.classList.toggle('repair',!!repair)
     ui.classList.toggle('carrying',!!current)
     ui.classList.toggle('cup',current===cup)
     pick.toggleAttribute('hidden',!target)
     toss.toggleAttribute('hidden',!current)
     inspect.toggleAttribute('hidden',!current)
     help.toggleAttribute('hidden',!current)
     const contextual=active&&document.pointerLockElement!==null
     place.toggleAttribute('hidden',!held)
     const placeText=held?.chair?' Soltar':contextual?' Apoyar o soltar':' Apoyar'
     if(place.lastChild.textContent!==placeText)place.lastChild.textContent=placeText
     drop.toggleAttribute('hidden',!held||held.chair===true)
     restore.toggleAttribute('hidden',!current&&!repair)
     reach.toggleAttribute('hidden',!current||!wrist.inspecting)
     if(current){
       const label=contextual&&!current.hanger?'Mantené clic':current===cup?'Clic':'F'
       if(toss.firstChild.textContent!==label)toss.firstChild.textContent=label
       if(inspect.getAttribute('aria-pressed')!==String(wrist.inspecting)){
         inspect.setAttribute('aria-pressed',String(wrist.inspecting))
         inspect.lastChild.textContent=wrist.inspecting?' Listo':' Girar'
       }
       if(wrist.inspecting)reach.firstElementChild.value=Math.round(wrist.extension*100)
       const hint=warning||(wrist.placing?'Apoyando…':
         current.hanger&&contextual?'Mantené clic para descargar polvo':
         current.unstacking?'Retrocedé para sacar la silla':
         contextual&&wrist.inspecting?'Mové para girar · Rueda para acercar':
         current.chair?'Mirá hacia arriba para levantar la silla':'')
       if(help.textContent!==hint)help.textContent=hint
       help.classList.toggle('notice',!!warning||wrist.placing)
     }
     const action=repair?' Reponer '+repair.name.toLowerCase():' Devolver'
     if(restore.lastChild.textContent!==action)restore.lastChild.textContent=action
     if(target){
       const label=target.tank?(target.tank.liquid.volume<serving?'Cambiar bidón':'Reponer bidón'):
         target.stack&&target.mode==='home'&&target.tier?'Sacar silla de arriba':'Agarrar '+target.name.toLowerCase()
       if(pick.lastChild.textContent!==label)pick.lastChild.textContent=label
     }
   }
   return changing
 }
 function transfer(hand){
   const b=carrying()
   if(!b||b.equipped||b.unstacking)return false
   for(const [z,r,y=0,x=0] of b.shape){
     point.set(x,y,z).applyQuaternion(b.group.quaternion).add(b.group.position)
     if(point.distanceTo(hand.position)>r+.09)continue
     // Keep the lease and body alive across the hand-off.
     hand.resetMotion()
     walker.xrGrip=hand
     wrist.begin(b,false,true)
     return true
   }
   return false
 }
 const controls={transfer,takeSecond,releaseHand,items,chairs,update,use,aim,pickTarget,release,beginCharge,finishCharge,cancel,setInspection,rotate,zoom,
   nearby,impact,containers,seatTarget,toggleSeat,buttons:{sit,pick,toss,place,inspect,drop,restore},
   get spraying(){return charge?.spray&&charge.b===held},
   get chargeSource(){return charge?.source},
   reset,take,disown(){held=null;cancel()},
   get carrying(){return carrying()},get inspecting(){return wrist.inspecting},
   get held(){return held},get focused(){return !!(target||held)}}
 return controls
}
