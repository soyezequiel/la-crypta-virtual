import {roomAt,portals} from '../acoustics.js'
import {voiceMeter} from './voice-meter.js'

export function social(lab) {
  const {game,mesh}=lab
  const {camera,walker,doors,state,sound}=game
  const controller=new AbortController()
  const {signal}=controller
  const levels=portals(doors)
  const panel=document.createElement('section'), bar=document.createElement('form')
  lab.dialog.querySelector('#members').prepend(panel)
  panel.innerHTML=`<strong>Voz por proximidad</strong>
    <select id="voice" aria-label="Micrófono">
    <option value="off">Micrófono apagado</option><option value="push">Pulsar para hablar · V</option>
    <option value="open">Micrófono abierto</option><option value="muted" hidden>Silenciado</option></select><div></div>`
  const mode=panel.querySelector('select')
  bar.id='talk'
  bar.innerHTML=`<button type="button">Micrófono</button>
    <button type="button">T · Escribir</button>
    <input hidden maxlength="140" placeholder="Decí algo cerca…" aria-label="Mensaje cercano" autocomplete="off">
    <button hidden>Enviar</button>`
  document.body.append(bar)
  const [mic,chat,field,send]=bar.children
  const muted=new Set(), sources=new Map()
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
  function detach(p) {
    const nodes=sources.get(p.id)
    if (!nodes) return
    nodes.el.srcObject=null
    nodes.level?.dispose()
    nodes.source.disconnect()
    nodes.pan.disconnect()
    nodes.gain.disconnect()
    sources.delete(p.id)
  }
  function listen(p) {
    if (!p.pose || !p.stream || !sound.audio) return
    const {ctx,rooms,spatial}=sound.audio
    if (!sources.has(p.id)) {
      const el=new Audio()
      el.muted=true
      el.srcObject=p.stream
      el.play().catch(()=>{})
      const source=ctx.createMediaStreamSource(p.stream)
      const pan=spatial(p.pose,2.2),gain=ctx.createGain()
      // Preserve speech consonants when the listener turns away.
      pan.panningModel='equalpower'
      pan.rolloffFactor=1
      source.connect(pan).connect(gain)
      sources.set(p.id,{el,source,pan,gain})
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
  let track,localMeter,pressed=false,request=0
  function update() {
    const live=!!track && !document.hidden && state.active && (mode.value==='open'||pressed)
    if (track) track.enabled=live
    mic.classList.toggle('live',live)
    mic.textContent=!track?'Micrófono':mode.value==='push'?(live?'Hablando':'V · Hablar'):(live?'V · Silenciar':'V · Activar')
    for (const p of mesh.peers.values()) {
      const next=live && audible(p.pose) && !p.limited?track:null
      if (p.sender && p.sender.track!==next && !p.switching) {
        p.switching=true
        p.sender.replaceTrack(next).catch(()=>{}).finally(()=>{p.switching=false})
      }
      listen(p)
      const bubble=lab.avatars.get(p.id)?.tag.querySelector('b')
      if (bubble && (!visible(p.pose) || p.bubbleUntil<performance.now())) bubble.hidden=true
    }
  }
  function off() {
    request++
    localMeter?.dispose()
    localMeter=null
    pressed=false
    track?.stop()
    track=null
    update()
  }
  mode.onchange=async()=>{
    off()
    if (mode.value==='off') return
    const current=request
    try {
      const stream=await navigator.mediaDevices.getUserMedia({audio:{
        sampleRate:{ideal:48000},channelCount:{ideal:1},echoCancellation:true,
        noiseSuppression:false,autoGainControl:true
      }})
      const t=stream.getAudioTracks()[0]
      if (signal.aborted || current!==request) return t.stop()
      track=t
      track.onended=()=>{mode.value='off';off()}
      update()
    } catch {
      mode.value='off'
      lab.dialog.querySelector('p').textContent='Sin micrófono. Podés escuchar y escribir.'
    }
  }
  function speak() {
    if (!track) {
      document.querySelector('#pause').click()
      document.querySelector('#join').click()
      mode.focus()
      return
    }
    if (mode.value==='push') pressed=true
    else mode.value=mode.value==='open'?'muted':'open'
    update()
  }
  function release() {pressed=false;update()}
  mic.onclick=()=>{if (!track) speak()}
  mic.onpointerdown=e=>{
    if (!track) return
    mic.setPointerCapture(e.pointerId)
    speak()
  }
  mic.onlostpointercapture=mic.onpointercancel=mic.onpointerup=release
  window.addEventListener('blur',release,{signal})
  document.addEventListener('visibilitychange',release,{signal})
  function writing(active) {
    chat.hidden=active
    field.hidden=send.hidden=!active
    field.value=''
    if (active) {walker.stop();release();field.focus()}
    else field.blur()
  }
  chat.onclick=()=>writing(true)
  bar.onsubmit=e=>{
    e.preventDefault()
    const text=field.value.trim()
    if (text) for (const peer of mesh.peers.values()) {
      if (visible(peer.pose)) mesh.transmit(peer,{type:'chat',text})
    }
    writing(false)
  }
  function key(e) {
    if (e.code==='KeyV' && e.type==='keyup') release()
    if (lab.dialog.open || !state.active || game.pay.active || game.mural.active) return
    if (!field.hidden) {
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
    if (m.type!=='chat') return lab.interact?.(p,m)
    if (!visible(p.pose) || typeof m.text!=='string' || m.text.length>140) return
    const bubble=lab.avatars.get(p.id).tag.querySelector('b')
    bubble.textContent=m.text
    bubble.hidden=false
    p.bubbleUntil=performance.now()+Math.min(8500,2800+m.text.length*55)
    game.wake()
  }
  const roster=lab.updateMembers
  lab.updateMembers=()=>{
    roster()
    panel.lastChild.replaceChildren()
    for (const p of mesh.peers.values()) {
      const button=document.createElement('button')
      button.textContent=(muted.has(p.account)?'Escuchar a ':'Silenciar a ')+p.name
      button.onclick=()=>{
        if (muted.has(p.account)) muted.delete(p.account)
        else muted.add(p.account)
        update()
        lab.updateMembers()
      }
      panel.lastChild.append(button)
    }
  }
  lab.track=detach
  lab.peerLeft=detach
  lab.voice={sources,get track(){return track},local:{
    level(){
      if (!track?.enabled || !sound.audio) return 0
      localMeter ??= voiceMeter(sound.audio.ctx.createMediaStreamSource(new MediaStream([track])))
      return localMeter()
    }
  }}
  const timer=setInterval(update,100)
  const disconnect=lab.disconnect
  lab.disconnect=()=>{
    controller.abort()
    clearInterval(timer)
    off()
    for (const p of mesh.peers.values()) detach(p)
    bar.remove()
    lab.voice=lab.track=lab.other=lab.peerLeft=null
    disconnect()
  }
}
