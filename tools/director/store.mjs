import {mkdir,readFile,writeFile,rename,readdir} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'

export const base=join(process.env.LOCALAPPDATA||homedir(),'CryptaWeb','Director')
const run=promisify(execFile)
export const statuses=['Pendiente','Analizado','En progreso','Para revisar','Aprobado','Reabierto']
function check(ok){
  if(!ok)throw Object.assign(Error('Datos de anotación inválidos'),{status:400})
}
function vector(v,n=3){
  return Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<100000)
}
function validate(data){
  const {frames,lines,device}=data
  check(['Quest','PC'].includes(device)&&typeof data.place==='string'&&data.place.length<=160)
  check(Array.isArray(frames)&&frames.length>0&&frames.length<=4000)
  let last=-10001
  for(const f of frames){
    check(vector(f.p)&&vector(f.q,4)&&vector(f.gaze)&&Number.isFinite(f.t)&&f.t>=last&&f.t<=0&&
      f.fov>0&&f.fov<180&&f.aspect>0&&f.aspect<20)
    for(const h of [f.left,f.right])if(h)check(vector(h.p)&&vector(h.q,4))
    last=f.t
  }
  check(Array.isArray(lines)&&lines.length<=256)
  for(const l of lines)check(Array.isArray(l)&&l.length>0&&l.length<=5000&&l.every(p=>vector(p.p)))
}
async function transcribe(path){
  const py=process.env.DIRECTOR_PYTHON
  const windows=process.platform==='win32'
  const args=[...(!py&&windows?['-3.12']:[]),fileURLToPath(new URL('transcribe.py',import.meta.url)),path]
  const {stdout}=await run(py||(windows?'py':'python3'),args,{windowsHide:true,timeout:300000,
    env:{...process.env,HF_HUB_OFFLINE:'1',PYTHONUTF8:'1'}})
  return stdout.trim()
}
export const attachments={
  clean:'clean.jpg',objects:'objects.jpg',depth:'depth.jpg',collision:'collision.jpg',
  before:'before.webm',game:'game.webm',mix:'mix.webm'
}
function validateExtras(extras){
  for(const [name,bytes] of Object.entries(extras)){
    const ext=attachments[name]
    check(typeof ext==='string'&&Buffer.isBuffer(bytes))
    if(ext.endsWith('.jpg'))check(bytes.length<=4e6&&bytes[0]===255&&bytes[1]===216)
    else{
      check(bytes.length>160&&bytes.length<=16e6&&bytes.subarray(0,4).toString('hex')==='1a45dfa3')
      check(bytes.includes(Buffer.from('1f43b675','hex'))&&bytes.includes(name==='before'?'V_VP8':'OpusHead'))
    }
  }
}
function validateChange(change){
  check(change&&typeof change.commit==='string'&&/^[a-f0-9]{7,64}$/.test(change.commit))
  check(Array.isArray(change.files)&&change.files.length<=500&&change.files.every(f=>typeof f==='string'&&f.length<=512))
  check(typeof change.tests==='string'&&change.tests.length<=4000)
}
export function openStore(root=join(base,'feedback'),recognize=transcribe){
  const dir=id=>{check(typeof id==='string'&&/^\d{3,10}$/.test(id));return join(root,id)}
  const get=async id=>JSON.parse(await readFile(join(dir(id),'contexto.json'),'utf8'))
  async function put(note,folder=dir(note.id)){
    const path=join(folder,'contexto.json')
    const tmp=path+'.'+randomUUID()
    await writeFile(tmp,JSON.stringify(note))
    await rename(tmp,path)
    return note
  }
  let jobs=Promise.resolve(),writes=Promise.resolve()
  function serial(fn){
    const reply=writes.then(fn)
    writes=reply.catch(()=>{})
    return reply
  }
  async function list(){
    await mkdir(root,{recursive:true})
    const ids=(await readdir(root)).filter(s=>/^\d{3,10}$/.test(s))
    return ids.sort((a,b)=>b-a)
  }
  const pending=new Set()
  function enqueue(id,index,audioFromVideo=false){
    const key=id+'/'+index
    if(pending.has(key))return
    pending.add(key)
    jobs=jobs.then(async()=>{
      const path=join(dir(id),index+'')
      let transcript,recognition
      try{
        transcript=await recognize(path+(audioFromVideo?'.video.webm':'.webm'))
        recognition=transcript?'Lista':'Sin voz detectable'
        await writeFile(path+'.txt',transcript)
      }catch(e){
        console.warn('Whisper #'+id,e.stderr||e.message)
        recognition='Error de transcripción'
      }
      await serial(async()=>{
        const note=await get(id)
        Object.assign(note.events[index],{recognition,transcript})
        await put(note)
      })
    }).catch(console.error).finally(()=>pending.delete(key))
  }
  async function resume(){
    for(const id of await list()){
      const note=await get(id)
      note.events.forEach((e,i)=>{if(e.recognition==='En cola')enqueue(id,i,e.audioFromVideo)})
    }
  }
  function save({id,status,text='',data,image,audio,video,audioFromVideo=false,version,extras={},change,reviewTake}){
    return serial(async()=>{
      check(typeof text==='string'&&text.length<=5000)
      if(data)validate(data)
      validateExtras(extras)
      if(change)validateChange(change)
      check(!image||image.length<=4000000&&image[0]===255&&image[1]===216)
      check(!audioFromVideo||video&&!audio)
      const voice=audioFromVideo?video:audio
      check(!audio||audio.length<=16000000&&audio.subarray(0,4).toString('hex')==='1a45dfa3')
      check(!video||voice&&video.length>512&&video.length<=32e6&&video.subarray(0,4).toString('hex')==='1a45dfa3')
      // Reject header-only Opus files even from older Director clients.
      check(!voice||voice.length>160&&voice.includes('OpusHead')&&voice.includes(Buffer.from('1f43b675','hex')))
      let note,folder
      if(!id){
        check(data&&image&&(data.lines.length||text.trim()||voice))
        id=String(Number((await list())[0]||0)+1).padStart(3,'0')
        // A crash or failed media write must never leave a half-created note in the index.
        folder=join(root,'.draft-'+randomUUID())
        await mkdir(folder)
        note={id,events:[]}
        status='Pendiente'
      }else{
        note=await get(id)
        folder=dir(id)
      }
      check(statuses.includes(status))
      const index=note.events.length
      const entry={time:new Date().toISOString(),status,text}
      if(reviewTake!==undefined){
        check(status==='Para revisar'&&Number.isInteger(reviewTake)&&!!note.events[reviewTake]?.device)
        entry.reviewTake=reviewTake
      }
      if(change)entry.change=change
      for(const [name,bytes] of Object.entries(extras)){
        await writeFile(join(folder,index+'.'+attachments[name]),bytes)
        entry[name]=true
      }
      if(data){
        check(image)
        await writeFile(join(folder,index+'.json'),JSON.stringify({...data,version}))
        const {device,place,lines,frames}=data
        Object.assign(entry,{device,place,anchor:lines[0]?.[0]?.p||frames.at(-1).p})
        if(data.focus)entry.focus=data.focus
        note.latest=index
      }
      if(image){
        await writeFile(join(folder,index+'.jpg'),image)
        entry.image=true
      }
      if(voice){
        if(audioFromVideo)entry.audioFromVideo=true
        else await writeFile(join(folder,index+'.webm'),audio)
        entry.audio=true
        entry.recognition='En cola'
      }
      if(video){
        await writeFile(join(folder,index+'.video.webm'),video)
        entry.video=true
      }
      note.events.push(entry)
      note.status=status
      await put(note,folder)
      if(!index)await rename(folder,dir(id))
      if(voice)enqueue(id,index,audioFromVideo)
      return note
    })
  }
  async function retry(id,index){
    const note=await get(id)
    check(Number.isInteger(index)&&note.events[index]?.audio)
    enqueue(id,index,note.events[index].audioFromVideo)
  }
  return {root,dir,get,save,retry,resume,all:async()=>Promise.all((await list()).map(get)),idle:()=>jobs}
}
