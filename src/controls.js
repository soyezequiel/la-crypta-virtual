import {rememberQuality,motionQuality} from './quality'
import {photoStart,detailView} from './photo-view'
import {microphone} from './microphone.js'
const stops=[
  [89,'Mesa de billar','Salón'],[30,'Estudio','Piso 1'],[3,'Comedor','Piso 1'],
  [8,'Hall de entrada','Piso 1'],[9,'Escalera principal','Piso 1'],[10,'Descanso','Piso 2'],[32,'Cocina','Piso 1'],
  [86,'Pileta de entrada','Cocina'],[87,'Cocina del fondo','Piso 1'],[88,'Barra y hornos','Cocina'],
  [17,'Palier','Piso 2'],[12,'Oficina','Piso 2'],[13,'Balcón','Piso 2'],
  [35,'Estudio superior','Piso 2'],[16,'Sala de streaming','Piso 2'],[37,'Baño del fondo','Piso 2'],
  [20,'Escalera de servicio','Piso 1'],[23,'Pasillo del damero','Planta baja'],[94,'Pasillo de planta baja','Planta baja'],
  [22,'Sala de pufs','Planta baja'],[40,'Cochera','Planta baja'],
  [41,'Cuarto delantero','Planta baja'],[42,'Anexo del frente','Planta baja'],
  [27,'Lavadero','Planta baja'],[29,'Patio bajo','Planta baja'],
  [46,'Contrafrente','Jardín'],[47,'Jardín','Exterior'],[49,'Fachada','Exterior'],[7,'Zaguán','Piso 1'],
  [33,'Escritorio del frente','Piso 2'],[95,'Pasillo del frente','Piso 2'],[34,'Baño del frente','Piso 2'],[50,'Balcón del frente','Piso 2'],[51,'Recepción','Planta baja'],
  [52,'Muro de firmas','Piso 1'],[53,'Escenario del jardín','Exterior'],
  [54,'Escalinata de calle','Exterior'],[55,'Portón de calle','Exterior'],[56,'Isotipo del frente','Exterior'],
  [57,'Laptop del estudio','Piso 1'],[58,'Brasero','Jardín'],[59,'Neón del jardín','Jardín'],
  [93,'Parrilla','Jardín'],
  [60,'Bandera de Gadsden','Jardín'],[61,'Herrajes del comedor','Piso 1'],
  [62,'Mesa de ideas · Café en el jardín','Exterior'],[63,'Rincón del balcón','Piso 2'],
  [64,'Mesa de trabajo','Piso 2'],[65,'Depósito','Planta baja','155401'],[39,'Dormitorio','Planta baja'],
  [66,'Cafetería','Piso 1'],[67,'Afiches del comedor','Piso 1'],
  [68,'Villanueva desde la entrada','Exterior'],[69,'Barrio desde el jardín','Exterior'],
  [70,'Vereda de Villanueva','Exterior'],[90,'Zabala','Exterior'],
  [91,'Universidad · Villanueva','Exterior'],[92,'Teodoro García','Exterior'],
  [71,'Copa LABITCONF','Salón'],[72,'Metegol','Patio bajo'],
  [73,'Dispenser','Palier'],[74,'Cafetera','Cafetería'],[75,'Lavarropas','Lavadero'],
  [76,'Vitral del hall','Hall'],[77,'Chimenea','Salón','1000156552'],
  [77,'Kodak Ektar H35N','Chimenea','1000156555'],[77,'Burn the Fiat','Chimenea','1000156559'],
  [77,'Guardachispas','Chimenea','1000156549'],[31,'Baño de cortesía','Piso 1'],
  [31,'Stickers del baño','Piso 1','1000156569'],[78,'Cristalero','Zaguán'],
  [79,'Obelisco de mesa','Comedor'],[80,'Vista del Obelisco','Jardín'],[81,'Moneda de Bitcoin','Jardín'],
  [82,'Postnet','Cafetería'],[83,'Top de zaps','Cafetería'],[84,'Café caliente','Cafetería'],[85,'Cielo de zaps','Jardín'],
  [4,'Salón','Piso 1'],[96,'Marcador de pool','Comedor'],[97,'Música del garage','Planta baja'],
]
const $=s=>document.querySelector(s)
const stopFor=id=>stops.findIndex(row=>row[0]===id)

