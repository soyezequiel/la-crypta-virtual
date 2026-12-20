import assert from 'node:assert/strict'
import {naturalNight,skyAt} from '../src/multiplayer/sky.js'
const t=Date.parse('2026-12-20T13:00:00-03:00')
assert(!naturalNight(t))
assert(naturalNight(t+12*3600000))
assert(naturalNight(Date.parse('2026-06-20T19:00:00-03:00')))
assert(!naturalNight(Date.parse('2026-12-20T19:00:00-03:00')))
const sky={night:true,until:t+900000}
assert(skyAt(sky,t+600000))
assert(!skyAt(sky,t+900000))
assert(!skyAt(sky,t+86400000))
console.log('Buenos Aires, verano, invierno, ingreso a los diez minutos y vencimiento OK')
