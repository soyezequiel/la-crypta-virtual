import * as T from 'three'
import {desktop} from './desktop.js'
import {historyBuffer,replay} from './motion.js'
import {api,recorder} from './media.js'
import {spatial,capture,colors} from './spatial.js'

export async function mountDirector(game,scene,wake,materials){
  const {state,camera,walker,renderer}=game
  const request=api(),history=historyBuffer(game),player=replay(game)
  const ink=spatial(game,scene,materials)
  ink.root.add(player.space)
  const pc=desktop(action,player)
  document.querySelector('#menu .keys')?.prepend(Object.assign(document.createElement('span'),{textContent:'F8 · Modo Director'}))
  const mic=recorder(notify,(audio,video)=>{voice=audio;clip=video;action('save')})
  let active=false,busy=false,visible=false,menuHistory,draft,voice,clip,shot
  let confirmation,exitPress
  let notes=[],current,selected,data,message='',trigger,lastPointer,overlay,noticeUntil=0
  let audio,photoURL,screen,selection=0,renderStart
  function notify(text){
    message=text
    noticeUntil=performance.now()+4500
    pc.notify(text)
    wake()
  }
  function hint(){
    if(shot)return ''
    if(exitPress)return 'Soltá B para deshacer · Mantené para salir'
    if(busy||mic.busy||performance.now()<noticeUntil)return message
    if(player.active)return 'Trayectoria · '+(player.frame.t/1000).toFixed(1)+' s · X controles'
    if(ink.lines.length)return 'B deshacer · Mantené B para salir · A grabar · X menú'
    return (current?'#'+current.id+' · '+current.status+' · ':'')+'Gatillo dibuja · A voz y video · B salir · X menú'
  }
  function render(){
    pc.render(notes,current,selected,data)
    pc.mode(current?.id)
    ink.badges(active?notes:[],confirmation)
    ink.show(data,colors[current?.status])
    wake()
  }
  async function refresh(){
    notes=await request()
    if(current)current=notes.find(n=>n.id===current.id)
    render()
  }
  await refresh()
  setInterval(()=>{
    if(document.hidden||busy)return
    if(active||notes.some(n=>n.events.some(e=>e.recognition==='En cola'))){
      request().then(next=>{
        if(!busy&&JSON.stringify(next)!==JSON.stringify(notes)){
          notes=next
          if(current)current=notes.find(n=>n.id===current.id)
          render()
        }
      }).catch(()=>notify('Sin conexión al servidor local'))
    }
  },4000)
  function reset(){
    selection++
    player.stop()
    mic.cancel()
    audio?.pause()
    if(audio)URL.revokeObjectURL(audio.src)
    audio=null
    if(photoURL)URL.revokeObjectURL(photoURL)
    if(screen){
      screen.removeFromParent()
      screen.material.map.dispose();screen.material.dispose();screen.geometry.dispose()
      screen=null
    }
    if(pc.photo.open)pc.photo.close()
    ink.clear()
    voice=clip=trigger=current=data=undefined
    pc.note.blur()
    pc.note.value=''
    draft=null
    render()
  }
  function open(list=false){
    if(active)return
    const historyAtStart=menuHistory||history.snapshot()
    menuHistory=null
    confirmation=null
    active=visible=true
    reset()
    draft=historyAtStart
    const crouch=walker.crouchLocked
    walker.stop();walker.crouchLocked=crouch
    state.interactions.xr('cancel')
    ink.targets()
    pc.drawer.hidden=!list
    pc.ui.hidden=!!state.immersive
    if(document.pointerLockElement)document.exitPointerLock()
    notify(state.immersive?'Gatillo dibuja · A voz y video · B salir · X menú':'Clic para marcar · Arrastrá para dibujar · M para grabar')
    refresh().catch(e=>notify(e.message))
  }
  function exit(note,warning=''){
    active=false
    exitPress=null
    confirmation=note?{note,until:performance.now()+4000,warning,unmarked:!current&&!ink.lines.length}:null
    visible=!!confirmation
    pc.ui.hidden=true
    reset()
    if(confirmation)ink.scale()
    ink.hide()
    game.viewer.resetView()
    history.clear()
    if(!state.immersive&&state.active)renderer.domElement.requestPointerLock()?.catch(state.directorFocus)
    wake()
  }
  function updateMarker(){
    if(!confirmation)return
    if(performance.now()>=confirmation.until){
      visible=false
      confirmation=null
      ink.badges([])
      game.viewer.resetView()
      wake()
    }else ink.scale()
  }
  async function load(id,index){
    const note=notes.find(n=>n.id===id)
    if(!note)return notify('Sin anotaciones')
    if(ink.lines.length||pc.note.value||voice||mic.busy)return notify('Guardá o cancelá la anotación actual')
    const i=index??note.latest,revision=++selection
    const saved=await request('/'+id+'/'+i+'.json')
    if(revision!==selection)return
    reset()
    current=note;selected=i;data=saved
    render()
    pc.drawer.hidden=false
    const e=note.events.at(-1)
    notify('#'+id+' · '+note.status+' · '+(e.text||e.transcript||e.place||'').slice(0,65))
  }
  async function save(status){
    const form=new FormData()
    const text=pc.note.value.trim()
    if(current){
      form.set('id',current.id)
      form.set('status',status||'Pendiente')
    }
    if(status&&!current)return notify('Seleccioná una nota')
    if(!status&&!ink.lines.length&&!text&&!voice)return notify('Marcá una superficie, escribí o grabá un mensaje')
    form.set('text',text)
    busy=true
    notify('Guardando en esta PC…')
    try{
      if(!current||ink.lines.length){
        const snapshot=draft||history.snapshot()
        ink.hide()
        form.set('data',JSON.stringify({...snapshot,lines:ink.lines}))
        const image=await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>{shot=null;reject(Error('Sin imagen. Volvé a guardar.'))},5000)
          shot=(...args)=>{
            shot=null
            clearTimeout(timer)
            try{capture(...args).then(resolve,reject)}catch(e){reject(e)}
          }
          wake()
        })
        form.set('image',image,'captura.jpg')
      }
      if(voice&&voice===clip)form.set('audioFromVideo','1')
      else if(voice)form.set('audio',voice,'voz.webm')
      if(clip)form.set('video',clip,'vista.webm')
      const warning=voice&&!clip?' · Solo voz, video no disponible':''
      const note=await request('',form)
      notes=[note,...notes.filter(n=>n.id!==note.id)]
      lastPointer?.pulse(.55,55)
      if(!status&&active)exit(note,warning)
      else{
        reset()
        if(active)await load(note.id)
      }
      notify('Guardado · #'+note.id+' · '+note.status+warning)
    }finally{busy=false}
  }
  async function media(kind,index){
    if(!current)return notify('Seleccioná una nota')
    const i=index??current.events.findLastIndex(e=>e[kind])
    if(i<0)return notify('Sin '+(kind==='image'?'captura':'audio'))
    const id=current.id
    const video=kind==='video'||current.events[i].audioFromVideo
    const blob=await request('/'+id+'/'+i+(kind==='image'?'.jpg':video?'.video.webm':'.webm'))
    if(id!==current?.id)return
    if(kind==='audio'){
      audio?.pause()
      if(audio)URL.revokeObjectURL(audio.src)
      audio=new Audio(URL.createObjectURL(blob))
      return audio.play()
    }
    if(photoURL)URL.revokeObjectURL(photoURL)
    photoURL=URL.createObjectURL(blob)
    if(!state.immersive)return pc.preview(photoURL,kind==='video')
    if(screen){screen.visible=!screen.visible;return}
    const map=new T.TextureLoader().load(photoURL)
    map.colorSpace=T.SRGBColorSpace
    screen=new T.Mesh(new T.PlaneGeometry(1,.95),new T.MeshBasicMaterial({map,depthTest:false}))
    screen.position.set(0,0,-1).applyQuaternion(camera.quaternion).add(camera.position)
    screen.quaternion.copy(camera.quaternion)
    ink.root.add(screen)
    notify('Captura original · X → Captura para ocultar')
  }
  async function action(code,head){
    const [cmd,arg]=code.split('/')
    if(busy||mic.ending||mic.busy&&!['release','cancelVoice','exit'].includes(cmd))return
    try{
      if(cmd==='exit')return exit()
      if(cmd==='new'){reset();draft=history.snapshot();return notify('Nueva anotación')}
      if(cmd==='drawer'){pc.drawer.hidden=!pc.drawer.hidden;return await refresh()}
      if(cmd==='note')return await load(arg)
      if(cmd==='event')return await load(current.id,+arg)
      if(cmd==='audio'||cmd==='image'||cmd==='video')return await media(cmd,arg===undefined?undefined:+arg)
      if(cmd==='closePhoto')return pc.photo.close()
      if(cmd==='retry'){
        await request('/'+current.id+'/'+arg+'.retry',new FormData())
        return notify('Transcripción en cola')
      }
      if(cmd==='next'||cmd==='back'){
        const i=notes.findIndex(n=>n.id===current?.id)
        return await load(notes[i<0?0:(i+(cmd==='next'?1:-1)+notes.length)%notes.length]?.id)
      }
      if(cmd==='undo'){ink.undo();return notify('Trazo deshecho')}
      if(cmd==='record'){player.stop();draft??=history.snapshot();return mic.begin()}
      if(cmd==='release')return mic.end()
      if(cmd==='cancelVoice'){mic.cancel();return notify('Grabación cancelada')}
      if(cmd==='save')return await save()
      const status={approve:'Aprobado',review:'Para revisar',progress:'En progreso',reopen:'Pendiente'}[cmd]
      if(status)return await save(status)
      if(cmd==='stop')return player.stop()
      if(cmd==='geometry')return data&&ink.geometry(data)
      if(cmd==='pause'&&player.active)return player.toggle()
      if(cmd==='prevFrame'||cmd==='nextFrame'){
        if(player.active)player.seek(player.index+(cmd==='prevFrame'?-1:1))
        return
      }
      if(cmd==='speed'){
        const rates=[.25,.5,1,2]
        player.speedTo(rates[(rates.indexOf(player.speed)+1)%4])
        return notify('Velocidad '+player.speed+'×')
      }
      if(cmd==='play'||cmd==='third'||cmd==='go'){
        if(!data&&notes.length)await load(notes[0].id)
        if(!data)return notify('Seleccioná una nota')
        if(cmd==='go'){player.go(data);head?.recenter();history.clear();return notify('#'+current.id+' · '+data.place)}
        player.start(data,cmd==='third')
        pc.drawer.hidden=true
      }
    }catch(e){notify(e.message+' · Revisá la conexión y volvé a intentar')}
  }
  function begin(pointer,x,y){
    if(busy||player.active||mic.busy)return
    ink.move(pointer,x,y)
    const id=ink.select()
    if(id&&!ink.lines.length&&id!==current?.id){action('note/'+id);return}
    draft??=history.snapshot()
    ink.begin()
    ink.move(pointer,x,y)
    if(!ink.hit)notify('Apuntá a una superficie')
    else notify([ink.hit.object,ink.hit.material].join(' · '))
  }
  function key(e){
    if(state.immersive||!state.active)return
    const down=e.type==='keydown',code=e.code
    if(!active&&!['F8','F9','F10'].includes(code)){
      if(down&&!e.repeat&&['KeyE','KeyG','KeyF','KeyR','Space','KeyC','KeyQ'].includes(code))history.input(code)
      return
    }
    e.stopImmediatePropagation()
    if(!down){if(code==='KeyM'&&mic.busy)action('release');return}
    if(pc.photo.open){if(code==='Escape')pc.photo.close();return}
    if(e.target===pc.note&&!['Escape','F8','F9','F10'].includes(code)&&(code!=='Enter'||e.shiftKey))return
    e.preventDefault()
    if(e.repeat)return
    if(!active){open(code==='F9');if(code==='F10')action('play');return}
    if(code==='Escape'&&player.active)return player.stop()
    if(code==='Escape'||code==='F8')action('exit')
    if(code==='F9')action('drawer')
    if(code==='F10')action('play')
    if(code==='KeyZ'&&e.ctrlKey)action('undo')
    if(code==='Enter')action('save')
    if(code==='KeyM')action('record')
  }
  for(const event of ['keydown','keyup'])window.addEventListener(event,key,true)
  window.addEventListener('pointerdown',e=>{
    if(!active&&state.active&&!state.immersive)history.input('botón '+e.button)
  },true)
  pc.ui.onpointerdown=e=>{
    if(e.target!==pc.ui||e.button!==0)return
    pc.note.blur()
    pc.ui.setPointerCapture(e.pointerId)
    begin(null,e.clientX,e.clientY)
  }
  pc.ui.onpointermove=e=>{if(ink.drawing&&!busy)ink.move(null,e.clientX,e.clientY)}
  pc.ui.onpointerup=pc.ui.onpointercancel=()=>ink.end()
  for(const type of ['pointerdown','pointerup','click','mouseup','mousedown','wheel','contextmenu'])
    pc.ui.addEventListener(type,e=>e.stopPropagation())
  window.addEventListener('blur',()=>{if(active&&!state.immersive)suspend()})
  function suspend(){
    exitPress=null
    if(mic.busy&&!mic.ending)action('cancelVoice')
    ink.end();ink.hide();trigger=null
    history.clear()
  }
  function buttons(){
    const entries=player.active?
      [['Pausa / seguir','pause'],['Velocidad','speed'],['Terminar','stop'],['Cuadro anterior','prevFrame'],['Cuadro siguiente','nextFrame']]:
      [['Volver','resume'],['Guardar','save'],['Deshacer','undo'],['Nota anterior','back'],['Siguiente nota','next'],['Ir al lugar','go'],
        ['Escuchar','audio'],['Trayectoria','play'],['Captura','image'],['Aprobar','approve'],['Reabrir','reopen'],['Nueva','new'],
        ['En progreso','progress'],['Para revisar','review'],['Salir del modo','exit'],['Geometría','geometry']]
    return entries.map(([label,cmd])=>[label,'director:'+cmd])
  }
  return {get active(){return active},get visible(){return visible},buttons,hint,suspend,
    frame(now){
      if(!state.active)return false
      if(!player.active)history.sample(now)
      player.update(now)
      updateMarker()
      if(active){ink.scale();pc.tick(data)}
      renderStart=performance.now()
      return visible
    },
    draw(){
      if(state.active&&!player.active)history.renderTime(performance.now()-renderStart)
      if(!visible)return
      const clear=renderer.autoClear
      try{
        renderer.autoClear=false
        renderer.render(ink.root,camera)
        const gl=renderer.getContext()
        mic.frame(gl,0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,false)
        shot?.(gl,0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
      }finally{renderer.autoClear=clear}
    },
    attach(target){
      exit()
      history.clear()
      overlay=target
      overlay.add(ink.root)
      overlay.userData.capture=(gl,x,y,w,h)=>{
        mic.frame(gl,x,y,w,h,true)
        shot?.(gl,x,y,w,h)
      }
      ink.root.visible=false
    },
    detach(){
      exit()
      ink.root.removeFromParent()
      ink.root.visible=true
      delete overlay.userData.capture
      overlay=null
      menuHistory=null
    },
    track(now,left,right,queue,jumped,pose){
      history.sample(now,left,right,queue,jumped,pose)
      if(!active&&(queue.includes('menu')||queue.includes('gameMenu')))menuHistory=history.snapshot()
      updateMarker()
      ink.root.visible=visible
      if(active){player.update(now);ink.scale()}
    },
    renderTime:history.renderTime,
    command(intent,head){
      if(typeof intent!=='string'||!intent.startsWith('director:'))return false
      if(intent==='director:start')open()
      else action(intent.slice(9),head)
      return true
    },
    input(pointer,queue,ui,pressed,execute,toggle){
      lastPointer=pointer
      if(exitPress){
        if(!pressed.has('menu')){
          exitPress=null
          action('undo')
        }else if(performance.now()-exitPress>=750){
          pointer?.pulse(.4,35)
          exit()
        }
        return
      }
      if(!pressed.has('jump')&&mic.busy)action('release')
      if(busy||mic.busy)return
      if(!pointer||ui.open||player.active)ink.hide()
      else if(!busy)ink.move(pointer)
      for(const item of queue){
        if(item==='menu'||item==='sit'||item==='gameMenu'){
          ink.end();trigger=null
          if(item==='menu'&&!ui.open){
            if(ink.lines.length)exitPress=performance.now()
            else if(voice)notify('Guardá de nuevo con X o elegí Salir del modo para descartar')
            else exit()
            return
          }
          toggle()
          continue
        }
        if(ui.open){
          if(item.intent==='interact'){execute('interact',pointer);ui.update(pointer,false,false);break}
          continue
        }
        if(item==='jump'){ink.end();trigger=null;action('record');return}
        if(item.intent==='interact'&&pointer){
          trigger=item.source
          begin(pointer)
        }
        if(item.intent==='release'&&item.source===trigger){trigger=null;ink.end()}
      }
      if(!pointer||pointer.source!==trigger)ink.end()
    }}
}
