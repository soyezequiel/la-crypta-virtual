
export function fixtures(lab) {
  const {register,begin,log,leases}=lab.shared
  const {home,play,monument,smoke,bottles}=lab.game
  const neon='garden/neon',obelisk='dining/obelisk',fire='garden/fire'
  const toggle=monument.toggle
  const valid=v=>typeof v==='boolean'
  register(neon,{read:()=>!!home.neon.value,valid,write:v=>home.neon.value=Number(v)})
  register(obelisk,{read:()=>monument.active,valid,write:v=>{if (monument.active!==v) toggle()}})
  register(fire,{read:()=>0,valid:Number.isSafeInteger,write:(v,_,event)=>{
    const age=(lab.environment?.peerTime(event?.pubkey)??Date.now())-(v<1e11?v*1000:v)
    if (Math.abs(age)<5000) smoke.stoke(Math.max(0,age))
  }})
  play.onFire=()=>log.commit(fire,Date.now())
  play.onLight=()=>{if (!log.commit(neon,!!home.neon.value)) home.neon.value=1-home.neon.value}
  monument.toggle=()=>{
    if (log.commit(obelisk,!monument.active)) toggle()
    return monument.active
  }
  lab.inspectWorld=()=>{
    for (const b of bottles.chairs) {
      const id=lab.ids.get(b)
      if (b.mode==='free' && !leases.has(id)) begin(id)
    }
  }
  const disconnect=lab.disconnect
  lab.disconnect=()=>{
    delete play.onLight
    delete play.onFire
    monument.toggle=toggle
    lab.inspectWorld=null
    disconnect()
  }
}
