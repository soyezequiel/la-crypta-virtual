// Keep two seconds in a ring. Save one lossless state every six simulation
// steps and recompute the intervening steps from the preceding checkpoint.
export const hz=120, historyFrames=hz*2
const stride=6, capacity=historyFrames/stride+1
const slot=tick=>Math.floor(tick/stride)%capacity

export function remember(run) {
  const {history,tick,b}=run
  if (!history || tick%stride) return
  const s=history[slot(tick)]??=new Float64Array(17)
  s[0]=run.group.frame
  s[1]=tick
  b.group.position.toArray(s,2)
  b.group.quaternion.toArray(s,5)
  b.velocity.toArray(s,9)
  b.spin.toArray(s,12)
  s[15]=b.quiet
  s[16]=b.delay
}

export function rewind(run,frame) {
  const {group,b,history}=run
  if (!history || b.mode!=='free' || group.frame<=frame) return
  if (group.frame-frame>historyFrames) return
  const tick=Math.max(0,run.tick-(group.frame-frame))
  const s=history[slot(tick)]
  if (!s || s[1]>tick || tick-s[1]>=stride) return
  run.replayedUntil=group.frame
  group.frame=s[0]
  run.tick=s[1]
  b.group.position.fromArray(s,2)
  b.group.quaternion.fromArray(s,5)
  b.velocity.fromArray(s,9)
  b.spin.fromArray(s,12)
  b.quiet=s[15]
  b.delay=s[16]
  b.area=run.anchor=null
}
