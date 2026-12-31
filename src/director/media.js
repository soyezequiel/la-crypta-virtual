import {gameVideo} from './video.js'

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))

// Some Quest recordings contain only the WebM header.
async function playable(blob){
  if(!blob||blob.size<=160)return false
  try{
    const decoder=new OfflineAudioContext(1,1,16000)
    const audio=await decoder.decodeAudioData(await blob.arrayBuffer())
    return audio.duration>=.12
  }catch{return false}
}

function record(stream,options){
  const rec=new MediaRecorder(stream,options)
  const chunks=[]
  let firstPacket
  const ready=new Promise(resolve=>{firstPacket=resolve})
  const done=new Promise(resolve=>{
    rec.ondataavailable=e=>{
      if(e.data.size)chunks.push(e.data)
      if(e.data.size>160)firstPacket()
    }
    rec.onerror=()=>resolve(null)
    rec.onstop=()=>resolve(new Blob(chunks,{type:options.mimeType.split(';')[0]}))
  })
  rec.start(250)
  return {ready,done,stop(){if(rec.state!=='inactive')rec.stop()}}
}

export function recorder(notify,save){
  let session
  function cancel(){
    const s=session
    if(!s)return
    session=null
    clearTimeout(s.timeout)
    s.audio?.stop()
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
      s.videoReady=new Promise(resolve=>{s.videoStarted=resolve})
      s.started=performance.now()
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
    if(!s?.audio||s.stopping||s.failed)return
    try{
      if(!s.view){
        s.view=gameVideo()
        const stream=s.view.start(s.mic,gl,x,y,w,h,xr)
        s.video=record(stream,{mimeType:'video/webm;codecs=vp8,opus',audioBitsPerSecond:64000,videoBitsPerSecond:1100000})
        s.videoStarted(s.video.ready)
      }
      s.view.frame(gl,x,y,w,h)
    }catch{
      s.failed=true
      s.videoStarted()
      s.video?.stop()
      notify('● Grabando solo voz · Video no disponible')
    }
  }
  async function end(){
    const s=session
    if(!s||s.ending)return
    if(!s.audio){cancel();notify('Volvé a mantener apretado para grabar');return}
    s.ending=true
    clearTimeout(s.timeout)
    notify('Terminando la grabación…')
    // On a quick tap the first rendered frame can arrive after release.
    // Bound the wait in case the browser stops producing frames.
    await Promise.all([wait(Math.max(150,600-(performance.now()-s.started))),
      Promise.race([Promise.all([s.audio.ready,s.videoReady]),wait(1500)])])
    if(session!==s)return
    s.stopping=true
    s.audio.stop()
    s.video?.stop()
    const timeout=wait(3000).then(()=>null)
    const [audio,video]=await Promise.all([Promise.race([s.audio.done,timeout]),
      Promise.race([s.video?.done,timeout])])
    if(session!==s)return
    s.mic.getTracks().forEach(t=>t.stop())
    const clip=!s.failed&&video?.size>512&&video.size<=32e6?video:null
    const voice=await playable(audio)?audio:await playable(clip)?clip:null
    if(session!==s)return
    cancel()
    if(!voice)return notify('No se pudo leer la voz. Volvé a grabar. Conservé el borrador.')
    save(voice,clip)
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
