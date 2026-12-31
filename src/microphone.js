const $=id=>document.getElementById(id)
import {voiceMeter} from './multiplayer/voice-meter.js'
const key='crypta.audio.microphone'
const help={
  NotAllowedError:'Permití el micrófono en los permisos del sitio y del sistema. Después volvé a probar.',
  SecurityError:'El navegador bloqueó el micrófono. Revisá los permisos del sitio.',
  NotFoundError:'No se encontró un micrófono. Conectá uno y volvé a probar.',
  OverconstrainedError:'La entrada elegida no está disponible. Conectala o elegí otra.',
  NotReadableError:'No se pudo abrir el micrófono. Cerrá otras apps que lo usen y volvé a probar.',
  AbortError:'Se interrumpió la conexión. Revisá el cable o Bluetooth y volvé a probar.'
}

export function microphone(sound) {
  const panel=$('microphone'),mode=$('micMode'),device=$('micDevice'),gain=$('micGain')
  const test=$('micTest'),meter=$('micMeter'),hint=$('micHint'),media=navigator.mediaDevices
  const unsupported=!window.isSecureContext?'Abrí La Crypta por HTTPS para usar el micrófono.':
    !media?.getUserMedia||!window.AudioContext?'Probá con un navegador actualizado que admita el micrófono.':''
  let selected='',capture,testing=false,pending=false,error='',request=0,scan=0,frame,changed
  let privateContext,mirror=false,localMeter
  try {
    const saved=JSON.parse(localStorage.getItem(key))
    if (typeof saved?.device==='string') selected=saved.device
    if (Number.isFinite(saved?.gain)) gain.value=saved.gain
  } catch {}
  function save() {
    try {localStorage.setItem(key,JSON.stringify({device:selected,gain:+gain.value}))} catch {}
  }
  function applyGain() {
    $('micPercent').textContent=gain.value+'%'
    gain.setAttribute('aria-valuetext',gain.value+'%')
    if (capture) capture.boost.gain.setTargetAtTime(+gain.value/100,capture.ctx.currentTime,.01)
  }
  gain.oninput=()=>{applyGain();save()}
  applyGain()

  async function devices() {
    const id=++scan
    let inputs=[]
    try {
      inputs=(await media.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId)
    } catch { /* Device names can stay private until capture succeeds. */ }
    if (id!==scan) return
    const main=inputs.find(d=>d.deviceId==='default')
    device.replaceChildren(new Option('Predeterminado del sistema',''))
    inputs.filter(d=>d!==main).forEach((d,i)=>device.add(new Option(d.label||'Micrófono '+(i+1),d.deviceId)))
    if (selected&&!inputs.some(d=>d.deviceId===selected)) {
      device.add(new Option(inputs.length?'Entrada no disponible':'Entrada guardada',selected))
    }
    device.value=selected
  }
  function message(text,warning=false) {
    if (hint.textContent!==text) hint.textContent=text
    hint.toggleAttribute('data-warning',warning)
  }
  function level(db) {
    $('micPeak').textContent=(db<=-60?'—':db)+' dB'
    meter.setAttribute('aria-valuenow',db)
    meter.style.setProperty('--level',(db+60)/.6+'%')
  }
  function monitor() {
    const {analyser,input}=capture
    const data=new Float32Array(analyser.fftSize)
    let peak=0,last=0,heard=performance.now(),loud=0,good=0
    function sample(now) {
      frame=requestAnimationFrame(sample)
      if (now-last<33) return
      analyser.getFloatTimeDomainData(data)
      peak*=Math.exp(-(now-last)/280)
      last=now
      for (const value of data) peak=Math.max(peak,Math.abs(value))
      const db=Math.min(0,Math.max(-60,Math.round(20*Math.log10(peak))))
      level(db)
      if (db>-55) heard=now
      if (db>=-30) good=now+1500
      if (db>=-1) loud=now+1500
      if (+gain.value===0) message('La ganancia está en cero. Subila para que se escuche tu voz.',true)
      else if (input.muted||now-heard>3500) message('Sin señal. Revisá el botón de silencio del micrófono o elegí otra entrada.',true)
      else if (now<loud) message('Pico muy alto. Bajá la ganancia para evitar distorsión.',true)
      else if (now<good) message('Buen nivel de voz. Solo vos ves esta prueba.')
      else if (db>-55) message('Nivel bajo. Acercate al micrófono o subí la ganancia.')
      else message('Hablá con tu volumen habitual. Nadie más escucha la prueba.')
    }
    frame=requestAnimationFrame(sample)
  }
  function render() {
    $('micSource').textContent=capture?'En uso · '+(capture.input.label||device.selectedOptions[0]?.text||'Micrófono'):''
    test.disabled=!!unsupported||pending&&!testing
    test.textContent=testing?(pending?'Cancelar':'Detener prueba'):error?'Volver a probar':'Probar micrófono'
    if (unsupported||error) message(unsupported||error,true)
    else if (pending) message('Esperando acceso. Si el navegador te pide permiso, elegí Permitir.')
    else if (!testing) message(capture?'La prueba es privada. No se graba ni se envía tu voz.':
      'Probá el micrófono para ver su nombre y nivel. Nadie más escucha la prueba.')
    changed?.()
  }
  function release() {
    localMeter?.dispose();localMeter=null
    request++
    pending=false
    cancelAnimationFrame(frame)
    level(-60)
    if (privateContext) {
      privateContext.close().catch(()=>{})
      privateContext=null
    }
    if (!capture) return
    const {input,track,source,boost,analyser}=capture
    capture=null
    input.onended=null
    input.stop()
    track.stop()
    source.disconnect()
    boost.disconnect()
    analyser.disconnect()
  }
  function fail(reason) {
    mirror=false
    release()
    testing=false
    mode.value='off'
    error=reason
    render()
    devices()
  }
  async function restart() {
    release()
    error=''
    if (!mirror&&!testing&&(mode.value==='off'||mode.value==='muted')) return render()
    if (unsupported) return fail(unsupported)
    pending=true
    render()
    const id=request
    let stream
    try {
      // Start Web Audio during the user gesture, before waiting for permission.
      const ctx=sound.audio?.ctx||(privateContext=new AudioContext({latencyHint:'interactive'}))
      if (ctx.state!=='running') ctx.resume().catch(()=>{
        if (id===request) fail('No se pudo activar el audio. Volvé a probar con la pestaña abierta.')
      })
      stream=await media.getUserMedia({audio:{
        deviceId:selected?{exact:selected}:undefined,
        sampleRate:{ideal:48000},channelCount:{ideal:1},latency:{ideal:.01},echoCancellation:true,
        noiseSuppression:false,autoGainControl:false
      }})
      if (id!==request) {
        for (const t of stream.getTracks()) t.stop()
        return
      }
      const input=stream.getAudioTracks()[0]
      if (!input||input.readyState==='ended') throw new DOMException('','NotFoundError')
      const source=ctx.createMediaStreamSource(stream),boost=ctx.createGain()
      const analyser=ctx.createAnalyser(),dest=ctx.createMediaStreamDestination()
      dest.channelCount=1
      const track=dest.stream.getAudioTracks()[0]
      capture={source,boost,ctx,input,track,analyser}
      track.enabled=false
      input.enabled=testing||mirror
      input.onended=()=>{
        if (id===request) fail('Se desconectó el micrófono. Reconectalo o elegí otra entrada y volvé a probar.')
      }
      boost.gain.value=+gain.value/100
      source.connect(boost).connect(dest)
      boost.connect(analyser)
      pending=false
      if(mirror)localMeter=voiceMeter(boost)
      if (testing) monitor()
      render()
      devices()
    } catch (e) {
      if (id!==request) return
      for (const t of stream?.getTracks()||[]) t.stop()
      fail(help[e.name]||'No se pudo iniciar el audio. Probá otra entrada o reiniciá el navegador.')
    }
  }
  function stopTest() {
    if (!testing) return
    testing=false
    cancelAnimationFrame(frame)
    level(-60)
    if (mode.value==='off'||mode.value==='muted'||pending) release()
    render()
  }
  test.onclick=()=>{
    if (testing) return stopTest()
    testing=true
    if (!capture) return restart()
    render()
    monitor()
  }
  device.onchange=()=>{
    selected=device.value
    save()
    return restart()
  }
  panel.ontoggle=()=>{
    if (panel.open) {
      devices()
      panel.scrollIntoView({block:'nearest'})
    } else stopTest()
  }
  media?.addEventListener?.('devicechange',()=>{if (panel.open) devices()})
  function stopMirror(){
    if(!mirror)return
    mirror=false
    release()
    render()
  }
  window.addEventListener('pagehide',()=>{stopTest();stopMirror()})
  function setMode(value) {
    if (!changed||!['off','muted','push','open'].includes(value)) return
    testing=false
    mode.value=value
    save()
    return restart()
  }
  mode.onchange=()=>setMode(mode.value)
  render()
  return {
    get mirror(){return mirror},
    get local(){return mirror&&localMeter?{level:localMeter}:null},
    stopMirror,
    toggleMirror(){
      if(changed)return
      if(mirror)return stopMirror()
      stopTest()
      mirror=true
      return restart()
    },
    get track(){return !mirror&&mode.value!=='off'&&!pending?capture?.track:null},
    get info(){return error||$('micSource').textContent},
    get error(){return error},
    get mode(){return mode.value},
    attach(notify) {
      stopMirror()
      changed=notify
      mode.parentElement.hidden=false
      // A saved or restored visit always needs a fresh decision to transmit.
      mode.value='off'
      restart()
      return ()=>{
        changed=null
        mode.parentElement.hidden=true
        mode.value='off'
        testing=false
        release()
        error=''
        render()
      }
    },
    setMode,stopTest,
    toggleMute() {
      return setMode(mode.value==='open'?'muted':'open')
    },
    // Only the processed track can go to WebRTC. Testing never enables it.
    setLive(live) {
      if (mirror||!capture) return false
      const sending=live&&!testing&&!pending&&(mode.value==='open'||mode.value==='push')
      capture.track.enabled=sending
      capture.input.enabled=testing||sending
      return sending
    },
    reset() {
      stopMirror()
      stopTest()
      gain.value=gain.defaultValue
      applyGain()
      const switched=!!selected
      selected=device.value=''
      save()
      if (switched) restart()
    }
  }
}
