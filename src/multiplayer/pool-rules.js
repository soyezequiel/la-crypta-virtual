import {matchRack,settled} from '../billiards.js'

export const idleLimit=180000
export const teamNames=['Lisas','Rayadas']
export const sideOf=(game,key)=>game.teams.findIndex(team=>team.some(player=>player.key===key))
export const shooter=game=>game.teams[game.turn][game.next[game.turn]]
export const score=(balls,side)=>balls.slice(1+side*8,8+side*8).filter(ball=>ball.fall).length

export function lobby(){
  return {phase:'open',teams:[[],[]],next:[0,0],turn:0,at:0,reason:''}
}

function spotWhite(balls){
  const cue=matchRack()[0]
  // A maximum of fifteen object balls can cover these sixteen disjoint spots.
  for(let i=0;i<16;i++){
    cue.x=3.942-i*.128
    if(balls.slice(1).every(b=>b.fall||Math.hypot(b.x-cue.x,b.y-cue.y)>.058))break
  }
  balls[0]=cue
}

function play(game,shot){
  const {turn,teams,balls}=game
  const record={}
  const result=settled(balls,shot,record)
  const cleared=score(balls,turn)===7
  const correct=cleared?record.first===8:record.first>=1+turn*8&&record.first<=7+turn*8
  let foul=''
  if(result[0].fall)foul='Blanca embocada'
  else if(!record.first)foul='Sin contacto'
  else if(!correct)foul='Contacto incorrecto'
  const state={...game,opening:false,balls:result,at:shot.at+Math.ceil(record.duration)}
  if(result[8].fall){
    const legal=cleared&&!foul
    return {...state,phase:'over',winner:legal?turn:1-turn,
      reason:legal?'Bola 8 embocada':!cleared?'8 anticipada':foul}
  }
  if(result[0].fall)spotWhite(result)
  if(!foul&&score(result,turn)>score(balls,turn))return {...state,reason:'Sigue tirando'}
  const next=[...game.next]
  next[turn]=(next[turn]+1)%teams[turn].length
  return {...state,next,turn:1-turn,reason:foul||'Cambio de turno'}
}

// Only the signed action and its author travel over the network. Reconstruct
// the rack, points and winner locally, including during reverse-order replay.
export function advanceMatch(game,action,key){
  const {at,op,side,name}=action
  const mine=sideOf(game,key)
  if(op==='reset'){
    if(game.phase==='over'||game.at&&at-game.at>=idleLimit)return lobby()
    return
  }
  if(game.phase==='over')return
  if(game.phase==='playing'){
    if(mine<0||at<game.at)return
    if(op==='leave')return {...game,at,phase:'over',winner:1-mine,reason:'Abandono'}
    if(op==='shot'&&shooter(game).key===key)return play(game,action)
    return
  }
  const teams=game.teams.map(team=>team.filter(p=>p.key!==key))
  if(op==='join'){
    if(!teams[side]||mine===side||teams[side].length>=2)return
    teams[side].push({key,name,ready:false})
  }else if(op==='leave'&&mine>=0){
    if(!teams[0].length&&!teams[1].length)return lobby()
  }else if(op==='ready'&&mine>=0){
    teams[mine]=game.teams[mine].map(p=>p.key===key?{...p,ready:!p.ready}:p)
    if(teams[0].length===teams[1].length&&teams.flat().every(p=>p.ready))
      return {...game,teams,at,phase:'playing',opening:true,balls:matchRack(),reason:'Saque'}
    return {...game,teams,at}
  }else return
  return {...game,teams,at,phase:'waiting'}
}
