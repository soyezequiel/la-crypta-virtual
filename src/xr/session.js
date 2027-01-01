import {tracking,trackedHand,handObstacles} from './tracking.js'
import {benchmark} from './benchmark.js'
import {panel} from './panel.js'
import {markers} from './markers.js'
import {poolCue} from './cue.js'
import {locomotion} from './locomotion.js'
import {requestRate,configureFoveation} from './performance.js'
import {useKitchenHand} from '../kitchen-actions.js'
import './style.css'

// The headset owns the swapchain. A projection layer supplies the current
// texture per view, while older runtimes expose a complete framebuffer.
function createDisplay(session,gl,camera){
  const clip={depthNear:camera.near,depthFar:camera.far}
  const scale=1
  if(globalThis.XRWebGLBinding?.prototype.createProjectionLayer){
    try{
      const binding=new XRWebGLBinding(session,gl)
      const layer=binding.createProjectionLayer({textureType:'texture',colorFormat:gl.RGBA8,
        depthFormat:gl.DEPTH_COMPONENT24,scaleFactor:scale})
      const foveation=configureFoveation(layer)
      session.updateRenderState({...clip,layers:[layer]})
      const framebuffer=gl.createFramebuffer()
      if(!framebuffer)throw Error('No se pudo crear la superficie de VR')
      return {
        framebuffer,foveation,
        view(view){return binding.getViewSubImage(layer,view)},
        dispose(){gl.deleteFramebuffer(framebuffer)}
      }
    }catch(error){
      if(gl.isContextLost())throw error
      console.warn('Usando la capa WebGL de compatibilidad',error)
    }
  }
  const layer=new XRWebGLLayer(session,gl,{
    alpha:true,antialias:false,depth:true,stencil:false,framebufferScaleFactor:scale
  })
  session.updateRenderState({...clip,baseLayer:layer})
  return {
    // Keep the runtime's peripheral quality on the legacy WebGL layer.
    foveation:layer.fixedFoveation??null,
    get framebuffer(){return layer.framebuffer},
    view(view){return {viewport:layer.getViewport(view)}},
    dispose(){}
  }
}

export async function offerVR(game,scene,draw,switchLoop){
  if(!await navigator.xr.isSessionSupported('immersive-vr'))return
  const {state,sound,renderer,camera}=game
  const button=document.createElement('button')
  button.id='enter-vr'
  const entryLabel=import.meta.env.MODE==='director'?'Entrar en VR · Director local':'Entrar en VR'
  button.textContent=entryLabel
  button.type='button'
  document.body.append(button)
  let current
  button.onclick=async()=>{
    if(current||button.disabled)return
    button.disabled=true
    button.textContent='Conectando visor…'
    let session,controller,display,request,hiddenTimer,ending=false
    // The flat browser tab and the immersive display have independent focus.
    const visible=()=>session.visibilityState==='visible'
    function background(){
      if(current!==session||ending)return
      try{draw(performance.now())}catch(error){fail(error)}
    }
    function visibility(){
      clearInterval(hiddenTimer)
      if(request!==undefined)session.cancelAnimationFrame(request)
      request=undefined
      if(ending)return
      if(visible()){
        request=session.requestAnimationFrame(frame)
      }else{
        // A system panel can leave the session visible-blurred. Yield the
        // GPU to the compositor and keep just the simulation and audio.
        controller.suspend()
        hiddenTimer=setInterval(background,80)
      }
    }
    function finish(){
      if(current!==session)return
      current=null
      clearInterval(hiddenTimer)
      session.removeEventListener('visibilitychange',visibility)
      if(request!==undefined)session.cancelAnimationFrame(request)
      controller?.dispose()
      display?.dispose()
      if(state.immersive)state.endVR()
      if(controller)switchLoop(null)
      button.disabled=false
      button.hidden=false
      button.textContent=entryLabel
    }
    function end(){
      if(ending)return
      ending=true
      session.end().catch(finish)
    }
    function fail(error){
      if(error.name!=='NotAllowedError')console.error('WebXR',error)
      if(session&&current===session){end();finish()}
      button.disabled=false
      button.textContent=error.name==='NotAllowedError'?'Permitir VR y reintentar':'Reintentar VR'
      button.title=error.message
    }
    function frame(now,xrFrame){
      request=undefined
      if(current!==session||ending||!visible())return
      try{
        const pose=xrFrame.getViewerPose(space)
        if(pose?.views.length){
          controller.pose=pose
          draw(now,xrFrame)
        }else{
          controller.suspend()
          draw(now)
        }
        if(!ending&&visible()&&request===undefined)request=session.requestAnimationFrame(frame)
      }catch(error){fail(error)}
    }
    let space
    try{
      const pending=navigator.xr.requestSession('immersive-vr',{
        requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','layers']
      })
      sound.enable()
      session=current=await pending
      session.addEventListener('end',finish,{once:true})
      const gl=renderer.getContext()
      if(!gl.getContextAttributes().xrCompatible)await gl.makeXRCompatible()
      if(current!==session)return
      space=await session.requestReferenceSpace('local-floor')
      if(current!==session)return
      display=createDisplay(session,gl,camera)
      void requestRate(session,new URLSearchParams(location.search).get('xrHz')==='90'?90:72)
      state.beginVR({end,join:()=>controller.join(),get visible(){return !ending&&visible()}})
      controller=createController(game,scene,session,space,display,end)
      switchLoop(controller)
      session.addEventListener('visibilitychange',visibility)
      visibility()
      button.hidden=true
    }catch(error){fail(error)}
  }
}

