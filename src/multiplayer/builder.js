import {builderCamera} from './builder-camera.js'
import {contains} from '../footprint.js'
import {topChair} from '../chairs.js'

const same=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i])
const round=n=>Math.round(n*100)/100
const zones=[
  ['Planta baja',0,0],['Planta baja · fondo',0,10],
  ['Salón y estudio',3.11,0],['Comedor',3.4,6],
  ['Planta alta',6.08,0],['Planta alta · fondo',6.08,7],
  ['Patio',1.35,11],['Jardín',1.35,18],['Jardín · fondo',1.35,26]
]
const inZone=(p,z)=>Math.abs((p.support??p.floor)-z[1])<(z[1]===1.35?.28:.15)&&p.pose[1]>=z[2]&&p.pose[1]<z[2]+11
const usable=(lab,b)=>(b.concealed||['home','rest'].includes(b.mode))&&!lab.shared.leases.has(lab.ids.get(b))&&
  b!==lab.game.walker.seated?.body&&!lab.game.bottles.occupied?.(b)&&
  topChair(lab.game.bottles.chairs,b)===b

// Room centres within the larger views, in metres.
const rooms=[
  ['Salón',2,3.4,5.5],['Estudio',2,4.35,1.8],['Comedor',3,3.5,11.6],
  ['Cocina',3,8.2,14.3],['Planta baja',0,8.6,2],['Dormitorio',0,8.1,5],
  ['Planta baja · fondo',1,5.1,12],['Patio del metegol',1,8.7,17.1],
  ['Biblioteca',4,2.8,6],['Estudio superior',4,8.55,2.4],['Planta alta · fondo',5,8,12.5],
  ['Balcón',5,8.1,16.6],['Patio',6,4.9,17],['Jardín',7,5,23],['Jardín · fondo',8,5.1,31],['Hall',3,7.2,9.5]
]
// Keep the automatic search on the chosen side of each partition.
const roomBounds=[
  [0,6.4,3.45,7.96],[0,6.4,0,3.45],[0,6.4,7.96,14.75],[6.4,10.4,12.93,17],
  [5.16,10.4,0,3.44],[6.45,9,3.44,6.56],[0,6.4,10,13.14],[8.34,10.4,15.28,20],
  [0,2.93,3.51,8],[6.39,10.4,0,3.5],[6.4,10.4,11.19,15],[6.4,10.4,15,18],
  [0,10.4,14.77,18.3],[0,10.4,18.3,26],[0,10.4,26,37],[6.4,10.4,8.96,12.93]
]
const draft=(p,start)=>({...p,start,pose:start,get floor(){return this.pose[3]},get hidden(){return this.pose[4]}})

// Project both oriented footprints onto each of their local axes.
function overlap(a,b){
  // Only the bottom arc of the upright coin can touch the low platform.
  if(a.id==='stage'&&b.id==='coin')b={...b,w:.96}
  if(b.id==='stage'&&a.id==='coin')a={...a,w:.96}
  const [x,y,angle]=a.pose,[u,v,other]=b.pose
  const c=Math.abs(Math.cos(angle-other)),s=Math.abs(Math.sin(angle-other))
  function apart(p,q,t){
    const dx=(x-u)*Math.cos(t)+(y-v)*Math.sin(t)
    const dy=(y-v)*Math.cos(t)-(x-u)*Math.sin(t)
    return Math.abs(dx)>=(p.w+q.w*c+q.h*s)/2-.025||Math.abs(dy)>=(p.h+q.w*s+q.h*c)/2-.025
  }
  return !apart(a,b,angle)&&!apart(b,a,other)
}