// While assets are loading, remember a destination only. Never dispatch a game
// action or ask for pointer lock, audio or sign-in on the visitor's behalf.
export function prepareActivities(offer){
  const nav=$('#activities'),buttons=[...nav.children]
  $('#start-here').hidden=!offer
  const hints={
    89:'Apuntá en el paño. Ajustá la fuerza con la rueda o tocando la escala del borde.',
    72:'Apuntá entre los jugadores y pateá al arco.',
    58:'Tocá las brasas para avivar el fuego.',
    52:'Leé las firmas o dejá la tuya en la pared.'
  }
  function mark(id){
    for(const button of buttons)button.setAttribute('aria-pressed',String(+button.value===id))
    if(nav.parentElement.id==='start-here')$('#start-hint').textContent=hints[id]??''
  }
  const activities={
    first:+buttons[0].value,
    mark,
    includes:id=>buttons.some(button=>+button.value===id),
    showMenu(){ $('#menu .identity').after(nav) }
  }
  for(const button of buttons)button.onclick=()=>{
    const id=+button.value
    if(activities.visit)activities.visit(id)
    else {activities.first=id;activities.chosen=true;mark(id)}
  }
  return activities
}

export function controls(walker,viewer,go,views,sound,connect,recommended,destinations,activities){
  const canvas=$('#world'), menu=$('#menu'),touch=$('#touch')
  const state={active:false,microphone:microphone(sound)}
  const motion=$('#bodycam')
  motion.defaultChecked=motion.checked=walker.bodycam=!matchMedia('(prefers-reduced-motion: reduce)').matches
  const action=$('#use'),hud=$('#interaction')
  const input=connect({state,canvas,button:action,touch,tip,pause,close,pauseForWall})
  let current=0,sensitivity=1,padId=null,look=null,tipTimeout,wallSelected=false
  let mouseSettlesAt=0
  const captureGraceMs=120
  const maxCaptureDelta=88
  const maxMouseDelta=360
  const tapSlop=6
  function toggle(id,open){
    const button=$(id),panel=$('#'+button.getAttribute('aria-controls'))
    panel.hidden=!(open??panel.hidden)
    if(id==='#settings'&&panel.hidden){
      state.microphone.stopTest()
      $('#microphone').open=false
    }
    button.setAttribute('aria-expanded',String(!panel.hidden))
  }
  function close(){toggle('#settings',false);toggle('#places',false)}
  function locationLabel(id,original){
    const item=destinations.get(id)
    if(!item||item.pose===item.origin)return original
    if(id===89&&item.pose[1]>8.12&&item.pose[1]<12.9&&item.pose[0]<6.4&&Math.abs(item.floor-3.4)<.15)return 'Comedor'
    if(item.floor>5.9)return 'Piso 2'
    if(item.floor>2.9)return 'Piso 1'
    if(item.floor>1)return item.pose[1]>18.3?'Jardín':'Patio'
    return 'Planta baja'
  }
  function label(index){
    current=index
    const [id,name,floor]=stops[current]
    $('#floor').textContent=locationLabel(id,floor)
    $('#name').textContent=name
    activities.mark(id)
    state.atActivity=activities.includes(id)&&id!==52
    for(const [i,button] of [...$('#rooms').children].entries())button.classList.toggle('chosen',i===index)
  }
  // Keep both teams in the destination view even on a portrait phone.
  // Once walking, the visitor's own field of view takes over again.
  function frameScoreboard(){
    const camera=walker.camera
    function fit(){
      const horizontal=1.34 // frame plus clearance, at 98 cm from the wall
      camera.fov=Math.max(+$('#fov').value,360/Math.PI*Math.atan(horizontal*innerHeight/(2*.98*innerWidth)))
      viewer.resetView()
    }
    fit()
    window.addEventListener('resize',fit)
    walker.exitPhoto=()=>{
      window.removeEventListener('resize',fit)
      walker.exitPhoto=null
      camera.fov=+$('#fov').value
      viewer.resetView()
    }
  }
  function select(index){
    const next=(index+stops.length)%stops.length
    const [id,,,detail]=stops[next]
    if(!go.available(id))return tip('Este objeto no está disponible en la casa.')
    resumeCrouched=false
    walker.exitPhoto?.()
    if(go(id)===false)return tip('No hay lugar libre para acercarse a este objeto.')
    label(next)
    state.choseActivity=false
    state.atPortal=false
    close()
    wallSelected=id===52
    if(detail)detailView(walker,viewer,detail,()=>go(id))
    if(id===96)frameScoreboard()
    input.visit(id)
    if(stops[current][0]===85&&!$('#night').disabled){$('#night').checked=true;adjust();tip('Cielo nocturno · Los zaps encienden estrellas fugaces')}
    $('#enter span').textContent=state.exploreLabel??'Explorar'
    return true
  }
  state.arrive=()=>{
    if(!select(stops.findIndex(([id])=>id===79)))select(stops.findIndex(([id])=>id===8))
    state.atPortal=true
    $('#enter span').textContent='Continuar'
  }
  state.skyView=()=>{pause();select(stops.findIndex(([id])=>id===85))}
  state.wallView=()=>select(stops.findIndex(([id])=>id===52))
  // Pausing near the wall also selects its room label, but isn't a visit.
  state.wallVisible=()=>wallSelected&&!state.active&&$('#rooms').hidden&&$('#prefs').hidden
  state.coffeeView=()=>select(stops.findIndex(([id])=>id===84))
  stops.forEach(([,name,floor],i)=>{
    const button=document.createElement('button')
    button.textContent=name
    const small=document.createElement('small')
    small.textContent=floor
    button.append(small)
    button.onclick=()=>select(i)
    $('#rooms').append(button)
  })
  $('#places').onclick=()=>{
    toggle('#settings',false)
    const buttons=$('#rooms').children
    stops.forEach(([id,,floor],i)=>{
      buttons[i].disabled=!go.available(id)
      buttons[i].lastElementChild.textContent=locationLabel(id,floor)
    })
    toggle('#places')
    $('#rooms .chosen').scrollIntoView({block:'nearest'})
  }
  $('#settings').onclick=()=>{toggle('#places',false);toggle('#settings')}
  function browse(direction){
    let index=current
    do{index=(index+direction+stops.length)%stops.length}while(!go.available(stops[index][0])&&index!==current)
    select(index)
  }
  $('#prev').onclick=()=>browse(-1)
  $('#next').onclick=()=>browse(1)
  $('#expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  if(!document.fullscreenEnabled)$('#expand').hidden=true
  const quality=$('#quality')
  quality.value=viewer.automatic?'auto':viewer.quality
  const hints={
    performance:'Al caminar o girar baja el detalle. Al frenar vuelve la nitidez.',
    balanced:'Desde 720p con FXAA y texturas completas. Al frenar vuelve el detalle de los modelos.',
    high:'Máximo detalle, reflejos y suavizado de bordes.'
  }
  const hint=$('#qualityHint'),measure=motionQuality()
  let request=0,pending=false
  function describe(){
    const name=viewer.quality
    hint.textContent=viewer.automatic
      ?'Perfil actual · '+quality.querySelector('[value="'+name+'"]').textContent+'. Se ajusta al caminar y mantiene al menos 720p.'
      :hints[name]
  }
  async function applyQuality(adjustment){
    const token=++request,auto=quality.value==='auto'
    const name=auto?(adjustment||recommended):quality.value
    pending=true
    measure(name,0)
    hint.textContent=name!==viewer.quality?'Preparando gráficos…':hints[name]
    try{
      await viewer.setQuality(name,auto)
      if(request!==token)return
      describe()
      if(!adjustment)rememberQuality(auto?null:name)
      walker.onInput?.()
    }catch(error){
      if(request!==token)return
      console.error(error)
      quality.value=viewer.automatic?'auto':viewer.quality
      hint.textContent='No se pudieron preparar los gráficos. Probá de nuevo.'
    }finally{if(request===token)pending=false}
  }
  state.trackQuality=dt=>{
    if(pending||!viewer.automatic)return
    const next=measure(viewer.quality,dt)
    if(next)applyQuality(next)
  }
  describe()
  quality.onchange=()=>applyQuality()
  const mix=[...document.querySelectorAll('#mix input')]
  const musicalSteps=$('#musicalSteps')
  try{musicalSteps.checked=localStorage.getItem('crypta.audio.musicalSteps')==='1'}catch{}
  function playSteps(){
    sound.setMusicalSteps(musicalSteps.checked)
    try{localStorage.setItem('crypta.audio.musicalSteps',musicalSteps.checked?'1':'0')}catch{}
  }
  sound.setMusicalSteps(musicalSteps.checked)
  musicalSteps.onchange=playSteps
  function applyMix(input){
    input.previousElementSibling.textContent=input.value+'%'
    sound.category(input.dataset.bus,+input.value/100)
  }
  for(const input of mix){
    try{input.value=localStorage.getItem('crypta.audio.'+input.dataset.bus)??input.defaultValue}catch{}
    applyMix(input)
  }
  function saveMix(input){
    applyMix(input)
    try{localStorage.setItem('crypta.audio.'+input.dataset.bus,input.value)}catch{}
  }
  function adjust(changeFov=false){
    const ev=+$('#exposure').value,fov=walker.exitPhoto&&!changeFov?walker.camera.fov:+$('#fov').value
    sound.setVolume(+$('#ambience').value/100)
    sound.setMusic(+$('#music').value/100)
    $('#musicVolume').textContent=$('#music').value+'%'
    $('#volume').textContent=$('#ambience').value+'%'
    if(!state.immersive)walker.bodycam=motion.checked
    sensitivity=+$('#speed').value
    const night=$('#night').disabled?viewer.u.night.value:Number($('#night').checked)
    if((!state.immersive&&walker.camera.fov!==fov)||viewer.u.night.value!==night||viewer.u.bias.value!==ev){
      viewer.u.night.value=night
      viewer.u.bias.value=ev
      if(!state.immersive)walker.camera.fov=fov
      viewer.resetView()
    }
    $('#ev').textContent=ev+' EV'
    $('#deg').textContent=$('#fov').value+'°'
    $('#sens').textContent=sensitivity+'×'
  }
  $('#prefs').oninput=e=>{
    if(e.target.closest('#microphone,#visitSounds'))return
    if(mix.includes(e.target))saveMix(e.target)
    else if(e.target!==quality)adjust(e.target.id==='fov')
  }
  $('#reset').onclick=()=>{
    quality.value='auto'
    applyQuality()
    motion.checked=motion.defaultChecked
    if(!$('#night').disabled){
      $('#night').checked=false
      if($('#party').checked!==$('#party').defaultChecked)$('#party').click()
    }
    for(const e of document.querySelectorAll('input[type=range]'))e.value=e.defaultValue
    state.microphone.reset()
    musicalSteps.checked=false;playSteps()
    mix.forEach(saveMix)
    adjust(true)
  }
  function tip(msg){
    clearTimeout(tipTimeout)
    $('#tip').textContent=msg
    $('#tip').hidden=false
    tipTimeout=setTimeout(()=>$('#tip').hidden=true,3100)
  }
  // Chrome can consume Ctrl+W before the page receives KeyW.
  function confirmExit(e){
    e.preventDefault()
    e.returnValue=true
  }
  function syncKeyboardLock(){
    if(!navigator.keyboard?.lock)return
    if(state.active&&document.pointerLockElement===canvas&&document.fullscreenElement){
      navigator.keyboard.lock(['KeyW']).catch(()=>{}) // Optional permission. X works without it.
    }else navigator.keyboard.unlock()
  }
  document.addEventListener('fullscreenchange',syncKeyboardLock)
  function resetInput(){
    window.removeEventListener('beforeunload',confirmExit)
    input.reset()
    look?.control?.release(true)
    const pointers=[padId,look?.id]
    padId=null
    look=null
    for(const id of pointers){
      if(id!=null&&touch.hasPointerCapture(id))touch.releasePointerCapture(id)
    }
    $('#pad i').style.transform=''
    walker.stop()
  }
  let startingKey,startingShift,resumeCrouched=false
  function pauseForWall(){
    const fromVR=state.immersive
    const mobile=!touch.hidden,crouched=walker.crouchLocked
    pause()
    close()
    return ()=>{
      resumeCrouched=crouched
      if(fromVR)return
      if(mobile)begin(true)
      else enter()
    }
  }
  function begin(mobile){
    state.atPortal=false
    state.choseActivity=false
    close()
    resetInput()
    wallSelected=false
    if(resumeCrouched){walker.crouchLocked=true;resumeCrouched=false}
    if(startingKey){walker.keys.add(startingKey);startingKey=null}
    if(startingShift){walker.keys.add(startingShift);startingShift=null}
    mouseSettlesAt=performance.now()+captureGraceMs
    walker.exitPhoto?.(true)
    state.active=true
    syncKeyboardLock()
    sound.explore(true)
    menu.hidden=true;touch.hidden=!mobile
    hud.dataset.input=mobile?'touch':'mouse'
    if(!state.introduced){
      if(mobile)tip('Caminá con el círculo · Arrastrá para mirar · Tocá para usar')
      else if(innerWidth<=1270)tip('WASD para caminar · E para usar · Esc para pausar')
      state.introduced=true
    }
  }
  function pause(){
    clearTimeout(unlockTimer)
    recapture=false
    if(!state.active)return
    state.active=false;action.hidden=true
    state.immersive?.end()
    syncKeyboardLock()
    sound.explore(false)
    touch.hidden=true;menu.hidden=false;$('#tip').hidden=true
    delete hud.dataset.input
    if(document.pointerLockElement)document.exitPointerLock()
    resetInput()
    state.labelPosition()
    state.refreshEntry?.()
    $('#enter span').textContent='Continuar'
  }
  state.beginVR=session=>{
    clearTimeout(unlockTimer)
    recapture=false
    state.immersive=session
    if(document.pointerLockElement)document.exitPointerLock()
    begin(false)
    hud.dataset.input='vr'
  }
  state.endVR=()=>{
    state.immersive=null
    pause()
  }
  state.xrPlaces=()=>stops.filter(([id,,,detail])=>!detail&&go.available(id))
  state.xrGo=id=>{
    if(!state.immersive||!go.available(id)||go(id)===false)return false
    label(stopFor(id))
    return true
  }
  state.labelPosition=()=>{
    const p=walker.camera.position
    let nearest=0,dist=Infinity
    stops.forEach(([id],i)=>{
      if(!go.available(id))return
      const [x,y,z]=views[id-1][2]
      const d=(p.x-x)**2+(p.y-y)**2+4*(p.z-z)**2
      if(d<dist){nearest=i;dist=d}
    })
    // Close-up camera marks (trophy, mantel, etc.) are not distinct rooms.
    const salon=p.x<6.4&&p.y>3.48&&p.y<8.12&&p.z>4.22&&p.z<5.88
    label(salon?stopFor(4):nearest)
  }
  function enter(event){
    sound.enable()
    if(event?.pointerType==='touch'||matchMedia('(pointer:coarse)').matches){begin(true);return}
    try{canvas.requestPointerLock()?.catch(()=>{startingKey=null;tip('Hacé clic de nuevo para capturar el mouse')})}
    catch{begin(true)}
  }
  $('#enter').onclick=enter
  $('#pause').onclick=pause
  menu.onclick=e=>{
    if(e.target.closest('button,aside,a,nav,#nostr-welcome'))return
    if(!$('#prefs').hidden||!$('#rooms').hidden)close()
    else if(!input.point(e))enter(e)
  }
  // Browsers may release pointer lock just before switching tabs. Only a
  // release in a focused game should act like Escape.
  let unlockTimer,recapture=false
  function releaseInputs(){
    if(state.immersive)return
    startingKey=startingShift=null
    clearTimeout(unlockTimer)
    if(!state.active)return
    recapture=touch.hidden
    const crouched=walker.crouchLocked
    resetInput()
    walker.crouchLocked=crouched
  }
  function focusGame(){
    if(state.immersive)return
    if(!state.active||document.hidden||!document.hasFocus())return
    recapture=touch.hidden&&document.pointerLockElement!==canvas
    if(recapture)tip('Hacé clic para volver a mover la cámara')
  }
  document.addEventListener('pointerlockchange',()=>{
    if(state.immersive)return
    clearTimeout(unlockTimer)
    if(import.meta.env.MODE==='director'&&state.director?.active)return
    if(document.pointerLockElement===canvas){
      recapture=false
      if(!state.active)begin(false)
      else{
        mouseSettlesAt=performance.now()+captureGraceMs
        syncKeyboardLock()
      }
    }else if(state.active&&touch.hidden){
      if(document.hidden||!document.hasFocus())releaseInputs()
      else if(!recapture)unlockTimer=setTimeout(()=>{
        if(document.hidden||!document.hasFocus())releaseInputs()
        else pause()
      },80)
    }
  })
  window.addEventListener('blur',releaseInputs)
  if(import.meta.env.MODE==='director')state.directorFocus=focusGame
  window.addEventListener('focus',focusGame)
  document.addEventListener('visibilitychange',()=>document.hidden?releaseInputs():focusGame())
  canvas.addEventListener('click',event=>{
    if(recapture&&state.active&&touch.hidden&&!input.modal()&&!document.pointerLockElement)enter(event)
  })
  window.addEventListener('resize',()=>{
    if(!state.active)return
    if(!touch.hidden)resetInput()
    mouseSettlesAt=performance.now()+captureGraceMs
  })
  window.addEventListener('mousemove',e=>{
    if(!state.active||document.pointerLockElement!==canvas||e.sourceCapabilities?.firesTouchEvents)return
    const {movementX, movementY}=e
    const distance=Math.hypot(movementX,movementY)
    // Cursor recentering can show up as a single large relative move around a lock or resize.
    if(!distance||distance>maxMouseDelta||(performance.now()<mouseSettlesAt&&distance>maxCaptureDelta))return
    if(!input.rotate('mouse',movementX*sensitivity,movementY*sensitivity))walker.look(movementX*sensitivity,movementY*sensitivity)
  })
  const movement=new Set(['KeyW','KeyA','KeyS','KeyD','KeyX','ShiftLeft','ShiftRight','ControlLeft','ControlRight'])
  const actionKey=code=>code==='KeyC'||code==='Space'||input.ownsKey(code)
  window.addEventListener('keydown',e=>{
    if(input.modal()||e.metaKey||e.altKey)return
    const skyShortcut=e.code==='KeyN'&&!$('#night').disabled&&!$('#prefs').hidden
    if(!state.active&&(!$('#prefs').hidden||!$('#rooms').hidden)&&e.code!=='Escape'&&!skyShortcut)return
    // Only capture gameplay combinations while the tour owns the keyboard.
    if(e.ctrlKey&&(!state.active||e.code==='KeyX'||!movement.has(e.code)&&!actionKey(e.code)&&e.code!=='Escape'))return
    if(state.active){
      if(movement.has(e.code)){
        e.preventDefault()
        if(e.code.startsWith('Control'))window.addEventListener('beforeunload',confirmExit)
        walker.keys.add(e.code)
        return
      }
      if(actionKey(e.code))e.preventDefault()
      if(e.code==='KeyC'){
        if(!e.repeat)walker.crouchLocked=!walker.crouchLocked
        return
      }
    }
    if(!state.active&&e.code.startsWith('Shift'))startingShift=e.code
    if(!e.repeat&&$('#rooms').hidden&&$('#prefs').hidden){
      if(!state.active&&document.body.classList.contains('ready')&&/^Key[WASD]$/.test(e.code)&&!matchMedia('(pointer:coarse)').matches){
        startingKey=e.code
        enter()
        return
      }
      if(e.code==='KeyZ'&&!$('#sky-alert').hidden){state.skyView();return}
      if(input.keyDown(e.code))return
    }
    if(e.code==='KeyN'&&!$('#night').disabled&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){$('#night').checked=!$('#night').checked;adjust();return}
    if(e.code==='Escape'){pause();close();return}
    if(state.active&&e.code==='Space'){
      e.preventDefault()
      if(!e.repeat)walker.jump()
      return
    }
    if(!state.active&&!e.target.matches('input,button,a')&&!e.repeat){
      if(e.code==='Enter')enter()
      if(e.code==='ArrowLeft')browse(-1)
      if(e.code==='ArrowRight')browse(1)
    }
  })
  window.addEventListener('keyup',e=>{
    if(e.code===startingShift)startingShift=null
    input.keyUp(e.code)
    if(e.code===startingKey)startingKey=null
    walker.keys.delete(e.code)
    if(e.code.startsWith('Control')&&!e.ctrlKey)window.removeEventListener('beforeunload',confirmExit)
  })
  function movePad(e){
    const box=$('#pad').getBoundingClientRect()
    walker.stick.set((e.clientX-box.x-53)/38,(box.y+53-e.clientY)/38).clampLength(0,1)
    walker.onInput?.()
    $('#pad i').style.transform='translate('+walker.stick.x*36+'px,'+(-walker.stick.y*36)+'px)'
  }
  $('#jump').onpointerdown=()=>walker.jump()
  touch.onpointerdown=e=>{
    if(!state.active||touch.hidden||e.button!==0||e.target.closest('button'))return
    if(e.target.closest('#pad')){
      if(padId!==null)return
      padId=e.pointerId
      movePad(e)
    }else{
      if(look){
        look.canTap=false
        return
      }
      look={id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false,canTap:true,control:input.touchControl?.(e)}
    }
    touch.setPointerCapture(e.pointerId)
  }
  touch.onpointermove=e=>{
    if(!state.active||touch.hidden)return
    if(e.pointerId===padId)movePad(e)
    if(e.pointerId!==look?.id)return
    const dx=e.clientX-look.x,dy=e.clientY-look.y
    if(!look.dragging&&Math.hypot(dx,dy)<tapSlop)return
    look.dragging=true
    look.x=e.clientX;look.y=e.clientY
    if(look.control){look.control.move(e);walker.onInput?.();return}
    if(!input.rotate('touch',dx*sensitivity,dy*sensitivity))walker.look(dx*sensitivity*2,dy*sensitivity*2)
  }
  touch.onpointerup=touch.onpointercancel=touch.onlostpointercapture=e=>{
    if(e.pointerId===padId){
      padId=null
      walker.stick.set(0,0)
      $('#pad i').style.transform=''
    }
    if(e.pointerId!==look?.id)return
    const tap=e.type==='pointerup'&&look.canTap&&!look.dragging&&Math.hypot(e.clientX-look.x,e.clientY-look.y)<tapSlop
    if(look.dragging)look.control?.release(e.type!=='pointerup')
    look=null
    if(tap&&state.active&&!touch.hidden)input.point(e)
  }
  activities.visit=id=>{
    if(select(stopFor(id)))state.choseActivity=true
  }
  if(input.initialView)select(stopFor(input.initialView))
  else if(!photoStart(walker,viewer,select,stops)){
    const start={'#parrilla':93,'#villanueva':70,'#zabala':90,'#universidad':91,'#garcia':92,
      '#sillas':3,'#cocina':32,'#frasco':88,'#chimenea':77,'#velas':77,'#bano':31,'#balcon':13,'#cafe':84,'#dispenser':73,'#dormitorio':39,'#streaming':16,'#bano-fondo':37,'#pasillo':94,
      '#pasillo-alto':95,'#bano-frente':34,'#deposito':65}[location.hash]
    if(!select(stopFor(start||activities.first)))select(stopFor(4))
    state.choseActivity=!!activities.chosen
    if(location.hash==='#sillas'){
      walker.place(['Sillas',null,[3.544,12.14,4.96],[3.544,11.17,4.067]])
    }
    if(location.hash==='#frasco')walker.place(['Frasco',null,[7.814,15.59,4.96],[8.754,15.25,4.5295]])
    if(location.hash==='#velas'){
      walker.exitPhoto?.()
      walker.place(['Velas',null,[1.442,5.293,5],[.822,5.293,4.478]])
    }
  }
  return state
}