function createController(game,scene,session,space,display,end){
  const {walker,camera,viewer,state,bottles,play,doors}=game
  const controls=state.interactions
  const original={fov:camera.fov,aspect:camera.aspect,bodycam:walker.bodycam}
  walker.bodycam=false
  camera.fov=121
  camera.aspect=1.14
  camera.updateProjectionMatrix()
  const stereo=viewer.stereo(display,session)
  game.xrMetrics=stereo.metrics
  const head=tracking(game),obstacles=handObstacles(game)
  const left=trackedHand(scene,'left',game),right=trackedHand(scene,'right',game)
  const pens=markers(game,scene)
  const cue=poolCue(game,scene)
  const travel=locomotion(game,scene)
  const sleeves={kind:'xr',leftUp:left.palmUp,rightUp:right.palmUp}
  const tour=benchmark(game,head,stereo.metrics)
  const ui=panel(game,tour)
  if(import.meta.env.MODE==='director')state.director.attach(ui.overlay)
  const events=new AbortController()
  const options={signal:events.signal}
  let active=right,holding,pressed=new Set(),pinchStart,turnReady=true,powerReady=true
  let choosingSeat=false
  let leftSource,rightSource,focused=true
  const queue=[]
  // Some controller profiles report the trigger through both WebXR
  // select events and xr-standard button 0. Share one edge per press.
  const analogTriggers=new Set()
  const sourceHand=source=>source.handedness==='left'?left:right
  function dropLeaf(hand,moving){
    doors.releaseGrip(moving,hand)
    const next=doors.drag?.pointer
    holding=next?{hand:next,source:next.source,button:pressed.has(next.source)?'grip':'trigger'}:null
  }
  function releaseHand(second,moving=false){
    const other=holding.secondary
    bottles.releaseHand(second,moving)
    if(second)delete holding.secondary
    else holding=other
  }
  function dropRod(source,button){
    if(!holding?.tool?.rod)return false
    const other=holding.otherRod
    const grip=holding.source===source?holding:other?.source===source?other:null
    if(!grip||button&&grip.button!==button)return false
    grip.tool.release()
    if(grip===holding)holding=other??null
    else delete holding.otherRod
    return true
  }
  function release(moving=false){
    if(!holding)return
    holding.otherRod?.tool.release()
    if(holding.secondary)releaseHand(true,moving)
    holding.tool?.release(moving)
    if(doors.secondDrag)doors.releaseGrip(moving,doors.secondDrag.pointer)
    if(doors.drag)doors.releaseGrip(moving)
    if(holding.body?.cup&&game.cafe.state==='sip')game.cafe.body.accept()
    // Equipped tools stay attached until explicitly put away.
    if(holding.body&&holding.body===bottles.carrying&&!holding.body.equipped)
      bottles.release('release',0,moving?holding.hand:null)
    holding=null
  }
  function releaseButton({source,button}){
    if(dropRod(source,button))return
    if(source&&doors.dragFor(sourceHand(source))){
      if(!pressed.has(source)&&!analogTriggers.has(source))dropLeaf(sourceHand(source),true)
      return
    }
    if(holding?.secondary?.source===source&&holding.secondary.button===button){
      releaseHand(true,true)
      return
    }
    if(holding?.source===source&&holding.button===button){
      // A lever stays in this hand until both controls are up.
      if(doors.drag&&pressed.has(source))holding.button='grip'
      else if(doors.drag&&analogTriggers.has(source))holding.button='trigger'
      else if(holding.secondary)releaseHand(false,true)
      else release(true)
    }
  }
  function directorGrips(director){
    // Releases must reach the owning hand even while the recorder or the
    // Director menu consumes other input. Resolve hand-offs before releases.
    if(!ui.open&&director.canGrab){
      for(const item of queue){
        if(item.intent!=='pickup')continue
        const hand=sourceHand(item.source)
        if(hand.source===item.source)execute('pickup',hand)
      }
    }
    for(const item of queue)if(item.intent==='release')releaseButton(item)
  }
  function suspend(){
    if(import.meta.env.MODE==='director')state.director.suspend()
    tour.stop()
    stereo.metrics.pause()
    release()
    travel.cancel()
    left.resetMotion();right.resetMotion()
    queue.length=0
    pressed.clear()
    analogTriggers.clear()
    pinchStart=undefined
    walker.stop()
    controls.xr('cancel')
    walker.xrGrip=walker.xrPointer=walker.xrPose=walker.xrLocal=null
    play.guide()
    head.recenter()
    focused=false
  }
  function toggle(){
    choosingSeat=false
    if(holding?.tool)release()
    travel.cancel()
    ui.toggle()
    walker.stick.set(0,0)
    controls.xr('cancel')
    play.guide()
  }
  function join(){
    if(doors.drag)release()
    if(!ui.open)toggle()
    ui.join()
  }
  function select(event){
    if(session.visibilityState!=='visible'||!state.active)return
    const source=event.inputSource
    if(source.hand&&source.handedness==='left'&&rightSource){
      if(event.type==='selectstart')pinchStart=performance.now()
      else if(pinchStart!==undefined){
        if(performance.now()-pinchStart<330)queue.push('menu')
        pinchStart=undefined
      }
    }else if(!source.hand&&analogTriggers.has(source)){
      // Release will be sampled from the same gamepad as the press.
      return
    }else if(event.type==='selectstart'){
      active=sourceHand(source)
      queue.push({intent:'interact',source})
    }else queue.push({intent:'release',source,button:'trigger'})
  }
  session.addEventListener('selectstart',select,options)
  session.addEventListener('selectend',select,options)
  session.addEventListener('inputsourceschange',event=>{
    for(const source of event.removed){
      analogTriggers.delete(source)
      if(holding?.tool?.rod)dropRod(source)
      else if(doors.dragFor(sourceHand(source)))dropLeaf(sourceHand(source),false)
      else if(holding?.secondary?.source===source)releaseHand(true)
      else if(holding?.source===source)holding.secondary?releaseHand(false):release()
      if(source===leftSource)pinchStart=undefined
      if(source===leftSource||source===rightSource){
        controls.xr('cancel')
        pressed.delete(source)
      }
    }
  },options)
  space.addEventListener('reset',head.recenter,options)
  const axis=value=>Math.sign(value||0)*Math.max(0,(Math.abs(value||0)-.16)/.84)
  function buttons(){
    const l=leftSource?.gamepad,r=rightSource?.gamepad
    const next=new Set()
    function button(pad,index,intent){
      if(!pad?.buttons[index]?.pressed)return
      next.add(intent)
      if(!pressed.has(intent)&&focused)queue.push(intent)
    }
    button(r,5,'menu')
    if(import.meta.env.MODE==='director')button(l,5,'gameMenu')
    // The Director uses X to both open and close its menu.
    if(!ui.open||import.meta.env.MODE==='director'&&state.director.active)button(l,4,'sit')
    if(!ui.open){
      if(import.meta.env.MODE!=='director')button(l,5,'mic')
      button(r,4,'jump')
      button(r,3,'crouch')
    }
    for(const source of [leftSource,rightSource]){
      if(!source||source.hand)continue
      const trigger=source.gamepad?.buttons[0]
      const down=analogTriggers.has(source)
      if(trigger?.pressed||trigger?.value>(down?.28:.62)){
        if(!down&&focused&&!queue.some(e=>e.source===source&&e.intent==='interact')){
          active=sourceHand(source)
          queue.push({intent:'interact',source})
        }
        analogTriggers.add(source)
      }else if(down){
        analogTriggers.delete(source)
        queue.push({intent:'release',source,button:'trigger'})
      }
      const grip=source.gamepad?.buttons[1]
      if(grip?.pressed||grip?.value>(pressed.has(source)?.28:.62)){
        next.add(source)
        if(!ui.open&&!pressed.has(source)&&focused)queue.push({intent:'pickup',source})
      }else if(pressed.has(source))queue.push({intent:'release',source,button:'grip'})
    }
    pressed=next
    const walk=pinchStart!==undefined&&performance.now()-pinchStart>=330&&leftSource?.hand
    const forward=walk ? .78 : -axis(l?.axes[3])
    if(tour.active){walker.stick.set(0,0);return 0}
    if(ui.open)walker.stick.set(0,0)
    else walker.stick.set(axis(l?.axes[2]),forward)
    if(!ui.open&&l?.buttons[3]?.pressed)walker.keys.add('ShiftLeft')
    else walker.keys.delete('ShiftLeft')
    const x=r?.axes[2]||0,y=r?.axes[3]||0
    if(Math.abs(x)<.3)turnReady=true
    if(Math.abs(y)<.3)powerReady=true
    const mode=ui.turnMode
    if(import.meta.env.MODE==='director'&&state.director.active){
      walker.stick.set(0,0)
      travel.cancel()
      return 0
    }
    const dt=travel.update(right,y,!game.table.aim?.shot&&!ui.open&&!doors.drag&&!holding&&!bottles.carrying&&!walker.seated)
    if(travel.jumped)game.sound.teleport(camera.position)
    if(ui.open||doors.drag||travel.aiming||mode===2)return 0
    if(mode===1)return axis(x)*dt*1.65
    if(Math.abs(x)>.7&&turnReady&&Math.abs(x)>Math.abs(y)){
      turnReady=false
      return Math.sign(x)*Math.PI/6
    }
    if(Math.abs(y)>.65&&powerReady){
      powerReady=false
      queue.push(y<0?'stronger':'weaker')
    }
    return 0
  }
  function press(hand){
    if(!hand.visible||ui.open||choosingSeat){hand.contact=false;return}
    if(game.house.press?.(hand,!!(holding||bottles.carrying))||game.ideas?.touchXR(hand)){hand.contact=true;return}
    if(holding||bottles.carrying){hand.contact=true;return}
    if(pressed.has(hand.source)&&bottles.aim(hand,true)){hand.contact=false;return}
    const margin=hand.contact?.035:0
    const pen=pens.button(hand,true)
    if(pen){
      if(!hand.contact){pens.use(pen);hand.pulse(.36,24)}
      hand.contact=true
      return
    }
    const row=game.pay.press(hand,margin)
    const key=game.pc.touch(hand.indexTip,margin)
    if(row!==undefined||key){
      if(!hand.contact){
        if(key)game.pc.toggle()
        else game.pay.select(row)
        hand.pulse(.4,35)
      }
      hand.contact=true
      return
    }
    const target=play.touch(hand.indexTip,margin)
    if(target&&!hand.contact&&controls.xr('press',hand))hand.pulse(.48,45)
    hand.contact=!!target
  }
  function execute(intent,pointer){
    if(import.meta.env.MODE==='director'&&intent==='gameMenu')intent='menu'
    if(intent==='menu'){
      if(doors.drag)release()
      toggle()
      return
    }
    if(ui.open){
      if(intent!=='interact')return
      intent=ui.select()
      pointer?.pulse(.26,28)
      if(!intent)return
      if(typeof intent==='number'){
        if(bottles.carrying||!state.xrGo(intent))return
        toggle()
        head.recenter()
        return
      }
      toggle()
      if(import.meta.env.MODE==='director'&&state.director.command(intent,head)){
        if(['director:tools','director:more','director:main'].includes(intent))toggle()
        return
      }
      if(intent==='benchmark'){
        game.ideas?.closeXR()
        if(!tour.start(performance.now()))ui.results()
        return
      }
      if(intent==='close')return
      if(intent==='sit'&&!walker.seated){choosingSeat=true;return}
    }
    if(choosingSeat&&intent==='interact'){intent='sit';choosingSeat=false}
    if(intent==='exit')return end()
    if(intent==='center'){left.resetMotion();right.resetMotion();return head.recenter()}
    if(intent==='jump')return walker.jump()
    if(intent==='crouch'){walker.crouchLocked=!walker.crouchLocked;return}
    if(intent==='mic'){
      if(game.multiplayer?.identity)state.microphone.toggleMute()
      else join()
      return
    }
    if(intent==='stronger'||intent==='weaker'){
      play.adjustPower(intent==='stronger'?1:-1,pointer)
      return
    }
    const grab=intent==='interact'||intent==='pickup'
    let trace
    if(grab){
      const lateral=intent==='pickup'
      const directing=import.meta.env.MODE==='director'&&state.director.active
      trace=stereo.metrics.lastGrab={hand:pointer?.side,button:lateral?'grip':'trigger',candidate:null,
        obstructed:false,reserved:null,reason:'no-target'}
      if(!pointer?.visible){trace.reason='tracking-lost';return}
      if(!directing&&game.ideas?.screenXR){
        if(lateral&&!holding&&!bottles.carrying){
          const tool=game.ideas.grabXR(pointer)
          if(tool){
            holding={hand:pointer,source:pointer.source,tool,button:'grip'}
            pointer.pulse(.32,24)
            return
          }
        }
        if(!lateral&&game.ideas.actXR(pointer))return
        if(holding?.tool?.tablet)return
      }
      if(!bottles.carrying&&(!holding||holding.tool?.rod)){
        if(holding?.hand===pointer||holding?.otherRod)return
        const tool=play.grabRod(pointer)
        if(tool){
          const grip={hand:pointer,source:pointer.source,tool,button:lateral?'grip':'trigger'}
          if(holding)holding.otherRod=grip
          else holding=grip
          trace.reason='rod'
          pointer.pulse(.3,24)
          return
        }
      }
      if(holding){
        if(!lateral&&holding.body?.hanger&&holding.hand===pointer&&holding.button==='grip'){
          pointer.pulse(.28,35)
          return
        }
        if(doors.drag&&doors.grasp(camera,pointer)){
          pointer.pulse(.4,32)
          trace.reason='second-leaf'
          return
        }
        const b=holding.body
        trace.candidate=b?.name
        trace.reason='hand-busy'
        if(holding.secondary)return
        function second(contactOnly){
          if(pointer===holding.hand||!b?.handheld)return false
          const body=bottles.takeSecond(pointer,contactOnly,trace)
          if(!body)return false
          holding.secondary={hand:pointer,source:pointer.source,body,button:lateral?'grip':'trigger'}
          trace.candidate=body.name;trace.reserved=true;trace.reason='second-hand'
          pointer.pulse(.48,42)
          return true
        }
        if(!directing&&useKitchenHand(game.house,holding,pointer,true)){
          trace.reason='fixture';pointer.pulse(.33,35);return
        }
        if(second(true))return
        if(b&&pointer!==holding.hand&&b===bottles.carrying&&bottles.transfer(pointer)){
          trace.reason='transfer'
          holding={hand:pointer,source:pointer.source,body:b,button:intent==='pickup'?'grip':'trigger'}
          walker.xrGrip=pointer
          if(!directing)active=pointer
          pointer.pulse(.48,42)
          return
        }
        if(second(false))return
        if(!lateral&&useKitchenHand(game.house,holding,pointer,false)){
          trace.reason='fixture';pointer.pulse(.33,35);return
        }
        if(intent==='interact'&&holding.body?.cup&&game.cafe.act('fill',pointer))holding=null
        return
      }
      // The drawing ray stays on the trigger hand when the other hand grabs.
      if(!directing)active=walker.xrPointer=pointer
      walker.xrGrip=pointer
      if(!directing&&pointer.contact){trace.reason='touch';return}
      const key=!directing&&pens.button(pointer,false)
      if(key&&!bottles.carrying){pens.use(key);trace.reason='marker-button';return}
      const touched=!bottles.carrying&&bottles.aim(pointer,true,trace)
      if(touched){
        trace.candidate=touched.name
        const picked=bottles.pickTarget(touched)
        trace.reserved=!!bottles.carrying
        trace.reason=trace.reserved?'held':picked==='consumed'?'reserved':'unavailable'
        if(picked&&bottles.carrying){
          holding={hand:pointer,source:pointer.source,body:bottles.carrying,button:lateral?'grip':'trigger'}
          pointer.pulse(.38,32)
        }
        return
      }
      if(!bottles.carrying){
        const tool=walker.street?.actions?.grab(pointer)||game.house.grab?.(pointer)||pens.grab(pointer,lateral)||
          (lateral&&game.table.grabBall?.(pointer))||cue.grab(pointer,pointer===left?right:left,lateral)||(lateral&&game.asados.grab(pointer))||
          (lateral&&game.plan.grabSofa?.(pointer,pointer===left?right:left,()=>pressed))
        if(tool){
          trace.reason='tool'
          holding={hand:pointer,source:pointer.source,tool,button:lateral?'grip':'trigger'}
          pointer.pulse(.4,32)
          return
        }
        const fixture=!directing&&lateral&&game.house.target(pointer,true)
        if(fixture){game.house.use(fixture);trace.reason='fixture';pointer.pulse(.33,35);return}
      }
      if(!bottles.carrying){
        const target=bottles.aim(pointer,false,trace)
        if(directing&&target?.tank)return // Dispenser refill is not a grab.
      }
    }
    if(controls.xr(intent,pointer)){
      if(trace){
        const target=bottles.carrying??doors.dragFor(pointer)?.door
        if(target){trace.candidate=target.name||target.label;trace.reserved=true;trace.reason='held'}
        else if(trace.reason==='available'){trace.reason='reserved';trace.reserved=false}
        else trace.reason='action'
      }
      if(grab&&(doors.drag||bottles.carrying)){
        holding={hand:pointer,source:pointer.source,body:bottles.carrying,button:intent==='pickup'?'grip':'trigger'}
      }
      pointer?.pulse(.34,36)
    }
  }
  return {
    suspend,join,metrics:stereo.metrics,
    move(){
      leftSource=rightSource=null
      for(const source of session.inputSources){
        if(source.handedness==='left')leftSource=source
        else if(source.handedness==='right')rightSource=source
      }
      const ready=session.visibilityState==='visible'
      if(!ready&&focused)suspend()
      const turn=ready?buttons():0
      if(Math.abs(turn)>.15||travel.jumped){left.resetMotion();right.resetMotion()}
      head.move(this.pose,turn)
      focused=ready
    },
    track(frame,now){
      head.track()
      const skin=game.multiplayer?.appearance?.packet?.skin
      for(const hand of [left,right]){
        const grip=holding?.hand===hand?holding:holding?.secondary?.hand===hand?holding.secondary:null
        hand.tablet=grip?.tool?.tablet
        hand.heldBody=grip?.body??grip?.tool?.heldBody
      }
      const near=obstacles()
      left.update(frame,space,head.origin,focused&&leftSource,now,skin,ui.fits.left,near)
      right.update(frame,space,head.origin,focused&&rightSource,now,skin,ui.fits.right,near)
      if(!ui.open)game.plan.touchGarden?.(left,right,now)
      if(doors.secondDrag){
        for(const drag of [doors.secondDrag,doors.drag]){
          if(!drag.pointer.visible||drag.pointer.source!==drag.source)dropLeaf(drag.pointer,false)
        }
      }
      if(!active.visible)active=right.visible?right:left
      if(holding?.tool?.rod){
        for(const grip of [holding.otherRod,holding]){
          if(grip&&(!grip.hand.visible||grip.hand.source!==grip.source))dropRod(grip.source)
        }
      }
      const other=holding?.secondary
      if(other&&(!other.hand.visible||other.hand.source!==other.source))releaseHand(true)
      if(holding&&(!holding.hand.visible||holding.hand.source!==holding.source)){
        if(holding.secondary)releaseHand(false)
        else release()
      }
      const sipping=holding?.body?.cup&&game.cafe.state==='sip'
      cue.update(left,right)
      pens.update()
      game.ideas?.updateXR()
      if(holding?.tool?.tablet&&!game.ideas?.screenXR)release()
      const busy=!!(holding||ui.open||bottles.carrying)
      game.pay.hover(left,right,busy)
      for(const hand of [left,right])hand.pointing=!busy&&hand.visible&&(game.house.pointing?.(hand)||play.pointing?.(hand))
      holding?.tool?.move(now)
      holding?.otherRod?.tool.move(now)
      if(holding&&!holding.tool&&!doors.drag&&!sipping&&(!holding.body||holding.body!==bottles.carrying))holding=null
      doors.drag?.move()
      doors.secondDrag?.move()
      walker.xrGrip=holding?.hand??(active.visible?active:null)
      walker.xrPointer=active.visible?active:null
      head.publish(left,right)
      const human=!game.multiplayer?.appearance?.packet?.model
      left.reflect(human)
      right.reflect(human)
      sleeves.left=walker.xrPose.left
      sleeves.right=walker.xrPose.right
      sleeves.pitch=walker.pitch
      sleeves.roll=walker.xrPose.roll
      walker.xrLocal=sleeves

    },
    get spray(){
      if(import.meta.env.MODE==='director'&&state.director.active)return
      const hand=holding?.body?.hanger&&holding.button==='grip'&&holding.hand
      return focused&&!ui.open&&hand?.visible&&analogTriggers.has(hand.source)&&hand.ray
    },
    input(now){
      if(tour.active){
        if(queue.includes('menu')||queue.includes('gameMenu'))tour.stop()
        else tour.tick(now)
        queue.length=0
        ui.update(null,false,false)
        if(!tour.active)ui.results()
        return
      }
      const pointer=walker.xrPointer
      if(import.meta.env.MODE==='director'){
        const director=state.director
        director.track(now,left,right,queue,travel.jumped,this.pose,ui.open)
        // Only the right B button bypasses the game menu. Keep a stable
        // button identity across the transition so holding B fires once.
        const entering=!director.active&&pressed.has('menu')&&queue.includes('menu')
        if(entering){
          choosingSeat=false
          travel.cancel()
          play.guide()
          const subject=ui.open?ui.freeze():null
          if(ui.open)toggle()
          director.command('director:start',head)
          if(subject)director.annotate(subject)
          right.pulse(.38,35)
        }
        if(entering||director.active){
          directorGrips(director)
          if(entering)queue.length=0
          ui.update(pointer,false,false)
          director.input(pointer,queue,ui,pressed,execute,toggle)
          queue.length=0
          return
        }
      }
      const aim=focused&&pointer&&!ui.open&&!choosingSeat
      if(!aim||doors.drag||holding?.tool)play.guide()
      const target=!!(doors.drag||choosingSeat||(aim&&game.ideas?.pageXR(pointer))||(aim&&!holding?.tool&&controls.xrTarget(pointer)))
      press(left)
      press(right)
      ui.update(pointer,target,!!(leftSource?.hand||rightSource?.hand))
      const touch=ui.touch(left,right)
      if(touch&&!queue.some(item=>item.intent==='interact'))execute('interact',touch)
      // Accept a hand-off before processing same-frame releases.
      if(holding?.body)queue.sort((a,b)=>Number(a.intent==='release')-Number(b.intent==='release'))
      for(const item of queue){
        if(!state.active)break
        if(item.intent==='release'){
          releaseButton(item)
          continue
        }
        // A menu selection can enter Director on the same frame as a drop.
        if(import.meta.env.MODE==='director'&&state.director.active)continue
        const hand=item.source?sourceHand(item.source):pointer
        if(item.source&&item.source!==hand.source)continue
        execute(item.intent||item,hand)
      }
      queue.length=0
    },
    render(){
      ui.showVisitors()
      if(import.meta.env.MODE==='director'){
        const start=performance.now()
        const triangles=stereo.draw(this.pose,head.origin,ui.overlay)
        state.director.renderTime(performance.now()-start)
        return triangles
      }
      return stereo.draw(this.pose,head.origin,ui.overlay)
    },
    dispose(){
      events.abort()
      suspend()
      if(import.meta.env.MODE==='director')state.director.detach()
      pens.dispose()
      cue.dispose()
      game.ideas?.closeXR()
      game.pay.hover(null,null,true)
      game.pay.reset()
      travel.dispose()
      left.dispose()
      right.dispose()
      ui.dispose()
      walker.bodycam=document.querySelector('#bodycam')?.checked??original.bodycam
      camera.fov=Number(document.querySelector('#fov')?.value)||original.fov
      camera.aspect=original.aspect
      if(walker.seated){
        const {body}=walker.seated
        camera.position.z=body.group.position.z+body.seat-body.h/2+.77
      }else camera.position.z=walker.groundEye+walker.lift-.62*walker.crouch
      walker.aim()
      stereo.dispose()
      game.multiplayer?.flushPose?.()
    }
  }
}