export function builderPanel(lab,auth){
  const {game,dialog,lifecycle:life}=lab
  const {plan,layout,walker}=game
  const open=document.createElement('button'),panel=document.createElement('section')
  open.id='open-builder'
  open.textContent='Modo constructor'
  panel.id='builder'
  panel.hidden=true
  panel.innerHTML=`
    <header><h2>Modo constructor</h2><button type="button">Volver</button></header>
    <div class="plan-tools" id="builder-selection">
      <select aria-label="Zona"></select>
      <select aria-label="Mueble"></select>
    </div>
    <div class="builder-map">
      <canvas tabindex="0" width="768" height="768" aria-label="Vista satelital de la casa"></canvas>
      <span>Vista satelital</span>
      <div class="map-zoom"><button aria-label="Acercar">+</button><button aria-label="Alejar">−</button></div>
    </div>
    <div id="builder-edit">
      <div class="plan-tools">
        <select aria-label="Habitación de destino"></select>
        <button id="builder-move">Trasladar</button>
        <button id="builder-hide">Ocultar</button>
      </div>
      <div class="plan-tools">
        <button aria-label="Girar a la izquierda">↶ 15°</button>
        <button aria-label="Girar a la derecha">↷ 15°</button>
        <button>Origen</button>
        <button>Deshacer</button>
      </div>
    </div>
    <div id="builder-steps" class="plan-tools" hidden>
      <button aria-label="Izquierda">←</button><button aria-label="Avanzar">↑</button>
      <button aria-label="Retroceder">↓</button><button aria-label="Derecha">→</button>
    </div>
    <output role="status"></output>
    <div class="plan-tools builder-actions">
      <button id="builder-preview">Probar en 3D</button>
      <button class="primary" id="save-builder">Guardar en Nostr</button>
    </div>`
  dialog.querySelector('#members').prepend(open)
  dialog.append(panel)
  const [back,plus,minus,move,hide,left,right,reset,undo,west,north,south,east,preview,save]=panel.querySelectorAll('button')
  const [zone,select,destination]=panel.querySelectorAll('select')
  const canvas=panel.querySelector('canvas'),status=panel.querySelector('output')
  const caption=panel.querySelector('.builder-map span'),controls=panel.querySelector('#builder-edit')
  const steps=panel.querySelector('#builder-steps')
  const ctx=canvas.getContext('2d',{alpha:false}),size=canvas.width
  for(const [i,z] of zones.entries())zone.add(new Option(z[0],i))
  destination.add(new Option('Elegir destino',''))
  for(const [i,r] of rooms.entries())destination.add(new Option(r[0],i))
  let pieces,grid,selected,drag,history,pending=false,generation,party,waiting=false
  let camera,frame,walk,view,stage,table
  // Adjoining rooms at slightly different heights share the overhead view.
  function inView(p){
    const [,z,y]=zones[zone.value]
    return Math.abs((p.support??p.floor)-z)<.43&&p.pose[1]+p.radius>=y&&p.pose[1]-p.radius<=y+11
  }
  const visible=()=>pieces.filter(inView)
  const changed=()=>pieces.filter(p=>!same(p.pose,p.start))
  function close(){
    dialog.classList.remove('building')
    panel.hidden=true
    drag=walk=null
    cancelAnimationFrame(frame)
    frame=null
    camera?.dispose()
    camera=null
  }
  life.add(()=>{close();panel.remove();open.remove()})
  dialog.addEventListener('close',close,{signal:life.signal})
  dialog.addEventListener('cancel',e=>{
    if(walk){e.preventDefault();togglePreview()}
  },{signal:life.signal})
  const previousStatus=lab.status
  lab.status=()=>{
    previousStatus()
    if(waiting&&!panel.hidden&&!lab.pending){waiting=false;status.textContent='Guardado en Nostr.'}
  }
  life.add(()=>{lab.status=previousStatus})
  back.onclick=()=>walk?togglePreview():close()
  open.onclick=()=>{
    if(pending)return
    generation=lab.generation
    party=layout.active
    grid=plan.grid(party)
    history=[]
    pieces=[]
    camera=builderCamera(game,canvas)
    for(const p of plan.items.values())if(!p.stored)pieces.push(draft(p,p.pose))
    for(const [i,b] of game.bottles.chairs.entries()){
      if(!usable(lab,b))continue
      const {position,rotation}=b.group
      const id=lab.ids.get(b)
      const base=b.stack?game.bottles.chairs.find(o=>o.stack===b.stack&&!o.tier)?.home:b.home
      const origin=[b.home.x,b.home.y,2*Math.atan2(b.rotation.z,b.rotation.w),(base||b.home).z-b.h/2,false]
      const pose=b.mode==='home'?origin:[position.x,position.y,rotation.z,position.z-b.h/2,!!b.concealed]
      pieces.push(draft({id,body:b,name:b.name+' '+(i+1),head:lab.shared.log.head(id),origin,
        w:b.r*1.48,h:b.r*1.48,radius:b.r*1.1},pose))
    }
    stage=pieces.find(p=>p.id==='stage')
    table=pieces.find(p=>p.id==='round1')
    if(table&&stage)Object.defineProperty(table,'support',{get:()=>onDeck(table)?stage.floor:table.floor})
    const cost=z=>Math.abs(walker.level/25-.4-z[1])*20+Math.abs(z[2]+5.5-game.camera.position.y)
    const options=zones.filter(z=>pieces.some(p=>inZone(p,z)))
    zone.value=String(zones.indexOf(options.sort((a,b)=>cost(a)-cost(b))[0]))
    destination.value=''
    dialog.classList.add('building')
    panel.hidden=false
    dialog.scrollTop=0
    if(!focusPiece(camera.aimed(pieces)))switchZone()
    zone.focus()
  }
  function floorAt(x,y,z){
    if(x<0||x>10.6||y<0||y>37)return false
    const k=5*(Math.round((y+11)*25)*300+Math.round((x+1)*25))
    for(let i=k;i<k+5&&grid[i];i++)if(Math.abs(grid[i]/25-.4-z)<.105)return true
    return false
  }
  function focusPiece(p){
    if(!p)return false
    const to=zones.findIndex(z=>inZone(p,z))
    if(to<0)return false
    walk=null
    zone.value=String(to)
    switchZone(p.id)
    return true
  }
  function switchZone(id){
    const [,z,base]=zones[zone.value]
    view={x:5.5,y:base+5.5,z,span:11}
    options(id)
    draw()
  }
  function options(id){
    const list=visible()
    const here=p=>inZone(p,zones[zone.value])
    list.sort((a,b)=>Number(here(b))-Number(here(a)))
    select.replaceChildren()
    for(const p of list)select.add(new Option(p.name+(p.hidden?' · oculto':''),p.id))
    if(list.some(p=>p.id===id))select.value=id
    selected=list.find(p=>p.id===select.value)
  }
  zone.onchange=()=>switchZone()
  select.onchange=()=>{
    selected=pieces.find(p=>p.id===select.value)
    if(selected&&view.span<11)center(selected.pose[0],selected.pose[1])
    draw()
  }
  function onDeck(p){
    return p===table&&stage&&!stage.hidden&&Math.abs(p.floor-stage.floor-.268)<.03&&
      contains(stage,stage.pose,p.pose[0],p.pose[1],-.24)
  }
  // Keep the table on the platform until it is moved off it. Both poses
  // belong to one undo step and one signed furniture event.
  function snapshot(p){
    const carry=p===stage&&table&&(onDeck(table)||stage.hidden&&
      Math.abs(table.floor-stage.floor)<.03&&contains(stage,stage.pose,table.pose[0],table.pose[1],-.24))
    return {p,pose:p.pose,zone:zone.value,top:carry?table.pose:null}
  }
  function position(step,pose){
    const {p,top}=step
    if(p===table&&stage&&!stage.hidden&&Math.abs(pose[3]-stage.floor)<.31){
      const raised=contains(stage,stage.pose,pose[0],pose[1],-.24)
      pose=[...pose.slice(0,3),stage.floor+(raised?.268:0),pose[4]]
    }
    p.pose=pose
    if(!top)return
    const [x,y,a]=step.pose,t=pose[2]-a,c=Math.cos(t),s=Math.sin(t)
    const dx=top[0]-x,dy=top[1]-y
    table.pose=[pose[0]+dx*c-dy*s,pose[1]+dx*s+dy*c,Math.atan2(Math.sin(top[2]+t),Math.cos(top[2]+t)),
      pose[3]+(p.hidden?0:.268),top[4]]
  }
  function warning(p){
    if(p.hidden||same(p.pose,p.start))return ''
    const [x,y,a]=p.pose,c=Math.cos(a),s=Math.sin(a)
    if(x<0||x>10.4||!zones.some(z=>inZone(p,z)))return 'Usá el selector de destino para cambiar de zona.'
    for(const b of game.bottles.chairs){
      if(b===p.body||b.mode==='stored'||pieces.some(o=>o.body===b))continue
      const pos=b.group.position
      if(Math.abs(p.floor-(pos.z-b.h/2))<.28&&contains(p,p.pose,pos.x,pos.y,b.r*.72))return 'Hay una silla en ese lugar.'
    }
    const dx=Math.max(0,p.w/2-.21),dy=Math.max(0,p.h/2-.21)
    if(!same(p.pose,p.origin)&&!onDeck(p)){
      for(const u of [-dx,0,dx])for(const v of [-dy,0,dy]){
        if(!floorAt(x+u*c-v*s,y+v*c+u*s,p.floor))return 'Elegí un lugar libre sobre el piso.'
      }
    }
    for(const other of pieces){
      if(other===p||other.hidden||Math.abs(p.floor-other.floor)>.2)continue
      if(overlap(p,other)&&!(same(p.pose,p.origin)&&same(other.pose,other.origin)))return 'Se superpone con '+other.name+'.'
    }
    return ''
  }
  function eyeView(){
    const elevated=walk&&stage&&!stage.hidden&&Math.abs(walk.z-stage.floor)<.15&&contains(stage,stage.pose,walk.x,walk.y)
    return elevated?{...walk,z:walk.z+.268}:walk
  }
  function paint(){
    frame=null
    if(panel.hidden)return
    camera.render(pieces,view,eyeView())
    if(walk)return
    const scale=size/view.span
    ctx.save()
    ctx.translate(size/2,size/2)
    ctx.scale(scale,-scale)
    ctx.translate(-view.x,-view.y)
    for(const p of visible()){
      if(p.hidden)continue
      const active=p===selected
      ctx.save()
      ctx.translate(p.pose[0],p.pose[1])
      ctx.rotate(p.pose[2])
      ctx.beginPath()
      ctx.roundRect(-p.w/2-.04,-p.h/2-.04,p.w+.08,p.h+.08,.08)
      ctx.lineWidth=(active?8:3)/scale
      ctx.strokeStyle='#110d09a0'
      ctx.stroke()
      ctx.lineWidth=(active?5:1.7)/scale
      ctx.strokeStyle=active?(warning(p)?'#ff6558':'#ffc36e'):'#fff8'
      ctx.stroke()
      ctx.restore()
    }
    if(Math.abs(walker.level/25-.4-view.z)<.25){
      const pos=game.camera.position
      ctx.fillStyle='#fff'
      ctx.beginPath()
      ctx.arc(pos.x,pos.y,7/scale,0,2*Math.PI)
      ctx.fill()
    }
    ctx.restore()
  }
  function repaint(){
    if(!frame&&!panel.hidden)frame=requestAnimationFrame(paint)
  }
  function draw(){
    waiting=false
    const edits=changed(),bad=edits.find(p=>warning(p))
    const disabled=!selected||pending
    undo.disabled=!history.length||pending
    save.hidden=!!walk
    save.disabled=!edits.length||!!bad||pending
    hide.textContent=selected?.hidden?'Mostrar':'Ocultar'
    left.disabled=right.disabled=disabled||selected.hidden
    reset.disabled=hide.disabled=destination.disabled=disabled
    move.disabled=disabled||!destination.value
    preview.disabled=pending
    plus.disabled=view.span<=3
    minus.disabled=view.span>=11
    zone.disabled=select.disabled=!!walk||pending
    controls.hidden=!!walk
    steps.hidden=!walk
    caption.textContent=walk?'Prueba local · sin publicar':'Vista satelital'
    panel.querySelector('.map-zoom').hidden=!!walk
    preview.textContent=walk?'Volver a editar':'Probar en 3D'
    status.textContent=walk?'Tocá un objeto para editarlo. Arrastrá para mirar y usá las flechas para caminar.':
      bad?bad.name+' · '+warning(bad):!selected?'Sin muebles disponibles en esta zona.':
      edits.length?edits.length+(edits.length===1?' cambio':' cambios')+' sin guardar':
      'Tocá un objeto para seleccionarlo o arrastralo para moverlo.'
    repaint()
  }
  function put(p,pose,to){
    if(pending||!p||same(pose,p.pose))return
    const before=snapshot(p)
    history.push(before)
    position(before,pose)
    if(to!==undefined){
      zone.value=String(to)
      switchZone(p.id)
    }else{options(p.id);draw()}
  }
  function turn(delta){
    const [x,y,a,z]=selected.pose,b=a+delta*Math.PI/12
    put(selected,[x,y,Math.atan2(Math.sin(b),Math.cos(b)),z,false])
  }
  left.onclick=()=>turn(1)
  right.onclick=()=>turn(-1)
  hide.onclick=()=>put(selected,[...selected.pose.slice(0,4),!selected.hidden])
  reset.onclick=()=>put(selected,selected.origin,zones.findIndex(z=>inZone({floor:selected.origin[3],pose:selected.origin},z)))
  undo.onclick=()=>{
    const step=history.pop()
    if(!step)return
    step.p.pose=step.pose
    if(step.top)table.pose=step.top
    zone.value=step.zone
    switchZone(step.p.id)
  }
  destination.onchange=draw
  move.onclick=()=>{
    const [,to,cx,cy]=rooms[destination.value],z=zones[to][1],p=selected,old=p.pose
    const [xmin,xmax,ymin,ymax]=roomBounds[destination.value],before=snapshot(p)
    // Search out from the chosen room, keeping the current orientation.
    for(let ring=0;ring<=15;ring++)for(let i=0;i<Math.max(1,8*ring);i++){
      const t=i*Math.PI/(4*ring||1),r=ring*.18
      const pose=[round(cx+r*Math.cos(t)),round(cy+r*Math.sin(t)),old[2],z,false]
      if(pose[0]<xmin||pose[0]>xmax||pose[1]<ymin||pose[1]>ymax)continue
      position(before,pose)
      const fits=inZone(p,zones[to])&&!warning(p)&&(!before.top||!warning(table))
      p.pose=old
      if(before.top)table.pose=before.top
      if(fits){
        put(p,pose,to)
        destination.value=''
        move.disabled=true
        return
      }
    }
    status.textContent='No hay espacio libre cerca del destino. Probá girarlo o despejar la zona.'
  }
  function center(x,y){
    const base=zones[zone.value][2],h=view.span/2
    view.x=Math.max(h,Math.min(11-h,x))
    view.y=base+Math.max(h,Math.min(11-h,y-base))
  }
  function zoom(delta){
    view.span=Math.min(11,Math.max(3,view.span+delta))
    center(selected?.pose[0]??view.x,selected?.pose[1]??view.y)
    draw()
  }
  plus.onclick=()=>zoom(-2)
  minus.onclick=()=>zoom(2)
  function clear(x,y,z){
    return floorAt(x,y,z)&&!pieces.some(p=>p!==stage&&!p.hidden&&Math.abs((p.support??p.floor)-z)<.26&&contains(p,p.pose,x,y,.17))
  }
  function togglePreview(){
    if(walk)walk=null
    else{
      const [x,y]=selected?.pose||[view.x,view.y],z=selected?.support??selected?.floor??view.z
      for(const d of [2.2,1.8,1.4,1,2.8,3.4,4,.6,0]){
        for(let i=0;i<32;i++){
          const yaw=i*Math.PI/16,u=x-d*Math.sin(yaw),v=y-d*Math.cos(yaw)
          if(!clear(u,v,z))continue
          if(d>0&&[.25,.5,.75].some(k=>!floorAt(x+(u-x)*k,y+(v-y)*k,z)))continue
          walk={x:u,y:v,z,yaw,pitch:-Math.atan2(.86,d||1)}
          break
        }
        if(walk)break
      }
      if(!walk){status.textContent='Elegí otro mueble para empezar la prueba.';return}
    }
    drag=null
    draw()
    canvas.focus({preventScroll:true})
  }
  preview.onclick=togglePreview
  function step(dx,dy){
    if(!walk)return
    const c=Math.cos(walk.yaw),s=Math.sin(walk.yaw)
    for(let i=0;i<4;i++){
      const x=walk.x+(dx*c+dy*s)*.06,y=walk.y+(dy*c-dx*s)*.06
      if(clear(x,y,walk.z))Object.assign(walk,{x,y})
    }
    repaint()
  }
  west.onclick=()=>step(-1,0)
  east.onclick=()=>step(1,0)
  north.onclick=()=>step(0,1)
  south.onclick=()=>step(0,-1)
  canvas.onpointerdown=e=>{
    if(pending||drag||e.button!==0)return
    const r=canvas.getBoundingClientRect()
    const u=2*(e.clientX-r.left)/r.width-1,v=1-2*(e.clientY-r.top)/r.height
    const x=view.x+u*view.span/2,y=view.y+v*view.span/2
    let p
    if(!walk){
      const list=visible().filter(p=>!p.hidden)
      p=camera.pick(list,view,null,u,v)
      if(!p){
        // Open seats, thin edges and the space between legs are valid handles too.
        const pad=(e.pointerType==='touch'?8:4)*view.span/r.width
        list.sort((a,b)=>b.floor-a.floor||a.radius-b.radius)
        p=list.find(p=>contains(p,p.pose,x,y))||list.find(p=>contains(p,p.pose,x,y,pad))
      }
    }
    if(p){selected=p;select.value=p.id;draw()}
    canvas.focus({preventScroll:true})
    drag={id:e.pointerId,u,v,p,...(p?snapshot(p):{}),x:e.clientX,y:e.clientY,scale:view.span/r.width,
      cx:view.x,cy:view.y,yaw:walk?.yaw,pitch:walk?.pitch}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const {p,pose}=drag,dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<(e.pointerType==='touch'?5:3))return
    drag.moved=true
    if(walk){
      walk.yaw=drag.yaw-dx*.009
      walk.pitch=Math.max(-1.4,Math.min(1.4,drag.pitch+dy*.009))
    }else if(p){
      const base=zones[zone.value][2]
      position(drag,[Math.max(0,Math.min(10.4,round(pose[0]+dx*drag.scale))),
        Math.max(base,Math.min(base+10.99,round(pose[1]-dy*drag.scale))),...pose.slice(2)])
      draw()
    }else center(drag.cx-dx*drag.scale,drag.cy+dy*drag.scale)
    repaint()
  }
  canvas.onpointercancel=e=>{if(drag?.id===e.pointerId)drag.cancelled=true}
  canvas.onlostpointercapture=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const {p,pose,top,u,v,moved,cancelled}=drag
    drag=null
    if(walk&&!moved&&!cancelled&&focusPiece(camera.pick(pieces,view,eyeView(),u,v)))return
    if(p&&!same(p.pose,pose))history.push({p,pose,zone:zone.value,top})
    draw()
  }
  panel.onkeydown=e=>{
    if(pending||e.target===zone||e.target===destination)return
    const key=walk?({KeyW:'ArrowUp',KeyS:'ArrowDown',KeyA:'ArrowLeft',KeyD:'ArrowRight'}[e.code]||e.key):e.key
    const delta={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[key]
    if(!delta)return
    e.preventDefault()
    e.stopPropagation()
    if(walk)return step(...delta)
    if(!selected||selected.hidden)return
    const [x,y]=selected.pose
    const pose=[round(x+delta[0]*.05),round(y+delta[1]*.05),...selected.pose.slice(2)]
    if(inView({...selected,pose})&&zones.some(z=>inZone({...selected,pose},z)))put(selected,pose)
  }
  save.onclick=async()=>{
    if(walk||pending||drag||save.disabled)return
    const edits=changed(),{shared}=lab
    const stale=p=>p.body?!usable(lab,p.body)||p.head!==shared.log.head(p.id):
      !same(plan.items.get(p.id).pose,p.start)
    if(!lab.loaded||lab.incomplete){status.textContent='Esperá a que termine la sincronización.';return}
    if(generation!==lab.generation||party!==layout.active||edits.some(stale)){
      status.textContent='La casa cambió. Volvé a abrir el plano para actualizarlo.'
      return
    }
    const rows=edits.filter(p=>!p.body).map(p=>same(p.pose,p.origin)?[p.id]:[p.id,...p.pose])
    pending=back.disabled=true
    draw()
    status.textContent='Esperando la firma…'
    let message
    try{
      if(rows.length&&!await auth.act('furniture',null,rows))throw Error()
      if(life.closed)return
      for(const p of edits){
        if(!p.body){p.start=p.pose;continue}
        const [x,y,a]=p.pose
        if(stale(p)||!shared.begin(p.id)){message='Una silla está ocupada. Volvé a abrir el plano.';continue}
        const value=same(p.pose,p.origin)
          ?{mode:'home',p:p.body.home.toArray(),q:p.body.rotation.toArray()}
          :{mode:p.hidden?'stored':'rest',concealed:p.hidden,p:[x,y,p.floor+p.body.h/2],q:[0,0,Math.sin(a/2),Math.cos(a/2)]}
        if(!shared.finish(p.id,value)){message='No se pudo guardar una silla.';continue}
        shared.adapters.get(p.id).write(value,false)
        p.start=p.pose
        p.head=shared.log.head(p.id)
        shared.refresh()
      }
    }catch{message='No se pudo firmar. Podés volver a intentarlo.'}
    finally{
      if(!life.closed){
        pending=back.disabled=false
        draw()
        waiting=!message&&!!lab.pending
        status.textContent=message??(waiting?'Cambios firmados. Esperando confirmación de los relés.':'Guardado en Nostr.')
      }
    }
  }
}
