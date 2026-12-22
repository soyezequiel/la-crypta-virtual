import {animalRig} from './avatars/capabilities/rig.js'
import tiger from './avatars/characters/tigre.js'
export {voiceMeter} from './voice-meter.js'

// Standalone viewer and GLB review scripts take a single model argument.
export const tigerRig=model=>animalRig(model,tiger.capabilities)
