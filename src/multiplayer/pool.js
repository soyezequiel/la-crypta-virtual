import {rack,settled} from '../billiards.js'
import {advanceMatch,idleLimit,lobby,shooter} from './pool-rules.js'

function playerName(name){
  return name.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/gu,'').trim().slice(0,32)
}

function impulse(v){
  const speed=Math.hypot(v.vx,v.vy)
  return Number.isFinite(v.vx)&&Number.isFinite(v.vy)&&speed<=2.550001&&speed>=1.289999
}

export function pool(lab){
  const {table}=lab.game
  const {register,log}=lab.shared
  const account=lab.identity.account
  const initial=rack()
  const ends=new WeakMap()
  let game=lobby(),pending,expiry

  // Old signed results can be the starting point of a new chain of impulses.
  const resting=b=>b && [b.x,b.y,b.z,b.fall].every(Number.isFinite) &&
    b.x>2 && b.x<5 && b.y>4.8 && b.y<6.5 && b.z>3 && b.z<4 &&
    (b.fall===0 || b.fall===.35) && b.vx===0 && b.vy===0
  function valid(v,_,event){
    if(!v)return false
    if(v.v===undefined)return v.moving===false && Array.isArray(v.balls) &&
      v.balls.length===initial.length && v.balls.every(resting)
    if(!Number.isSafeInteger(v.at)||Math.abs(v.at-event.created_at*1000)>2000)return false
    if(v.v===1){
      if(v.rack===true)return v.vx===undefined&&v.vy===undefined
      return v.rack===undefined&&impulse(v)
    }
    if(v.v!==2||v.rack!==undefined)return false
    if(v.op==='shot')return impulse(v)
    if(v.op==='join')return (v.side===0||v.side===1)&&typeof v.name==='string'&&
      v.name.length>0&&v.name.length<=32&&v.name===playerName(v.name)
    return ['ready','leave','reset'].includes(v.op)
  }

  // Walk the winning chain from its last cached position. An out-of-turn
  // command cannot replace a rack, even when its parent arrives afterwards.
  function outcome(event){
    const chain=[]
    let parent=event
    do{
      const {previous,value,grant}=JSON.parse(parent.content)
      chain.push({event:parent,value,key:grant.pubkey})
      parent=log.events.get(previous)
    }while(parent&&!ends.has(parent))
    let state=ends.get(parent)??{game:lobby(),balls:initial}
    while(chain.length){
      const {event,value,key}=chain.pop()
      const before=state
      if(value.v===2){
        const next=advanceMatch(state.game,value,key)
        if(next)state={game:next,balls:next.balls??(next.phase==='open'?initial:state.balls)}
      }else if(state.game.phase==='open'){
        const balls=value.v===1?settled(state.balls,value):value.balls
        state={game:state.game,balls}
      }
      ends.set(event,state)
      if(!chain.length)return {before,state}
    }
  }

  function display(){
    clearTimeout(expiry)
    const remaining=game.at+idleLimit-Date.now()
    if(remaining>0&&game.phase!=='over')expiry=setTimeout(display,remaining+1)
    table.board?.refresh()
  }
  function settle(){
    if(!pending)return
    game=pending
    pending=null
    table.restore(game.balls)
    display()
  }
  function write(value,_,event){
    pending=null
    if(!event){
      game=lobby()
      table.restore(value.balls)
      display()
      return
    }
    const {state,before}=outcome(event)
    const shot=value.v===1||value.v===2&&value.op==='shot'
    game=state.game
    if(shot&&state!==before){
      const now=lab.environment?.peerTime(event.pubkey)??Date.now()
      if(value.v===2){
        pending=state.game
        game=before.game
      }
      table.play(before.balls,value,Math.max(0,now-value.at))
      if(pending&&!table.moving)return settle()
    }else table.restore(state.balls)
    display()
  }
  register('pool',{applyLocal:true,read:()=>({moving:false,balls:initial}),valid,write})

  function act(op,side,shot){
    if(lab.disconnecting||table.moving||!lab.loaded||lab.incomplete)return false
    const at=Math.max(Date.now(),game.at)
    const action={v:2,op,at,...shot}
    if(op==='join'){
      action.side=side
      action.name=playerName(lab.profile?.name??'')||account.slice(0,10)
    }
    if(op==='shot'){
      if(game.phase!=='playing'||shooter(game).key!==account)return false
    }else if(!advanceMatch(game,action,account))return false
    return log.commit('pool',action)
  }
  table.match={
    account,act,settle,
    get game(){return game},
    get blocked(){
      if(game.phase==='open')return false
      return game.phase!=='playing'||shooter(game).key!==account
    }
  }
  table.onShot=shot=>{
    if(lab.disconnecting)return false
    if(game.phase==='open')return log.commit('pool',{v:1,at:Date.now(),...shot})
    return act('shot',undefined,shot)
  }
  lab.lifecycle.add(()=>{
    clearTimeout(expiry)
    delete table.onShot
    delete table.match
    table.board?.refresh()
  })
}
