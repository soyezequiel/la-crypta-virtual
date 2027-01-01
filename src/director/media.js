import {gameVideo} from './video.js'

// Some Quest recordings contain only the WebM header.
async function playable(blob,requireSignal=false){
  if(!blob||blob.size<=160)return false
  try{
    const decoder=new OfflineAudioContext(1,1,16000)
    const audio=await decoder.decodeAudioData(await blob.arrayBuffer())
    if(audio.duration<.12)return false
    if(!requireSignal)return true
    // Some short/muted captures decode perfectly but contain only digital silence.
    for(let i=0;i<audio.numberOfChannels;i++){
      if(audio.getChannelData(i).some(v=>Math.abs(v)>.0001))return true
    }
    return false
  }catch{return false}
}

function record(stream,options){
  const rec=new MediaRecorder(stream,options)
  const chunks=[]
  const done=new Promise(resolve=>{
    rec.ondataavailable=e=>{
      if(e.data.size)chunks.push(e.data)
    }
    rec.onerror=()=>resolve(null)
    rec.onstop=()=>resolve(new Blob(chunks,{type:options.mimeType.split(';')[0]}))
  })
  rec.start(250)
  return {done,stop(){if(rec.state!=='inactive')rec.stop()}}
}

function recordSound(audio,mic){
  if(!audio?.master||audio.ctx.state!=='running')return
  const {ctx,master}=audio
  const input=ctx.createMediaStreamSource(mic)
  const game=ctx.createMediaStreamDestination(),mix=ctx.createMediaStreamDestination()
  const tracks={}
  function dispose(){
    for(const output of [game,mix]){
      try{master.disconnect(output)}catch{}
      output.stream.getTracks().forEach(t=>t.stop())
    }
    input.disconnect()
  }
  try{
    input.connect(mix)
    for(const [key,output] of Object.entries({game,mix})){
      master.connect(output)
      tracks[key]=record(output.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:96000})
    }
    return {tracks,dispose}
  }catch{
    for(const t of Object.values(tracks))t.stop()
    dispose()
  }
}
export function recorder(notify,save,sound){
  let session
  function cancel(){
    const s=session
    if(!s||s.ending)return
    session=null
    clearTimeout(s.timeout)
    s.audio?.stop()
    if(s.sound){
      for(const t of Object.values(s.sound.tracks))t.stop()
      s.sound.dispose()
    }
    s.video?.stop()
    s.view?.dispose()
    s.mic?.getTracks().forEach(t=>t.stop())
  }
  async function begin(){
    if(session)return
    const s=session={}
    try{
      notify('Esperando permiso del micrófono…')
      const mic=await navigator.mediaDevices.getUserMedia({audio:true})
      if(s!==session){mic.getTracks().forEach(t=>t.stop());return}
      s.mic=mic
      // Keep the standalone Opus stream for local transcription and as a
      // fallback when the browser cannot encode video.
      s.audio=record(mic,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:64000})
      try{s.sound=recordSound(sound?.audio,mic)}catch{}
      s.timeout=setTimeout(end,120000)
      notify('● Grabando voz y video · Soltá para guardar')
    }catch{
      if(session!==s)return
      cancel()
      notify('Micrófono no disponible. Revisá el permiso o guardá sin voz.')
    }
  }
  function frame(gl,x,y,w,h,xr){
    const s=session
    if(!s?.audio||s.ending||s.failed)return
    try{
      if(!s.view){
        s.view=gameVideo()
        const stream=s.view.start(s.mic,gl,x,y,w,h,xr)
        s.video=record(stream,{mimeType:'video/webm;codecs=vp8,opus',audioBitsPerSecond:64000,videoBitsPerSecond:1100000})
      }
      s.view.frame(gl,x,y,w,h)
    }catch{
      s.failed=true
      s.video?.stop()
      notify('● Grabando solo voz · Video no disponible')
    }
  }
  function end(){
    const s=session
    if(!s||s.ending)return
    if(!s.audio){cancel();notify('Volvé a mantener apretado para grabar');return}
    s.ending=true
    clearTimeout(s.timeout)
    // Stop at release. Leave the input enabled until the encoders finish
    // delivering the audio and video packets they already received.
    s.audio.stop()
    for(const t of Object.values(s.sound?.tracks||{}))t.stop()
    s.video?.stop()
    return save(finish(s))
  }
  async function finish(s){
    const tracks=Object.entries(s.sound?.tracks||{})
    let timer
    const timeout=new Promise(resolve=>{timer=setTimeout(resolve,3000,null)})
    const pending=[s.audio,s.video,...tracks.map(([,t])=>t)]
    let audio,video,files
    try{
      [audio,video,...files]=await Promise.all(pending.map(t=>t?Promise.race([t.done,timeout]):null))
    }finally{
      clearTimeout(timer)
      s.sound?.dispose()
      s.view?.dispose()
      s.mic.getTracks().forEach(t=>t.stop())
      if(session===s)session=null
    }
    const clip=!s.failed&&video?.size>512&&video.size<=32e6?video:null
    const [micAudio,extraFiles]=await Promise.all([playable(audio,true),Promise.all(tracks.map(async([key],i)=>{
      const blob=files[i]
      return blob?.size<=16e6&&await playable(blob)?[key,blob]:null
    }))])
    const voice=micAudio?audio:await playable(clip,true)?clip:null
    return {voice,clip,extras:Object.fromEntries(extraFiles.filter(Boolean))}
  }
  return {begin,end,frame,cancel,get busy(){return !!session},get ending(){return !!session?.ending}}
}

export function api(){
  const hash=/^#director=([a-f0-9]{48})$/.exec(location.hash)
  if(hash){
    sessionStorage.setItem('director',hash[1])
    history.replaceState(null,'',location.pathname)
  }
  const token=sessionStorage.getItem('director')
  if(location.hostname!=='127.0.0.1'||!token)throw Error('Abrí el enlace privado del Modo Director')
  return async(path='',body)=>{
    const response=await fetch('/notes'+path,{headers:{Authorization:'Bearer '+token},
      method:body?'POST':'GET',body,redirect:'error'})
    if(!response.ok)throw Error(response.status===403?'Reabrí el enlace privado':'Error local '+response.status)
    return response.headers.get('Content-Type').includes('json')?response.json():response.blob()
  }
}
