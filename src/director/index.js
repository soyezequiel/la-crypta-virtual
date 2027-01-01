import * as T from 'three'
import {worldHistory} from './world.js'
import {rollingVideo} from './history-video.js'
import {related,reviewTake,reviewSummary} from './related.js'
import {tools} from './proposals.js'
import {desktop} from './desktop.js'
import {historyBuffer,replay} from './motion.js'
import {api,recorder} from './media.js'
import {spatial,capture,colors} from './spatial.js'
import {depthReader} from './depth.js'
import {jpeg} from './inspection.js'

export async function mountDirector(game,scene,wake,home,futbol,smoke){
  const {state,camera,walker,renderer}=game
  const request=api(),history=historyBuffer(game),rolling=rollingVideo()
  const world=worldHistory(game,home,futbol,smoke,history),player=replay(game,world)
  const ink=spatial(game,scene,home.materials,world.registry)
  const readDepth=depthReader(renderer)
  let before,soundFiles={},page='main',reviewing=false,cleanShot,headset
  function snapshot(){
    const data=history.snapshot()
    data.world=world.snapshot()
    before=rolling.snapshot()
    if(before)data.preRoll={duration:before.duration,frames:before.frames}
    return data
  }
  function clearHistory(){
    history.clear()
    rolling.clear()
    world.clear()
  }
  ink.root.add(player.space)
  const pc=desktop(action,player)
  document.querySelector('#menu .keys')?.prepend(Object.assign(document.createElement('span'),{textContent:'F8 · Modo Director'}))
  const mic=recorder(notify,take=>save(undefined,take).catch(saveError),game.sound)
  let active=false,busy=false,visible=false,menuHistory,draft,voice,clip,shot
  let confirmation,exitPress,menuCapture,subject
  function clearSubject(){
    subject=null
    if(!menuCapture)return
    menuCapture.removeFromParent()
    menuCapture.material.map.dispose()
    menuCapture.material.dispose()
    menuCapture=null
    ink.overlayTarget(null)
  }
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
    if(reviewing&&current)return '#'+current.id+' · '+reviewSummary(current.events.at(-1).text||current.status)+' · X revisar'
    if(subject)return subject.object+' · Gatillo marca · A graba · X menú'
    if(ink.edit.tool!=='draw')return tools[ink.edit.tool]+' · Gatillo para marcar · X herramientas'
    if(ink.lines.length)return 'B deshacer · Mantené B para salir · A grabar · X menú'
    return (current?'#'+current.id+' · '+current.status+' · ':'')+'Lateral agarra · Gatillo dibuja · A voz y video · B salir · X menú'
  }
  function render(){
    pc.render(notes,current,selected,data)
    pc.mode(current?.id)
    ink.badges(active&&!reviewing&&(!pc.drawer.hidden||current)?notes:[],confirmation)
    ink.show(reviewing?null:data,colors[current?.status])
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
  let screenKind
  function clearMedia(){
    audio?.pause()
    if(audio)URL.revokeObjectURL(audio.src)
    audio=null
    if(photoURL)URL.revokeObjectURL(photoURL)
    if(screen){
      screen.removeFromParent()
      screen.material.map.dispose();screen.material.dispose();screen.geometry.dispose()
      screen=null
    }
    screenKind=photoURL=null
    if(pc.photo.open)pc.photo.close()
  }
  function reset(){
    clearSubject()
    selection++
    player.stop()
    mic.cancel()
    clearMedia()
    ink.clear()
    ink.markers(true)
    soundFiles={}
    page='main'
    pc.tool.value='draw'
    voice=clip=trigger=current=data=undefined
    pc.note.blur()
    pc.note.value=''
    draft=null
    render()
  }
  function open(list=false){
    if(active)return
    if(busy)return
    const historyAtStart=menuHistory||snapshot()
    rolling.clear()
    menuHistory=null
    confirmation=null
    reviewing=false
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
    notify(state.immersive?'Lateral agarra · Gatillo dibuja · A voz y video · B salir · X menú':'Clic para marcar · Arrastrá para dibujar · M para grabar')
    refresh().catch(e=>notify(e.message))
  }
  function returnToGame(){
    if(menuCapture)menuCapture.visible=false
    active=visible=false
    exitPress=null
    pc.note.blur()
    pc.ui.hidden=true
    if(!state.immersive&&state.active)renderer.domElement.requestPointerLock()?.catch(state.directorFocus)
    clearHistory()
    wake()
  }
  function exit(note,warning=''){
    const wasActive=active
    active=false
    reviewing=false
    before=null
    exitPress=null
    confirmation=note?{note,until:performance.now()+4000,warning,unmarked:!current&&!ink.lines.length}:null
    visible=!!confirmation
    pc.ui.hidden=true
    pc.review.hidden=true
    reset()
    if(confirmation)ink.scale()
    ink.hide()
    game.viewer.resetView()
    clearHistory()
    if(wasActive&&!state.immersive&&state.active)renderer.domElement.requestPointerLock()?.catch(state.directorFocus)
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
    const i=index??reviewTake(note),revision=++selection
    const saved=await request('/'+id+'/'+i+'.json')
    if(revision!==selection)return
    reset()
    current=note;selected=i;data=saved
    before=null
    history.clear()
    world.clear()
    render()
    pc.drawer.hidden=reviewing
    const e=note.events.at(-1)
    notify('#'+id+' · '+note.status+' · '+(e.text||e.transcript||e.place||'').slice(0,65))
    return true
  }
  async function reviewNext(after=reviewing?current?.id||'':''){
    const queue=notes.filter(n=>n.status==='Para revisar').sort((a,b)=>Number(a.id)-Number(b.id))
    const next=queue.find(n=>Number(n.id)>Number(after))||queue[0]
    if(!next){reviewing=false;pc.review.hidden=true;ink.markers(true);return notify('Sin cambios para revisar')}
    if(!await load(next.id))return
    reviewing=true
    noticeUntil=0
    pc.drawer.hidden=true
    pc.review.hidden=false
    pc.reviewTitle.textContent='#'+current.id+' · '+(current.events.at(-1).text||data.place)
    player.go(data)
    headset?.recenter()
    clearHistory()
    ink.markers(false)
    ink.edit.hideSaved()
  }
  function saveError(e){notify(e.message+' · Conservé el borrador. Volvé a intentar')}
  async function save(status,take){
    const form=new FormData()
    const contextTarget=subject
    const text=[contextTarget?.object,pc.note.value.trim()].filter(Boolean).join(' · ')
    if(current){
      form.set('id',current.id)
      form.set('status',status||'Reabierto')
    }
    if(status&&!current)return notify('Seleccioná una nota')
    if(!status&&!ink.lines.length&&!text&&!voice&&!take)return notify('Marcá una superficie, escribí o grabá un mensaje')
    form.set('text',text)
    busy=true
    notify('Guardando en esta PC…')
    const recording=take?.then(({voice:recorded,clip:video,extras})=>{
      if(!recorded)return false
      voice=recorded;clip=video;soundFiles=extras
      return true
    })
    let background=false,saved=false
    try{
      if(!current||ink.lines.length||voice||take){
        const context=draft||snapshot()
        const previous=before
        ink.end()
        ink.hide()
        ink.markers(false)
        cleanShot=null
        const frames=await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>{shot=null;reject(Error('Sin imagen. Volvé a guardar.'))},5000)
          shot=(gl,x,y,w,h,texture,region,array)=>{
            if(!cleanShot)return
            shot=null
            clearTimeout(timer)
            try{
              const {eye,level,image:clean}=cleanShot
              const image=capture(gl,x,y,w,h,!!state.immersive)
              const depth=readDepth(eye,w,h,texture,region,array).catch(()=>null)
              // Encode both screenshots and the diagnostics from the original
              // canvases while the audio decoders validate the recording.
              const inspection=clean.then(canvas=>ink.inspect(canvas,eye,level,depth)).catch(error=>{
                context.inspectionError=error.message
                return {targets:ink.lines.flatMap(line=>line.slice(0,1))}
              })
              resolve(Promise.all([image.then(c=>jpeg(c,.88)),clean.then(c=>jpeg(c,.88)),inspection,recording]))
              if(!status&&!reviewing){
                background=true
                returnToGame()
                if(!state.immersive)pc.saveStatus('Guardando en esta PC…')
              }
            }catch(e){reject(e)}
          }
          wake()
        })
        const [marked,clean,{targets,...photos},valid]=frames
        if(valid===false)return notify('Voz vacía o dañada. Volvé a grabar. Conservé el borrador.')
        form.set('image',marked,'captura.jpg')
        form.set('clean',clean,'limpia.jpg')
        for(const [name,blob] of Object.entries(photos))if(blob)form.set(name,blob,name+'.jpg')
        if(previous)form.set('before',previous.blob,'previo.webm')
        if(contextTarget)targets.unshift(contextTarget)
        const focus=targets[0]
        form.set('data',JSON.stringify({...context,lines:ink.lines,focus,targets,proposals:ink.edit.items}))
      }
      for(const [key,blob] of Object.entries(soundFiles))form.set(key,blob,key+'.webm')
      if(voice&&voice===clip)form.set('audioFromVideo','1')
      else if(voice)form.set('audio',voice,'voz.webm')
      if(clip)form.set('video',clip,'vista.webm')
      const warning=voice&&!clip?' · Solo voz, video no disponible':''
      const note=await request('',form)
      saved=true
      notes=[note,...notes.filter(n=>n.id!==note.id)]
      lastPointer?.pulse(.55,55)
      if(reviewing&&active){
        reset()
        await reviewNext(note.id)
      }else if(!status&&(active||background))exit(note,warning)
      else{
        reset()
        if(active)await load(note.id)
      }
      const message='Guardado · #'+note.id+' · '+note.status+warning
      notify(message)
      if(background&&!state.immersive)pc.saveStatus(message,4000)
    }finally{
      if(recording)await recording.catch(()=>{})
      if(background&&!saved){
        if(menuCapture)menuCapture.visible=true
        active=visible=true
        pc.saveStatus('')
        pc.ui.hidden=!!state.immersive
        if(!state.immersive&&document.pointerLockElement)document.exitPointerLock()
        wake()
      }
      cleanShot=null;busy=false;ink.markers(!reviewing)
    }
  }
  async function media(kind,index){
    if(!current)return notify('Seleccioná una nota')
    if(screen&&screenKind===kind)return clearMedia()
    // A review can target a different recording from the last one.
    const i=index??selected
    if(!current.events[i]?.[kind])return notify('La nota no incluye ese archivo')
    const id=current.id
    const video=kind==='video'||kind==='before'
    const ext={image:'jpg',audio:current.events[i].audioFromVideo?'video.webm':'webm',
      game:'game.webm',mix:'mix.webm',video:'video.webm',before:'before.webm'}[kind]||kind+'.jpg'
    const blob=await request('/'+id+'/'+i+'.'+ext)
    if(id!==current?.id)return
    clearMedia()
    if(['audio','game','mix'].includes(kind)){
      audio=new Audio(URL.createObjectURL(blob))
      return audio.play()
    }
    photoURL=URL.createObjectURL(blob)
    if(!state.immersive)return pc.preview(photoURL,video)
    screenKind=kind
    let map
    if(video){
      audio=document.createElement('video')
      audio.src=photoURL
      audio.playsInline=true
      await audio.play()
      map=new T.VideoTexture(audio)
    }else map=await new T.TextureLoader().loadAsync(photoURL)
    if(id!==current?.id||kind!==screenKind){map.dispose();return}
    const aspect=video?audio.videoWidth/audio.videoHeight:map.image.width/map.image.height
    map.colorSpace=T.SRGBColorSpace
    screen=new T.Mesh(new T.PlaneGeometry(Math.min(1,aspect),Math.min(1,1/aspect)),new T.MeshBasicMaterial({map,depthTest:false}))
    screen.position.set(0,0,-1).applyQuaternion(camera.quaternion).add(camera.position)
    screen.quaternion.copy(camera.quaternion)
    ink.root.add(screen)
    notify('Repetí la opción para ocultar')
  }
  async function action(code,head){
    const [cmd,arg]=code.split('/')
    if(busy||mic.ending||mic.busy&&!['release','cancelVoice','exit'].includes(cmd))return
    try{
      if(cmd==='body'){
        clearSubject()
        subject={id:'xr/body/'+arg,object:'Cuerpo · '+arg,source:'src/xr/tracking.js',p:camera.position.toArray()}
        return notify(subject.object+' · Mostrá el gesto y grabá con A')
      }
      if(cmd==='exit')return exit()
      if(cmd==='tools'||cmd==='more'||cmd==='main'){
        page=cmd
        return notify(cmd==='main'?'Menú principal':cmd==='more'?'Evidencia de la nota seleccionada':'Elegí una herramienta')
      }
      if(cmd==='tool'){
        ink.edit.set(arg)
        pc.tool.value=ink.edit.tool
        return notify(tools[ink.edit.tool]+' · Arrastrá sobre el objeto')
      }
      if(cmd==='push'||cmd==='pull')return notify(ink.edit.nudge(cmd==='push'?-.1:.1)?'Propuesta ajustada 10 cm':'Primero seleccioná Mover y marcá un objeto')
      if(cmd==='tour'){await refresh();return await reviewNext()}
      if(cmd==='original')return await media('image',0)
      if(cmd==='new'){reviewing=false;pc.review.hidden=true;reset();draft=snapshot();return notify('Nueva anotación')}
      if(cmd==='drawer'){pc.drawer.hidden=!pc.drawer.hidden;return await refresh()}
      if(cmd==='note'){reviewing=false;pc.review.hidden=true;return await load(arg)}
      if(cmd==='event')return await load(current.id,+arg)
      if(['audio','game','mix','image','video','before','clean','objects','collision','depth'].includes(cmd))return await media(cmd,arg===undefined?undefined:+arg)
      if(cmd==='closePhoto')return pc.photo.close()
      if(cmd==='retry'){
        await request('/'+current.id+'/'+arg+'.retry',new FormData())
        return notify('Transcripción en cola')
      }
      if(cmd==='related'){
        const matches=notes.filter(n=>related(n,current))
        if(!matches.length)return notify('Sin anotaciones relacionadas')
        return await load(matches[0].id)
      }
      if(cmd==='next'||cmd==='back'){
        const i=notes.findIndex(n=>n.id===current?.id)
        return await load(notes[i<0?0:(i+(cmd==='next'?1:-1)+notes.length)%notes.length]?.id)
      }
      if(cmd==='undo'){ink.undo();return notify('Trazo deshecho')}
      if(cmd==='record'){clearMedia();player.stop();draft??=snapshot();ink.markers(false);return mic.begin()}
      if(cmd==='release')return mic.end()
      if(cmd==='cancelVoice'){mic.cancel();return notify('Grabación cancelada')}
      if(cmd==='save')return await save()
      const status={approve:'Aprobado',review:'Para revisar',progress:'En progreso',analyze:'Analizado',reopen:'Reabierto'}[cmd]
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
        if(cmd==='go'){clearMedia();player.go(data);head?.recenter();clearHistory();return notify('#'+current.id+' · '+data.place)}
        clearMedia()
        player.start(data,cmd==='third')
        pc.drawer.hidden=true
      }
    }catch(e){notify(e.message+' · Revisá la conexión y volvé a intentar')}
  }
  function begin(pointer,x,y){
    if(busy||player.active||mic.busy)return
    ink.move(pointer,x,y)
    const id=ink.select()
    if(ink.edit.tool==='draw'&&id&&!ink.lines.length&&id!==current?.id){action('note/'+id);return}
    draft??=snapshot()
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
    if(e.target.tagName==='SELECT'&&['ArrowUp','ArrowDown','Enter','Space','Home','End'].includes(code))return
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
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&!state.immersive){menuHistory=null;clearHistory()}
  })
  function suspend(){
    exitPress=null
    if(mic.busy&&!mic.ending)action('cancelVoice')
    ink.end();ink.hide();trigger=null
    clearHistory()
  }
  function buttons(){
    const options=items=>items.map(([label,cmd])=>[label,'director:'+cmd])
    if(!player.active&&reviewing)return options([['Aprobar','approve'],['Sigue mal','reopen'],['Siguiente','tour'],
      ['Ver original','original'],['Escuchar','audio'],['Trayectoria','play'],['Guardar','save'],['Deshacer','undo'],['Salir','exit']])
    if(!player.active&&page==='tools')return options([...Object.entries(tools).map(([id,label])=>[label,'tool/'+id]),
      ['Fondo −10 cm','push'],['Frente +10 cm','pull'],['Deshacer','undo'],['Menú principal','main'],
      ['Mano izquierda','body/izquierda'],['Mano derecha','body/derecha'],['Cuerpo y brazos','body/brazos']])
    if(!player.active&&page==='more')return options([['Video previo','before'],['Video','video'],['Audio juego','game'],
      ['Mezcla','mix'],['Limpia','clean'],['Objetos','objects'],['Colisiones','collision'],['Profundidad','depth'],
      ['Analizado','analyze'],['Geometría','geometry'],['Menú principal','main'],['Relacionada','related']])
    const entries=player.active?
      [['Pausa / seguir','pause'],['Velocidad','speed'],['Terminar','stop'],['Cuadro anterior','prevFrame'],['Cuadro siguiente','nextFrame']]:
      [['Volver','resume'],['Guardar','save'],['Deshacer','undo'],['Nota anterior','back'],['Siguiente nota','next'],['Ir al lugar','go'],
        ['Escuchar','audio'],['Trayectoria','play'],['Captura','image'],['Aprobar','approve'],['Reabrir','reopen'],['Nueva','new'],
        ['En progreso','progress'],['Para revisar','review'],['Salir del modo','exit'],['Herramientas','tools'],['Revisar cambios','tour'],['Evidencia','more']]
    return entries.map(([label,cmd])=>[label,'director:'+cmd])
  }
  function baseFrame(gl,x,y,w,h,eye){
    if(!state.active||document.hidden&&!state.immersive)return
    if(!active)rolling.frame(gl,x,y,w,h,!!state.immersive,world.redraw,game.xrMetrics?.scale<.84)
    else if(shot)cleanShot={image:capture(gl,x,y,w,h,!!state.immersive),eye:eye.clone(),level:walker.level}
  }
  let cleanView=false
  return {beginFrame:world.beginFrame,
    cleanView(enabled){cleanView=enabled},
    probe(){return {...world.metrics,quality:game.viewer.quality}},
    get active(){return active},get visible(){return visible},buttons,hint,suspend,
    get canGrab(){return active&&!busy&&!player.active},
    frame(now){
      if(!state.active)return false
      if(!player.active){
        history.sample(now)
        world.sample(now)
      }
      player.update(now)
      updateMarker()
      if(active){ink.scale();pc.tick(data)}
      renderStart=performance.now()
      return visible
    },
    draw(){
      if(state.active&&!player.active)history.renderTime(performance.now()-renderStart)
      const gl=renderer.getContext()
      baseFrame(gl,0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,camera)
      world.finish()
      if(!visible||cleanView)return
      const clear=renderer.autoClear
      try{
        renderer.autoClear=false
        renderer.render(ink.root,camera)
        mic.frame(gl,0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,false)
        shot?.(gl,0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,game.viewer.u.depth.value)
      }finally{renderer.autoClear=clear}
    },
    annotate(snapshot){
      if(!active||!overlay){snapshot.material.map.dispose();snapshot.material.dispose();return}
      menuCapture=snapshot
      overlay.add(snapshot)
      ink.overlayTarget(snapshot)
      subject={id:'xr/menu',object:snapshot.name,source:'src/xr/panel.js',p:snapshot.position.toArray()}
      notify('Menú fijado · Marcá con el gatillo y grabá con A')
    },
    attach(target){
      if(!busy)exit()
      clearHistory()
      overlay=target
      overlay.userData.clean=baseFrame
      overlay.add(ink.root)
      overlay.userData.capture=(gl,x,y,w,h,texture,region,array)=>{
        mic.frame(gl,x,y,w,h,true)
        shot?.(gl,x,y,w,h,texture,region,array)
      }
      ink.root.visible=false
    },
    detach(){
      if(!busy)exit()
      ink.root.removeFromParent()
      ink.root.visible=true
      delete overlay.userData.clean
      delete overlay.userData.capture
      overlay=null
      menuHistory=null
    },
    track(now,left,right,queue,jumped,pose,menuOpen){
      if(!active&&!menuOpen)menuHistory=null
      if(!player.active){
        history.sample(now,left,right,queue,jumped,pose)
        world.sample(now)
      }
      if(!active&&(queue.includes('menu')||queue.includes('gameMenu')))menuHistory=snapshot()
      updateMarker()
      ink.root.visible=visible
      if(active){player.update(now);ink.scale()}
    },
    renderTime(ms){history.renderTime(ms);world.finish()},
    command(intent,head){
      if(typeof intent!=='string'||!intent.startsWith('director:'))return false
      headset=head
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
        if(item.intent==='release'&&item.button==='trigger'&&item.source===trigger){trigger=null;ink.end()}
      }
      if(!pointer||pointer.source!==trigger)ink.end()
    }}
}
