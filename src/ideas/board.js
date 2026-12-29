import {npubEncode} from 'nostr-tools/nip19'
import {contacts} from '../contacts.js'
import {owner} from '../multiplayer/identity.js'
import {chronological,kinds,limits,request,states} from './events.js'
import {notebook} from './network.js'
import {ideaSigner} from './sign.js'
import './ideas.css'

const date=new Intl.DateTimeFormat('es-AR',{dateStyle:'medium',timeStyle:'short'})
function element(tag,text,style){
  const node=document.createElement(tag)
  node.textContent=text
  if(style)node.className=style
  return node
}

function byline(row,profiles){
  const profile=profiles.get(row.author)||contacts.find(contact=>contact.key===row.author)
  const npub=npubEncode(row.author)
  const name=profile?.name||npub.slice(0,12)+'…'
  const line=element('div','','byline')
  const avatar=element('span',name[0].toUpperCase(),'initial')
  if(profile?.picture){
    const image=new Image()
    image.alt=''
    image.loading='lazy'
    image.referrerPolicy='no-referrer'
    image.onerror=()=>image.remove()
    image.src=profile.picture
    avatar.append(image)
  }
  line.title=npub
  line.append(avatar,element('b',name),element('time',date.format(row.created_at*1000)))
  return line
}

function stateLabel(idea){
  return element('span',idea.status,'idea-status state-'+states.indexOf(idea.status))
}

