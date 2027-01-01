// A later recording may be contextual. Keep its order in the history while
// using the selected take for markers, comparisons and review travel.
export function reviewTake(note){
  for(let i=note.events.length-1;i>note.latest;i--){
    const selected=note.events[i].reviewTake
    if(Number.isInteger(selected)&&note.events[selected]?.device)return selected
  }
  return note.latest
}

// Keep the first sentence legible in the headset. The full note stays on PC.
export function reviewSummary(text){
  const first=text.trim().split(/(?<=[.!?])\s+|[\r\n]+/,1)[0]
  if(first.length<=88)return first
  const end=first.lastIndexOf(' ',87)
  return first.slice(0,end>0?end:87).trimEnd()+'…'
}

// The original anchor also lets older recordings participate without migration.
export function related(a,b){
  if(!a||!b||a.id===b.id)return false
  const x=a.events[reviewTake(a)],y=b.events[reviewTake(b)]
  if(x.focus?.id&&x.focus.id===y.focus?.id)return true
  return x.anchor&&y.anchor&&Math.hypot(...x.anchor.map((v,i)=>v-y.anchor[i]))<.55
}
