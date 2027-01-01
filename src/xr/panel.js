import {preferences} from './preferences.js'
import * as T from 'three'

// The browser HUD is outside the headset. Reuse its visibility decisions,
// including range, closed doors, chat expiry and player departure.
function visitorLabels(overlay,game){
  const labels=new Map()
  const geometry=new T.PlaneGeometry(1,.25)
  function create(){
    const canvas=document.createElement('canvas')
    canvas.width=640
    canvas.height=160
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false}))
    mesh.renderOrder=-1
    overlay.add(mesh)
    return mesh
  }
  function paint(mesh,name,chat){
    const map=mesh.material.map
    const ctx=map.image.getContext('2d')
    ctx.clearRect(0,0,640,160)
    ctx.fillStyle='#19140fe0'
    ctx.font='600 34px system-ui'
    const width=chat?630:Math.min(630,ctx.measureText(name).width+44)
    ctx.beginPath()
    ctx.roundRect(320-width/2,4,width,chat?152:52,24)
    ctx.fill()
    ctx.textAlign='center'
    ctx.fillStyle='#ffda9e'
    ctx.fillText(name,320,41,600)
    if(chat){
      ctx.fillStyle='#fff5e7'
      ctx.font='29px system-ui'
      const chars=Array.from(chat)
      for(let i=0;i<3;i++)ctx.fillText(chars.slice(i*47,i*47+47).join(''),320,78+32*i,590)
    }
    map.needsUpdate=true
  }
  function remove(key,mesh){
    mesh.removeFromParent()
    mesh.material.map.dispose()
    mesh.material.dispose()
    labels.delete(key)
  }
  return {
    update(open){
      const avatars=game.multiplayer?.avatars
      for(const [key,mesh] of labels)if(!avatars?.has(key))remove(key,mesh)
      if(!avatars)return
      for(const [key,{tag,root}] of avatars){
        let mesh=labels.get(key)
        if(open||tag.hidden){
          if(mesh)mesh.visible=false
          continue
        }
        if(!mesh){mesh=create();labels.set(key,mesh)}
        mesh.visible=true
        const name=tag.children[1].textContent,bubble=tag.children[2]
        const chat=bubble.hidden?'':bubble.textContent
        if(mesh.name!==name||mesh.userData.chat!==chat){
          mesh.name=name
          mesh.userData.chat=chat
          paint(mesh,name,chat)
        }
        mesh.position.copy(root.position)
        mesh.position.z+=1.96-.5*root.crouch
        mesh.quaternion.copy(game.camera.quaternion)
        mesh.scale.setScalar(Math.max(.8,game.camera.position.distanceTo(mesh.position)*.48))
      }
    },
    dispose(){
      for(const [key,mesh] of labels)remove(key,mesh)
      geometry.dispose()
    }
  }
}

