import {aimRay} from './interactions/ray.js'
import {PlaneGeometry,Raycaster,Vector3} from 'three'
import {fixture,led,steel,walnut} from './pieces'
import {canvas} from './fittings'
import {idleLimit,lobby,score,shooter,sideOf,teamNames} from './multiplayer/pool-rules.js'

const center=new Vector3(6.16,10.43,4.93)
const width=1.14,height=width*9/16
const cream='#fff3d5',gold='#ebc689',ink='#112c25'
const accent=['#a6e2c8','#ffbc8e']
const resin=['#edaa16','#2756cf','#d83527','#7339ad','#f47319','#13986b','#8f1833','#15171c']

function circle(ctx,x,y,r,color){
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fill()
}

function ball(ctx,x,y,r,number){
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(r,r)
  circle(ctx,0,.05,1.02,'#061515')
  const color=resin[(number-1)%8]
  circle(ctx,0,0,1,number>8?'#fff7e6':color)
  ctx.clip()
  if(number>8){
    ctx.rotate(-.32)
    ctx.fillStyle=color
    ctx.fillRect(-1,-.54,2,1.08)
    ctx.rotate(.32)
  }
  circle(ctx,0,0,.49,'#fff7ea')
  ctx.fillStyle='#151618'
  ctx.font='900 .72px Arial'
  ctx.textAlign='center'
  ctx.fillText(number,0,.25)
  const gloss=ctx.createRadialGradient(-.36,-.54,.04,-.18,-.23,1.24)
  gloss.addColorStop(0,'#ffffffad')
  gloss.addColorStop(.25,'#ffffff0a')
  gloss.addColorStop(.65,'#00000000')
  gloss.addColorStop(1,'#000000a6')
  circle(ctx,0,0,1,gloss)
  ctx.restore()
}

function options(table,confirm){
  const {match}=table
  const game=match?.game??lobby()
  const mine=sideOf(game,match?.account)
  const playing=game.phase==='playing',over=game.phase==='over'
  const ready=mine>=0&&game.teams[mine].find(p=>p.key===match.account).ready
  const sides=game.teams.map((team,side)=>{
    if(!match)return {label:'Entrar en grupo',op:'login'}
    if(playing||over)return null
    if(mine===side)return {label:ready?'Cancelar listo':'Estoy listo',op:'ready'}
    if(team.length===2)return {label:'Equipo completo'}
    return {label:mine<0?'Sumarme a '+teamNames[side]:'Cambiar a '+teamNames[side],op:'join',side}
  })
  let footer
  if(over)footer={label:'Nueva partida',op:'reset'}
  else if(game.at&&Date.now()-game.at>=idleLimit)footer={label:'Liberar mesa inactiva',op:'reset'}
  else if(mine>=0){
    if(!playing)footer={label:'Salir del equipo',op:'leave'}
    else footer=confirm?{label:'Confirmar abandono',op:'leave'}:{label:'Abandonar',op:'confirm'}
  }
  return {game,mine,account:match?.account,playing,over,sides,footer}
}

