import {recommended,rememberQuality} from './quality'
import {photoStart,detailView} from './photo-view'
const stops=[
  [4,'Salón de billar','Piso 1'],[30,'Estudio','Piso 1'],[3,'Comedor','Piso 1'],
  [8,'Hall de entrada','Piso 1'],[9,'Escalera principal','Piso 1'],[10,'Descanso','Piso 2'],[32,'Cocina','Piso 1'],
  [86,'Pileta de entrada','Cocina'],[87,'Cocina del fondo','Piso 1'],[88,'Barra y hornos','Cocina'],
  [17,'Palier','Piso 2'],[12,'Oficina','Piso 2'],[13,'Balcón','Piso 2'],
  [35,'Estudio superior','Piso 2'],[16,'Cuarto del fondo','Piso 2'],
  [20,'Escalera de servicio','Piso 1'],[23,'Pasillo del damero','Planta baja'],
  [22,'Sala de pufs','Planta baja'],[40,'Cochera','Planta baja'],
  [41,'Cuarto delantero','Planta baja'],[42,'Anexo del frente','Planta baja'],
  [27,'Lavadero','Planta baja'],[29,'Patio bajo','Planta baja'],
  [46,'Contrafrente','Jardín'],[47,'Jardín','Exterior'],[49,'Fachada','Exterior'],[7,'Zaguán','Piso 1'],
  [33,'Escritorio del frente','Piso 2'],[34,'Baño del frente','Piso 2'],[50,'Balcón del frente','Piso 2'],[51,'Recepción','Planta baja'],
  [52,'Muro de firmas','Piso 1'],[53,'Escenario del jardín','Exterior'],
  [54,'Escalinata de calle','Exterior'],[55,'Portón de calle','Exterior'],[56,'Isotipo del frente','Exterior'],
  [57,'Laptop del estudio','Piso 1'],[58,'Brasero','Jardín'],[59,'Neón del jardín','Jardín'],
  [60,'Bandera de Gadsden','Jardín'],[61,'Herrajes del comedor','Piso 1'],
  [62,'Café en el jardín','Exterior'],[63,'Rincón del balcón','Piso 2'],
  [64,'Mesa de trabajo','Piso 2'],[65,'Depósito','Planta baja'],
  [66,'Cafetería','Piso 1'],[67,'Afiches del comedor','Piso 1'],
  [68,'Villanueva desde la entrada','Exterior'],[69,'Barrio desde el jardín','Exterior'],
  [70,'Vereda de Villanueva','Exterior'],
  [71,'Copa LABITCONF','Salón de billar'],[72,'Metegol','Patio bajo'],
  [73,'Dispenser','Palier'],[74,'Cafetera','Cafetería'],[75,'Lavarropas','Lavadero'],
  [76,'Vitral del hall','Hall'],[77,'Chimenea','Salón','1000156552'],
  [77,'Kodak Ektar H35N','Chimenea','1000156555'],[77,'Burn the Fiat','Chimenea','1000156559'],
  [77,'Guardachispas','Chimenea','1000156549'],[31,'Baño de cortesía','Piso 1'],
  [31,'Stickers del baño','Piso 1','1000156569'],[78,'Cristalero','Zaguán'],
  [79,'Obelisco de mesa','Comedor'],[80,'Vista del Obelisco','Jardín'],[81,'Moneda de Bitcoin','Jardín'],
  [82,'Postnet','Cafetería'],[83,'Top de zaps','Cafetería'],[84,'Café caliente','Cafetería'],[85,'Cielo de zaps','Jardín'],
]
const $=s=>document.querySelector(s)
export function controls(walker,viewer,go,views,pc,sound,monument,pay,cafe,wall,bottles,play){
  const canvas=$('#world'), menu=$('#menu'),touch=$('#touch')
  const state={active:false}
  const motion=$('#bodycam')
  motion.defaultChecked=motion.checked=walker.bodycam=!matchMedia('(prefers-reduced-motion: reduce)').matches
  const action=$('#use'),hud=$('#interaction')
  const activate=()=>{
    const on=monument.toggle()
    if(on)sound.discover()
    viewer.resetView()
    tip(on?'Obelisco encendido · Mirá hacia el mural desde el jardín':'Obelisco apagado')
  }
  function concert(){
    if(sound.muted){tip('Subí Música en Ajustes para escuchar el escenario');return}
    sound.toggleStage()
    if(!state.active)tip(sound.playing?'Suena el escenario · E para detener':'Escenario en silencio')
  }
  function checkout(target){
    if(!target)return false
    pause()
    close()
    sound.enable()
    pay.open(target)
    return true
  }
  function visitWall(e){
    const item=wall.target(e)
    if(!item)return false
    pause();close();wall.open(item)
    return true
  }
  function interact(){
    if(bottles.release('interact')||bottles.use()||visitWall()||cafe.use())return
    if(checkout(pay.target())||play.use())return
    if(monument.nearby())activate()
    else if(sound.atStage())concert()
    else if(pc.nearby())pc.toggle()
    else if(state.active)walker.doors.toggle(walker)
  }
  function point(e){
    if(bottles.held||bottles.use(e)||visitWall(e)||cafe.use(e))return true
    if(checkout(pay.target(e))||play.use(e))return true
    if(monument.hit(e)){activate();return true}
    if(sound.atStage(e)){concert();return true}
    return pc.click(e)||(state.active&&walker.doors.tap(walker.camera,e))
  }
  action.onclick=()=>interact()
  let throwing=false
  canvas.addEventListener('mousedown',e=>{
    if(document.pointerLockElement!==canvas||pay.active||wall.active)return
    if(e.button===2)bottles.setInspection(true)
    if(e.button===0)throwing=bottles.beginCharge('mouse')
  })
  window.addEventListener('mouseup',e=>{
    if(e.button===2)bottles.setInspection(false)
    if(e.button===0)bottles.finishCharge('mouse')
  })
  canvas.addEventListener('click',e=>{
    if(e.button===0&&!throwing&&document.pointerLockElement===canvas)interact()
    throwing=false
  })
  canvas.addEventListener('contextmenu',e=>{if(bottles.carrying)e.preventDefault()})
  window.addEventListener('wheel',e=>{
    if(!state.active||pay.active||wall.active||e.ctrlKey&&!walker.crouching)return
    const amount=e.deltaY*(e.deltaMode===0?.001:e.deltaMode===1?.035:.25)
    if(bottles.zoom(Math.max(-.18,Math.min(.18,amount))))e.preventDefault()
  },{passive:false})
  state.prompt=()=>{
    const laptop=pc.nearby(),mini=monument.nearby(),terminal=pay.target(),stage=sound.atStage()
    const ink=wall.target()
    const item=play.target()
    const panel=cafe.atPanel()
    const door=walker.doors.nearby(walker.camera,walker.yaw)
    action.classList.toggle('pool',!!item?.pool)
    action.classList.toggle('aiming',!!item?.precise)
    action.toggleAttribute('hidden',bottles.carrying||bottles.focused||cafe.aimed()||(!panel&&!item&&!door&&!laptop&&!mini&&!terminal&&!stage&&!ink))
    if(action.hidden)return
    const txt=panel?'Consultar cafetera':item?item.label:ink?(ink===true?'Dejar mi firma':'Ver firma'):stage?(sound.playing?'Detener música':'Escuchar escenario'):
      terminal?(terminal==='tv'?'Ver top de zaps':'Usar postnet'):mini?(monument.active?'Ocultar Obelisco':'Encender Obelisco'):laptop?pc.label():door.blocked?'Dejá espacio para girar':(door.open?'Cerrar ':'Abrir ')+door.label
    const label=action.querySelector('span')
    if(label.textContent!==txt)label.textContent=txt
    action.querySelector('b').toggleAttribute('hidden',!touch.hidden)
    if(!mini&&!stage)$('#tip').toggleAttribute('hidden',true)
  }
  let current=0,sensitivity=1,padId=null,look=null,tipTimeout
  let mouseSettlesAt=0
  const captureGraceMs=120
  const maxCaptureDelta=88
  const maxMouseDelta=360
  const tapSlop=6
  function toggle(id,open){
    const button=$(id),panel=$('#'+button.getAttribute('aria-controls'))
    panel.hidden=!(open??panel.hidden)
    button.setAttribute('aria-expanded',String(!panel.hidden))
  }
  function close(){toggle('#settings',false);toggle('#places',false)}
  function label(index){
    current=index
    const [,name,floor]=stops[current]
    $('#floor').textContent=floor
    $('#name').textContent=name
    for(const [i,button] of [...$('#rooms').children].entries())button.classList.toggle('chosen',i===index)
  }
  function select(index){
    walker.exitPhoto?.()
    label((index+stops.length)%stops.length)
    close()
    go(stops[current][0])
    const [id,,,detail]=stops[current]
    if(detail)detailView(walker,viewer,detail,()=>go(id))
    if(stops[current][0]===52){if(navigator.userActivation?.hasBeenActive)sound.enable();tip('Tocá la pared o presioná E para firmar')}
    if(stops[current][0]===85&&!$('#night').disabled){$('#night').checked=true;adjust();tip('Cielo nocturno · Los zaps encienden estrellas fugaces')}
    if(stops[current][0]===53)tip('Tocá el escenario o presioná E para escuchar')
    if(stops[current][0]===82)tip('Tocá el postnet o presioná E para enviar un zap')
    if(stops[current][0]===79)tip('Tocá la miniatura o presioná E')
    if(stops[current][0]===80&&!monument.active)tip('Activá «Obelisco de mesa» en el comedor')
    $('#enter span').textContent='Explorar'
  }
  state.skyView=()=>{pause();select(stops.findIndex(([id])=>id===85))}
  state.wallView=()=>select(stops.findIndex(([id])=>id===52))
  state.wallVisible=()=>!state.active&&stops[current][0]===52&&$('#rooms').hidden&&$('#prefs').hidden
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
  $('#places').onclick=()=>{toggle('#settings',false);toggle('#places');$('#rooms .chosen').scrollIntoView({block:'nearest'})}
  $('#settings').onclick=()=>{toggle('#places',false);toggle('#settings')}
  $('#prev').onclick=()=>select(current-1)
  $('#next').onclick=()=>select(current+1)
  $('#expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  if(!document.fullscreenEnabled)$('#expand').hidden=true
  const quality=$('#quality')
  quality.value=viewer.quality
  const hints={
    performance:'Al caminar o girar baja el detalle. Al frenar vuelve la nitidez.',
    balanced:'Resolución intermedia con sombras y reflejos simplificados.',
    high:'Máximo detalle, reflejos y suavizado de bordes.'
  }
  async function applyQuality(){
    const name=quality.value
    const hint=$('#qualityHint')
    hint.textContent=name!==viewer.quality&&name!=='performance'?'Cargando texturas…':hints[name]
    try{
      await viewer.setQuality(name)
      if(quality.value!==name)return
      hint.textContent=hints[name]
      rememberQuality(name)
      walker.onInput?.()
    }catch(error){
      console.error(error)
      quality.value=viewer.quality
      hint.textContent='No se pudieron cargar las texturas. Probá de nuevo.'
    }
  }
  $('#qualityHint').textContent=hints[quality.value]
  quality.onchange=applyQuality
  function adjust(changeFov=false){
    const ev=+$('#exposure').value,fov=walker.exitPhoto&&!changeFov?walker.camera.fov:+$('#fov').value
    sound.setVolume(+$('#ambience').value/100)
    sound.setMusic(+$('#music').value/100)
    $('#musicVolume').textContent=$('#music').value+'%'
    $('#volume').textContent=$('#ambience').value+'%'
    walker.bodycam=motion.checked
    sensitivity=+$('#speed').value
    const night=$('#night').disabled?viewer.u.night.value:Number($('#night').checked)
    if(walker.camera.fov!==fov||viewer.u.night.value!==night||viewer.u.bias.value!==ev){
      viewer.u.night.value=night
      viewer.u.bias.value=ev
      walker.camera.fov=fov
      viewer.resetView()
    }
    $('#ev').textContent=ev+' EV'
    $('#deg').textContent=$('#fov').value+'°'
    $('#sens').textContent=sensitivity+'×'
  }
  $('#prefs').oninput=e=>{if(e.target!==quality)adjust(e.target.id==='fov')}
  $('#reset').onclick=()=>{
    quality.value=recommended
    applyQuality()
    motion.checked=motion.defaultChecked
    if(!$('#night').disabled){
      $('#night').checked=false
      if($('#party').checked)$('#party').click()
    }
    for(const e of document.querySelectorAll('input[type=range]'))e.value=e.defaultValue
    adjust(true)
  }
  function tip(msg){
    clearTimeout(tipTimeout)
    $('#tip').textContent=msg
    $('#tip').hidden=false
    tipTimeout=setTimeout(()=>$('#tip').hidden=true,3100)
  }
  function resetInput(){
    bottles.cancel()
    throwing=false
    const pointers=[padId,look?.id]
    padId=null
    look=null
    for(const id of pointers){
      if(id!=null&&touch.hasPointerCapture(id))touch.releasePointerCapture(id)
    }
    $('#pad i').style.transform=''
    walker.stop()
  }
  let startingKey,startingShift
  function begin(mobile){
    close()
    resetInput()
    if(startingKey){walker.keys.add(startingKey);startingKey=null}
    if(startingShift){walker.keys.add(startingShift);startingShift=null}
    mouseSettlesAt=performance.now()+captureGraceMs
    walker.exitPhoto?.(true)
    state.active=true
    sound.explore(true)
    menu.hidden=true;touch.hidden=!mobile
    hud.dataset.input=mobile?'touch':'mouse'
    if(!state.introduced){
      if(mobile)tip('Movete con el círculo y arrastrá para mirar')
      else if(innerWidth<=1270)tip('WASD para caminar · Shift para correr · Ctrl o C para agacharte · Esc para pausar')
      state.introduced=true
    }
  }
  function pause(){
    if(!state.active)return
    state.active=false;action.hidden=true
    sound.explore(false)
    touch.hidden=true;menu.hidden=false;$('#tip').hidden=true
    delete hud.dataset.input
    if(document.pointerLockElement)document.exitPointerLock()
    resetInput()
    const p=walker.camera.position
    let nearest=0,dist=Infinity
    stops.forEach(([id],i)=>{
      const [x,y,z]=views[id-1][2]
      const d=(p.x-x)**2+(p.y-y)**2+4*(p.z-z)**2
      if(d<dist){nearest=i;dist=d}
    })
    // Close-up camera marks (trophy, mantel, etc.) are not distinct rooms.
    const salon=p.x<6.4&&p.y>3.48&&p.y<8.12&&p.z>4.22&&p.z<5.88
    label(salon?0:nearest)
    $('#enter span').textContent='Continuar'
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
    if(e.target.closest('button,aside'))return
    if(!$('#prefs').hidden||!$('#rooms').hidden)close()
    else if(!point(e))enter(e)
  }
  document.addEventListener('pointerlockchange',()=>document.pointerLockElement===canvas?begin(false):pause())
  window.addEventListener('blur',()=>{startingKey=startingShift=null;pause()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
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
    if(!bottles.rotate(movementX*sensitivity,movementY*sensitivity))walker.look(movementX*sensitivity,movementY*sensitivity)
  })
  const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight'])
  const actions=new Set(['KeyE','KeyF','KeyG','KeyR','KeyC','Space'])
  window.addEventListener('keydown',e=>{
    if(pay.active||wall.active||e.metaKey||e.altKey)return
    const skyShortcut=e.code==='KeyN'&&!$('#night').disabled&&!$('#prefs').hidden
    if(!state.active&&(!$('#prefs').hidden||!$('#rooms').hidden)&&e.code!=='Escape'&&!skyShortcut)return
    // Only capture gameplay combinations while the tour owns the keyboard.
    if(e.ctrlKey&&(!state.active||!movement.has(e.code)&&!actions.has(e.code)&&e.code!=='Escape'))return
    if(state.active){
      if(movement.has(e.code)){
        e.preventDefault()
        walker.keys.add(e.code)
        return
      }
      if(actions.has(e.code))e.preventDefault()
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
      if(e.code==='KeyR'&&bottles.release('return'))return
      if(e.code==='KeyF'&&bottles.held&&bottles.beginCharge('key'))return
      if(e.code==='KeyG'&&bottles.release('drop'))return
      if(e.code==='KeyF'&&cafe.act('sip'))return
      if(e.code==='KeyG'&&cafe.act('put'))return
      if(e.code==='KeyE'){interact();return}
    }
    if(e.code==='KeyN'&&!$('#night').disabled&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){$('#night').checked=!$('#night').checked;adjust();return}
    if(e.code==='Escape'){pause();close();return}
    if(state.active&&e.code==='Space'){
      e.preventDefault()
      if(!e.repeat)walker.jump()
      return
    }
    if(!state.active&&!e.target.matches('input,button')&&!e.repeat){
      if(e.code==='Enter')enter()
      if(e.code==='ArrowLeft')select(current-1)
      if(e.code==='ArrowRight')select(current+1)
    }
  })
  window.addEventListener('keyup',e=>{
    if(e.code===startingShift)startingShift=null
    if(e.code==='KeyF')bottles.finishCharge('key')
    if(e.code===startingKey)startingKey=null
    walker.keys.delete(e.code)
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
      look={id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false,canTap:true}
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
    if(!bottles.rotate(dx*sensitivity,dy*sensitivity))walker.look(dx*sensitivity*2,dy*sensitivity*2)
  }
  touch.onpointerup=touch.onpointercancel=touch.onlostpointercapture=e=>{
    if(e.pointerId===padId){
      padId=null
      walker.stick.set(0,0)
      $('#pad i').style.transform=''
    }
    if(e.pointerId!==look?.id)return
    const tap=e.type==='pointerup'&&look.canTap&&!look.dragging&&Math.hypot(e.clientX-look.x,e.clientY-look.y)<tapSlop
    look=null
    if(tap&&state.active&&!touch.hidden)point(e)
  }
  if(wall.request)state.wallView()
  else if(!photoStart(walker,viewer,select,stops)){
    const start={'#sillas':3,'#cocina':32,'#frasco':88,'#chimenea':77,'#velas':77,'#bano':31,'#balcon':13,'#cafe':84,'#dispenser':73}[location.hash]
    select(start?stops.findIndex(([id])=>id===start):0)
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
