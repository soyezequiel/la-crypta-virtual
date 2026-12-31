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
  const drawer=el('aside'),message=el('output'),playerBar=el('div','','player')
  drawer.hidden=playerBar.hidden=true
  const list=el('div','','list'),detail=el('section')
  const heading=el('header')
  heading.append(el('strong','Anotaciones'),button('Cerrar ×','drawer'))
  drawer.append(heading,list,detail)
  bar.append(title,note,mic,button('Deshacer','undo'),save,button('Notas · F9','drawer'),button('Salir · F8','exit'))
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
  ui.append(drawer,bar,message,playerBar)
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
      const event=n.events[n.latest]
      const row=button('','note/'+n.id,n.id===current?.id?'selected':'')
      const status=el('small',n.status+' · '+event.device)
      status.style.color=colors[n.status]
      row.append(status,el('strong','#'+n.id+'  '+event.place),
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
    const controls=el('div','','actions')
    for(const [label,id] of [['Ir al lugar','go'],['▶ Reproducir','play'],['Vista externa','third'],
      ['En progreso','progress'],['Para revisar','review'],['✓ Aprobar','approve'],['Reabrir','reopen'],['+ Nueva','new'],['Geometría','geometry']])
      controls.append(button(label,id))
    detail.append(controls,el('h4','Historial'))
    current.events.forEach((e,i)=>{
      const item=el('article')
      item.append(el('small',new Date(e.time).toLocaleString('es-AR')+' · '+e.status))
      if(e.text)item.append(el('p',e.text))
      if(e.audio){
        item.append(el('p',e.transcript||e.recognition),button('Escuchar','audio/'+i))
        if(e.recognition==='Error de transcripción')item.append(button('Reintentar','retry/'+i))
      }
      if(e.video)item.append(button('Ver video','video/'+i))
      if(e.image)item.append(button('Ver captura','image/'+i))
      if(e.device)item.append(button('Ver trazo','event/'+i))
      detail.append(item)
    })
  }
  return {ui,note,drawer,render,photo,
    preview(url,play){
      video.hidden=!play
      img.hidden=play
      if(play)video.src=url
      else img.src=url
      photo.showModal()
      if(play)video.play().catch(()=>{})
    },
    notify(text){message.textContent=text;mic.classList.toggle('live',text.startsWith('●'))},
    mode(id){save.textContent=id?'Responder #'+id:'Guardar ↵'},
    tick(data){
      playerBar.hidden=!player.active
      if(!player.active)return
      slider.max=data.frames.length-1;slider.value=player.index
      pause.textContent=player.playing?'Pausa':'Seguir'
      time.textContent=(player.frame.t/1000).toFixed(2)+' s'
    }}
}