export function board(root,{signal,mode,account,admin=false,close}){
  root.innerHTML=`
    <header>
      <div><div class="imprint">La Crypta Virtual</div><h1>${admin?'Gestión de ideas':'Mesa de ideas'}</h1></div>
      <button class="leave">${admin?'Cerrar sesión':'Cerrar'}</button>
    </header>
    <div class="paper">
      <div class="tools">
        <button class="back" hidden>← Ver ideas</button>
        <div class="filters">
          <select aria-label="Filtrar por estado"><option value="">Todos los estados</option></select>
          <select aria-label="Ordenar ideas">
            <option value="latest">Más recientes</option><option value="votes">Más votadas</option>
            <option value="oldest">Más antiguas</option>
          </select>
        </div>
        <button class="primary compose">Proponer una idea</button>
      </div>
      <div class="feedback" role="status"></div>
      <div class="entries"></div>
      <form class="new-idea" hidden>
        <label>Título<input name="title" maxlength="${limits.title}" required placeholder="¿Qué sumarías a La Crypta?"></label>
        <label>Descripción<textarea name="text" rows="5" maxlength="${limits.text}" required placeholder="Contá cómo funcionaría tu idea."></textarea></label>
        <button class="primary">Publicar en Nostr</button>
      </form>
      <section class="thread" hidden>
        <div class="proposal"></div>
        <div class="decisions" hidden>
          <label>Estado <select></select></label>
          <button class="apply">Guardar estado</button>
          <button class="visibility"></button>
        </div>
        <h2>Comentarios</h2>
        <div class="comments"></div>
        <form class="reply">
          <textarea name="text" aria-label="Comentario" rows="2" maxlength="${limits.comment}" required placeholder="Escribí un comentario público…"></textarea>
          <button class="primary">Comentar</button>
        </form>
      </section>
      <footer><span class="sync">Consultando Nostr…</span><a href="./ideas.html" target="_blank" rel="noopener" hidden>Gestionar ideas ↗</a></footer>
    </div>`
  const find=selector=>root.querySelector(selector)
  const entries=find('.entries'),thread=find('.thread'),compose=find('.compose')
  const proposal=find('.new-idea'),reply=find('.reply'),feedback=find('.feedback')
  const [filter,order,status]=root.querySelectorAll('select')
  for(const state of states){
    filter.add(new Option(state,state))
    status.add(new Option(state,state))
  }
  if(admin)filter.add(new Option('Ocultas','hidden'))
  find('.decisions').hidden=!admin
  find('footer a').hidden=admin||account!==owner
  find('.leave').onclick=close
  let ideas=[],profiles=new Map(),connection='loading',selected,busy=false,editing=false
  const current=()=>ideas.find(idea=>idea.id===selected&&(admin||!idea.hidden))
  const publish=notebook(signal,(rows,people,sync)=>{
    ideas=rows
    profiles=people
    connection=sync
    draw()
  })
  function view(id){
    selected=id
    editing=false
    feedback.textContent=''
    find('.filters').hidden=compose.hidden=!!selected
    find('.back').hidden=!selected
    entries.hidden=!!selected
    proposal.hidden=selected!=='new'
    thread.hidden=!selected||selected==='new'
    if(entries.hidden)entries.replaceChildren()
    if(thread.hidden){
      find('.proposal').replaceChildren()
      find('.comments').replaceChildren()
    }
    reply.reset()
    draw()
    root.scrollTop=0
    if(admin)window.scrollTo(0,0)
    if(!proposal.hidden)proposal.elements.title.focus()
  }
  function canWrite(){
    if(account)return true
    feedback.textContent='Entrá con tu cuenta Nostr desde el menú del juego para proponer, votar y comentar.'
    return false
  }
  compose.onclick=()=>{if(canWrite())view('new')}
  find('.back').onclick=()=>view()
  order.onchange=filter.onchange=draw
  status.onchange=()=>{editing=true}

  async function send(event,success){
    if(busy||!canWrite())return
    busy=true
    root.setAttribute('aria-busy','true')
    for(const field of root.querySelectorAll('input,textarea,select'))field.disabled=true
    feedback.textContent='Esperando firma y confirmación de Nostr…'
    try{
      const signer=ideaSigner(mode,account,event.kind,signal)
      const id=await publish(event,signer,account)
      if(signal.aborted)return
      feedback.textContent=''
      success?.(id)
    }catch(error){
      if(!signal.aborted)feedback.textContent=error.message||'No se pudo publicar. Volvé a intentar.'
    }finally{
      busy=false
      root.removeAttribute('aria-busy')
      for(const field of root.querySelectorAll('input,textarea,select'))field.disabled=false
    }
  }

  proposal.onsubmit=e=>{
    e.preventDefault()
    const title=proposal.elements.title.value.trim(),text=proposal.elements.text.value.trim()
    if(!title||!text){feedback.textContent='Completá el título y la descripción.';return}
    send(request(kinds.idea,{title,text}),()=>{
      proposal.reset()
      filter.value=''
      order.value='latest'
      view()
      feedback.textContent='Idea publicada en Nostr.'
    })
  }
  reply.onsubmit=e=>{
    e.preventDefault()
    const idea=current(),text=reply.elements.text.value.trim()
    if(!idea||!text){feedback.textContent='Escribí un comentario.';return}
    send(request(kinds.comment,{text},idea),()=>reply.reset())
  }
  find('.apply').onclick=()=>{
    const idea=current()
    if(!admin||!idea||idea.status===status.value)return
    send(request(kinds.status,{status:status.value,title:idea.data.title},idea,idea.change),()=>{
      editing=false
      feedback.textContent='Estado guardado.'
    })
  }
  find('.visibility').onclick=()=>{
    const idea=current()
    if(!admin||!idea)return
    send(request(kinds.visibility,{hidden:!idea.hidden},idea,idea.visibility))
  }
  function voteButton(idea){
    const previous=idea.votes.get(account),up=!!previous?.data.up
    const button=element('button','👍 '+idea.score,'vote')
    button.setAttribute('aria-pressed',String(up))
    button.title=up?'Retirar voto':'Votar a favor'
    button.setAttribute('aria-label',button.title+' · '+idea.score)
    button.onclick=()=>send(request(kinds.vote,{up:!up},idea,previous))
    return button
  }
  function summary(idea,detail){
    const row=element('article','')
    const body=element(detail?'div':'button','','idea-body')
    const line=element('div','','meta')
    line.append(stateLabel(idea))
    if(idea.hidden)line.append(element('span','Oculta','hidden-label'))
    const count=idea.comments.length
    line.append(element('span',count+(count===1?' comentario':' comentarios')))
    body.append(line,element(detail?'h2':'strong',idea.data.title),byline(idea,profiles))
    if(detail){
      if(admin)body.append(element('small',npubEncode(idea.author)))
      body.append(element('p',idea.data.text))
    }else body.onclick=()=>view(idea.id)
    row.append(body,voteButton(idea))
    return row
  }

  function draw(){
    find('.sync').textContent={
      loading:'Consultando Nostr…',synced:'Sincronizado con Nostr',
      partial:'Un relé sin conexión',offline:'Conexión incompleta. Volvé a abrir para reintentar.'
    }[connection]
    if(!proposal.hidden)return
    if(selected){
      const idea=current()
      if(!idea){view();feedback.textContent='Esta idea ya no está disponible.';return}
      find('.proposal').replaceChildren(summary(idea,true))
      if(!editing)status.value=idea.status
      find('.visibility').textContent=idea.hidden?'Volver a mostrar':'Ocultar idea'
      reply.hidden=!account||idea.hidden
      const comments=idea.comments.map(row=>{
        const item=element('div','','comment')
        item.append(byline(row,profiles),element('p',row.data.text))
        return item
      })
      find('.comments').replaceChildren(...comments)
      if(!account)find('.comments').append(element('p','Ingresá con Nostr para comentar.'))
      return
    }
    const filtered=ideas.filter(idea=>{
      if(idea.hidden)return admin&&filter.value==='hidden'
      return !filter.value||idea.status===filter.value
    })
    filtered.sort((a,b)=>{
      if(order.value==='oldest')return chronological(a,b)
      if(order.value==='votes'&&a.score!==b.score)return b.score-a.score
      return chronological(b,a)
    })
    entries.replaceChildren(...filtered.map(idea=>summary(idea,false)))
    if(!filtered.length){
      let message=filter.value?'No hay ideas con este filtro.':'Todavía no hay propuestas.'
      if(connection==='loading')message='Buscando ideas en Nostr…'
      if(connection==='offline')message='No se pudo recuperar el cuaderno completo.'
      entries.append(element('p',message,'empty'))
    }
  }
  root.addEventListener('click',event=>{
    if(busy&&!event.target.closest('.leave')){event.preventDefault();event.stopPropagation()}
  },{capture:true,signal})
  view()
}
