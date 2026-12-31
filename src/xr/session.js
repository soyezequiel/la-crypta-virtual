import {tracking,trackedHand,handObstacles} from './tracking.js'
import {panel} from './panel.js'
import {markers} from './markers.js'
import {poolCue} from './cue.js'
import {locomotion} from './locomotion.js'
import {prefer90Hz} from './performance.js'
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
      if('fixedFoveation' in layer)layer.fixedFoveation=.28
      session.updateRenderState({...clip,layers:[layer]})
      const framebuffer=gl.createFramebuffer()
      if(!framebuffer)throw Error('No se pudo crear la superficie de VR')
      return {
        framebuffer,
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
      void prefer90Hz(session)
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
  const ui=panel(game)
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
  function release(moving=false){
    if(!holding)return
    holding.tool?.release()
    if(doors.drag?.pointer===holding.hand)doors.releaseGrip(moving)
    if(holding.body?.cup&&game.cafe.state==='sip')game.cafe.body.accept()
    // Equipped tools stay attached until explicitly put away.
    if(holding.body&&holding.body===bottles.carrying&&!holding.body.equipped)
      bottles.release('release',0,moving?holding.hand:null)
    holding=null
  }
  function suspend(){
    if(import.meta.env.MODE==='director')state.director.suspend()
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
      if(holding?.source===source)release()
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
    if(!ui.open){
      button(l,4,'sit')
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
    if(game.house.press?.(hand)||game.ideas?.touchXR(hand)){hand.contact=true;return}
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
      if(import.meta.env.MODE==='director'&&state.director.command(intent,head))return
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
      trace=stereo.metrics.lastGrab={hand:pointer?.side,button:lateral?'grip':'trigger',candidate:null,
        obstructed:false,reserved:null,reason:'no-target'}
      if(!pointer?.visible){trace.reason='tracking-lost';return}
      if(holding){
        const b=holding.body
        trace.candidate=b?.name
        trace.reason='hand-busy'
        if(b&&pointer!==holding.hand&&b===bottles.carrying&&bottles.transfer(pointer)){
          trace.reason='transfer'
          holding={hand:pointer,source:pointer.source,body:b,button:intent==='pickup'?'grip':'trigger'}
          walker.xrGrip=active=pointer
          pointer.pulse(.48,42)
          return
        }
        if(intent==='interact'&&holding.body?.cup&&game.cafe.act('fill',pointer))holding=null
        return
      }
      active=pointer
      walker.xrPointer=walker.xrGrip=pointer
      if(pointer.contact){trace.reason='touch';return}
      const key=pens.button(pointer,false)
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
          cue.grab(pointer,pointer===left?right:left,lateral)||(lateral&&game.asados.grab(pointer))
        if(tool){
          trace.reason='tool'
          holding={hand:pointer,source:pointer.source,tool,button:lateral?'grip':'trigger'}
          pointer.pulse(.4,32)
          return
        }
        const fixture=lateral&&game.house.target(pointer,true)
        if(fixture){game.house.use(fixture);trace.reason='fixture';pointer.pulse(.33,35);return}
      }
      if(!bottles.carrying)bottles.aim(pointer,false,trace)
    }
    if(controls.xr(intent,pointer)){
      if(trace){
        const target=bottles.carrying??doors.drag?.door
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
      const near=obstacles()
      left.update(frame,space,head.origin,focused&&leftSource,now,skin,ui.fit,near)
      right.update(frame,space,head.origin,focused&&rightSource,now,skin,ui.fit,near)
      if(!active.visible)active=right.visible?right:left
      if(holding&&(!holding.hand.visible||holding.hand.source!==holding.source))release()
      const sipping=holding?.body?.cup&&game.cafe.state==='sip'
      cue.update(left,right)
      pens.update()
      game.ideas?.updateXR()
      game.pay.hover(left,right,!!(holding||ui.open||bottles.carrying))
      holding?.tool?.move(now)
      if(holding&&!holding.tool&&!doors.drag&&!sipping&&(!holding.body||holding.body!==bottles.carrying))holding=null
      doors.drag?.move()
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
    input(now){
      const pointer=walker.xrPointer
      if(import.meta.env.MODE==='director'){
        const director=state.director
        director.track(now,left,right,queue,travel.jumped,this.pose)
        // Only the right B button bypasses the game menu. Keep a stable
        // button identity across the transition so holding B fires once.
        if(!director.active&&!ui.open&&pressed.has('menu')&&queue.includes('menu')){
          release()
          choosingSeat=false
          travel.cancel()
          play.guide()
          director.command('director:start',head)
          right.pulse(.38,35)
          queue.length=0
        }
        if(director.active){
          ui.update(pointer,false,false)
          director.input(pointer,queue,ui,pressed,execute,toggle)
          queue.length=0
          return
        }
      }
      const aim=focused&&pointer&&!ui.open&&!choosingSeat
      if(!aim||doors.drag||holding?.tool)play.guide()
      const target=!!(doors.drag||choosingSeat||(aim&&!holding?.tool&&controls.xrTarget(pointer)))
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
          if(holding?.source===item.source&&holding.button===item.button){
            // A lever stays in this hand until both controls are up.
            if(doors.drag&&pressed.has(item.source))holding.button='grip'
            else if(doors.drag&&analogTriggers.has(item.source))holding.button='trigger'
            else release(true)
          }
          continue
        }
        const hand=item.source?sourceHand(item.source):pointer
        if(item.source&&item.source!==hand.source)continue
        execute(item.intent||item,hand)
        if(import.meta.env.MODE==='director'&&state.director.active){release();break}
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
      walker.bodycam=original.bodycam
      camera.fov=original.fov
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
