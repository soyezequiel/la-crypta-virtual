// Hold the delegation in one tab at a time. Other tabs can sign in with a new session.
export function holdVisit(key,session) {
  const locks = navigator.locks
  if (!locks) return Promise.resolve(null)
  return new Promise(resolve=>{
    const done=locks.request(`${key}:${session}`,{ifAvailable:true},lock=>{
      if (!lock) return resolve(null)
      return new Promise(release=>resolve(()=>{
        release()
        return done
      }))
    }).catch(()=>resolve(null))
  })
}

export function readVisit(key) {
  try { return localStorage.getItem(key) } catch { return null }
}

// Serialize writes and conditional removals across tabs sharing the room.
export function changeVisit(key,change) {
  return navigator.locks?.request(key,()=>{
    const current = readVisit(key)
    const next = change(current)
    if (next === null) localStorage.removeItem(key)
    else if (next !== undefined) localStorage.setItem(key,next)
  }).catch(()=>{})
}
