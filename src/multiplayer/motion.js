// Render about one and a half network updates behind the sender. The clocks
// have different origins, so use the lowest observed transit time as a base.
export const motionInterval = 33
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
