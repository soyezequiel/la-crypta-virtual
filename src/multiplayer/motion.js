// Render about one and a half network updates behind the sender. The clocks
// have different origins, so use the lowest observed transit time as a base.
export const motionInterval = 33
export const relayInterval = 200
const delay = 50

export function recordMotion(samples, value, stamp, now = performance.now()) {
  const sent = Number.isFinite(stamp) ? stamp : now
  const previous = samples.at(-1)
  if (previous && (sent <= previous.sent || sent - previous.sent > 200 ||
      now - previous.received > 200)) samples.length = 0
  const offset = now - sent
  const base = samples.length ? Math.min(offset, previous.base + 0.5) : offset
  samples.push({value, sent, received: now, base})
  if (samples.length > 8) samples.shift()
}

export function sampleMotion(samples, now) {
  const at = now - samples.at(-1).base - delay
  while (samples.length > 1 && samples[1].sent <= at) samples.shift()
  const [a,b] = samples
  if (!b) return {from:a.value, to:a.value, fraction:1}
  return {from:a.value, to:b.value, fraction:Math.max(0,(at-a.sent)/(b.sent-a.sent))}
}

// Schedule poses on the receiver's clock. A late packet must never rewind
// frames already displayed, or skip directly to the end of the next stride.
export function recordPose(samples,value,relayed=false,now=performance.now()) {
  const last=samples.at(-1)
  if (!last || last.value.seat!==value.seat ||
      Math.hypot(value.x-last.value.x,value.y-last.value.y,value.z-last.value.z)>2) {
    samples.length=0
    samples.push({value,at:now})
    return
  }
  const interval=relayed ? relayInterval : motionInterval
  const buffer=interval+motionInterval
  const elapsed=Number.isFinite(value.stamp) && Number.isFinite(last.value.stamp) ? value.stamp-last.value.stamp : 0
  const step=elapsed>0 && elapsed<500 ? elapsed : interval
  // Start from rest after silence. Otherwise preserve the sender's cadence
  // and gradually shed extra delay when packets arrive in a burst.
  last.at=Math.max(last.at,now)
  const target=now+buffer
  const next=last.at+Math.min(step,buffer*2)
  // When switching from relay to WebRTC, keep timestamps in order while
  // the longer relay buffer drains.
  const at=Math.max(last.at+1,now+motionInterval,Math.min(target+buffer,next+(target-next)*.12))
  samples.push({value,at})
  if (samples.length>12) samples.shift()
}

export function samplePose(samples,now) {
  while (samples.length>1 && samples[1].at<=now) samples.shift()
  const [a,b]=samples
  if (!b) return {from:a.value,to:a.value,fraction:1}
  return {from:a.value,to:b.value,fraction:Math.max(0,(now-a.at)/(b.at-a.at))}
}
