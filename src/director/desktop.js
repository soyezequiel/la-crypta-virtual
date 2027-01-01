import {related,reviewTake} from './related.js'
import {tools} from './proposals.js'
import {colors} from './spatial.js'
import './style.css'

const el=(tag,label='',kind='')=>{
  const node=document.createElement(tag)
  node.textContent=label;node.className=kind
  return node
}
export function desktop(action,player){
  const ui=el('div')
  ui.id='director'
  ui.hidden=true
  document.body.append(ui)
  const saveStatus=el('output')
  saveStatus.id='director-save-status'
  saveStatus.hidden=true
  document.body.append(saveStatus)
  let saveTimer
  const button=(label,id,kind='')=>{
    const b=el('button',label,kind)
    b.type='button'
    b.onclick=()=>action(id)
    return b
  }
  const bar=el('div','','bar')
  const title=el('div','','title')
  title.append(el('small','LA CRYPTA   /   LOCAL'),el('strong','Modo Director'))
  const note=el('textarea')
  note.placeholder='Describí el problema…'
  note.setAttribute('aria-label','Comentario')
  note.maxLength=5000
  const mic=button('●  Voz y video  ·  M','noop','mic')
  mic.onpointerdown=e=>{mic.setPointerCapture(e.pointerId);action('record')}
  mic.onpointerup=()=>action('release')
  mic.onpointercancel=()=>action('cancelVoice')
  const save=button('Guardar ↵','save','save')
  const tool=el('select')
  tool.setAttribute('aria-label','Herramienta')
  for(const [id,label] of Object.entries(tools))tool.add(new Option(label,id))
  tool.onchange=()=>action('tool/'+tool.value)
  const review=el('div','','review'),reviewTitle=el('strong')
  review.hidden=true
  review.append(reviewTitle,button('Original','original'),button('Aprobar','approve'),button('Sigue mal','reopen'),button('Siguiente','tour'))
  const drawer=el('aside'),message=el('output'),playerBar=el('div','','player')
  drawer.hidden=playerBar.hidden=true
  const list=el('div','','list'),detail=el('section')
  const heading=el('header')
  heading.append(el('strong','Anotaciones'),button('Cerrar ×','drawer'))
  drawer.append(heading,button('Revisar cambios','tour'),list,detail)
  bar.append(title,note,mic,tool,button('−10 cm','push'),button('+10 cm','pull'),button('Deshacer','undo'),save,button('Notas · F9','drawer'),button('Salir · F8','exit'))
  const slider=el('input')
  slider.type='range';slider.min=0
  slider.setAttribute('aria-label','Fotograma')
  slider.oninput=()=>player.seek(+slider.value)
  const speed=el('select')
  for(const factor of [.25,.5,1,2])speed.add(new Option(factor+'×',factor))
  speed.value='1'
  speed.onchange=()=>player.speedTo(+speed.value)
  const pause=button('Pausa','pause'),time=el('span')
  playerBar.append(button('‹','prevFrame'),pause,button('›','nextFrame'),slider,time,speed,
    button('1ª persona','play'),button('3ª persona','third'),button('Detener','stop'))
  ui.append(drawer,bar,message,playerBar,review)
  const photo=el('dialog')
  const img=el('img')
  img.alt='Captura de la anotación'
  const video=el('video')
  video.controls=video.playsInline=true
  photo.onclose=()=>{video.pause();video.removeAttribute('src');video.load()}
  photo.append(img,video,button('Cerrar ×','closePhoto'))
  ui.append(photo)
  function render(notes,current,selected,data){
    const scroll=list.scrollTop
    list.replaceChildren()
    if(!notes.length)list.append(el('p','Todavía no hay anotaciones.'))
    for(const n of notes){
      const event=n.events[reviewTake(n)]
      const row=button('','note/'+n.id,n.id===current?.id?'selected':'')
      const status=el('small',n.status+' · '+event.device)
      status.style.color=colors[n.status]
      row.append(status,el('strong','#'+n.id+'  '+(event.focus?.object||event.place)),
        el('span',n.events.at(-1).text||n.events.at(-1).transcript||n.events.at(-1).recognition||'Marca espacial'))
      list.append(row)
    }
    list.scrollTop=scroll
    detail.replaceChildren()
    if(!current||!data)return
    const event=current.events[selected],f=data.frames.at(-1),hit=data.lines[0]?.[0]
    detail.append(el('h3','#'+current.id+'  '+event.place),
      el('p',event.device+' · '+data.quality+' · '+Math.round(f.fps)+' FPS · '+(data.version?.commit?.slice(0,8)||'local')),
      el('p',(hit?[hit.object,hit.material,'cara '+hit.face].join(' · ')+'\n':'')+
        (hit?.p||f.p).map(x=>x.toFixed(2)).join(' / ')))
    if(data.focus)detail.append(el('p',[data.focus.object,data.focus.id,data.focus.source,data.focus.derived?'Referencia estimada':''].filter(Boolean).join('\n')))
    if(data.targets?.length>1)detail.append(el('p','También en la marca · '+data.targets.slice(1,6).map(t=>t.object).join(' · ')))
    if(data.proposals?.length)detail.append(el('p',data.proposals.map(x=>tools[x.tool]+(x.meters?' · '+x.meters.toFixed(2)+' m':'')).join(' / ')))
    if(data.inspectionError)detail.append(el('p','Capturas técnicas incompletas · '+data.inspectionError))
    if(data.movement){
      for(const [mode,m] of Object.entries(data.movement)){
        const name=mode==='pulsar'?'Stick sin avanzar':mode
        detail.append(el('p',name+' · '+m.frames+' cuadros · peor intervalo '+m.worstMs.toFixed(1)+
          ' ms · render '+m.worstRenderMs.toFixed(1)+' ms · cabeza '+m.headMeters.toFixed(2)+' m'))
      }
    }
    if(data.world){
      const intervals=data.frames.map(v=>v.ms).filter(Boolean).sort((a,b)=>a-b)
      const p95=intervals[Math.floor(intervals.length*.95)]||0
      const gpu=data.world.xr?.gpu||data.world.timeline.at(-1)?.gpu
      detail.append(el('p','Intervalo p95 '+p95.toFixed(1)+' ms · '+(f.calls??'—')+' llamadas · '+(f.triangles??'—')+' triángulos'+
        (gpu?' · GPU p95 '+gpu.p95+' ms':'')+' · '+data.world.errors.length+' errores'))
    }
    const controls=el('div','','actions')
    for(const [label,id] of [['Ir al lugar','go'],['▶ Reproducir','play'],['Vista externa','third'],
      ['En progreso','progress'],['Para revisar','review'],['✓ Aprobar','approve'],['Reabrir','reopen'],['+ Nueva','new'],['Analizado','analyze'],['Geometría','geometry']])
      controls.append(button(label,id))
    detail.append(controls)
    const group=notes.filter(n=>n!==current&&related(n,current))
    if(group.length){
      detail.append(el('h4','Relacionadas por objeto o cercanía'))
      for(const n of group)detail.append(button('#'+n.id,'note/'+n.id))
    }
    detail.append(el('h4','Historial'))
    current.events.forEach((e,i)=>{
      const item=el('article')
      item.append(el('small',new Date(e.time).toLocaleString('es-AR')+' · '+e.status))
      if(e.text)item.append(el('p',e.text))
      if(e.change)item.append(el('p',e.change.commit.slice(0,10)+' · '+e.change.files.join(', ')+'\n'+e.change.tests))
      if(e.audio){
        item.append(el('p',e.transcript||e.recognition),button('Escuchar','audio/'+i))
        if(e.recognition==='Error de transcripción')item.append(button('Reintentar','retry/'+i))
      }
      if(e.video)item.append(button('Ver video','video/'+i))
      if(e.image)item.append(button('Ver captura','image/'+i))
      for(const [kind,label] of Object.entries({before:'10 s previos',game:'Sonido del juego',mix:'Mezcla',
        clean:'Limpia',objects:'Objetos',collision:'Colisiones',depth:'Profundidad'}))
        if(e[kind])item.append(button(label,kind+'/'+i))
      if(e.device)item.append(button('Ver trazo','event/'+i))
      detail.append(item)
    })
  }
  return {ui,note,drawer,render,photo,review,reviewTitle,tool,
    preview(url,play){
      video.hidden=!play
      img.hidden=play
      if(play)video.src=url
      else img.src=url
      photo.showModal()
      if(play)video.play().catch(()=>{})
    },
    notify(text){message.textContent=text;mic.classList.toggle('live',text.startsWith('●'))},
    saveStatus(text,timeout=0){
      clearTimeout(saveTimer)
      saveStatus.textContent=text
      saveStatus.hidden=!text
      if(timeout)saveTimer=setTimeout(()=>{saveStatus.hidden=true},timeout)
    },
    mode(id){save.textContent=id?'Responder #'+id:'Guardar ↵'},
    tick(data){
      playerBar.hidden=!player.active
      if(!player.active)return
      slider.max=data.frames.length-1;slider.value=player.index
      pause.textContent=player.playing?'Pausa':'Seguir'
      time.textContent=(player.frame.t/1000).toFixed(2)+' s'
    }}
}
