import {aimRay} from './interactions/ray.js'
import {Vector3,Raycaster,Plane} from 'three'
import {wallNetwork,npubEncode} from './wall-network'
import {paint,slotAt} from './wall-paint'
import {slots,width,height,inaugural,year} from './wall-event'
import {editor,pendingDrawing} from './wall-editor'
import {contacts} from './contacts'

export function wall(texture,walker,sound,invalidate,pay,focus,selected){
 const {camera}=walker
 const request=new URLSearchParams(location.search).get('muro')
 let wanted=request,highlight=request,groups,index=0,ui,follow=true
 const animations=new Map()
 const net=wallNetwork(received)
 const ctx=texture.image.getContext('2d')
 const panel=document.createElement('dialog'),pad=document.createElement('dialog')
 panel.className='wall-panel';pad.className='ink'
 panel.setAttribute('aria-label','Muro de firmas');pad.setAttribute('aria-label','Firmar la pared')
 const dock=document.createElement('div')
 dock.id='wall-dock'
 dock.hidden=true
 dock.innerHTML=`<button class="show-qr" title="Ampliar QR"><img hidden alt="QR para firmar desde el celular"></button>
 <strong>Firmá desde tu celu</strong><small></small>
 <button class="here">Dejar mi firma</button><button class="archive">Ver firmas</button>`
 const bar=document.createElement('dialog')
 bar.className='wall-actions'
 bar.setAttribute('aria-label','Muro de firmas')
 bar.innerHTML=`<div>
 <button class="here"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/></svg>Dejar mi firma</button>
 <button class="archive"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>Ver firmas</button>
 <button class="exit" autofocus><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg>Salir</button>
 </div>`
 document.body.append(panel,pad,dock,bar)
 const status=dock.querySelector('small')
 let share='',local=false
 net.ready.then(async url=>{
  if(!url){status.textContent='Sin enlace de red';dock.querySelector('strong').textContent='Muro de firmas';return}
  share=url
  local=/^http:\/\/(192\.168\.|10\.|172\.)/.test(url)
  const image=dock.querySelector('img')
  const qr=await import('qrcode')
  image.src=await qr.default.toDataURL(url,{margin:4,scale:8,errorCorrectionLevel:'M'})
  image.hidden=false
  function signal(){status.textContent=(net.live?'● En vivo':'Reconectando…')+(local?' · Mismo Wi-Fi':'')}
  signal();setInterval(signal,3000)
 })
 function refresh(){
  groups=net.groups()
  if(wanted){
   const page=groups.findIndex(p=>p.some(e=>e.event.id===wanted))
   if(page>=0){index=page;follow=false;wanted=null}
  }
  if(follow)index=groups.length-1
  index=Math.min(index,groups.length-1)
  ui?.refresh()
 }
 function render(time){
  paint(ctx,groups[index],animations,time)
  texture.needsUpdate=true
  invalidate()
 }
 function received(entry){
  const {event}=entry
  if(event&&!entry.hide&&Date.now()/1000-event.created_at<25&&!wanted)follow=true
  refresh()
  const slot=event?groups[index].findIndex(r=>r?.event.id===event.id):-1
  const now=performance.now()
  if(slot>=0&&Date.now()/1000-event.created_at<25){
   const duration=Math.min(3700,1200+entry.lines.reduce((n,l)=>n+l.length,0))
   animations.set(event.id,{start:now,duration})
   const [x,y]=slots[slot]
   sound.marker(duration/1000,new Vector3(.352,10.06+((x+width/2)/2048-.5)*3.35,4.76+(.5-(y+height/2)/1200)*1.96))
  }
  render(now)
 }
 refresh()
 if(groups[index].length)render(performance.now())
 function update(now,show){
  if(highlight&&(show||bar.open)){
   const i=groups[index].findIndex(r=>r?.event.id===highlight)
   if(i>=0){
    const [x,y]=slots[i]
    const d=new Vector3(.352,10.06+((x+width/2)/2048-.5)*3.35,4.76+(.5-(y+height/2)/1200)*1.96).sub(camera.position)
    walker.yaw=Math.atan2(d.x,d.y)
    walker.pitch=Math.atan2(d.z,Math.hypot(d.x,d.y))
    walker.aim()
    animations.set(highlight,{start:now,duration:2400})
    highlight=null
   }
  }
  dock.toggleAttribute('hidden',!show||panel.open||pad.open)
  if(!animations.size)return false
  for(const [id,a] of animations)if(now>=a.start+a.duration)animations.delete(id)
  render(now)
  return true
 }
 const plane=new Plane(new Vector3(1,0,0),-.352)
 const ray=new Raycaster(),hit=new Vector3()
 function target(e,exploring=false){
  if(!exploring&&!bar.open&&!selected())return
  const p=camera.position
  if(p.x<.35||p.x>3.55||p.z<3.6||p.z>5.98||p.y<7.95||p.y>11.94)return
  camera.updateMatrixWorld()
  aimRay(ray,camera,e)
  if(!ray.ray.intersectPlane(plane,hit)||p.distanceTo(hit)>(exploring?2:3.9))return
  const u=((hit.y-10.06)/3.35+.5)*2048,v=(.5-(hit.z-4.76)/1.96)*1200
  if(u<0||u>2048||v<0||v>1200)return
  if(exploring)return true
  return groups[index][slotAt(u,v)]||true
 }
 function closeButton(el){
  const b=document.createElement('button')
  b.className='dismiss';b.textContent='Cerrar';b.onclick=()=>el.close();el.append(b)
 }
 function write(){
  panel.close()
  if(!ui){
   ui=editor(pad,net,{
    see(id){
     wanted=highlight=id
     refresh()
     render(performance.now())
     pad.close()
     if(!bar.open)focus()
    },
    pay(c){sound.enable();pay.open(c)}})
   closeButton(pad)
   pad.onclose=()=>ui.cancel()
  }
  pad.showModal()
 }
 function display(markup){
  panel.innerHTML=markup
  closeButton(panel)
  if(!panel.open)panel.showModal()
 }
 function archive(){
  refresh()
  display(`<small>LA CRYPTA</small><h2>Archivo del muro</h2><select aria-label="Página del muro"></select>
  <button class="primary">Ver en la pared</button><button class="follow">Seguir las firmas en vivo</button>`)
  const select=panel.querySelector('select')
  groups.forEach((p,i)=>{
   const ys=[...new Set(p.filter(Boolean).map(r=>inaugural(r.event.created_at)?'★ Inauguración':year(r.event.created_at)))]
   select.add(new Option('Pág. '+(i+1)+' · '+(ys.join(' / ')||'Muro original')+' · '+p.filter(Boolean).length+' firmas',i))
  })
  select.value=index
  panel.querySelector('.primary').onclick=()=>{index=Number(select.value);follow=false;refresh();render(performance.now());panel.close()}
  panel.querySelector('.follow').onclick=()=>{follow=true;wanted=null;refresh();render(performance.now());panel.close()}
 }
 function card({name,event}){
  const npub=npubEncode(event.pubkey),url='https://njump.me/'+npub
  const who=contacts.find(c=>c.key===event.pubkey)
  display(`<small>${inaugural(event.created_at)?'★ FIRMA INAUGURAL · CC':'FIRMA NOSTR'}</small><h2></h2>
   <p></p><a href="${url}" target="_blank" rel="noopener noreferrer">Ver perfil Nostr ↗</a>
   <button class="zap primary">⚡ Enviar zap</button>
   <button class="new">Dejar mi firma</button><button class="hide">Ocultar en esta pantalla</button>
   <button class="mod">Moderar con Nostr</button><output></output>`)
  const $=s=>panel.querySelector(s)
  $('h2').textContent=who?.name||name||'Visitante'
  $('p').textContent=npub.slice(0,15)+'… · '+new Date(event.created_at*1000).toLocaleDateString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'})
  if(!who)$('.zap').textContent='⚡ Zap desde Primal ↗'
  $('.zap').onclick=()=>{
   if(who){panel.close();pay.open(who)}
   else window.open('https://primal.net/p/'+npub,'_blank','noopener,noreferrer')
  }
  $('.new').onclick=write
  $('.mod').hidden=!window.nostr?.signEvent
  $('.hide').onclick=()=>{net.hide(event.id);panel.close()}
  $('.mod').onclick=async()=>{
   try{
    if(!window.nostr)throw Error()
    await net.publish({hide:event.id},window.nostr)
    panel.close()
   }catch{$('output').textContent='Se necesita la firma de Naranja o de La Crypta para ocultarla en todas las pantallas.'}
  }
 }
 function open(item){
  sound.enable()
  focus()
  if(item!==true){card(item);return}
  display(`<small>MURO DE FIRMAS</small><h2>Dejá tu huella</h2>
   <div></div><p></p><button class="primary">Dejar mi firma</button><button class="history">Archivo del muro</button>`)
  if(share){
   const a=document.createElement('a')
   a.href=share;a.target='_blank';a.rel='noopener';a.textContent=share
   panel.querySelector('div').append(dock.querySelector('img').cloneNode(),a)
  }
  panel.querySelector('p').textContent=local?'Escaneá desde la misma red Wi-Fi.':'Firmá desde el celular o desde esta pantalla.'
  panel.querySelector('.primary').onclick=write
  panel.querySelector('.history').onclick=archive
 }
 // Leave the walker in place. Even a shared visit must not move the player
 // to the menu's wall camera just to read or draw a signature.
 function explore(resume){
  const {yaw,pitch}=walker
  function exit(e){
   e.preventDefault()
   bar.close()
   bar.oncancel=bar.querySelector('.exit').onclick=null
   walker.yaw=yaw
   walker.pitch=pitch
   walker.aim()
   resume()
  }
  bar.oncancel=bar.querySelector('.exit').onclick=exit
  bar.showModal()
 }
 bar.onclick=e=>{
  if(e.target!==bar)return
  const item=target(e)
  if(item&&item!==true)card(item)
 }
 bar.querySelector('.here').onclick=write
 bar.querySelector('.archive').onclick=archive
 dock.querySelector('.show-qr').onclick=()=>open(true)
 dock.querySelector('.here').onclick=()=>{sound.enable();write()}
 dock.querySelector('.archive').onclick=archive
 if(pendingDrawing())queueMicrotask(()=>{focus();write()})
 function nextPage(){
  index=(index+1)%groups.length
  follow=index===groups.length-1
  render(performance.now())
 }
 return {open,explore,target,update,request,nextPage,
  get latest(){return groups.at(-1)},
  showLatest(){
    if(follow&&index===groups.length-1)return
    wanted=highlight=null;follow=true;index=groups.length-1
    render(performance.now())
  },
  freeSlot(preferred){
    const page=groups.at(-1)
    if(preferred!==undefined&&!page[preferred])return preferred
    return Math.max(0,slots.findIndex((_,i)=>!page[i]))
  },
  async publish(data,signer,options){
    const e=await net.publish(data,signer,options)
    wanted=e.id;refresh();render(performance.now())
  },
  get pageLabel(){
   const count=groups[index].filter(Boolean).length
   if(!count)return net.live?'Muro · Sin dibujos de visitantes':'Muro · Esperando dibujos de la red'
   return 'Muro · '+count+' firma'+(count===1?'':'s')+(groups.length>1?' · '+(index+1)+'/'+groups.length+' · Gatillo para cambiar':'')
  },get active(){return bar.open||panel.open||pad.open},get page(){return groups[index]}}
}
