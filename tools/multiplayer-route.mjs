// Runs in the page on desktop, touch emulation and physical devices.
export async function measureRoute() {
  const {walker, camera, viewer, table, frames, go} = window.crypta
  const frame = () => new Promise(requestAnimationFrame)
  const times = []
  let last
  async function next() {
    const now = await frame()
    if (last !== undefined) times.push(now - last)
    last = now
  }

  // Use the same collision checks and time step as the walking tests. Keep
  // rendering at the device's actual rate, including when the GPU is busy.
  const tick = walker.tick
  const route = [
    [7.64, 4.64], [5.16, 4.64], [5.16, 6.76], [3.32, 6.76],
    [3.32, 8.44], [1.52, 8.44], [1.52, 9.12], [1.04, 9.12],
    [1.04, 12], [1.12, 12], [1.12, 14.12], [1.4, 14.12],
    [1.4, 17.24], [1.44, 17.24], [1.44, 17.28], [1.48, 17.28],
    [1.48, 17.32], [1.6, 17.32], [1.6, 17.36], [1.64, 17.36],
    [1.64, 19.08], [3.88, 19.08]
  ]
  let shotToFrameMs
  let target = 0
  go(8)
  const pos = camera.position
  const start = pos.toArray()
  walker.tick = function () {
    if (target < 0 || target === route.length) return
    const [x,y] = route[target]
    const dx = x - pos.x, dy = y - pos.y
    const distance = Math.hypot(dx, dy)
    this.yaw = Math.atan2(dx,dy)
    this.velocity.set(dx,dy).setLength(1.78)
    const step = Math.min(distance, .04)
    const before = this.meters
    tick.call(this, step / 1.78)
    if (this.meters - before < step * .95) {
      this.stop()
      target = -1
    } else if (distance < .04001) {
      target++
    }
  }
  walker.keys.add('KeyW')
  walker.pitch = -.18
  walker.onInput()
  try {
    while (target >= 0 && target < route.length) {
      await next()
      if (target === 4 && shotToFrameMs === undefined) {
        walker.yaw = Math.PI
        walker.pitch = -.4
        walker.aim()
        const startAction = performance.now()
        document.querySelector('#use').click()
        if (!table.moving) throw Error('La tacada no comenzó')
        await next()
        shotToFrameMs = performance.now() - startAction
      }
    }
    if (target < 0) throw Error('Paso bloqueado en ' + pos.toArray())
  } finally {
    walker.tick = tick
    walker.stop()
    walker.onInput()
  }
  const until = performance.now() + 15000
  while ((!viewer.settled || table.moving || walker.settling) && performance.now() < until) await frame()
  if (!viewer.settled || table.moving || walker.settling) throw Error('El visor no llegó al reposo')
  const idle = window.crypta.frames
  await new Promise(resolve => setTimeout(resolve, 500))
  times.sort((a,b) => a-b)
  return {
    quality: viewer.quality, start, end: pos.toArray(), frames: idle - frames,
    samples: times.length, p95Ms: times[Math.ceil(.95 * times.length)-1],
    maxMs: times.at(-1), shotToFrameMs,
    idleFrames500ms: window.crypta.frames - idle
  }
}
