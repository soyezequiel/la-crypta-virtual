import {roomAt,portals} from '../acoustics.js'
import {voiceMeter} from './voice-meter.js'
import {soundModel} from './visit-sounds.js'
import './social.css'

export function social(lab) {
  const {game,mesh,sounds}=lab
  const {camera,walker,doors,state,sound}=game
  const life=lab.lifecycle
  const {signal}=life
  const levels=portals(doors)
  const panel=document.createElement('section'), bar=document.createElement('form')
  panel.id='voice-panel'
  life.add(()=>panel.remove())
  life.add(()=>bar.remove())
  lab.dialog.querySelector('#members').prepend(panel)
  const input=state.microphone
  panel.innerHTML=`<strong>Voz por proximidad</strong>
    <small role="status"></small><button type="button">Ajustes de micrófono</button><div></div>`
  const mode=document.querySelector('#micMode').cloneNode(true)
  mode.id='voice'
  mode.setAttribute('aria-label','Micrófono')
  const info=panel.querySelector('small')
  info.before(mode)
  panel.querySelector('button').onclick=()=>{
    lab.dialog.close()
    if (document.querySelector('#prefs').hidden) document.querySelector('#settings').click()
    const settings=document.querySelector('#microphone')
    settings.open=true
    settings.querySelector('summary').focus()
  }
  bar.id='talk'
  bar.innerHTML=`<button type="button" id="voice-action" aria-pressed="false">
      <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/>
        <path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/><path class="slash" d="M2 2l20 20"/></svg>
      <span>Micrófono</span>
    </button>
    <button type="button">T · Escribir</button>
    <small hidden id="chat-range" role="status"></small>
    <div hidden id="chat-editor">
      <input maxlength="140" placeholder="Decí algo…" aria-label="Mensaje cercano" aria-describedby="chat-range" autocomplete="off" enterkeyhint="send">
      <button type="submit">Enviar</button>
      <button type="button" aria-label="Cerrar chat">×</button>
    </div>`
  document.body.append(bar)
  const [mic,chat,range,editor]=bar.children
  const micLabel=mic.querySelector('span')
  const touch=matchMedia('(pointer:coarse)').matches
  let prompted=false
  const [field,send,close]=editor.children
  let sendFailed=false,entered=false
  const muted=new Set(), sources=new Map()
  life.add(sounds.stop)
  function notify(event,account=lab.identity.account) {
    sounds.play(event,event==='join'||event==='leave' ? soundModel(lab.admin,account) : undefined)
  }
  function announceEntrance(){
    // Both the avatar assignment and the audio graph can arrive after login.
    if(lab.loaded&&sound.audio&&!entered){
      entered=true
      notify('join')
    }
  }
  function nearbyCue(peer,event) {
    if (muted.has(peer.account)) return
    const next=peer.nextCue ??= {}
    const now=performance.now()
    if (now<next[event]) return
    next[event]=now+250
    notify(event,peer.account)
  }
  const near=(pose,range)=>pose && camera.position.distanceTo(pose)<range
  const room=p=>roomAt(p.x,p.y,p.floor)
  function audible(p) {
    const {x,y}=camera.position
    return near(p,18) && (levels(roomAt(x,y,walker.level/25-.4)).get(room(p))||0)>.05
  }
  function visible(p) {
    const {x,y}=camera.position
    return near(p,9) && Math.abs(p.floor-walker.level/25+.4)<1.7 &&
      doors.visible(p,x,y,p.x-x,p.y-y) && levels(roomAt(x,y,walker.level/25-.4)).get(room(p))>.4
  }
  const connected=p=>p.channel?.readyState==='open' && !p.limited
  function audience(nearby,ready) {
    if (!ready) sendFailed=false
    const hint=!nearby?'No hay nadie cerca para leerte.':
      !ready?'Chat sin conexión. Probá de nuevo.':
      sendFailed?'No se pudo enviar. Volvé a intentar.':
      ready===1?'Chat con 1 persona cerca':`Chat con ${ready} personas cerca`
    if (range.textContent!==hint) range.textContent=hint
    if (send.disabled!==!ready) send.disabled=!ready
  }
  function detach(p) {
    const nodes=sources.get(p.id)
    if (!nodes) return
    sources.delete(p.id)
    life.run(()=>{nodes.el.srcObject=null})
    life.run(()=>nodes.level?.dispose())
    for (const node of [nodes.source,nodes.pan,nodes.gain]) life.run(()=>node?.disconnect())
  }
  function listen(p) {
    if (!p.pose || !p.stream || !sound.audio) return
    const {ctx,rooms,spatial}=sound.audio
    if (!sources.has(p.id)) {
      const el=new Audio()
      const nodes={el}
      sources.set(p.id,nodes)
      try {
        el.muted=true
        el.srcObject=p.stream
        el.play().catch(()=>{})
        nodes.source=ctx.createMediaStreamSource(p.stream)
        nodes.pan=spatial(p.pose,2.2)
        nodes.gain=ctx.createGain()
        // Preserve speech consonants when the listener turns away.
        nodes.pan.panningModel='equalpower'
        nodes.pan.rolloffFactor=1
        nodes.source.connect(nodes.pan).connect(nodes.gain)
      } catch (error) {
        detach(p)
        throw error
      }
    }
    const nodes=sources.get(p.id)
    const avatar=lab.avatars.get(p.id)
    if (avatar?.character || avatar?.basic) {
      nodes.level ??= voiceMeter(nodes.source)
    } else if (nodes.level) {
      nodes.level.dispose()
      nodes.level=null
    }
    const r=room(p.pose)
    if (nodes.room!==r) {
      nodes.room=r
      nodes.gain.disconnect()
      nodes.gain.connect(rooms.voice(r))
    }
    nodes.gain.gain.value=muted.has(p.account)||!audible(p.pose)?0:1
    for (const axis of ['X','Y','Z']) {
      nodes.pan['position'+axis].setTargetAtTime(p.pose[axis.toLowerCase()],ctx.currentTime,.035)
    }
  }
  let track,localMeter,pressed=false,micOpen=false
  // Announce intentional changes only. Pauses, mic tests, device swaps and
  // proximity filtering can all disable the actual track temporarily.
  function announceMic(open) {
    if (open===micOpen) return
    micOpen=open
    notify(open?'unmute':'mute')
    for (const peer of mesh.peers.values()) {
      if (!peer.limited && audible(peer.pose)) mesh.transmit(peer,{type:'mic',open})
    }
  }
  function update() {
    announceEntrance()
    const active=!!track && state.active
    if (!state.active && !editor.hidden) writing(false)
    const live=input.setLive(active && (mode.value==='open'||mode.value==='push'&&pressed))
    mic.classList.toggle('live',live)
    const level=live?Math.round((lab.voice?.local.level()||0)*20)*5:0
    mic.style.setProperty('--voice',level+'%')
    const shortcut=touch?'':'V · '
    const label=input.error?'Revisar micrófono':mode.value==='push'?(live?'Hablando':shortcut+'Hablar'):
      mode.value==='open'?(live?shortcut+'Silenciar':'Esperando permiso…'):shortcut+'Activar micrófono'
    if (micLabel.textContent!==label) micLabel.textContent=label
    if(mic.ariaPressed!==String(live))mic.ariaPressed=String(live)
    if(!prompted&&state.active&&!document.hidden&&!lab.dialog.open){
      prompted=true
      if(mode.value==='off'&&!input.error)mic.classList.add('invite')
    }
    if(mode.value!=='off'||input.error)mic.classList.remove('invite')
    let nearby=0,ready=0
    for (const p of mesh.peers.values()) {
      // Keep the disabled output attached between push-to-talk turns. The
      // microphone and its processed track remain disabled until pressed.
      const next=(live || active && mode.value==='push') && audible(p.pose) && !p.limited?track:null
      if (p.sender && p.sender.track!==next && !p.switching) {
        const sender=p.sender
        p.switching=true
        sender.replaceTrack(next).catch(()=>{}).finally(()=>{if (p.sender===sender) p.switching=false})
      }
      listen(p)
      const bubble=lab.avatars.get(p.id)?.tag.querySelector('b')
      if (editor.hidden && (!bubble || bubble.hidden)) continue
      const inRange=visible(p.pose)
      if (bubble && !bubble.hidden && (!inRange || p.bubbleUntil<performance.now())) bubble.hidden=true
      if (inRange) {
        nearby++
        if (connected(p)) ready++
      }
    }
    if (!editor.hidden) audience(nearby,ready)
  }
  function clearMeter() {
    life.run(()=>localMeter?.dispose())
    localMeter=null
    pressed=false
    track=null
  }
  life.add(input.attach(()=>{
    if (signal.aborted) return
    mode.value=input.mode
    info.textContent=input.info
    lab.menu?.voice()
    if (track!==input.track) clearMeter()
    track=input.track
    if (track || mode.value==='off' || mode.value==='muted') announceMic(!!track && (mode.value==='open' || pressed))
    update()
  }))
  mode.onchange=()=>{if (!signal.aborted) return input.setMode(mode.value)}
  function speak() {
    if (mode.value!=='push'&&!input.error) return input.toggleMute()
    if (!track) {
      document.querySelector('#pause').click()
      document.querySelector('#join').click()
      lab.menu?.show('voice')
      mode.focus()
      return
    }
    pressed=true
    announceMic(true)
    update()
  }
  function release() {
    if (pressed) announceMic(false)
    pressed=false
    update()
  }
  mic.onclick=()=>{if (mode.value!=='push'||!track) speak()}
  mic.onanimationend=()=>mic.classList.remove('invite')
  mic.onpointerdown=e=>{
    if (!track||mode.value!=='push') return
    mic.setPointerCapture(e.pointerId)
    speak()
  }
  mic.onlostpointercapture=mic.onpointercancel=mic.onpointerup=release
  window.addEventListener('blur',release,{signal})
  document.addEventListener('visibilitychange',release,{signal})
  function writing(active) {
    chat.hidden=active
    editor.hidden=range.hidden=!active
    sendFailed=false
    if (active) {walker.stop();release();update();field.focus()}
    else {
      field.blur()
      chat.textContent=field.value.trim()?'T · Borrador':'T · Escribir'
    }
  }
  chat.onclick=()=>writing(true)
  close.onclick=()=>writing(false)
  field.oninput=()=>{sendFailed=false}
  bar.onsubmit=e=>{
    e.preventDefault()
    if (editor.hidden) return
    const text=field.value.trim()
    let queued=false
    if (text) for (const peer of mesh.peers.values()) {
      if (!connected(peer) || !visible(peer.pose)) continue
      try {
        if (mesh.transmit(peer,{type:'chat',text})) queued=true
      } catch (error) {
        // A closing or saturated channel must not discard the draft.
        if (error.name!=='InvalidStateError' && error.name!=='OperationError') throw error
      }
    }
    if (text && !queued) {
      sendFailed=true
      update()
      field.focus()
      return
    }
    field.value=''
    writing(false)
  }
  function key(e) {
    if (e.code==='KeyV' && e.type==='keyup') release()
    if (lab.dialog.open || !state.active || game.pay.active || game.mural.active) return
    if (!editor.hidden) {
      e.stopImmediatePropagation()
      if (e.code==='Escape') writing(false)
      return
    }
    if (!['KeyT','KeyV'].includes(e.code) || e.ctrlKey || e.metaKey) return
    e.stopImmediatePropagation()
    e.preventDefault()
    if (e.type==='keydown' && !e.repeat) e.code==='KeyT'?writing(true):speak()
  }
  for (const type of ['keydown','keyup']) window.addEventListener(type,key,{capture:true,signal})
  lab.other=(p,m)=>{
    if (m.type==='gesture') return lab.gestures?.receive(p,m)
    if (m.type==='mic') {
      if (typeof m.open==='boolean' && audible(p.pose)) nearbyCue(p,m.open?'unmute':'mute')
      return
    }
    if (m.type!=='chat') return lab.interact?.(p,m)
    if (!visible(p.pose) || typeof m.text!=='string' || m.text.length>140) return
    const bubble=lab.avatars.get(p.id).tag.querySelector('b')
    bubble.textContent=m.text
    bubble.hidden=false
    p.bubbleUntil=performance.now()+Math.min(8500,2800+m.text.length*55)
    nearbyCue(p,'chat')
    game.wake()
  }
  const roster=lab.updateMembers
  lab.updateMembers=()=>{
    announceEntrance()
    roster()
    panel.lastChild.replaceChildren()
    for (const p of mesh.peers.values()) {
      const button=document.createElement('button')
      button.textContent=(muted.has(p.account)?'Escuchar a ':'Silenciar a ')+p.name
      button.onclick=()=>{
        if (muted.has(p.account)) muted.delete(p.account)
        else muted.add(p.account)
        notify(muted.has(p.account)?'mute':'unmute',p.account)
        update()
        lab.updateMembers()
      }
      panel.lastChild.append(button)
    }
  }
  lab.track=p=>{detach(p);listen(p)}
  lab.peerLeft=p=>{
    lab.gestures?.leave(p)
    detach(p)
    if (entered && !muted.has(p.account)) notify('leave',p.account)
  }
  lab.voice={sources,get track(){return track},
    joined(p) {
      if (entered && !muted.has(p.account)) notify('join',p.account)
    },
    local:{
      level(){
        if (!track?.enabled || !sound.audio) return 0
        localMeter ??= voiceMeter(sound.audio.ctx.createMediaStreamSource(new MediaStream([track])))
        return localMeter()
      }
    }
  }
  life.add(()=>{
    lab.updateMembers=roster
    lab.voice=lab.track=lab.other=lab.peerLeft=null
  })
  life.add(()=>{for (const id of sources.keys()) detach({id})})
  life.add(clearMeter)
  const timer=setInterval(update,40)
  life.add(()=>clearInterval(timer))
}