// Draw the controls at a real stereo depth. Repaint only on a change of
// label, microphone state or hovered action.
export function panel(game,tour){
  const overlay=new T.Scene()
  const labels=visitorLabels(overlay,game)
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=768
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const plane=new T.Mesh(new T.PlaneGeometry(1,.75),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,depthTest:false
  }))
  const cursor=new T.Mesh(new T.SphereGeometry(.009,12,8),new T.MeshBasicMaterial({
    color:0xffbe75,transparent:true,depthTest:false,depthWrite:false
  }))
  cursor.renderOrder=2
  const beam=new T.Mesh(new T.CylinderGeometry(.001,.002,1,6),new T.MeshBasicMaterial({
    color:0xffdfb3,transparent:true,opacity:.52,depthWrite:false,depthTest:false
  }))
  overlay.add(plane,beam,cursor)
  const up=new T.Vector3(0,1,0),local=new T.Ray(),inverse=new T.Matrix4()
  const {camera,walker,state}=game
  const actions=[
    ['Volver','close'],['Micrófono','mic'],['Ajustar manos','fit'],
    ['Sentarme','sit'],['Agacharme','crouch'],['Devolver','return'],
    ['Ajustes','prefs'],['Chocar manos','highFive'],['Ahora no','skipFive'],
    ['Tomar café','sip'],['Soltar','drop'],['Giro','turn'],
    ['Recentrar','center'],['Zap','coin'],['Salir de VR','exit']
  ]
  const restore=[['Restablecer objetos','confirmObjects'],['',''],['Cancelar','back']]
  const prefs=preferences()
  let settings,resultPage=0
  const diagnostics=[['Actualizar','stats'],['Recorrido','tour'],['Volver','back']]
  const ready=[['Comenzar','benchmark'],['Último informe','report'],['Volver','stats']]
  const resultsPage=[['‹ Anterior','earlier'],['Volver','stats'],['Siguiente ›','later']]
  function results(){
    if(!open)toggle()
    buttons=resultsPage
    resultPage=0
    previous=''
  }
  let report
  const restoreSolo=[['Restablecer objetos','confirmSolo'],['',''],['Cancelar','back']]
  const solo=()=>{
    const lab=game.multiplayer
    return !!game.resetLocal&&!lab?.identity&&!lab?.mesh&&!lab?.shared&&!lab?.xrAccess?.pending&&!signing
  }
  const localVoice=[['Activar mic. local','enableMirror'],['',''],['Cancelar','back']]
  const allowed=()=>{
    const lab=game.multiplayer
    return !!(lab?.identity&&lab.admin?.canRestore(lab.identity.account))
  }
  let restoring=false,revision=0
  async function restoreAll(){
    const lab=game.multiplayer,life=lab?.lifecycle,owner=lab?.identity
    if(restoring||!allowed()||life?.closed){status='Sin permiso para restablecer objetos';return}
    restoring=true
    status='Confirmá con la cuenta autorizada'
    const current=++revision
    try{
      const ok=await lab.admin.act('objects')
      if(current===revision&&!life?.closed&&lab.identity===owner)
        status=ok?'Objetos restablecidos':'Revisá los permisos de tu cuenta'
    }catch{if(current===revision)status='No se pudo firmar el cambio'}
    finally{
      if(current===revision){
        restoring=false
        access?.cancelApproval?.()
        buttons=actions
        previous=''
      }
    }
  }
  const offsets=[['Acercar','0-'],['Alejar','0+'],['Volver','back'],
    ['Bajar','1-'],['Subir','1+'],['Restablecer','resetFit'],
    ['Hacia adentro','2-'],['Hacia afuera','2+'],['Inclinar ↑','3+'],
    ['Inclinar ↓','3-'],['Izquierda','fitLeft'],['Derecha','fitRight']]
  const readFit=side=>[0,1,2,3].map(i=>T.MathUtils.clamp(Number(localStorage.getItem('crypta.xr.fit.'+side+i)??localStorage.getItem('crypta.xr.fit'+i))||0,-8,8))
  const fits={left:readFit('left'),right:readFit('right')}
  let side='right',fit=fits[side]
  let turnMode=Number(localStorage.getItem('crypta.xr.turn'))||0
  let open=false,hover=-1,previous='',places,page=0
  const access=game.multiplayer?.xrAccess
  const account=[['Nostr · app','byPhone'],['Invitado','guest'],['Volver','back']]
  let signing=false,status='',buttons=actions
  function join(){
    if(!open)toggle()
    places=null
    buttons=account
    status=''
    if(access?.extension)account[3]=['Nostr · extensión','extension']
    previous=''
  }
  function cancel(){
    if(signing)access.cancel()
    if(restoring){revision++;restoring=false;access?.cancelApproval?.()}
    signing=false
    status=''
  }
  function browse(step){
    if(!places)places=state.xrPlaces()
    const pages=Math.ceil(places.length/12)
    page=(page+step+pages)%pages
    buttons=places.slice(page*12,page*12+12).map(([id,name])=>[name,id])
    buttons[12]=['Anterior','prev']
    buttons[13]=['Menú','back']
    buttons[14]=['Siguiente','next']
    previous=''
  }
  function toggle(){
    cancel()
    open=!open
    places=null
    page=0
    buttons=actions
    hover=-1
    if(import.meta.env.MODE==='director'&&state.director.active)buttons=state.director.buttons()
    if(open){
      plane.quaternion.setFromEuler(new T.Euler(Math.PI/2-.13,0,-walker.yaw,'ZXY'))
      plane.scale.setScalar(.74)
      plane.position.set(0,0,-.66).applyQuaternion(plane.quaternion).add(camera.position)
    }
  }
  function box(x,y,w,h,r,color){
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fillStyle=color
    ctx.fill()
  }
  function text(label,x,y,size,color='#fff4e0',width=950){
    ctx.fillStyle=color
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='600 '+size+'px system-ui'
    ctx.fillText(label,x,y,width)
  }
  function update(pointer,target,hands){
    const joined=!!game.multiplayer?.identity
    if(buttons===restoreSolo&&!solo()){buttons=actions;previous=''}
    if(buttons===account&&joined){buttons=actions;signing=false;previous=''}
    const code=(signing||restoring)&&access?.code
    const mic=state.microphone
    const live=!!mic.track?.enabled
    const voice=mic.error?'Revisar micrófono':live?'Micrófono activo':mic.mode==='open'?'Esperando permiso':'Micrófono apagado'
    let presence=document.getElementById('presence')?.textContent||'Explorando a solas'
    if(import.meta.env.MODE==='director'&&state.director.active)presence=state.director.hint()
    const notice=document.querySelector('#gestures [role=status]:not([hidden])')?.textContent
    hover=-1
    let distance=pointer?.distance??1.45
    if(open&&pointer){
      plane.updateMatrixWorld()
      local.copy(pointer.ray).applyMatrix4(inverse.copy(plane.matrixWorld).invert())
      if(local.direction.z<-.001&&local.origin.z>0){
        distance=-local.origin.z/local.direction.z
        const x=(local.origin.x+local.direction.x*distance+.5)*1024-44
        const y=(.375-local.origin.y-local.direction.y*distance)*1024-175
        hover=buttonAt(x,y)
        distance*=plane.scale.x
      }
    }else if(!open){
      plane.scale.setScalar(1)
      plane.quaternion.copy(camera.quaternion)
      plane.position.set(0,-.128,-1.14).applyQuaternion(camera.quaternion).add(camera.position)
    }
    beam.visible=!!pointer&&open
    cursor.visible=!!pointer&&(open||target)
    if(pointer){
      const {ray}=pointer
      distance=Math.min(5.8,distance)
      ray.at(distance,cursor.position)
      const start=Math.min(distance,.11)
      ray.at((distance+start)*.5,beam.position)
      beam.quaternion.setFromUnitVectors(up,ray.direction)
      beam.scale.y=distance-start
      const hit=open?hover>=0:target
      cursor.material.color.setHex(hit?0x6dffcf:0xffbe75)
      cursor.scale.setScalar(distance*(hit?1.15:.72))
    }
    let hint=hands?'Pinza derecha para usar · Izquierda para menú o mantené para caminar':
      'B abre el menú · Gatillo para usar · Mantené el agarre para sostener'
    let label=tour?.hint||notice||''
    if(import.meta.env.MODE==='director'&&state.director.active)hint='Gatillo para elegir · X para cerrar'
    if(import.meta.env.MODE==='director'&&!state.director.active)hint='B · Anotar este menú   /   Y · Volver al juego'
    if(import.meta.env.MODE==='director'&&state.director.active)label=state.director.hint()
    const bar=mic.error?voice:''
    plane.visible=!!(open||label||bar)
    const invite=document.querySelector('#gestures button:nth-child(3):not([hidden])')
    if(open&&buttons===settings)buttons=settings=prefs.buttons()
    const key=[buttons===settings?JSON.stringify(settings):'',open,hover,live,signing,restoring,allowed(),solo(),mic.mirror,status,!!code,signing&&access.status,label,bar,presence,hands,walker.seated?.id,walker.crouchLocked,joined,!!invite].join('|')
    if(key===previous)return
    previous=key
    ctx.clearRect(0,0,1024,768)
    if(open){
      box(8,8,1008,752,32,'#101b1ff5')
      box(38,35,7,99,3,'#f4bc79')
      box(45,154,934,2,1,'#446166')
      text(buttons===settings?prefs.title:buttons===resultsPage?'Informe del recorrido':buttons===ready?'Recorrido automático':buttons===diagnostics?'Rendimiento':buttons===account?'Entrar en grupo':places?'Lugares':'La Crypta',512,65,53)
      text(buttons===account?'Micrófono apagado al entrar':places?(page+1)+' / '+Math.ceil(places.length/12):presence,512,126,29,'#f4bc79')
      actions[1][0]=joined?(live?'Silenciar':'Activar mic.'):'Grupo / Nostr'
      if(import.meta.env.MODE==='director')actions[1]=['Modo Director','director:start']
      actions.length=15
      if(joined&&!allowed())actions[15]=['','']
      if(!solo())actions[16]=['Saludar','wave']
      if(!joined)actions[15]=mic.mirror?['Apagar mic. local','mirror']:['Voz en espejo','mirror']
      else if(allowed())actions[15]=['Restablecer objetos','restore']
      if(solo())actions[16]=['Restablecer objetos','restoreSolo']
      if(game.xrMetrics)actions[17]=['Rendimiento','stats']
      actions[3][0]=walker.seated?'Levantarme':'Sentarme'
      actions[4][0]=walker.crouchLocked?'Pararme':'Agacharme'
      actions[11][0]=['Giro 30°','Giro continuo','Giro apagado'][turnMode]
      actions[7][0]=invite?'Aceptar':'Chocar manos'
      actions[8]=invite?['Ahora no','skipFive']:['Lugares','places']
      buttons.forEach(([name],i)=>{
        if((signing||restoring)&&i!==2||!name)return
        const x=44+i%3*316,y=175+Math.floor(i/3)*93
        const focused=i===hover
        box(x,y,302,81,12,focused?'#ffcc8e':buttons[i][1]?'#264147':'#182c30')
        text(name,x+151,y+40,32,focused?'#191410':'#fff4e0',271)
      })
      if(buttons===ready){
        text('Sentate y mirá al frente',512,338,42,'#ffcc8e')
        text('La vista salta entre ambientes cada 5 segundos.',512,420,32)
        text('Se mide el rendimiento después de cada cambio.',512,477,32)
        text('B interrumpe y te devuelve al punto de partida.',512,534,32)
        text('Solo en solitario, de pie en el juego y con las manos libres.',512,625,29)
        text(status,512,701,28,'#ffcc8e')
      }else if(buttons===resultsPage){
        const run=tour.latest,row=run?.rows[resultPage]
        if(!row)text('Todavía no hay mediciones.',512,410,36)
        else{
          const {ms,peak,gpu,memory,world}=row
          text((resultPage+1)+' / '+run.rows.length+'   ·   '+row.name,512,308,39,'#ffcc8e')
          text(row.appFPS+' FPS de '+row.hz+' Hz   ·   Cuadro p95 '+ms.interval.p95+' ms',512,372,32)
          text('CPU '+ms.cpu.p95+' ms   ·   GPU '+(gpu?gpu.p95+' ms':'sin contador')+'   ·   p95',512,426,30)
          text((row.issue||'Mayor tiempo p95')+'   ·   '+peak[0]+' '+peak[1]+' ms',512,480,31,'#ffcc8e')
          text(world[0]+' dibujos   ·   '+(world[1]/1e6).toFixed(2)+' M triángulos   ·   '+row.perEye.join(' × '),512,539,28)
          text(memory.textures+' texturas   ·   '+memory.geometries+' geometrías'+(memory.heapMiB?'   ·   JS '+memory.heapMiB+' MiB':''),512,589,27)
          text(row.frames+' cuadros   ·   '+row.estimatedMisses+' intervalos perdidos estimados',512,638,27)
          text((run.cancelled?'Parcial · ':'')+'De mayor a menor tiempo de cuadro p95   ·   '+run.skipped.length+' omitidos',512,704,26,'#ffcc8e')
        }
      }else if(buttons===diagnostics){
        const {appFPS,hz,assumedHz,ms,perEye,world,reflections,scale,gpu,lastGrab}=report
        const tris=world[1]+reflections.reduce((total,r)=>total+(r.triangles||0),0)
        text(appFPS+' FPS  ·  '+hz+' Hz'+(assumedHz?' estimados':''),512,323,50,'#ffcc8e')
        text(perEye.join(' × ')+' por ojo   ·   Escala '+Math.round(scale*100)+' %',512,399,34)
        text('CPU p95  '+ms.cpu.p95+' ms'+(gpu?'   ·   GPU p95  '+gpu.p95+' ms':''),512,462,32)
        text((tris/1e6).toFixed(2)+' M de triángulos con reflejos',512,522,32)
        text('Último agarre  ·  '+(lastGrab?.candidate||'Sin objeto'),512,596,29,'#ffcc8e',910)
        text('La lectura resume hasta 360 fotogramas recientes.',512,687,27)
      }else if(buttons===restore||buttons===restoreSolo||buttons===localVoice){
        if(code){
          ctx.imageSmoothingEnabled=false
          ctx.drawImage(code,312,268,400,400)
          ctx.imageSmoothingEnabled=true
        }else if(buttons===restore||buttons===restoreSolo){
          text(buttons===restore?'Afecta a todos los visitantes':'Solo en esta visita local',512,347,42,'#ffcc8e')
          text('Suelta los objetos en mano, devuelve los demás a su lugar',512,434,30,'#fff4e0',913)
          text('y repara los rotos. Las puertas y la partida se conservan.',512,488,30,'#fff4e0',913)
        }else{
          text('Tu boca acompaña el volumen de tu voz.',512,335,37)
          text('El micrófono solo se usa en este visor.',512,414,32)
          text('No se graba ni se transmite tu voz.',512,464,32,'#ffcc8e')
        }
        text(status,512,708,28,'#ffcc8e',905)
      }else if(buttons===offsets){
        text((side==='left'?'Izquierda':'Derecha')+' · Inclinación '+(fit[3]*3)+'°',512,590,34)
        text('Avance '+fit[0]+' cm     Altura '+fit[1]+' cm     Separación por mano '+fit[2]+' cm',512,655,30,'#ffcc8e')
      }else if(buttons===account){
        if(code){
          ctx.imageSmoothingEnabled=false
          ctx.drawImage(code,326,268,372,372)
          ctx.imageSmoothingEnabled=true
        }
        text(signing?access.status:status||'Elegí cómo entrar a la casa compartida',512,signing?674:460,30,'#ffcc8e',932)
        text(signing?'Volver cancela el ingreso':'Con Nostr · app, escaneá el QR desde la vista transmitida del visor.',512,715,25,'#fff4e0',932)
      }else{
        if(buttons.length<=15)text(notice||status||hint,512,681,27,'#fff4e0')
        if(import.meta.env.MODE==='director'&&!state.director.active)text(hint,512,731,25,'#e0c5a5',910)
        if(import.meta.env.MODE!=='director')
          text(status||mic.error||(hands?'Tocá con el índice o hacé pinza':'Tocá con el índice · A salto · X asiento · Y grupo o micrófono'),512,buttons.length>15?731:720,25,'#e0c5a5',910)
      }
    }else{
      if(label){
        let split=-1
        if(import.meta.env.MODE==='director'&&state.director.active&&label.length>52){
          const mid=Math.floor(label.length/2)
          const a=label.lastIndexOf(' ',mid),b=label.indexOf(' ',mid)
          split=b<0||a>=0&&mid-a<b-mid?a:b
        }
        if(split>0){
          box(14,557,996,113,36,'#171410ed')
          text(label.slice(0,split),512,592,33)
          text(label.slice(split+1),512,635,33)
        }else{
          box(14,584,996,86,36,'#171410ed')
          text(label,512,627,36)
        }
      }
      if(bar){
        box(300,682,424,65,28,'#171410ed')
        text(bar,512,715,29,live?'#70f3c1':'#ffcd8e',396)
      }
    }
    map.needsUpdate=true
  }
  const tip=new T.Vector3()
  function buttonAt(x,y){
    if(x<0||x>=948||y<0||y>=558||x%316>=302||y%93>=81)return -1
    const i=Math.floor(y/93)*3+Math.floor(x/316)
    return buttons[i]?.[1]&&(!signing&&!restoring||i===2)?i:-1
  }
  function touch(left,right){
    // Require a fresh crossing from in front, including after a page
    // change. Holding a fingertip against the glass must not repeat.
    if(!open){left.inFront=right.inFront=false;return}
    for(const hand of [right,left]){
      if(!hand.visible){hand.inFront=false;continue}
      tip.copy(hand.indexTip).applyMatrix4(inverse)
      if(tip.z>.06)hand.inFront=true
      if(!hand.inFront||tip.z>.012)continue
      hand.inFront=false
      const i=buttonAt((tip.x+.5)*1024-44,(.375-tip.y)*1024-175)
      if(i>=0&&tip.z>-.09){hover=i;return hand}
    }
  }
  function select(){
    const action=buttons[hover]?.[1]
    hover=-1
    if(action==='mic'&&!game.multiplayer?.identity)return join()
    if(action==='prefs'||action?.startsWith?.('pref:')){
      if(action==='pref:reset:1'){buttons=[['Restablecer','resetPrefs'],['',''],['Cancelar','prefs']];previous='';return}
      if(action!=='prefs')prefs.act(action)
      buttons=settings=prefs.buttons()
      previous=''
      return
    }
    if(action==='resetPrefs'){
      prefs.act('pref:reset:1')
      buttons=settings=prefs.buttons()
      previous=''
      return
    }
    if(action==='tour'){buttons=ready;status='';previous='';return}
    if(action==='benchmark'&&(!solo()||walker.seated||game.bottles.carrying)){
      status='Salí del grupo, levantate en el juego y soltá los objetos.'
      previous=''
      return
    }
    if(action==='report')return results()
    if(action==='earlier'||action==='later'){
      const n=tour.latest?.rows.length||1
      resultPage=(resultPage+n+(action==='earlier'?-1:1))%n
      previous=''
      return
    }
    if(action==='stats'&&game.xrMetrics){
      report=game.xrMetrics.report()
      buttons=diagnostics
      previous=''
      return
    }
    if(buttons===account&&action&&action!=='back'){
      if(!access){status='Visita compartida no disponible en esta sala';return}
      signing=true
      access.start(action)?.then(()=>{
        if(signing&&!access.pending){status=access.status;signing=false}
      })
      return
    }
    if(action==='mirror'&&!game.multiplayer?.identity){
      if(state.microphone.mirror)state.microphone.stopMirror()
      else buttons=localVoice
      status='';previous=''
      return
    }
    if(action==='enableMirror'){
      if(!game.multiplayer?.identity)state.microphone.toggleMirror()
      buttons=actions;previous=''
      return
    }
    if(action==='restoreSolo'&&solo()){buttons=restoreSolo;status='';previous='';return}
    if(action==='confirmSolo'){
      status=solo()&&game.resetLocal()!==false?'Objetos restablecidos':'El modo local ya no está disponible'
      buttons=actions;previous=''
      return
    }
    if(action==='restore'&&allowed()){buttons=restore;status='';previous='';return}
    if(action==='confirmObjects'){void restoreAll();return}
    if(action==='fit'){buttons=offsets;previous='';return}
    if(buttons===offsets&&action&&action!=='back'){
      if(action==='fitLeft'||action==='fitRight'){
        side=action==='fitLeft'?'left':'right'
        fit=fits[side]
      }else if(action==='resetFit')fit.fill(0)
      else{
        const i=Number(action[0])
        fit[i]=T.MathUtils.clamp(fit[i]+(action[1]==='+'?1:-1),-8,8)
      }
      fit.forEach((n,i)=>localStorage.setItem('crypta.xr.fit.'+side+i,String(n)))
      previous=''
      return
    }
    if(action==='turn'){
      turnMode=(turnMode+1)%3
      localStorage.setItem('crypta.xr.turn',String(turnMode))
      previous=''
      return
    }
    if(action==='places')return browse(0)
    if(action==='next'||action==='prev')return browse(action==='next'?1:-1)
    if(action==='back'){
      cancel()
      places=null
      buttons=actions
      previous=''
      return
    }
    return action
  }
  function freeze(){
    if(signing||restoring||buttons===account)return null
    const snapshot=plane.clone()
    const copy=canvas.cloneNode()
    copy.getContext('2d').drawImage(canvas,0,0)
    snapshot.material=plane.material.clone()
    snapshot.material.transparent=false
    snapshot.material.alphaTest=.1
    snapshot.material.map=new T.CanvasTexture(copy)
    snapshot.material.map.colorSpace=T.SRGBColorSpace
    snapshot.renderOrder=-2
    snapshot.name='Menú VR · '+(buttons[hover]?.[0]||'La Crypta')
    snapshot.updateMatrixWorld()
    return snapshot
  }
  return {freeze,results,fits,get fit(){return fit},overlay,toggle,join,update,touch,select,showVisitors:()=>labels.update(open),
    get turnMode(){return turnMode},get open(){return open},
    dispose(){
      cancel()
      state.microphone.stopMirror?.()
      labels.dispose()
      map.dispose()
      for(const mesh of overlay.children){mesh.geometry.dispose();mesh.material.dispose()}
    }}
}
