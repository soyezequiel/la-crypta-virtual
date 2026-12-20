import {rack,settled} from '../billiards.js'

export function pool(lab) {
  const {table}=lab.game
  const {register,log}=lab.shared
  const initial=rack()
  const ends=new WeakMap()
  // Old signed results can be the starting point of a new chain of impulses.
  const resting=b=>b && [b.x,b.y,b.z,b.fall].every(Number.isFinite) &&
    b.x>2 && b.x<5 && b.y>4.8 && b.y<6.5 && b.z>3 && b.z<4 &&
    (b.fall===0 || b.fall===.35) && b.vx===0 && b.vy===0
  function valid(v,_,event) {
    if (!v) return false
    if (v.v===undefined) return v.moving===false && Array.isArray(v.balls) &&
      v.balls.length===initial.length && v.balls.every(resting)
    if (v.v!==1 || !Number.isSafeInteger(v.at) || Math.abs(v.at-event.created_at*1000)>2000) return false
    if (v.rack===true) return v.vx===undefined && v.vy===undefined
    return v.rack===undefined && Number.isFinite(v.vx) && Number.isFinite(v.vy) &&
      Math.hypot(v.vx,v.vy)<=2.550001 && Math.hypot(v.vx,v.vy)>=1.289999
  }

  // A relay may deliver the newest shot first. Follow the winning parents
  // back to a known layout, then silently finish only the missing shots.
  function before(event) {
    const chain=[]
    let parent=log.events.get(JSON.parse(event.content).previous)
    while (parent && !ends.has(parent)) {
      const {previous,value}=JSON.parse(parent.content)
      if (value.v!==1 || value.rack) {
        ends.set(parent,value.rack?initial:value.balls)
        break
      }
      chain.push([parent,value])
      parent=log.events.get(previous)
    }
    let balls=ends.get(parent) || initial
    while (chain.length) {
      const [e,shot]=chain.pop()
      balls=settled(balls,shot)
      ends.set(e,balls)
    }
    return balls
  }
  register('pool',{
    applyLocal:true,
    read:()=>({moving:false,balls:initial}),
    valid,
    write(value,_,event) {
      if (value.v!==1) return table.restore(value.balls)
      const balls=value.rack?initial:before(event)
      const now=lab.environment?.peerTime(event.pubkey) ?? Date.now()
      table.play(balls,value,Math.max(0,now-value.at))
    }
  })
  table.onShot=shot=>!lab.disconnecting && log.commit('pool',{v:1,at:Date.now(),...shot})
  const disconnect=lab.disconnect
  lab.disconnect=()=>{
    delete table.onShot
    disconnect()
  }
}
