// Invoke every cleanup synchronously, including during pagehide. Only the
// completion of independent async releases is deferred.
export function createLifecycle(report=error=>console.error('Multiplayer cleanup',error)) {
  const controller=new AbortController()
  const stack=[],restorations=[],errors=[]
  let done
  function record(error) {
    errors.push(error)
    try {report(error)} catch { /* A diagnostic must not interrupt teardown. */ }
  }
  function run(release) {
    try {
      const result=release()
      if (result?.then) return Promise.resolve(result).catch(record)
    } catch (error) {record(error)}
  }
  function register(queue,release) {
    if (controller.signal.aborted) return run(release)
    queue.push(release)
  }
  function dispose() {
    if (controller.signal.aborted) return done
    controller.abort()
    const pending=[]
    for (const queue of [stack.reverse(),restorations]) {
      for (const release of queue) {
        const task=run(release)
        if (task) pending.push(task)
      }
      queue.length=0
    }
    done=Promise.all(pending).then(()=>errors)
    return done
  }
  function initialize(setup) {
    if (controller.signal.aborted) throw Error('Lifecycle closed')
    function rollback(error) {
      dispose()
      throw error
    }
    try {
      const result=setup()
      return result?.then ? Promise.resolve(result).catch(rollback) : result
    } catch (error) {rollback(error)}
  }
  return {
    signal:controller.signal,get closed(){return controller.signal.aborted},
    add:release=>register(stack,release),
    // Restore the world first, then the controls affected by its adapters.
    after:release=>register(restorations,release),
    initialize,dispose,run,errors
  }
}
