import {tracking,trackedHand} from './tracking.js'
import {panel} from './panel.js'
import {mirrorPlayer} from '../multiplayer/mirror-player.js'
import './style.css'

// The headset owns the swapchain. A projection layer supplies the current
// texture per view, while older runtimes expose a complete framebuffer.
function createDisplay(session,gl,camera){
  const clip={depthNear:camera.near,depthFar:camera.far}
  const scale=.75
  if(globalThis.XRWebGLBinding?.prototype.createProjectionLayer){
    try{
      const binding=new XRWebGLBinding(session,gl)
      const layer=binding.createProjectionLayer({textureType:'texture',colorFormat:gl.RGBA8,
        depthFormat:gl.DEPTH_COMPONENT24,scaleFactor:scale})
      if('fixedFoveation' in layer)layer.fixedFoveation=.45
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
  button.textContent='Entrar en VR'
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
      button.textContent='Entrar en VR'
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
      state.beginVR({end,get visible(){return !ending&&visible()}})
      controller=createController(game,scene,session,space,display,end)
      switchLoop(controller)
      session.addEventListener('visibilitychange',visibility)
      visibility()
      button.hidden=true
    }catch(error){fail(error)}
  }
}

function createController(game,scene,session,space,display,end){
  const {walker,camera,viewer,state,bottles,play}=game
  const controls=state.interactions
  const original={fov:camera.fov,aspect:camera.aspect,bodycam:walker.bodycam}
  walker.bodycam=false
  camera.fov=121
  camera.aspect=1.14
  camera.updateProjectionMatrix()
  const stereo=viewer.stereo(display)
  const head=tracking(game)
  const left=trackedHand(scene,'left'),right=trackedHand(scene,'right')
  const arms=mirrorPlayer({...game,scene,wake:walker.onInput},camera,scene,true)
  const sleeves={kind:'xr'}
  const ui=panel(game)
  const events=new AbortController()
  const options={signal:events.signal}
  let active=right,holding,pressed=new Set(),pinchStart,turnReady=true,powerReady=true
  let choosingSeat=false
  let leftSource,rightSource,focused=true,afterExit
  const queue=[]
  const sourceHand=source=>source.handedness==='left'?left:right
  function suspend(){
    queue.length=0
    pressed.clear()
    pinchStart=undefined
    walker.stop()
    controls.xr('cancel')
    walker.xrGrip=walker.xrPointer=walker.xrPose=null
    play.guide()
    head.recenter()
    focused=false
  }
  function toggle(){
    choosingSeat=false
    ui.toggle()
    walker.stick.set(0,0)
    controls.xr('cancel')
    play.guide()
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
    }else if(event.type==='selectstart'){
      active=sourceHand(source)
      queue.push({intent:'interact',source})
    }
  }
  session.addEventListener('selectstart',select,options)
  session.addEventListener('selectend',select,options)
  session.addEventListener('inputsourceschange',event=>{
    for(const source of event.removed){
      if(source===leftSource)pinchStart=undefined
      if(source===leftSource||source===rightSource){
        controls.xr('cancel')
        pressed.clear()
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
    if(!ui.open){
      button(l,4,'sit')
      button(l,5,'mic')
      button(r,4,'jump')
      button(r,3,'crouch')
      button(l,1,'charge')
      button(r,1,'grab')
      if(pressed.has('charge')&&!next.has('charge'))queue.push('throw')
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
    if(ui.open)return 0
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
  function execute(intent,pointer){
    if(intent==='menu'){toggle();return}
    if(ui.open){
      if(intent!=='interact')return
      intent=ui.select()
      if(!intent)return
      if(typeof intent==='number'){
        if(bottles.carrying||!state.xrGo(intent))return
        toggle()
        head.recenter()
        return
      }
      toggle()
      if(intent==='close')return
      if(intent==='sit'&&!walker.seated){choosingSeat=true;return}
    }
    if(choosingSeat&&intent==='interact'){intent='sit';choosingSeat=false}
    if(intent==='exit')return end()
    if(intent==='center')return head.recenter()
    if(intent==='jump')return walker.jump()
    if(intent==='crouch'){walker.crouchLocked=!walker.crouchLocked;return}
    if(intent==='mic'){
      if(game.multiplayer?.identity)state.microphone.toggleMute()
      else{afterExit=()=>document.getElementById('join')?.click();end()}
      return
    }
    if(intent==='stronger'||intent==='weaker'){
      play.adjustPower(intent==='stronger'?1:-1,pointer)
      return
    }
    if(intent==='grab'){
      if(!right.visible)return
      active=pointer=right
      walker.xrPointer=pointer
      intent=bottles.carrying?'drop':'pickup'
    }
    if(intent==='interact'||intent==='pickup')holding=pointer
    if(controls.xr(intent,pointer)){
      pointer?.source.gamepad?.hapticActuators?.[0]?.pulse?.(.25,35)?.catch(()=>{})
    }
  }
  return {
    suspend,
    move(){
      leftSource=rightSource=null
      for(const source of session.inputSources){
        if(source.handedness==='left')leftSource=source
        else if(source.handedness==='right')rightSource=source
      }
      const ready=session.visibilityState==='visible'
      if(!ready&&focused)suspend()
      head.move(this.pose,ready?buttons():0)
      focused=ready
    },
    track(frame,now){
      head.track()
      left.update(frame,space,head.origin,focused&&leftSource)
      right.update(frame,space,head.origin,focused&&rightSource)
      if(!active.visible)active=right.visible?right:left
      if(!holding?.visible||!bottles.carrying)holding=active
      walker.xrGrip=holding.visible?holding:null
      walker.xrPointer=active.visible?active:null
      head.publish(left,right)
      // Tracked fingers already draw the real hand. With Touch controllers
      // use the player's own outfit and both IK chains in first person.
      sleeves.left=leftSource?.hand?null:walker.xrPose.left
      sleeves.right=rightSource?.hand?null:walker.xrPose.right
      sleeves.pitch=walker.pitch
      sleeves.roll=walker.xrPose.roll
      arms.group.visible=!!(sleeves.left||sleeves.right)&&!game.multiplayer?.fall
      if(arms.group.visible)arms.update(game.multiplayer,now,null,sleeves)
      if(arms.group.visible&&arms.ready){
        left.hideController()
        right.hideController()
      }
    },
    input(now){
      const pointer=walker.xrPointer
      const aim=focused&&pointer&&!ui.open&&!choosingSeat
      if(!aim)play.guide()
      const label=choosingSeat?'Apuntá al asiento y confirmá':aim?controls.xrPrompt(pointer):''
      ui.update(pointer,label,now,!!(leftSource?.hand||rightSource?.hand))
      for(const item of queue){
        if(!state.active)break
        if(item.source&&item.source!==pointer?.source)continue
        execute(item.intent||item,pointer)
      }
      queue.length=0
    },
    render(){
      ui.showVisitors()
      return stereo.draw(this.pose,head.origin,ui.overlay)
    },
    dispose(){
      events.abort()
      suspend()
      arms.dispose()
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
      if(afterExit)queueMicrotask(afterExit)
    }
  }
}
