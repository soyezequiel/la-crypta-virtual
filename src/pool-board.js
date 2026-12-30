import {PlaneGeometry,Raycaster,Vector3} from 'three'
import {fixture,led,steel,walnut} from './pieces'
import {canvas} from './fittings'
import {idleLimit,lobby,score,shooter,sideOf,teamNames} from './multiplayer/pool-rules.js'

const center=new Vector3(6.16,10.43,4.93)
const width=1.78,height=width*9/16
const cream='#fff3d5',gold='#f2bf71',ink='#091b1c'
const accent=['#73e4ce','#ffac78']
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
  const {game,mine,playing,over,sides,footer}=model
  function rect(x,y,w,h,color){
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  function text(str,x,y,size,color=cream,align='center',limit=1500){
    ctx.fillStyle=color
    ctx.font='bold '+size+'px Arial'
    ctx.textAlign=align
    ctx.fillText(str,x,y,limit)
  }
  rect(0,0,1600,900,ink)
  ball(ctx,81,79,52,8)
  text('LA CRYPTA   /   POOL',160,96,50,cream,'left')
  const status=over?'FINAL':playing?'EN JUEGO':game.phase==='waiting'?'INSCRIPCIÓN':'MESA LIBRE'
  text(status,1545,94,44,gold,'right')
  rect(36,152,1528,3,'#9e8058')
  for(const side of [0,1]){
    const x=410+780*side
    const team=game.teams[side],color=accent[side]
    const active=over?side===game.winner:playing?side===game.turn:side===mine
    const field=ctx.createLinearGradient(0,158,0,730)
    field.addColorStop(0,side?'#532e29':'#124b47')
    field.addColorStop(1,side?'#271b1b':'#0b2627')
    rect(x-373,158,746,563,field)
    if(active)rect(x-373,158,746,12,color)
    const title=teamNames[side].toUpperCase()
    if(game.balls){
      text(title,x,251,65,color)
      text(score(game.balls,side),x,453,220)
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
      text(prefix+player.name+suffix,x,(game.balls?632:524)+i*60,49,turn||player.ready&&!game.balls?color:cream,'center',666)
    }
    if(sides[side]){
      rect(x-331,612,662,87,color)
      text(sides[side].label,x,674,49,ink,'center',625)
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
  const hint=playing||over?game.reason+'   /   '+(over?'Fin de partida':'Embocá las tuyas y después la 8'):'Bola 8    •    1 contra 1    /    2 contra 2'
  const length=footer?935:1500
  text(message,52,803,62,cream,'left',length)
  text(hint,54,866,37,'#c6d7cc','left',length)
  if(footer){
    rect(1022,760,540,107,'#283939')
    text(footer.label,1292,830,44,gold,'center',500)
  }
}

export function poolBoard(scene,home,table,camera,invalidate){
  const frame=fixture(scene,home,'Marcador de pool',center.toArray(),-Math.PI/2,2,[.83,.79,.74],[.52,.45,.39])
  frame.box([0,.095,0],[.67,.10,.44],0x292525,.008,steel)
  frame.box([0,.047,0],[width+.13,.087,height+.13],0x603520,.019,walnut)
  frame.box([0,.012,0],[width+.062,.022,height+.062],0xe4af62,.01,steel)
  frame.box([0,.006,0],[width+.049,.01,height+.049],0x111518,.004)
  let confirmation,model=options(table,false)
  const display=canvas(1600,900,ctx=>draw(ctx,model,false))
  frame.add(new PlaneGeometry(width,height).rotateX(Math.PI/2),[0,0,0],0xffffff,led,display)
  frame.build()
  const ctx=display.image.getContext('2d')
  const ray=new Raycaster()
  const ndc={x:0,y:0}
  function refresh(confirm=false){
    clearTimeout(confirmation)
    if(confirm)confirmation=setTimeout(refresh,4000)
    model=options(table,confirm)
    draw(ctx,model,table.moving)
    display.needsUpdate=true
    invalidate()
  }
  function target(pointer){
    const eye=camera.position
    if(table.hidden||eye.x>=center.x||eye.y<8.04||eye.y>12.83||eye.z<4.1||eye.z>5.95)return
    camera.updateMatrixWorld()
    ndc.x=pointer?2*pointer.clientX/innerWidth-1:0
    ndc.y=pointer?1-2*pointer.clientY/innerHeight:0
    ray.setFromCamera(ndc,camera)
    const d=ray.ray.direction
    if(d.x<=0)return
    const t=(center.x-eye.x)/d.x
    if(t>5.8)return
    const x=(.5+(center.y-eye.y-t*d.y)/width)*1600
    const y=(.5+(center.z-eye.z-t*d.z)/height)*900
    if(x<0||x>1600||y<0||y>900)return
    if(table.moving)return {label:'Bolas en movimiento'}
    if(y>=739&&x>=1000&&model.footer)return model.footer
    if(y>=150&&y<=728&&Math.abs(x-800)>14)return model.sides[Number(x>800)]??{}
    return {}
  }
  function use(action){
    if(!action.op||table.moving)return 'consumed'
    if(action.op==='confirm')return refresh(true)
    return table.match?.act(action.op,action.side)
  }
  return {refresh,target,use}
}
