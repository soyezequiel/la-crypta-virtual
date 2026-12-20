import {colors,widths,slots,width,height,inaugural,topic,validDrawing} from './wall-event'
import {paint,slotAt,strokes} from './wall-paint'
import {guest,phoneSigner,npubEncode} from './wall-network'
import {contacts} from './contacts'
import './wall.css'

const draftKey=topic+'-draft-'+location.pathname
export function pendingDrawing(){
 try{
  const draft=JSON.parse(sessionStorage.getItem(draftKey))
  if(draft&&Date.now()-draft.time<15*60*1000&&validDrawing(draft))return draft
  sessionStorage.removeItem(draftKey)
 }catch{}
}
export function editor(root,net,actions){
 root.innerHTML=`<div class="ink-head"><img src="./arch.svg" width="29" alt="">la crypta <span>MURO DE FIRMAS</span></div>
 <section class="draw-step">
 <h1>Dejá tu huella</h1>
 <div class="pen-row" aria-label="Color"></div>
 <div class="sheet"><canvas width="600" height="300" aria-label="Dibujá tu firma"></canvas><span>Firmá acá</span></div>
 <div class="edit-row"><div class="weight" aria-label="Grosor"></div><button class="undo">↶ Deshacer</button><button class="erase">Borrar</button></div>
 <label class="alias">Nombre en el muro <input maxlength="32" type="text" autocomplete="nickname" placeholder="Tu alias (opcional)"></label>
 <button class="primary next" disabled>Elegir lugar en la pared →</button>
 </section>
 <section class="place-step" hidden>
 <button class="back">‹ Volver a dibujar</button>
 <h1>Elegí tu lugar</h1>
 <p>Tocá un espacio libre. Si se ocupa, te reservamos el siguiente.</p>
 <canvas class="mini" width="2048" height="1200" aria-label="Elegir posición de la firma"></canvas>
 <div class="edit-row"><button class="prev" aria-label="Lugar anterior">←</button><strong class="number"></strong><button class="forward" aria-label="Lugar siguiente">→</button></div>
 <p>Tu dibujo, alias y clave pública se publican en Nostr. Una firma por identidad.</p>
 <button class="primary sign">Firmar con Nostr</button>
 <div class="remote" hidden>
 <div class="pair">
 <a class="primary">Abrir Primal o Amethyst ↗</a>
 <p>Aceptá la conexión y la firma en tu app. Después volvé a esta pestaña.</p>
 <button class="copy">Copiar enlace Nostr Connect</button>
 <small>Si la app no se abre, pegá el enlace en su sección de firma remota.</small>
 </div>
 <button class="cancel">Cancelar</button>
 </div>
 <div class="alternatives">
 <button class="other" hidden>Conectar otra app Nostr</button>
 <button class="guest">Firmar como invitado</button>
 <small>Se crea una identidad Nostr en este navegador.</small>
 </div>
 </section>
 <section class="thanks" hidden>
 <h1>Ya sos parte de la casa</h1>
 <p></p><canvas class="mini" width="2048" height="1200"></canvas>
 <button class="primary see">Ver mi firma en la pared →</button>
 <hr><p>¿Te gustó el proyecto?</p>
 <button class="donate">⚡ Invitarle un café a Naranja</button>
 <button class="donate">⚡ Apoyar a La Crypta</button>
 </section>
 <output role="status"></output>`
 const $=s=>root.querySelector(s)
 const canvas=$('.sheet canvas'),ctx=canvas.getContext('2d'),mini=$('.place-step canvas'),status=$('output')
 const lines=[]
 let color=0,thick=1,down=null,slot=0,page=[],busy=false,controller,myId
 const names=['Negro','Rojo','Verde','Azul','Naranja','Violeta']
 function choices(selector,labels,initial,choose,style){
  const row=$(selector)
  labels.forEach((name,i)=>{
   const b=document.createElement('button')
   b.title=name;b.setAttribute('aria-label',name)
   b.setAttribute('aria-pressed',String(i===initial))
   b.append(document.createElement('i'))
   style(b.firstChild,i)
   b.onclick=()=>{
    for(const t of row.children)t.setAttribute('aria-pressed',String(b===t))
    choose(i)
   }
   row.append(b)
  })
 }
 choices('.pen-row',names,0,i=>color=i,(el,i)=>el.style.background=colors[i])
 choices('.weight',['Fino','Medio','Grueso'],1,i=>thick=i,(el,i)=>el.style.width=widths[i]+'px')
 function redraw(){
  ctx.clearRect(0,0,600,300)
  strokes(ctx,lines)
  $('.sheet span').hidden=!!lines.length
  $('.undo').disabled=$('.erase').disabled=$('.next').disabled=!lines.length
 }
 function add(e){
  const box=canvas.getBoundingClientRect(),l=lines.at(-1)
  const x=Math.max(0,Math.min(600,Math.round((e.clientX-box.x)*600/box.width)))
  const y=Math.max(0,Math.min(300,Math.round((e.clientY-box.y)*300/box.height)))
  if(l.length>2&&Math.hypot(x-l.at(-2),y-l.at(-1))<2)return
  l.push(x,y);redraw()
 }
 const count=()=>lines.reduce((n,l)=>n+l.length/2-1,0)
 canvas.onpointerdown=e=>{
  if(down!==null||e.button!==0)return
  if(lines.length>=100||count()>=2400){status.textContent='Llegaste al límite de trazos. Podés deshacer o continuar.';return}
  down=e.pointerId;canvas.setPointerCapture(down)
  lines.push([color,thick]);add(e)
 }
 canvas.onpointermove=e=>{if(down===e.pointerId&&count()<2400)add(e)}
 canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=e=>{if(e.pointerId===down)down=null}
 $('.undo').onclick=()=>{lines.pop();redraw()}
 $('.erase').onclick=()=>{lines.length=0;redraw()}
 function available(){
  const last=net.groups().at(-1)
  return last.filter(Boolean).length===slots.length?[]:last
 }
 function move(step){
  do slot=(slot+slots.length+step)%slots.length
  while(page[slot])
 }
 function refresh(){
  if(!$('.thanks').hidden){
   const current=net.groups().find(p=>p.some(r=>r.event.id===myId))||[]
   const g=$('.thanks canvas').getContext('2d')
   paint(g,current)
   const position=current.findIndex(r=>r?.event.id===myId)
   if(position>=0){g.strokeStyle='#db6b18';g.lineWidth=7;g.strokeRect(...slots[position],width,height)}
   return
  }
  if($('.place-step').hidden)return
  page=available()
  if(page[slot])move(1)
  const g=mini.getContext('2d')
  paint(g,page)
  slots.forEach(([x,y],i)=>{
   if(page[i])return
   g.fillStyle=i===slot?'#ffc768':'#fffcf1'
   g.fillRect(x,y,width,height)
   g.strokeStyle=i===slot?'#b3470b':'#928069'
   g.lineWidth=6;g.strokeRect(x,y,width,height)
   if(i===slot){
    g.save();g.translate(x,y);g.scale(width/600,height/300);strokes(g,lines);g.restore()
   }
  })
  $('.number').textContent='Lugar '+(slot+1)+' de '+slots.length
 }
 mini.onclick=e=>{
  if(busy)return
  const b=mini.getBoundingClientRect()
  const i=slotAt((e.clientX-b.x)*2048/b.width,(e.clientY-b.y)*1200/b.height,10)
  if(i>=0&&!page[i]){slot=i;refresh()}
 }
 $('.prev').onclick=()=>{move(-1);refresh()}
 $('.forward').onclick=()=>{move(1);refresh()}
 function stage(s){
  status.textContent=''
  for(const el of root.querySelectorAll('section'))el.hidden=!el.matches(s)
  root.scrollTop=0;refresh()
 }
 $('.next').onclick=()=>stage('.place-step')
 $('.back').onclick=()=>stage('.draw-step')
 $('.cancel').onclick=()=>controller?.abort()
 async function submit(asGuest,forcePhone=false){
  if(busy)return
  busy=true
  controller=new AbortController()
  const signal=controller.signal
  const data={slot,lines,name:$('.alias input').value.trim()}
  const phone=!asGuest&&(forcePhone||typeof window.nostr?.signEvent!=='function')
  let connected=false
  for(const b of root.querySelectorAll('.place-step button:not(.copy,.cancel)'))b.disabled=true
  if(!asGuest){
   try{sessionStorage.setItem(draftKey,JSON.stringify({...data,time:Date.now()}))}catch{}
  }
  function hideLink(){
   $('.pair').hidden=true
   $('.remote a').removeAttribute('href')
   $('.copy').onclick=null
  }
  function sending(){
   $('.remote').hidden=true
   status.textContent='Publicando tu dibujo…'
  }
  try{
   let signer=asGuest?guest():window.nostr
   status.textContent=asGuest?'Publicando tu dibujo…':'Confirmá la firma en Nostr…'
   if(phone){
    status.textContent='Preparando la conexión…'
    signer=phoneSigner(signal,uri=>{
     $('.remote').hidden=$('.pair').hidden=false
     $('.sign').hidden=$('.alternatives').hidden=true
     status.textContent='Esperando la conexión con tu app…'
     $('.remote a').href=uri
     $('.copy').onclick=async()=>{
      try{await navigator.clipboard.writeText(uri);if(!connected&&!signal.aborted)status.textContent='Enlace copiado. Pegalo en tu app y volvé acá.'}
      catch{prompt('Copiá el enlace para tu firmante',uri)}
     }
     status.scrollIntoView({block:'nearest'})
    },()=>{
     connected=true
     hideLink()
     status.textContent='App conectada. Revisá si queda una firma por aprobar en tu app y volvé acá.'
    })
   }
   const e=await net.publish(data,signer,{signal,onSending:sending})
   myId=e.id
   $('.thanks p').textContent=(inaugural(e.created_at)?'★ Firma inaugural · ':'')+npubEncode(e.pubkey).slice(0,15)+'…'
   $('.see').onclick=()=>actions.see?actions.see(e.id):location.assign('./?muro='+e.id)
   stage('.thanks')
  }catch(err){
   if(signal.aborted)status.textContent='Conexión cancelada.'
   else if(/^Esta identidad|^Sin confirmación|^Firma inválida/.test(err?.message))status.textContent=err.message
   else if(err?.name==='TimeoutError'||/timeout after/.test(err?.message))status.textContent='Se agotó el tiempo de espera. Volvé a intentar con un enlace nuevo.'
   else if(phone&&!connected)status.textContent='No se pudo conectar con tu app. Revisá Internet y volvé a intentar.'
   else status.textContent='No se pudo firmar. Revisá los permisos en tu app y volvé a intentar.'
  }finally{
   try{sessionStorage.removeItem(draftKey)}catch{}
   hideLink()
   $('.remote').hidden=true
   $('.sign').hidden=$('.alternatives').hidden=false
   $('.other').hidden=typeof window.nostr?.signEvent!=='function'
   for(const b of root.querySelectorAll('.place-step button'))b.disabled=false
   busy=false
   if(!signal.aborted&&status.textContent)status.scrollIntoView({block:'nearest'})
  }
 }
 $('.sign').onclick=()=>submit(false)
 $('.other').hidden=typeof window.nostr?.signEvent!=='function'
 $('.other').onclick=()=>submit(false,true)
 $('.guest').onclick=()=>submit(true)
 root.querySelectorAll('.donate').forEach((b,i)=>b.onclick=()=>actions.pay(contacts[i]))
 const draft=pendingDrawing()
 if(draft){
  lines.push(...draft.lines)
  slot=draft.slot
  $('.alias input').value=draft.name
  try{sessionStorage.removeItem(draftKey)}catch{}
  stage('.place-step')
  status.textContent='Recuperamos tu dibujo. Volvé a tocar «Firmar con Nostr» para continuar.'
 }
 redraw()
 return {refresh,cancel:()=>controller?.abort()}
}
