import {indexWorld, mapVersion, protocolVersion} from './world.js'
import {poseOf} from './shared.js'
import {localRelays} from '../local-relays.js'
import {createLifecycle} from './core/lifecycle.js'

export function beginSession(lab) {
  if (lab.lifecycle && !lab.lifecycle.closed) throw Error('Visit already active')
  const life=lab.lifecycle=createLifecycle()
  lab.disconnect=life.dispose
  return life
}

const test=import.meta.env?.MODE==='multiplayer-test'||import.meta.env?.MODE==='multiplayer-local'
export function createWorld(scene) {
  const world = test ? new URLSearchParams(location.search).get('multijugador') || 'local' : 'casa'
  if (!/^[a-z0-9-]{1,48}$/.test(world)) return
  const {objects, ids} = indexWorld(scene)
  const prefix = ['crypta', test?'test':'private', world, protocolVersion, mapVersion].join(':')
  const generation = 'initial'
  const storageKey = prefix + ':' + generation
  const relays = test ? localRelays()
    : [...new Set((import.meta.env.VITE_CRYPTA_RELAYS||'').split(',').map(s=>s.trim()).filter(s=>{
      try {return new URL(s).protocol==='wss:'} catch {return false}
    }))]
  if (relays.length<2) return
  const iceServers=test?[]:(import.meta.env.VITE_CRYPTA_STUN||'').split(',').filter(url=>url.startsWith('stun:')).map(urls=>({urls}))
  const actions = new Map()
  // Capture the authored scene before any solo interaction. A visitor may
  // sign in after moving furniture, changing lighting or playing pool.
  const initial=new Map([
    ['coffee/cup',scene.cafe.body.read()],
    ['pool',{balls:structuredClone(scene.table.balls),moving:false}],
    ['garden/neon',!!scene.home.neon.value],
    ['dining/obelisk',scene.monument.active]
  ])
  for (const door of scene.doors.list) initial.set(ids.get(door),door.open)
  const slots=new Map()
  for (const b of [...scene.bottles.chairs,...scene.bottles.items]) {
    initial.set(ids.get(b),{...poseOf(b),volume:b.liquid?.volume})
    if (b.stack) slots.set(b,{home:b.home.clone(),tier:b.tier})
  }

  // The log contains timing and references only. Never spread a payload here.
  function trace(phase, {id, author, object, previous}) {
    if (!objects.has(object)) throw Error('Objeto desconocido')
    if (!['sent', 'applied', 'saved'].includes(phase)) throw Error('Fase desconocida')
    if (!actions.has(id)) {
      if (actions.size >= 1000) actions.delete(actions.keys().next().value)
      actions.set(id, {id, author, object, previous, generation:lab.generation})
    }
    const action = actions.get(id)
    action[phase] ??= performance.timeOrigin + performance.now()
  }

  const lab={test,world, protocolVersion, mapVersion, generation, storageKey, relays, iceServers, objects, ids, trace, actions,
    topic:prefix, game:scene,initial,slots}
  return lab
}