function draw(ctx,model,moving){
  function rect(x,y,w,h,color){
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  function text(str,x,y,size,color=cream,align='center',limit=1500,font='Arial'){
    ctx.fillStyle=color
    ctx.font='bold '+size+'px '+font
    ctx.textAlign=align
    ctx.fillText(str,x,y,limit)
  }
  const felt=ctx.createRadialGradient(800,360,50,800,420,885)
  felt.addColorStop(0,'#285043')
  felt.addColorStop(1,'#0f2722')
  rect(0,0,1600,900,felt)
  ctx.strokeStyle='#b49763'
  ctx.lineWidth=7
  ctx.strokeRect(19,19,1562,862)
  if(!model){
    ctx.lineWidth=3
    ctx.strokeRect(35,35,1530,830)
    for(const x of [66,1534])for(const y of [66,834])circle(ctx,x,y,9,gold)
    for(const side of [-1,1]){
      ctx.save()
      ctx.translate(800,265)
      ctx.rotate(side*.31)
      rect(-463,-7,926,14,gold)
      rect(-464,-12,278,24,'#bb804c')
      rect(-222,-12,12,24,cream)
      rect(456,-7,10,14,'#9ecfca')
      ctx.restore()
    }
    circle(ctx,800,265,150,'#b49763')
    ball(ctx,800,265,138,8)
    text('BILLAR',800,635,242,cream,'center',1330,'Georgia,serif')
    rect(288,735,207,5,gold)
    rect(1105,735,207,5,gold)
    text('LA CRYPTA',800,762,78,gold)
    rect(0,0,1600,900,'rgba(0,0,0,.39)')
    return
  }
  const {game,mine,playing,over,sides,footer}=model
  ball(ctx,103,89,47,8)
  text('LA CRYPTA',178,110,63,cream,'left',660,'Georgia,serif')
  const status=over?'FINAL':playing?'EN JUEGO':game.phase==='waiting'?'INSCRIPCIÓN':'MESA LIBRE'
  text(moving?'BOLAS EN MOVIMIENTO':status,1535,108,51,gold,'right')
  rect(57,151,1486,4,'#b49763')
  rect(798,177,4,518,'#937d55')
  rect(57,718,1486,4,'#b49763')
  for(const side of [0,1]){
    const x=410+780*side
    const team=game.teams[side],color=accent[side]
    const active=over?side===game.winner:playing?side===game.turn:side===mine
    if(active)rect(x-333,151,666,10,color)
    const title=teamNames[side].toUpperCase()
    if(game.balls){
      text(title,x,251,65,color)
      text(score(game.balls,side),x,449,220)
      for(let i=0;i<7;i++){
        const number=side*8+i+1
        if(game.balls[number].fall)ctx.globalAlpha=.2
        ball(ctx,x+(i-3)*94,523,38,number)
        ctx.globalAlpha=1
      }
    }else{
      ball(ctx,x,280,88,1+side*8)
      text(title,x,455,86,color)
    }
    if(!team.length)text('Equipo libre',x,549,46,'#c0cfca')
    for(const [i,player] of team.entries()){
      const turn=playing&&player.key===shooter(game).key
      const prefix=turn?'▶  ':!game.balls&&player.ready?'✓  ':''
      const suffix=player.key===model.account?'  (vos)':''
      text(prefix+player.name+suffix,x,(game.balls?621:524)+i*60,53,turn||player.ready&&!game.balls?color:cream,'center',666)
    }
    if(sides[side]){
      rect(x-331,604,662,93,sides[side].op?color:'#afbaaa')
      text(sides[side].label,x,670,53,ink,'center',625)
    }
  }
  let message='Elegí un lado para jugar'
  if(over)message='Ganaron las '+teamNames[game.winner].toLowerCase()
  else if(playing)message=(moving?'Tira ':'Turno de ')+shooter(game).name
  else if(mine>=0){
    if(!game.teams[1-mine].length)message='Esperando rival'
    else if(game.teams[0].length!==game.teams[1].length)message='Falta un jugador'
    else message='Confirmen los dos equipos'
  }
  const hint=playing||over?game.reason:'Bola 8    •    1 contra 1    /    2 contra 2'
  const length=footer?935:1500
  text(message,60,791,62,cream,'left',length)
  text(hint,62,849,45,'#c6d7cc','left',length)
  if(footer){
    ctx.lineWidth=4
    ctx.strokeRect(1022,749,520,104)
    text(footer.label,1282,819,48,gold,'center',492)
  }
}

export function poolBoard(scene,home,table,camera,invalidate){
  const frame=fixture(scene,home,'Marcador de pool',center.toArray(),-Math.PI/2,2,[.83,.79,.74],[.52,.45,.39])
  frame.box([0,.095,0],[.67,.10,.44],0x292525,.008,steel)
  // The brass line is painted on the face. The timber stops 6 mm behind it.
  frame.box([0,.046,0],[width+.082,.08,height+.082],0x693c23,.014,walnut)
  let confirmation,model=options(table,false)
  const display=canvas(1280,720,ctx=>{
    ctx.scale(.8,.8)
    draw(ctx)
  })
  display.userData.screenId=5
  const plaque=document.createElement('canvas')
  plaque.width=display.image.width
  plaque.height=display.image.height
  plaque.getContext('2d').drawImage(display.image,0,0)
  frame.add(new PlaneGeometry(width,height).rotateX(Math.PI/2),[0,0,0],0xe0e0e0,led,display)
  frame.build()
  const ctx=display.image.getContext('2d')
  const ray=new Raycaster()
  let open=false,fade=0,dwell=0,hold=0,moving=false
  function paint(){
    moving=table.moving
    if(fade>0)draw(ctx,model,moving)
    if(fade<1){
      ctx.globalAlpha=1-fade
      ctx.drawImage(plaque,0,0,1600,900)
      ctx.globalAlpha=1
    }
    display.needsUpdate=true
    invalidate()
  }
  function refresh(confirm=false){
    clearTimeout(confirmation)
    if(confirm)confirmation=setTimeout(refresh,4000)
    model=options(table,confirm)
    if(fade)paint()
    else if(inRoom())invalidate()
  }
  function inRoom(){
    const eye=camera.position
    return !table.hidden&&eye.x<center.x&&eye.y>=8.04&&eye.y<=12.83&&eye.z>=4.1&&eye.z<=5.95
  }
  const hit={x:0,y:0}
  function intersect(pointer,margin=0){
    const eye=pointer?.ray?.origin??camera.position
    const d=ray.ray.direction
    if(pointer){
      camera.updateMatrixWorld()
      aimRay(ray,camera,pointer)
    }else d.set(0,0,-1).applyQuaternion(camera.quaternion)
    if(d.x<=0)return
    const t=(center.x-eye.x)/d.x
    if(t<0||t>5.8)return
    const x=center.y-eye.y-t*d.y,y=center.z-eye.z-t*d.z
    if(Math.abs(x)>width/2+margin||Math.abs(y)>height/2+margin)return
    if(pointer?.ray)pointer.distance=t
    hit.x=(.5+x/width)*1600
    hit.y=(.5+y/height)*900
    return hit
  }
  function update(dt){
    // A passing glance shouldn't switch the sign. Keep it readable from
    // the table during a match, with extra room to aim at the edges.
    const nearby=inRoom()
    const range=model.game.phase==='open'?2.2:5.8
    const looking=nearby&&camera.position.distanceTo(center)<=range+(open ? .3 : 0)&&intersect(null,open ? .16 : 0)
    dwell=looking?dwell+dt:0
    if(!nearby)hold=0
    else if(looking)hold=.55
    else hold=Math.max(0,hold-dt)
    if(dwell>=.24)open=true
    if(open&&!hold){
      open=false
      if(model.footer?.op==='leave'&&model.playing)refresh()
    }
    const next=open?Math.min(1,fade+dt*5):Math.max(0,fade-dt*5)
    if(next!==fade||fade&&moving!==table.moving){
      fade=next
      paint()
    }
    return open?fade<1||!looking:fade>0||!!looking
  }
  function target(pointer){
    const point=inRoom()&&intersect(pointer)
    if(!point)return
    if(!open||fade<1)return {op:'show'}
    if(table.moving)return {}
    const {x,y}=point
    if(y>=739&&y<=865&&x>=1000&&x<=1564&&model.footer)return model.footer
    if(y>=150&&y<=710&&Math.abs(x-800)>14)return model.sides[Number(x>800)]??{}
    return {}
  }
  function use(action){
    if(action.op==='show'){
      open=true
      hold=6
      invalidate()
      return 'consumed'
    }
    if(!action.op||table.moving)return 'consumed'
    hold=6
    if(action.op==='confirm')return refresh(true)
    return table.match?.act(action.op,action.side)
  }
  return {refresh,update,target,use}
}
